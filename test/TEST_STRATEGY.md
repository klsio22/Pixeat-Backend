# Pixeat Backend Test Strategy

## Executive Summary

This document outlines a comprehensive test optimization strategy for the Pixeat Backend, leveraging Bun's native testing features for improved performance, isolation, and reliability.

## Current State Analysis

### Migration Complete ✅

The test suite has been successfully migrated to the V2 pattern with:

**Unit Tests:**
- **231 unit tests** across 11 modules
- **100% pass rate** with ~243ms total execution time
- All tests use real use cases with mocked dependencies via Bun's `mock.module()`
- No database connection required for unit tests
- Comprehensive coverage of all modules

**Integration Tests:**
- **6 repository test suites** with comprehensive CRUD coverage
- Transaction-based isolation (automatic rollback after each test)
- Real database queries via Drizzle ORM
- Tests for constraints, indexes, cascade deletes, and edge cases

### Test Coverage by Module

| Module | Tests | Use Cases Covered |
|--------|-------|-------------------|
| Tables | 29 | create, update, delete, list, getById, findAvailable, checkCapacity, validateOwnership |
| Reservations | 34 | createPublic, createStaff, cancel, get, getPublic, list, update, delete, checkAvailability, validateOwnership |
| QR Codes | 20 | create, get, list, update, delete, scan |
| Orders | 18 | create, get, list, update (with status timestamps) |
| Menu Categories | 17 | create, get, list, update, delete, validateOwnership |
| Menu Items | 31 | create, get, list, update, delete, validateForOrder |
| Restaurant Members | 20 | list, listPaginated, listByRole, get, updatePermissions, invite, delete |
| Restaurants | 18 | getByClerkOrgId, update, createFromClerk, deleteFromClerk |
| Users | 11 | getActive, getByEmail, updateProfile |
| Audit Logs | 14 | get, list (with filters) |
| Usage Tracking | 19 | checkQuota, getCurrentUsage, getHistoricalUsage |

### Current Good Practices

- `setupUseCaseTest()` provides streamlined mock setup for unit tests
- Factory functions (`f.*`) generate realistic test data with Faker
- `createMock()` helper for promise-returning mock functions with call tracking
- `createTransactionManager()` for integration test isolation
- Database seeders (`integration-seeders.ts`) for consistent test data
- Clear separation between unit and integration test patterns

## Test Pyramid Strategy

```
                    ╱╲
                   ╱  ╲
                  ╱ E2E╲         (~10% of tests)
                 ╱──────╲        - Real Clerk + DB
                ╱        ╲       - Slowest (30s+)
               ╱Integration╲     (~30% of tests)
              ╱────────────╲     - Real DB, mocked services
             ╱              ╲    - Medium speed (1-5s)
            ╱   Unit Tests   ╲   (~60% of tests)
           ╱──────────────────╲  - All mocked
          ╱                    ╲ - Fast (<100ms)
         ╱______________________╲
```

## Directory Structure

```
test/
├── unit/                    # Fast, isolated tests with mocks (V2 pattern) ✅
│   ├── audit-logs/
│   │   └── audit-log.use-cases.test.ts
│   ├── menu-categories/
│   │   └── menu-category.use-cases.test.ts
│   ├── menu-items/
│   │   └── menu-item.use-cases.test.ts
│   ├── orders/
│   │   └── order.use-cases.test.ts
│   ├── qr-codes/
│   │   └── qr-code.use-cases.test.ts
│   ├── reservations/
│   │   └── reservation.use-cases.test.ts
│   ├── restaurant-members/
│   │   └── restaurant-member.use-cases.test.ts
│   ├── restaurants/
│   │   └── restaurant.use-cases.test.ts
│   ├── tables/
│   │   └── table.use-cases.test.ts
│   ├── usage-tracking/
│   │   └── usage-tracking.use-cases.test.ts
│   └── users/
│       └── user.use-cases.test.ts
├── integration/             # Database integration tests ✅
│   ├── README.md            # Integration test documentation
│   ├── repositories/        # Repository integration tests
│   │   ├── user.repository.test.ts
│   │   ├── restaurant.repository.test.ts
│   │   ├── table.repository.test.ts
│   │   ├── reservation.repository.test.ts
│   │   ├── menu-category.repository.test.ts
│   │   └── order.repository.test.ts
│   └── seeders/
│       └── integration-seeders.ts  # Database seeding utilities
├── helpers/                 # Shared utilities
│   ├── test-utils.ts        # V2 streamlined utilities (RECOMMENDED)
│   ├── auth.helper.ts       # Auth token helpers
│   ├── db-transaction.ts    # Transaction isolation
│   ├── test-client.ts       # HTTP client for route tests
│   ├── token-validator.test.ts
│   ├── index.ts             # Re-exports
│   └── README.md
├── setup/                   # Test configuration
│   └── bun-preload.ts       # Global setup
└── TEST_STRATEGY.md         # This file
```

