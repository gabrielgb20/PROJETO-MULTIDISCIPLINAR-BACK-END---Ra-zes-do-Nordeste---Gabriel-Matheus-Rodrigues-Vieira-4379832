import { StatusPagamento, StatusPedido } from "@prisma/client";
import { prisma } from "../infrastructure/prisma.js";
import { AppError } from "../domain/appError.js";

type CreateOrderInput = {
  clienteId: number;
  unidadeId: number;
  canalPedido: "APP" | "TOTEM" | "BALCAO" | "PICKUP" | "WEB";
  itens: Array<{ produtoId: number; quantidade: number }>;
  formaPagamento: "MOCK";
};

export async function createOrder(input: CreateOrderInput) {
  const unidade = await prisma.unidade.findUnique({ where: { id: input.unidadeId } });
  if (!unidade) {
    throw new AppError(404, "UNIDADE_NAO_ENCONTRADA", "Unidade informada não existe.");
  }

  if (input.itens.length === 0) {
    throw new AppError(422, "PEDIDO_SEM_ITENS", "Informe ao menos um item no pedido.");
  }

  const produtos = await prisma.produto.findMany({
    where: { id: { in: input.itens.map((item) => item.produtoId) }, ativo: true }
  });

  const faltantes = input.itens.filter((item) => !produtos.some((p) => p.id === item.produtoId));
  if (faltantes.length > 0) {
    throw new AppError(404, "PRODUTO_NAO_ENCONTRADO", "Há produtos inexistentes ou inativos.");
  }

  const estoques = await prisma.estoque.findMany({
    where: {
      unidadeId: input.unidadeId,
      produtoId: { in: input.itens.map((item) => item.produtoId) }
    }
  });

  const conflitos = input.itens
    .map((item, index) => {
      const estoque = estoques.find((stock) => stock.produtoId === item.produtoId);
      if (!estoque || estoque.quantidade < item.quantidade) {
        return {
          field: `itens[${index}].quantidade`,
          issue: `Disponível: ${estoque?.quantidade ?? 0}`
        };
      }
      return null;
    })
    .filter(Boolean) as Array<{ field: string; issue: string }>;

  if (conflitos.length > 0) {
    throw new AppError(
      409,
      "ESTOQUE_INSUFICIENTE",
      "Não há quantidade suficiente para um ou mais itens.",
      conflitos
    );
  }

  const precoPorProduto = new Map(produtos.map((produto) => [produto.id, Number(produto.preco)]));
  const total = input.itens.reduce((acc, item) => {
    const preco = precoPorProduto.get(item.produtoId) ?? 0;
    return acc + preco * item.quantidade;
  }, 0);

  const pedido = await prisma.$transaction(async (tx) => {
    const created = await tx.pedido.create({
      data: {
        clienteId: input.clienteId,
        unidadeId: input.unidadeId,
        canalPedido: input.canalPedido,
        total,
        pontosGerados: Math.floor(total / 10),
        itens: {
          create: input.itens.map((item) => ({
            produtoId: item.produtoId,
            quantidade: item.quantidade,
            precoUnitario: precoPorProduto.get(item.produtoId) ?? 0
          }))
        }
      },
      include: { itens: true }
    });

    for (const item of input.itens) {
      await tx.estoque.update({
        where: {
          unidadeId_produtoId: { unidadeId: input.unidadeId, produtoId: item.produtoId }
        },
        data: { quantidade: { decrement: item.quantidade } }
      });
    }

    await tx.auditoriaLog.create({
      data: {
        pedidoId: created.id,
        userId: input.clienteId,
        acao: "CRIACAO_PEDIDO",
        detalhes: `Pedido criado no canal ${input.canalPedido}`
      }
    });

    return created;
  });

  return pedido;
}

export async function mockPayment(pedidoId: number, aprovado: boolean, userId?: number) {
  const pedido = await prisma.pedido.findUnique({ where: { id: pedidoId } });
  if (!pedido) {
    throw new AppError(404, "PEDIDO_NAO_ENCONTRADO", "Pedido não encontrado.");
  }

  if (pedido.status !== StatusPedido.AGUARDANDO_PAGAMENTO) {
    throw new AppError(409, "STATUS_INVALIDO", "Pedido não está aguardando pagamento.");
  }

  const pagamento = await prisma.pagamento.create({
    data: {
      pedidoId,
      metodo: "MOCK",
      status: aprovado ? StatusPagamento.APROVADO : StatusPagamento.RECUSADO,
      payloadMock: JSON.stringify({
        gateway: "PAGAMENTO_FAKE",
        recebidoEm: new Date().toISOString(),
        aprovado
      })
    }
  });

  const novoStatus = aprovado ? StatusPedido.PAGO : StatusPedido.CANCELADO;
  await prisma.pedido.update({
    where: { id: pedidoId },
    data: { status: novoStatus }
  });

  await prisma.auditoriaLog.create({
    data: {
      pedidoId,
      userId,
      acao: "PAGAMENTO_MOCK",
      detalhes: aprovado ? "Pagamento aprovado" : "Pagamento recusado"
    }
  });

  if (aprovado) {
    const pedidoAtualizado = await prisma.pedido.findUnique({
      where: { id: pedidoId },
      select: { clienteId: true, pontosGerados: true }
    });

    if (pedidoAtualizado) {
      await prisma.fidelidade.upsert({
        where: { userId: pedidoAtualizado.clienteId },
        update: { saldoPontos: { increment: pedidoAtualizado.pontosGerados } },
        create: { userId: pedidoAtualizado.clienteId, saldoPontos: pedidoAtualizado.pontosGerados }
      });
    }
  }

  return pagamento;
}
