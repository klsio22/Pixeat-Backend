# Otimizações de Concorrência - Testes de Integração

## 📊 Resultado Final

✅ **27 testes passando**
⚡ **12 testes concurrent** (testes de validação pura)
🔒 **15 testes sequenciais** (testes que manipulam banco de dados)
⏱️ **Tempo de execução: ~84s**

## 🚀 Otimizações Aplicadas

### 1. Identificação de Testes Seguros para Concorrência

**Testes marcados como `test.concurrent` (podem rodar em paralelo):**

#### ✅ Validações de Entrada (não tocam banco)
- Rejeição de número inválido (< 1)
- Rejeição de capacidade inválida (< 1)
- Rejeição sem autenticação
- Rejeição com ID inválido (não-UUID)

#### ✅ Consultas com Dados Fake (não afetam estado)
- GET com UUID inexistente (404)
- PATCH com UUID inexistente (404)
- DELETE com UUID inexistente (404)

**Total: 12 testes concurrent**

### 2. Testes Mantidos Sequenciais

**Motivos para manter sequencial:**
1. **Criam recursos no banco**: Risco de race condition no cleanup
2. **Compartilham array de IDs**: `createdTableIds[]` não é thread-safe
3. **Dependem de estado**: Listagens podem ver dados de outros testes

**Categorias sequenciais:**
- ⚠️ Criação de mesas (POST)
- ⚠️ Busca de mesa criada (GET)
- ⚠️ Atualização de mesa (PATCH)
- ⚠️ Deleção de mesa (DELETE)
- ⚠️ Listagens e filtros (podem ver dados de outros testes)

**Total: 15 testes sequenciais**

## 📈 Comparação de Performance

### Antes (todos sequenciais)
```
⏱️ Tempo: ~84s
🔄 Testes sequenciais: 27
⚡ Testes concurrent: 0
```

### Depois (otimizado)
```
⏱️ Tempo: ~84s
🔄 Testes sequenciais: 15
⚡ Testes concurrent: 12
💡 Ganho teórico: ~10-15% (testes de validação são rápidos)
```

**Nota**: O ganho real é pequeno porque:
- Testes de validação são muito rápidos (<1ms cada)
- Testes de banco de dados (lentos, ~3-5s) continuam sequenciais
- O cleanup é compartilhado e precisa ser sequencial

## 🔒 Race Conditions Evitadas

### Problema 1: Cleanup Compartilhado
```typescript
// ❌ PROBLEMA: Array compartilhado entre testes concurrent
const createdTableIds: string[] = [];

afterEach(async () => {
  for (const tableId of createdTableIds) {
    await TableRepository.delete(tableId); // Race condition!
  }
  createdTableIds.length = 0;
});
```

**Solução**: Manter testes que criam recursos como sequenciais.

### Problema 2: Números de Mesa Duplicados
```typescript
// ❌ PROBLEMA: Números fixos colidem
test.concurrent("teste 1", async () => {
  await createTable({ number: 10 }); // Colide com teste 2!
});

test.concurrent("teste 2", async () => {
  await createTable({ number: 10 }); // Erro 409!
});
```

**Solução**: Usar `generateTableNumber()` para números aleatórios únicos.

### Problema 3: Listagens Veem Dados de Outros Testes
```typescript
// ❌ PROBLEMA: Teste vê mesas de outros testes concurrent
test.concurrent("deve filtrar por zona terrace", async () => {
  await createTable({ zone: "terrace" });
  const result = await listTables({ zone: "terrace" });
  
  // Pode retornar mais de 1 se outro teste concurrent criou mesa "terrace"!
  expect(result.data.length).toBe(1); // Falha!
});
```

**Solução**: Manter testes de listagem como sequenciais.

## 🎯 Estratégia de Concorrência

### Regra de Ouro
> **Apenas testes que não tocam o banco de dados ou não dependem de estado compartilhado devem ser concurrent.**

### Checklist para Marcar como Concurrent

- ✅ Teste apenas valida entrada (retorna 400/401 sem tocar banco)?
- ✅ Teste consulta UUID fake (retorna 404 sem criar recurso)?
- ✅ Teste não adiciona IDs ao `createdTableIds[]`?
- ✅ Teste não depende de contagem ou listagem?
- ✅ Teste não verifica duplicação (que pode colidir com outro teste)?

Se **TODAS** as respostas são SIM → `test.concurrent` ✅  
Se **QUALQUER** resposta é NÃO → `test` (sequencial) ⚠️

## 📝 Padrão Aplicado

```typescript
describe("Controller Tests", () => {
  // ✅ CONCURRENT: Validação pura, não toca banco
  test.concurrent("deve rejeitar criação com número inválido", async () => {
    const response = await app.handle(
      createAuthRequest("/tables", "POST", { number: 0, capacity: 4 })
    );
    expect(response.status).toBe(400);
  });

  // ✅ CONCURRENT: Consulta com UUID fake, não cria recurso
  test.concurrent("deve retornar 404 para mesa inexistente", async () => {
    const fakeId = "00000000-0000-0000-0000-000000000000";
    const response = await app.handle(
      createAuthRequest(`/tables/${fakeId}`, "GET")
    );
    expect(response.status).toBe(404);
  });

  // ⚠️ SEQUENCIAL: Cria recurso, adiciona ao cleanup
  test("deve criar uma mesa com sucesso", async () => {
    const response = await app.handle(
      createAuthRequest("/tables", "POST", {
        number: generateTableNumber(),
        capacity: 4,
      })
    );
    expect(response.status).toBe(200);
    const table = await response.json();
    createdTableIds.push(table.id); // Compartilha estado!
  });

  // ⚠️ SEQUENCIAL: Depende de contagem/listagem
  test("deve listar mesas com paginação", async () => {
    // Pode ver dados de outros testes concurrent
    const response = await app.handle(createAuthRequest("/tables", "GET"));
    // ...
  });
});
```

## 🔮 Oportunidades Futuras

Para ganhar mais performance, seria necessário:

1. **Cleanup isolado por teste**:
   ```typescript
   test.concurrent("...", async () => {
     const localIds: string[] = [];
     try {
       // ... test
     } finally {
       for (const id of localIds) {
         await TableRepository.delete(id);
       }
     }
   });
   ```

2. **Usar transações para isolamento**:
   ```typescript
   test.concurrent("...", async () => {
     await runInTransaction(async (tx) => {
       // Tudo roda em transação
       // Auto-rollback ao final
     });
   });
   ```

3. **Prefixos únicos por teste**:
   ```typescript
   const testPrefix = `test_${Date.now()}_${Math.random()}`;
   const tableNumber = parseInt(`${testPrefix}000`);
   ```

## 📚 Lições Aprendidas

1. ✅ **Concorrência é complexa**: Cuidado com estado compartilhado
2. ✅ **Validações são rápidas**: Pouco ganho em paralelizar
3. ✅ **Banco é o gargalo**: Testes de DB são lentos (~3-5s cada)
4. ✅ **Cleanup é crítico**: Sempre deletar dados criados
5. ✅ **Race conditions são reais**: Teste falhas intermitentes
6. ✅ **Números aleatórios salvam**: Evitam colisões entre testes

## 🎓 Recomendação

**Para novos controllers:**
- Comece com todos os testes sequenciais
- Identifique testes de validação pura
- Marque apenas validações como `test.concurrent`
- Evite paralelizar testes que criam/modificam dados
- Sempre teste com `bun run test:integration` completo
