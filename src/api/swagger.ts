export const openApiDocument = {
  openapi: "3.0.3",
  info: {
    title: "Raízes do Nordeste — API REST",
    version: "1.0.0",
    description: [
      "API REST do cenário **Raízes do Nordeste**, desenvolvida como **projeto de avaliação** da disciplina de **Back-End** (Centro Universitário Internacional — UNINTER).",
      "",
      "**Autor:** GABRIEL MATHEUS RODRIGUES VIEIRA · **RU:** 4379832",
      "",
      "### Escopo",
      "- Autenticação **JWT** com perfis (cliente, gerente, etc.)",
      "- **Catálogo** (unidades e produtos), **pedidos** com validação de estoque e canal",
      "- **Pagamento mock**, **fidelidade** e **auditoria**",
      "",
      "Use **Authorize** e informe o token retornado em `POST /auth/login` para testar os endpoints protegidos."
    ].join("\n"),
    contact: {
      name: "Gabriel Matheus Rodrigues Vieira",
      url: "https://www.uninter.com"
    },
    license: {
      name: "Uso acadêmico — UNINTER",
      url: "https://www.uninter.com"
    }
  },
  servers: [{ url: "http://localhost:3001", description: "Ambiente local (porta do .env)" }],
  tags: [
    { name: "Sistema" },
    { name: "Auth" },
    { name: "Catálogo" },
    { name: "Pedidos" },
    { name: "Pagamentos" },
    { name: "Fidelidade" },
    { name: "Auditoria" }
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: "http",
        scheme: "bearer",
        bearerFormat: "JWT"
      }
    }
  },
  paths: {
    "/health": {
      get: {
        tags: ["Sistema"],
        summary: "Verificar saúde da API",
        responses: {
          "200": { description: "Serviço ativo" }
        }
      }
    },
    "/unidades": {
      get: {
        tags: ["Catálogo"],
        summary: "Listar unidades",
        security: [{ bearerAuth: [] }],
        responses: {
          "200": { description: "Lista de unidades" },
          "401": { description: "Não autenticado" }
        }
      }
    },
    "/produtos": {
      get: {
        tags: ["Catálogo"],
        summary: "Listar produtos (paginado)",
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: "page", in: "query", schema: { type: "integer", default: 1 } },
          { name: "limit", in: "query", schema: { type: "integer", default: 10 } }
        ],
        responses: {
          "200": { description: "Página de produtos" }
        }
      }
    },
    "/auth/login": {
      post: {
        tags: ["Auth"],
        summary: "Autenticar usuário",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              example: { email: "cliente@raizes.com", senha: "Senha@123" }
            }
          }
        },
        responses: {
          "200": { description: "Login efetuado" },
          "401": { description: "Credenciais inválidas" }
        }
      }
    },
    "/pedidos": {
      post: {
        tags: ["Pedidos"],
        summary: "Criar pedido",
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              example: {
                unidadeId: 1,
                canalPedido: "APP",
                itens: [{ produtoId: 1, quantidade: 2 }],
                formaPagamento: "MOCK"
              }
            }
          }
        },
        responses: {
          "201": { description: "Pedido criado" },
          "409": { description: "Estoque insuficiente" },
          "422": { description: "Erro de validação" }
        }
      },
      get: {
        tags: ["Pedidos"],
        summary: "Listar pedidos com filtros",
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: "canalPedido", in: "query", schema: { type: "string" } },
          { name: "status", in: "query", schema: { type: "string" } }
        ],
        responses: {
          "200": { description: "Pedidos listados" }
        }
      }
    },
    "/pagamentos/mock": {
      post: {
        tags: ["Pagamentos"],
        summary: "Simular pagamento (mock)",
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              example: { pedidoId: 1, aprovado: false }
            }
          }
        },
        responses: {
          "201": { description: "Pagamento registrado" },
          "409": { description: "Status inválido para pagamento" }
        }
      }
    },
    "/pedidos/{id}/status": {
      patch: {
        tags: ["Pedidos"],
        summary: "Atualizar status do pedido",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": { example: { status: "EM_PREPARO" } }
          }
        },
        responses: {
          "200": { description: "Status atualizado" },
          "404": { description: "Pedido não encontrado" }
        }
      }
    },
    "/fidelidade/me": {
      get: {
        tags: ["Fidelidade"],
        summary: "Consultar saldo de fidelidade",
        security: [{ bearerAuth: [] }],
        responses: {
          "200": { description: "Saldo retornado" },
          "403": { description: "Perfil não autorizado" }
        }
      }
    },
    "/auditoria": {
      get: {
        tags: ["Auditoria"],
        summary: "Listar logs de auditoria (gerente)",
        security: [{ bearerAuth: [] }],
        responses: {
          "200": { description: "Lista de eventos" },
          "403": { description: "Apenas GERENTE" }
        }
      }
    }
  }
};
