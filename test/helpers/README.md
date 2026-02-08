# Test Helpers

This directory contains shared utilities and helpers for the Pixeat Backend test suite.

## Overview

The test infrastructure is organized into three layers:

1. **Unit Tests** (`test/unit/`) - Fast, isolated tests with mocked dependencies
2. **Integration Tests** (`test/integration/`) - Database tests with transaction isolation
3. **Route/E2E Tests** (`test/*/`) - Full stack tests against real services

## Files

### `test-utils.ts` (RECOMMENDED)

Streamlined test utilities for unit testing use cases with mocked dependencies.

```typescript
import { describe, test, expect, beforeEach } from "bun:test";
import { setupUseCaseTest, f } from "../../helpers/test-utils";

// Setup mocks BEFORE importing use cases
const t = setupUseCaseTest();

describe("myUseCase", () => {
  beforeEach(() => t.reset());

  test("creates entity", async () => {
    // Arrange - create test data with factories
    const restaurant = f.restaurant();
    t.mock.restaurant.findById.mockResolvedValue(restaurant);

    // Act - import and call the real use case
    const { myUseCase } = await import("../../../src/modules/.../my.use-case");
    const result = await myUseCase(t.auth.admin(), data);

    // Assert
    expect(result).toBeDefined();
    expect(t.mock.restaurant.findById.calls.length).toBeGreaterThan(0);
  });
});
```

**Key Features:**
- `setupUseCaseTest()` - Sets up all module mocks before tests run
- `f.*` - Factories for all entities (restaurant, table, reservation, menuCategory, menuItem, qrCode, order, orderItem, user, restaurantMember, auditLog, usageTracking)
- `t.auth.admin()` / `t.auth.member()` / `t.auth.noOrg()` - Pre-configured auth contexts
- `t.mock.*` - Repository mocks with call tracking (table, reservation, restaurant, user, menuCategory, menuItem, restaurantMember, qrCode, order, orderItem, auditLog, usageTrackingRepo, usageTracking, permissions, audit, clerk)
- `t.reset()` - Reset all mocks between tests

### `auth.helper.ts`

Authentication utilities for extracting data from test tokens.

```typescript
import { getTestUserId, getTestOrgId, createMockAuthContext } from "./auth.helper";

// Extract user/org IDs from test token
const userId = getTestUserId();
const orgId = getTestOrgId();

// Create mock auth context for use cases
const authContext = createMockAuthContext("user_123", "org_456", "admin");
```

### `test-client.ts`

HTTP client for testing Elysia controllers (route tests).

```typescript
import { TestClient } from "./test-client";
import { MyController } from "../../src/modules/my-module/infra/my.controller";

const client = new TestClient(MyController, { cleanupPath: "/items" });

// GET request with auth
const { status, data } = await client.get<Item>("/items/123");

// POST request without auth
const result = await client.post("/items", { name: "test" }, { auth: false });

// With query params
const list = await client.get<PaginatedResponse<Item>>("/items", {
  query: { page: 1, limit: 10, status: "active" }
});

// Track resources for cleanup
client.trackForCleanup(createdItem.id);

// Cleanup in afterAll
afterAll(() => client.cleanup());
```

### `db-transaction.ts`

Database transaction utilities for isolated integration tests.

```typescript
import {
  withTransaction,
  createTransactionManager,
  closeTestConnection,
} from "./db-transaction";

// Option 1: withTransaction wrapper (recommended)
test("creates reservation", async () => {
  await withTransaction(async (db) => {
    // All operations in this block are isolated
    const result = await db.insert(reservations).values({...}).returning();
    expect(result[0].id).toBeDefined();
    // Automatically rolled back after test
  });
});

// Option 2: Transaction manager for beforeEach/afterEach
describe("Repository Tests", () => {
  const txManager = createTransactionManager();

  beforeEach(async () => {
    await txManager.begin();
  });

  afterEach(async () => {
    await txManager.rollback();
  });

  test("my test", async () => {
    const db = txManager.getDb();
    // Use db for operations
  });
});

// Cleanup after all tests
afterAll(async () => {
  await closeTestConnection();
});
```

### `token-validator.test.ts`

Validation test suite for the test environment.

Run this before other tests to ensure the test token is valid:

```bash
bun test test/helpers/token-validator.test.ts
```

This validates:
- `CLERK_TEST_TOKEN` is set and valid
- Token contains user ID and org ID
- User exists in database
- Restaurant exists in database

## Test Patterns

### Unit Test Pattern (Recommended)

```typescript
import { describe, test, expect, beforeEach } from "bun:test";
import { setupUseCaseTest, f } from "../../helpers/test-utils";

// Setup mocks BEFORE importing use cases
const t = setupUseCaseTest();

describe("createTableUseCase", () => {
  beforeEach(() => t.reset());

  test("creates table successfully", async () => {
    // Arrange
    const restaurant = f.restaurant();
    const tableData = { number: 1, capacity: 4 };
    const createdTable = f.table({ ...tableData, restaurantId: restaurant.id });

    t.mock.restaurant.getActive.mockResolvedValue(restaurant);
    t.mock.table.findByRestaurantAndNumber.mockResolvedValue(null);
    t.mock.table.create.mockResolvedValue(createdTable);

    // Act
    const { createTableUseCase } = await import(
      "../../../src/modules/tables/application/create-table.use-case"
    );
    const result = await createTableUseCase(t.auth.admin(), tableData);

    // Assert
    expect(result.number).toBe(1);
    expect(result.capacity).toBe(4);
  });

  test("throws when table number already exists", async () => {
    const restaurant = f.restaurant();
    const existingTable = f.table({ number: 5, restaurantId: restaurant.id });

    t.mock.restaurant.getActive.mockResolvedValue(restaurant);
    t.mock.table.findByRestaurantAndNumber.mockResolvedValue(existingTable);

    const { createTableUseCase } = await import(
      "../../../src/modules/tables/application/create-table.use-case"
    );

    await expect(
      createTableUseCase(t.auth.admin(), { number: 5, capacity: 4 })
    ).rejects.toThrow(/already exists/i);
  });
});
```

