import bcrypt from "bcryptjs";
import { PrismaClient, Role } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const senhaPadrao = await bcrypt.hash("Senha@123", 10);

  const cliente = await prisma.user.upsert({
    where: { email: "cliente@raizes.com" },
    update: {},
    create: {
      nome: "Cliente Demo",
      email: "cliente@raizes.com",
      senhaHash: senhaPadrao,
      role: Role.CLIENTE,
      consentimento: true
    }
  });

  const gerente = await prisma.user.upsert({
    where: { email: "gerente@raizes.com" },
    update: {},
    create: {
      nome: "Gerente Demo",
      email: "gerente@raizes.com",
      senhaHash: senhaPadrao,
      role: Role.GERENTE,
      consentimento: true
    }
  });

  await prisma.fidelidade.upsert({
    where: { userId: cliente.id },
    update: {},
    create: { userId: cliente.id, saldoPontos: 20 }
  });

  const unidade = await prisma.unidade.create({
    data: { nome: "Matriz Curitiba", cidade: "Curitiba" }
  });

  const produto1 = await prisma.produto.create({
    data: { nome: "X-Baião", preco: 29.9 }
  });

  const produto2 = await prisma.produto.create({
    data: { nome: "Suco de Caju", preco: 9.5 }
  });

  await prisma.estoque.createMany({
    data: [
      { unidadeId: unidade.id, produtoId: produto1.id, quantidade: 20 },
      { unidadeId: unidade.id, produtoId: produto2.id, quantidade: 35 }
    ]
  });

  console.log({
    credenciais: [
      { email: cliente.email, senha: "Senha@123", role: cliente.role },
      { email: gerente.email, senha: "Senha@123", role: gerente.role }
    ],
    unidadeId: unidade.id,
    produtos: [produto1.id, produto2.id]
  });
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