## Test Types

### 1. Unit Tests (`test/unit/`) - RECOMMENDED APPROACH

**Purpose**: Test REAL use cases with mocked dependencies using Bun's `mock.module()`.

**Characteristics**:
- Tests actual production code, not re-implemented logic
- All repositories and external services mocked via module mocking
- Run in <200ms each
- Can run fully in parallel
- No database connection required
- Much less verbose than the legacy approach

**Recommended Example (Streamlined V2)**:
```typescript
import { describe, test, expect, beforeEach } from "bun:test";
import { setupUseCaseTest, f, auth } from "../../helpers/test-utils";

// Setup mocks BEFORE importing use cases
const t = setupUseCaseTest();

describe("createTableUseCase", () => {
  beforeEach(() => t.reset());

  test("creates table successfully", async () => {
    const restaurant = f.restaurant();
    const tableData = { number: 1, capacity: 4 };
    const createdTable = f.table({ ...tableData, restaurantId: restaurant.id });

    t.mock.restaurant.getActive.mockResolvedValue(restaurant);
    t.mock.table.findByRestaurantAndNumber.mockResolvedValue(null);
    t.mock.table.create.mockResolvedValue(createdTable);

    // Import REAL use case - it will use our mocked modules
    const { createTableUseCase } = await import(
      "../../../src/modules/tables/application/create-table.use-case"
    );

    const result = await createTableUseCase(t.auth.admin(), tableData);

    expect(result.number).toBe(tableData.number);
    expect(result.restaurantId).toBe(restaurant.id);
    expect(t.mock.table.create.calls.length).toBeGreaterThan(0);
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

**Key Benefits of V2 Approach**:
1. **Tests real code**: No re-implementing use case logic in tests
2. **70% less verbose**: ~320 lines vs ~680 lines for same test coverage
3. **Catches real bugs**: Tests actual production behavior
4. **Easy to write**: Simple factory functions (`f.restaurant()`, `f.table()`)
5. **Clear mock setup**: `t.mock.repository.method.mockResolvedValue(value)`

**Legacy Example (NOT RECOMMENDED)**:
```typescript
// Legacy approach re-implements use case logic in tests
// This tests mock logic, NOT production code
// Files ending with .legacy.test.ts use this approach

describe("createReservationPublicUseCase - Unit Tests", () => {
  let mockReservationRepo: MockReservationRepository;
  let mockRestaurantRepo: MockRestaurantRepository;

  beforeEach(() => {
    resetTestUUIDs();
    mockReservationRepo = createMockReservationRepository();
    mockRestaurantRepo = createMockRestaurantRepository();
  });

  test("throws error when restaurant does not exist", async () => {
    const input = {
      restaurantId: "non-existent",
      customerInfo: { name: "John", email: "john@test.com", phone: "+5511999999999" },
      partySize: 4,
      datetime: new Date(Date.now() + 86400000).toISOString(),
    };

    await expect(
      executeWithMocks(input, mockReservationRepo, mockRestaurantRepo)
    ).rejects.toThrow("Restaurant not found");
  });

  test("validates table capacity when tableId provided", async () => {
    const restaurant = createTestRestaurant();
    mockRestaurantRepo._store.add(restaurant);

    // Mock table capacity check to fail
    const mockCapacityCheck = mock(() => Promise.resolve(false));

    const input = {
      restaurantId: restaurant.id,
      tableId: "small-table",
      partySize: 10, // Too large
      // ...
    };

    await expect(execute(input)).rejects.toThrow("Table capacity is insufficient");
  });
});
```

### 2. Integration Tests (`test/integration/`)

**Purpose**: Test database operations with real queries but isolated transactions.

**Characteristics**:
- Real database connection
- Transaction isolation (rollback after each test)
- External services mocked (Clerk)
- Run in 1-5 seconds each
- Sequential within file, parallel across files

**Example**:
```typescript
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { createTransactionManager } from "../../helpers/db-transaction";