### Integration Test Pattern

```typescript
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { createTransactionManager } from "../../helpers/db-transaction";

describe("MyRepository - Integration Tests", () => {
  const txManager = createTransactionManager();

  beforeEach(async () => {
    await txManager.begin();
  });

  afterEach(async () => {
    await txManager.rollback();
  });

  test("persists and retrieves entity", async () => {
    const db = txManager.getDb();
    
    // Create
    const created = await db.insert(myTable).values({...}).returning();
    
    // Query
    const found = await db.select().from(myTable).where(eq(myTable.id, created[0].id));
    
    expect(found[0]).toEqual(created[0]);
    // Rolled back after test - no cleanup needed
  });
});
```

### Route/E2E Test Pattern

```typescript
import { afterAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import { TestClient } from "../helpers/test-client";
import { MyController } from "../../src/modules/my-module/infra/my.controller";

setDefaultTimeout(30000);

describe("My Routes - E2E Tests", () => {
  const client = new TestClient(MyController, { cleanupPath: "/items" });

  afterAll(() => client.cleanup());

  test("creates and retrieves item", async () => {
    // Create
    const { status, data } = await client.post<Item>("/items", {
      name: "Test Item",
    });
    
    expect(status).toBe(200);
    client.trackForCleanup(data.id);
    
    // Retrieve
    const { data: retrieved } = await client.get<Item>(`/items/${data.id}`);
    expect(retrieved.name).toBe("Test Item");
  });

  test("returns 401 without auth", async () => {
    const { status } = await client.get("/items", { auth: false });
    expect(status).toBe(401);
  });
});
```

## Test Scripts

```bash
# Run all tests concurrently
bun run test

# Run only unit tests (fastest)
bun run test:unit

# Run integration tests (with DB)
bun run test:integration

# Run E2E/route tests
bun run test:e2e
bun run test:routes

# Run webhook tests (slowest)
bun run test:webhooks

# Validate test environment first, then run all
bun run test:all

# Fast mode: bail on first failure
bun run test:fast

# Run with coverage
bun run test:coverage

# CI mode: validate + bail on failure
bun run test:ci
```

## Directory Structure

```
test/
├── unit/                    # Mocked, fast tests (use test-utils.ts)
│   ├── tables/
│   ├── reservations/
│   ├── menu-categories/
│   ├── menu-items/
│   ├── qr-codes/
│   ├── orders/
│   ├── users/
│   ├── restaurant-members/
│   ├── restaurants/
│   ├── audit-logs/
│   └── usage-tracking/
├── integration/             # DB tests with transactions
│   └── reservations/
├── helpers/                 # Shared utilities
│   ├── test-utils.ts        # V2 streamlined utilities (RECOMMENDED)
│   ├── auth.helper.ts       # Auth token helpers
│   ├── db-transaction.ts    # Database transaction isolation
│   ├── test-client.ts       # HTTP client for route tests
│   ├── token-validator.test.ts
│   └── README.md
├── setup/                   # Test configuration
│   └── bun-preload.ts
└── [module]/               # Route/E2E tests
    ├── *.routes.test.ts
    └── *.webhooks.test.ts
```

## Best Practices

### 1. Test Independence

- Unit tests: Use mocks, never hit real services
- Integration tests: Use transaction rollback
- E2E tests: Track and cleanup created resources

### 2. Performance

- Run unit tests first (fastest feedback)
- Use `--concurrent` for parallel execution
- Set appropriate timeouts per test type

### 3. Reliability

- Don't depend on external state
- Use factories for test data
- Handle async operations properly
- Clean up after tests

### 4. Naming Conventions

```typescript
// ❌ Bad
test("test1", async () => {});

// ✅ Good
test("throws ValidationError when party size exceeds table capacity", async () => {});
```

### 5. Arrange-Act-Assert Pattern

```typescript
test("creates reservation with confirmation code", async () => {
  // Arrange
  const restaurant = f.restaurant();
  const input = { restaurantId: restaurant.id, ... };
  
  // Act
  const result = await createReservationUseCase(input);
  
  // Assert
  expect(result.confirmationCode).toBeDefined();
  expect(result.confirmationCode.length).toBe(8);
});
```

## Environment Variables

```bash
# Required for integration/E2E tests
DATABASE_URL=postgresql://...

# Required for E2E tests
CLERK_TEST_TOKEN=eyJ...
CLERK_SECRET_KEY=sk_test_...

# Optional
DEBUG_SQL=true           # Log SQL queries
SUPPRESS_TEST_LOGS=true  # Quiet mode
```

## Troubleshooting

### Tests are slow

1. Check if you're hitting real database in unit tests
2. Use `--concurrent` flag
3. Consider moving tests to unit layer with mocks

### Database state leaking between tests

1. Use `createTransactionManager()` with `begin()`/`rollback()`
2. Or use `withTransaction()` wrapper
3. Ensure `afterEach` always runs (use try/finally if needed)

### Token validation fails

1. Ensure `CLERK_TEST_TOKEN` is set in `.env`
2. Check token hasn't expired
3. Verify user/org exist in database
4. Run `bun run test:validate` for diagnostics

### Mock not being used

1. Ensure `setupUseCaseTest()` is called BEFORE importing use cases
2. Use dynamic imports inside tests: `const { myUseCase } = await import(...)`
3. Call `t.reset()` in `beforeEach` to clear mock state
