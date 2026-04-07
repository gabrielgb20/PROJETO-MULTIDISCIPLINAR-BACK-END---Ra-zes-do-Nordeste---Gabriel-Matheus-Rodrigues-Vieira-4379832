import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { Role, StatusPedido } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../infrastructure/prisma.js";
import { env } from "../config/env.js";
import { AppError } from "../domain/appError.js";
import { ensureAuth, ensureRole } from "./middlewares/auth.js";
import { createOrder, mockPayment } from "../application/orderService.js";

const router = Router();

router.get("/health", (_req, res) => {
  return res.json({ status: "ok", service: "raizes-do-nordeste-api" });
});

router.post("/auth/login", async (req, res) => {
  const schema = z.object({
    email: z.string().email(),
    senha: z.string().min(6)
  });

  const { email, senha } = schema.parse(req.body);
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !(await bcrypt.compare(senha, user.senhaHash))) {
    throw new AppError(401, "CREDENCIAIS_INVALIDAS", "E-mail ou senha inválidos.");
  }

  const accessToken = jwt.sign(
    {
      role: user.role,
      email: user.email
    },
    env.JWT_SECRET,
    {
      subject: String(user.id),
      expiresIn: "1h"
    }
  );

  return res.status(200).json({
    accessToken,
    tokenType: "Bearer",
    expiresIn: 3600,
    user: {
      id: user.id,
      nome: user.nome,
      perfil: user.role
    }
  });
});

router.get("/unidades", ensureAuth, async (_req, res) => {
  const unidades = await prisma.unidade.findMany();
  return res.status(200).json(unidades);
});

router.get("/produtos", ensureAuth, async (req, res) => {
  const page = Number(req.query.page ?? 1);
  const limit = Number(req.query.limit ?? 10);
  const skip = (page - 1) * limit;

  const [items, total] = await Promise.all([
    prisma.produto.findMany({
      skip,
      take: limit,
      where: { ativo: true },
      orderBy: { id: "asc" }
    }),
    prisma.produto.count({ where: { ativo: true } })
  ]);

  return res.status(200).json({
    page,
    limit,
    total,
    items
  });
});

router.post("/pedidos", ensureAuth, ensureRole(Role.CLIENTE), async (req, res) => {
  const schema = z.object({
    unidadeId: z.number().int().positive(),
    canalPedido: z.enum(["APP", "TOTEM", "BALCAO", "PICKUP", "WEB"]),
    itens: z
      .array(
        z.object({
          produtoId: z.number().int().positive(),
          quantidade: z.number().int().positive()
        })
      )
      .min(1),
    formaPagamento: z.literal("MOCK")
  });

  const payload = schema.parse(req.body);
  const pedido = await createOrder({
    ...payload,
    clienteId: req.user!.id
  });

  return res.status(201).json({
    pedidoId: pedido.id,
    status: pedido.status,
    total: Number(pedido.total),
    canalPedido: pedido.canalPedido,
    itens: pedido.itens.map((item) => ({
      produtoId: item.produtoId,
      quantidade: item.quantidade,
      precoUnitario: Number(item.precoUnitario)
    })),
    createdAt: pedido.createdAt
  });
});

router.get("/pedidos", ensureAuth, async (req, res) => {
  const canalPedido = z
    .enum(["APP", "TOTEM", "BALCAO", "PICKUP", "WEB"])
    .optional()
    .parse(req.query.canalPedido);
  const status = z
    .enum(["AGUARDANDO_PAGAMENTO", "PAGO", "EM_PREPARO", "PRONTO", "ENTREGUE", "CANCELADO"])
    .optional()
    .parse(req.query.status);

  const pedidos = await prisma.pedido.findMany({
    where: {
      canalPedido,
      status: status as StatusPedido | undefined
    },
    include: { itens: true }
  });

  return res.status(200).json(
    pedidos.map((pedido) => ({
      pedidoId: pedido.id,
      clienteId: pedido.clienteId,
      unidadeId: pedido.unidadeId,
      status: pedido.status,
      canalPedido: pedido.canalPedido,
      total: Number(pedido.total),
      itens: pedido.itens.map((item) => ({
        produtoId: item.produtoId,
        quantidade: item.quantidade,
        precoUnitario: Number(item.precoUnitario)
      })),
      createdAt: pedido.createdAt
    }))
  );
});

router.post("/pagamentos/mock", ensureAuth, ensureRole(Role.GERENTE, Role.ATENDENTE), async (req, res) => {
  const schema = z.object({
    pedidoId: z.number().int().positive(),
    aprovado: z.boolean()
  });
  const { pedidoId, aprovado } = schema.parse(req.body);

  const pagamento = await mockPayment(pedidoId, aprovado, req.user?.id);
  return res.status(201).json({
    pagamentoId: pagamento.id,
    pedidoId: pagamento.pedidoId,
    status: pagamento.status,
    metodo: pagamento.metodo
  });
});

router.patch("/pedidos/:id/status", ensureAuth, ensureRole(Role.GERENTE, Role.ATENDENTE), async (req, res) => {
  const paramsSchema = z.object({ id: z.coerce.number().int().positive() });
  const bodySchema = z.object({
    status: z.enum(["EM_PREPARO", "PRONTO", "ENTREGUE", "CANCELADO"])
  });

  const { id } = paramsSchema.parse(req.params);
  const { status } = bodySchema.parse(req.body);

  const pedido = await prisma.pedido.findUnique({ where: { id } });
  if (!pedido) {
    throw new AppError(404, "PEDIDO_NAO_ENCONTRADO", "Pedido não encontrado.");
  }

  const updated = await prisma.pedido.update({
    where: { id },
    data: { status: status as StatusPedido }
  });

  await prisma.auditoriaLog.create({
    data: {
      pedidoId: id,
      userId: req.user?.id,
      acao: "ALTERACAO_STATUS",
      detalhes: `Novo status: ${status}`
    }
  });

  return res.status(200).json({
    pedidoId: updated.id,
    status: updated.status
  });
});

router.get("/fidelidade/me", ensureAuth, ensureRole(Role.CLIENTE), async (req, res) => {
  const fidelidade = await prisma.fidelidade.findUnique({
    where: { userId: req.user!.id }
  });

  return res.status(200).json({
    userId: req.user!.id,
    saldoPontos: fidelidade?.saldoPontos ?? 0
  });
});

router.get("/auditoria", ensureAuth, ensureRole(Role.GERENTE), async (_req, res) => {
  const logs = await prisma.auditoriaLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 100
  });
  return res.status(200).json(logs);
});

export { router };
