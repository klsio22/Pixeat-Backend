# Testes de Integração - Controllers

Esta pasta contém os testes de integração dos endpoints (controllers) do projeto Pixeat Backend.

## 📋 Objetivo

Os testes de integração validam o comportamento completo dos endpoints, incluindo:
- ✅ Autenticação e autorização
- ✅ Validação de entrada
- ✅ Regras de negócio
- ✅ Persistência no banco de dados real
- ✅ Respostas HTTP corretas

## 🔧 Configuração

### Variável de Ambiente Necessária

Os testes requerem um **JWT token real** de um usuário com restaurante ativo. Configure a variável de ambiente no arquivo `.env`:

```bash
CLERK_TEST_TOKEN="eyJ..."
```

⚠️ **Importante**: O token deve ser de um usuário real do Clerk que tenha um restaurante (organização) ativo.

## 🏃 Como Executar

### Rodar todos os testes de integração:
```bash
bun run test:integration
```

### Rodar um controller específico:
```bash
bun test test/integration/controllers/table.controller.test.ts --timeout 30000
```

### Rodar com logs detalhados:
```bash
bun test test/integration/controllers/table.controller.test.ts --timeout 30000 2>&1
```

## 📁 Estrutura

```
test/integration/
├── controllers/           # Testes dos endpoints
│   └── table.controller.test.ts
└── helpers/              # Utilitários para testes
    └── test-request.helper.ts
```

## ✍️ Padrões dos Testes

### 1. Estrutura de um Teste

```typescript
import { afterEach, describe, expect, test } from "bun:test";
import { Elysia } from "elysia";
import { errorHandler } from "@/modules/shared/infra/error-handler.middleware";
import { TableController } from "@/modules/tables/infra/table.controller";
import { TableRepository } from "@/modules/tables/infra/table.repository";

// Configuração da aplicação
const app = new Elysia().use(errorHandler).use(TableController);

// JWT token do usuário de teste
const authToken = process.env.CLERK_TEST_TOKEN || "";

// IDs criados durante os testes (para cleanup)
const createdIds: string[] = [];

// Cleanup após cada teste
afterEach(async () => {
  for (const id of createdIds) {
    await Repository.delete(id);
  }
  createdIds.length = 0;
});

describe("ControllerName - Integration Tests", () => {
  test("deve fazer algo", async () => {
    // Arrange
    const data = { ... };
    
    // Act
    const response = await app.handle(
      createAuthRequest("/endpoint", "POST", data)
    );
    
    // Assert
    expect(response.status).toBe(200);
    const result = await response.json();
    expect(result).toHaveProperty("id");
    
    // Salva ID para cleanup
    createdIds.push(result.id);
  });
});
```

### 2. Helper de Requisições

Use o helper `createAuthRequest` para criar requests autenticadas:

```typescript
import { createAuthRequest } from "../../helpers/test-request.helper";

// GET request
const response = await app.handle(
  createAuthRequest("/tables", "GET")
);

// POST request com body
const response = await app.handle(
  createAuthRequest("/tables", "POST", { number: 1, capacity: 4 })
);

// PATCH request
const response = await app.handle(
  createAuthRequest("/tables/123", "PATCH", { capacity: 6 })
);
```

### 3. Cleanup Obrigatório

**CRÍTICO**: Todos os dados criados durante os testes **DEVEM** ser deletados ao final:

```typescript
const createdIds: string[] = [];

afterEach(async () => {
  for (const id of createdIds) {
    try {
      await Repository.delete(id);
    } catch (error) {
      console.warn(`Falha ao deletar recurso ${id}:`, error);
    }
  }
  createdIds.length = 0;
});

test("...", async () => {
  const result = await createSomething();
  createdIds.push(result.id); // ✅ Salva para cleanup
  
  // ... testes
});
```

### 4. Testes Independentes

- ✅ Cada teste deve ser independente
- ✅ Não dependa da ordem de execução
- ✅ Use números aleatórios para evitar conflitos
- ✅ Sempre limpe dados criados