describe("ReservationRepository - Integration Tests", () => {
  const txManager = createTransactionManager();

  beforeEach(async () => {
    await txManager.begin();
    // Seed test data within transaction
  });

  afterEach(async () => {
    await txManager.rollback(); // All changes discarded
  });

  test("creates and retrieves reservation", async () => {
    const db = txManager.getDb();

    const reservation = await db.insert(reservations).values({
      restaurantId: testRestaurantId,
      partySize: 4,
      // ...
    }).returning();

    const retrieved = await db.select()
      .from(reservations)
      .where(eq(reservations.id, reservation[0].id));

    expect(retrieved[0]).toEqual(reservation[0]);
    // Transaction rolled back - no cleanup needed
  });
});
```

### 3. E2E Tests (`test/e2e/` and existing tests)

**Purpose**: Full stack tests against real services.

**Characteristics**:
- Real database
- Real Clerk API
- Webhooks (with polling/retry)
- Slowest (10-60+ seconds)
- Requires cleanup

**When to Use**:
- Critical user flows (signup, checkout)
- Webhook synchronization
- Integration with third-party APIs
- Smoke tests

## Bun Test Features

### Concurrent Execution

```bash
# Run tests in parallel (default with --concurrent)
bun test --concurrent

# Run tests sequentially (for stateful tests)
bun test  # without --concurrent
```

### Test Configuration (`bunfig.toml`)

```toml
[test]
# Preload setup script
preload = ["./test/setup/bun-preload.ts"]

# Default timeout
timeout = 30000

# Enable coverage
coverage = false

[test.coverage]
include = ["src/**/*.ts"]
exclude = ["src/**/*.d.ts", "src/db/schemas/**"]
```

### Test Scripts (`package.json`)

```json
{
  "scripts": {
    "test": "bun test --concurrent",
    "test:unit": "bun test --concurrent test/unit/",
    "test:integration": "bun test test/integration/",
    "test:e2e": "bun test --concurrent test/e2e/",
    "test:routes": "bun test --concurrent test/*/*.routes.test.ts",
    "test:webhooks": "bun test test/*/*.webhooks.test.ts",
    "test:fast": "bun test --concurrent --bail --timeout 10000 test/unit/",
    "test:ci": "bun run test:validate && bun test --concurrent --bail",
    "test:coverage": "bun test --coverage"
  }
}
```

## Mocking Strategy

### Repository Mocking

The `mock-repositories.ts` file provides factory functions:

```typescript
import {
  createMockReservationRepository,
  createMockRestaurantRepository,
  createTestReservation,
  createTestRestaurant,
  resetTestUUIDs,
} from "../../helpers/mock-repositories";

// Create with defaults
const mockRepo = createMockReservationRepository();

// Create with overrides
const mockRepo = createMockReservationRepository({
  checkAvailability: async () => false,
  findById: async (id) => id === "known" ? testData : null,
});

// Use in-memory store
mockRepo._store.add(testReservation);
const found = await mockRepo.findById(testReservation.id);

// Reset between tests
beforeEach(() => {
  resetTestUUIDs();
  mockRepo._reset();
});
```

### Module Mocking with Bun

```typescript
import { mock } from "bun:test";

// Mock entire module
mock.module("@/modules/shared/infra/audit-logger", () => ({
  logAuditEvent: mock(() => Promise.resolve()),
}));

// Mock specific function
const mockFn = mock(() => Promise.resolve({ success: true }));
```

## Database Isolation

### Transaction Wrapper

```typescript
import { withTransaction } from "../helpers/db-transaction";

test("isolated database test", async () => {
  await withTransaction(async (db) => {
    // All operations in this block are isolated
    const result = await db.insert(table).values({...}).returning();
    expect(result[0].id).toBeDefined();
    // Automatically rolled back
  });
});
```

### Transaction Manager

```typescript
import { createTransactionManager } from "../helpers/db-transaction";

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
```

## Migration Plan

### Phase 1: Infrastructure (Complete)

- [x] Create `test/helpers/test-utils.ts` (V2 streamlined utilities)
- [x] Create `test/helpers/db-transaction.ts`
- [x] Create `test/setup/bun-preload.ts`
- [x] Update `bunfig.toml`
- [x] Update `package.json` scripts
- [x] Delete legacy `test/helpers/mocks.ts`
- [x] Delete legacy `test/helpers/factories.ts`
- [x] Delete empty `test/e2e/` folder

### Phase 2: Unit Tests (Complete)

- [x] Create unit tests for table use cases (`test/unit/tables/`)
- [x] Create unit tests for reservation use cases (`test/unit/reservations/`)
- [x] Create unit tests for menu category use cases (`test/unit/menu-categories/`)
- [x] Create unit tests for QR code use cases (`test/unit/qr-codes/`)
- [x] Create unit tests for order use cases (`test/unit/orders/`)
- [x] Create unit tests for menu-item use cases (`test/unit/menu-items/`)
- [x] Create unit tests for user use cases (`test/unit/users/`)
- [x] Create unit tests for restaurant-member use cases (`test/unit/restaurant-members/`)
- [x] Create unit tests for restaurant use cases (`test/unit/restaurants/`)
- [x] Create unit tests for audit-log use cases (`test/unit/audit-logs/`)
- [x] Create unit tests for usage-tracking use cases (`test/unit/usage-tracking/`)

### Phase 3: Integration Tests (In Progress)

- [x] Create reservation repository integration tests
- [ ] Create table repository integration tests
- [ ] Create menu-item repository integration tests
- [ ] Add performance benchmarks

### Phase 4: Additional Unit Tests (Complete)

- [x] Create unit tests for restaurant use cases (Clerk-heavy) - 18 tests
- [x] Create unit tests for audit-log use cases - 14 tests
- [x] Create unit tests for usage-tracking use cases - 19 tests

## Performance Targets

| Test Type     | Target Time | Count   | Status |
|---------------|-------------|---------|--------|
| Unit          | <100ms each | 205     | ✅ ~263ms total |
| Integration   | <5s each    | ~50     | In progress |
| E2E           | <30s each   | ~20     | Existing |
| **Total**     | **<5 min**  | **~275**| On track |

## CI/CD Integration

### GitHub Actions Example

```yaml
name: Tests

