---
name: Verification Testing
description: Guidelines and patterns for testing the Pixeat Backend using bun:test, covering Unit, Integration, and E2E strategies.
---

# Verification Testing

This skill outlines the testing strategy, principles, and patterns for the Pixeat Backend project. We use `bun:test` as our primary test runner.

## Test Pyramid Strategy

We follow a strict test pyramid to ensure a balanced and efficient testing suite:

| Type | Allocation | Characteristics | Speed Target |
| :--- | :--- | :--- | :--- |
| **Unit** | **60%** | Fully mocked dependencies using `mock.module`. Tests business logic in isolation. | < 100ms |
| **Integration** | **30%** | Real database interactions using `runInTestTransaction`. Mocked external services. | 1-5s |
| **E2E** | **10%** | Full stack tests with real database and services (except 3rd party APIs if possible). | > 30s |

## Core Testing Principles

1.  **Fast**: Unit tests must run in under 100ms.
2.  **Isolated**: No shared state between tests. Each test must be independent.
3.  **Zero Persistence**:
    *   **Unit**: No DB access.
    *   **Integration**: Automatic rollback via `runInTestTransaction`. (Critical)
    *   **E2E**: Mandatory manual cleanup using `.delete()` at the end of each test. (Critical)
4.  **Factories**: Use factory functions (`f.restaurant()`, `f.table()`, etc.) for test data generation.
5.  **Maintainable**: Use shared helpers and avoid code duplication.
6.  **Simple**: Tests should be easy to read and understand at a glance.

## Technology Stack

*   **Runner**: `bun:test`
*   **Mocking**: Native `bun:test` mocking (`mock.module`)
*   **Assertions**: `expect` from `bun:test`
*   **Database**: `drizzle-orm` with `runInTestTransaction` helper

## Directory Structure

```
test/
├── unit/                    # Fast, isolated tests with mocks
│   ├── {module}/
│   │   └── {module}.use-cases.test.ts
├── integration/             # Database integration tests
│   ├── repositories/
│   │   └── {module}.repository.test.ts
│   └── seeders/
├── e2e/                     # End-to-end tests
│   └── {module}/
│       └── {module}.routes.test.ts
└── helpers/                 # Shared utilities (test-utils.ts, factories)
```

## 1. Unit Tests (60%)

**Purpose**: Test business logic and use cases in isolation.
**Location**: `test/unit/{module}/{module}.use-cases.test.ts`

### Pattern

Use `setupUseCaseTest()` to mock dependencies before importing the use case.

```typescript
import { describe, test, expect, beforeEach } from "bun:test";
import { setupUseCaseTest, f } from "../../helpers/test-utils";

// 1. Setup mocks
const t = setupUseCaseTest();

describe("createTableUseCase", () => {
  beforeEach(() => t.reset()); // Reset mocks between tests

  test("creates table successfully", async () => {
    // 2. Prepare data
    const restaurant = f.restaurant();
    const tableData = { number: 1, capacity: 4 };
    const createdTable = f.table({ ...tableData, restaurantId: restaurant.id });

    // 3. Mock return values
    t.mock.restaurant.getActive.mockResolvedValue(restaurant);
    t.mock.table.findByRestaurantAndNumber.mockResolvedValue(null);
    t.mock.table.create.mockResolvedValue(createdTable);

    // 4. Import REAL use case (uses mocked modules)
    const { createTableUseCase } = await import(
      "../../../src/modules/tables/application/create-table.use-case"
    );

    // 5. Execute
    const result = await createTableUseCase(t.auth.admin(), tableData);

    // 6. Assert
    expect(result.number).toBe(tableData.number);
    expect(t.mock.table.create.calls.length).toBeGreaterThan(0);
  });
});
```

## 2. Integration Tests (30%)

**Purpose**: Test database operations and repository implementations.
**Location**: `test/integration/repositories/{module}.repository.test.ts`

### Pattern

**CRITICAL**: MUST use `runInTestTransaction()` to ensure automatic rollback.

```typescript
import { describe, expect, test } from "bun:test";
import { runInTestTransaction } from "../../helpers/db-transaction";
import { TableRepository } from "../../../src/modules/tables/infra/table.repository";
import { tables } from "../../../src/db/schemas";

describe("TableRepository Integration", () => {
  test("creates and retrieves table", async () => {
    await runInTestTransaction(async (txDb) => {
      // 1. Create test data within transaction
      const restaurant = await createTestRestaurant(txDb);

      // 2. Execute Repository method
      const table = await TableRepository.create({
        restaurantId: restaurant.id,
        number: 1,
        capacity: 4
      });

      // 3. Assert
      expect(table).toBeDefined();
      expect(table.number).toBe(1);

      // 4. Auto-rollback happens here. No cleanup needed.
    });
  });
});
```

## 3. E2E Tests (10%)

**Purpose**: Test full user flows, including HTTP layer and real database.
**Location**: `test/e2e/{module}/{module}.routes.test.ts` (or simply `test/e2e/`)

### Pattern

**CRITICAL**: MUST manually clean up data using `.delete()` or similar mechanism at the end of the test. E2E tests run on the real database without automatic transaction rollback.

```typescript
import { describe, expect, test } from "bun:test";
import { Elysia } from "elysia";
// ... imports

describe("Entity Routes E2E", () => {
  const app = new Elysia().use(errorHandler).use(EntityController);
  const token = process.env.CLERK_TEST_TOKEN || "";

  test("POST /entities - creates entity", async () => {
    // 1. Request
    const response = await app.handle(
      new Request("http://localhost/entities", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ name: "E2E Entity" })
      })
    );

    // 2. Assert
    expect(response.status).toBe(200);
    const entity = await response.json();
    expect(entity.name).toBe("E2E Entity");

    // 3. CLEANUP (Required!)
    await EntityRepository.delete(entity.id);
  });
});
```

## Anti-Patterns (DO NOT USE)

*   `TestDataTracker` or `TestFactory` (Deprecated).
*   Shared state between tests (e.g., global variables for test data).
*   Manual cleanup in Integration tests (use `runInTestTransaction`).
*   Missing cleanup in E2E tests.
*   Re-implementing logic in tests (test the *actual* code).