```typescript
// ✅ BOM - Usa números aleatórios
function generateTableNumber(): number {
  return Math.floor(Math.random() * 30000) + 1;
}

test("...", async () => {
  const data = { number: generateTableNumber(), capacity: 4 };
  // ...
});

// ❌ RUIM - Números fixos podem colidir
test("...", async () => {
  const data = { number: 1, capacity: 4 };
  // ...
});
```

### 5. Testes de Validação

Valide erros esperados:

```typescript
test("deve rejeitar criação com número inválido", async () => {
  const response = await app.handle(
    createAuthRequest("/tables", "POST", { number: 0, capacity: 4 })
  );
  
  expect(response.status).toBe(400);
});

test("deve rejeitar sem autenticação", async () => {
  const response = await app.handle(
    new Request("http://localhost/tables", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ number: 1, capacity: 4 }),
    })
  );
  
  expect(response.status).toBe(401);
});
```

### 6. Organize por Funcionalidade

```typescript
describe("ControllerName - Integration Tests", () => {
  describe("POST /endpoint - Create", () => {
    test("deve criar com sucesso", ...);
    test("deve rejeitar dados inválidos", ...);
    test("deve rejeitar sem autenticação", ...);
  });
  
  describe("GET /endpoint - List", () => {
    test("deve listar com paginação", ...);
    test("deve filtrar corretamente", ...);
  });
  
  describe("PATCH /endpoint/:id - Update", () => {
    test("deve atualizar campos", ...);
    test("deve retornar 404 para inexistente", ...);
  });
  
  describe("DELETE /endpoint/:id - Delete", () => {
    test("deve deletar com sucesso", ...);
    test("deve retornar 404 para inexistente", ...);
  });
});
```

## 📊 Cobertura dos Testes

Os testes de integração devem cobrir:

- ✅ **CRUD completo**: Create, Read (List + Get), Update, Delete
- ✅ **Validações**: Campos obrigatórios, formatos, limites
- ✅ **Autenticação**: Endpoints protegidos retornam 401
- ✅ **Autorização**: Verificar permissões (admin vs member)
- ✅ **Regras de negócio**: Duplicações, conflitos, dependências
- ✅ **Paginação**: Limit, offset, ordenação
- ✅ **Filtros**: Status, zona, datas, etc.
- ✅ **Erros HTTP**: 400, 401, 403, 404, 409, 500

## 🐛 Troubleshooting

### Erro: "CLERK_TEST_TOKEN não encontrado"
- Configure a variável no arquivo `.env`
- Certifique-se de que o token é válido e não expirou

### Erro: "value is out of range for type smallint"
- Use números menores que 32767 para campos `number`
- Use a função `generateTableNumber()` para números aleatórios válidos

### Erro: "already exists"
- Use números aleatórios em vez de valores fixos
- Verifique se o cleanup está funcionando corretamente

### Testes lentos
- É normal que testes de integração sejam mais lentos (1-5s por teste)
- Usam banco de dados real e autenticação real
- Total esperado: ~80s para 27 testes

### Cleanup não funciona
- Verifique se o ID está sendo adicionado ao array `createdIds`
- Confirme que o método `delete()` do repository retorna boolean
- Adicione logs no `afterEach` para debug

## 📝 Exemplo Completo: Table Controller

Ver arquivo: `test/integration/controllers/table.controller.test.ts`

Este teste implementa:
- ✅ 27 testes cobrindo CRUD completo
- ✅ Validações de entrada (número, capacidade, status)
- ✅ Paginação e filtros (status, zona)
- ✅ Autenticação e autorização
- ✅ Cleanup automático de dados
- ✅ Testes independentes com números aleatórios

## 🎯 Próximos Passos

Para adicionar testes de um novo controller:

1. Crie arquivo em `test/integration/controllers/{controller}.controller.test.ts`
2. Copie estrutura básica do `table.controller.test.ts`
3. Adapte para o controller específico
4. Implemente testes para CRUD completo
5. Adicione validações e regras de negócio
6. Execute e verifique que todos passam
7. Commit com mensagem descritiva

## 📚 Referências

- [Bun Test Runner](https://bun.sh/docs/cli/test)
- [Elysia Testing](https://elysiajs.com/patterns/testing.html)
- [Clerk JWT Tokens](https://clerk.com/docs/backend-requests/making/jwt-tokens)