on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest
    
    services:
      postgres:
        image: postgres:15
        env:
          POSTGRES_PASSWORD: test
        options: >-
          --health-cmd pg_isready
          --health-interval 10s
        ports:
          - 5432:5432

    steps:
      - uses: actions/checkout@v4
      
      - uses: oven-sh/setup-bun@v1
        with:
          bun-version: latest

      - run: bun install

      - name: Run Unit Tests
        run: bun run test:unit

      - name: Run Integration Tests
        run: bun run test:integration
        env:
          DATABASE_URL: postgres://postgres:test@localhost:5432/test

      - name: Run E2E Tests
        run: bun run test:e2e
        env:
          DATABASE_URL: ${{ secrets.DATABASE_URL }}
          CLERK_TEST_TOKEN: ${{ secrets.CLERK_TEST_TOKEN }}
          CLERK_SECRET_KEY: ${{ secrets.CLERK_SECRET_KEY }}
```

## Best Practices

### 1. Test Independence

- Each test should be independent
- Don't rely on execution order
- Clean up created resources
- Use transactions for DB isolation

### 2. Descriptive Test Names

```typescript
// ❌ Bad
test("test1", async () => {...});

// ✅ Good
test("throws ValidationError when party size exceeds table capacity", async () => {...});
```

### 3. Arrange-Act-Assert Pattern

```typescript
test("creates reservation with confirmation code", async () => {
  // Arrange
  const restaurant = createTestRestaurant();
  mockRestaurantRepo._store.add(restaurant);
  const input = { restaurantId: restaurant.id, /* ... */ };

  // Act
  const result = await createReservation(input);

  // Assert
  expect(result.confirmationCode).toMatch(/^[A-Z0-9]{8}$/);
  expect(result.status).toBe("pending");
});
```

### 4. Test Data Factories

```typescript
import { f } from "../../helpers/test-utils";

// Use factories with sensible defaults
const restaurant = f.restaurant();
const reservation = f.reservation({ partySize: 6 });
const table = f.table({ capacity: 10 });
const menuCategory = f.menuCategory({ name: "Entradas" });
```

### 5. Error Testing

```typescript
// ✅ Test specific error types/messages
test("rejects invalid email format", async () => {
  await expect(createUser({ email: "invalid" }))
    .rejects.toThrow("Invalid email format");
});

// ✅ Test error properties
test("returns 404 for non-existent resource", async () => {
  const { status, data } = await client.get(`/items/${FAKE_UUID}`);
  expect(status).toBe(404);
  expect(data.message).toContain("not found");
});
```

## Troubleshooting

### Tests are slow

1. Check if unit tests are hitting real database
2. Use `--concurrent` flag
3. Consider moving tests to unit layer
4. Check for unnecessary `setTimeout` calls

### Database state leaking

1. Use transaction isolation
2. Ensure `afterEach` always runs
3. Check for missing cleanup

### Flaky tests

1. Avoid time-dependent assertions
2. Use deterministic test data
3. Add proper wait/retry for async operations
4. Check for race conditions

### Mock not being applied

1. Ensure mocks are set up before imports
2. Use `mock.module()` for module-level mocking
3. Check import paths match exactly

---

## Conclusion

This test strategy provides a clear path to:

1. **Faster feedback** - Unit tests run in milliseconds
2. **Better isolation** - Transaction rollback prevents data leaks
3. **More reliability** - Mocked dependencies reduce flakiness
4. **Easier maintenance** - Clear test organization by type

The key is to push most testing to the unit layer while maintaining essential integration and E2E tests for critical paths.
