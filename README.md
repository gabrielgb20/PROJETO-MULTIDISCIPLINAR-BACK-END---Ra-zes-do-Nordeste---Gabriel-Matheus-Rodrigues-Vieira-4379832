# Projeto final — Back-End (UNINTER)

**Aluno:** Gabriel Matheus Rodrigues Vieira  
**RU:** 4379832  

API REST da rede de lanchonetes **Raízes do Nordeste**, com foco no fluxo crítico: **pedido → pagamento mock → atualização de status**.

## Tecnologias

- Node.js + TypeScript  
- Express  
- Prisma ORM  
- SQLite  
- JWT (autenticação e autorização por perfil)  
- Swagger UI em `/docs`

## Requisitos

- Node.js 20 ou superior  
- npm  

## Configuração

1. Instale as dependências:

```bash
npm install
```

2. Crie o arquivo `.env` (pode copiar o exemplo):

```bash
copy .env.example .env
```

3. Gere o cliente Prisma, aplique migrações e popule o banco:

```bash
npm run prisma:generate
npm run prisma:migrate
npm run prisma:seed
```

Ou em um único passo:

```bash
npm run setup
```

## Executar a API

```bash
npm run dev
```

- API: `http://localhost:3001`  
- Swagger: `http://localhost:3001/docs`  

## Credenciais de seed

- Cliente: `cliente@raizes.com` / `Senha@123`  
- Gerente: `gerente@raizes.com` / `Senha@123`  

## Endpoints principais

- `POST /auth/login`  
- `GET /unidades`  
- `GET /produtos?page=1&limit=10`  
- `POST /pedidos` (perfil CLIENTE; exige `canalPedido`)  
- `GET /pedidos?canalPedido=APP&status=AGUARDANDO_PAGAMENTO`  
- `POST /pagamentos/mock` (GERENTE ou ATENDENTE)  
- `PATCH /pedidos/:id/status` (GERENTE ou ATENDENTE)  
- `GET /fidelidade/me`  
- `GET /auditoria` (GERENTE)  

## Regras de negócio implementadas

- Pedido exige `canalPedido` (`APP` | `TOTEM` | `BALCAO` | `PICKUP` | `WEB`)  
- Validação de unidade, produto e itens  
- Bloqueio de pedido com estoque insuficiente (409)  
- Pagamento mock com aprovação e recusa  
- Atualização de status após pagamento  
- Fidelidade com pontos em pagamento aprovado  
- Logs de auditoria para criação de pedido, pagamento e alteração de status  

## Padrão de erro

```json
{
  "error": "NOME_DO_ERRO",
  "message": "Mensagem legível",
  "details": [],
  "timestamp": "2026-02-05T12:00:00Z",
  "path": "/rota"
}
```

## Testes manuais (Postman)

Importe a coleção `postman_collection.json` na raiz do projeto e defina a variável `baseUrl` como `http://localhost:3001` (valor padrão já incluso).
