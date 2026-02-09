# Integration Tests

Integration tests verify that database operations work correctly with real PostgreSQL queries using transaction-based isolation.

## Overview

Unlike unit tests that mock repositories, integration tests:

- Use a **real database connection**
- Execute **actual SQL queries** via Drizzle ORM
- Use the **actual repository implementations** from the infra layer
- Maintain **isolation through transactions** (automatic rollback after each test)
- Mock **external services only** (Clerk, etc.)

## Pattern: Using `runInTestTransaction()`

**CRITICAL**: All integration tests must use `runInTestTransaction()` for automatic isolation and cleanup.

```typescript
import { describe, expect, test } from "bun:test";
import { runInTestTransaction } from "../../helpers/db-transaction";
import { TableRepository } from "@/modules/tables/infra/table.repository";
import { tables, restaurants, users } from "@/db/schemas";

describe("TableRepository Integration Tests", () => {
  test("creates and finds table", async () => {
    await runInTestTransaction(async (txDb) => {
      // 1. Create test data in transaction
      const [user] = await txDb.insert(users).values({
        clerkUserId: `user_test_${Date.now()}`,
        firstName: "Test",
        lastName: "Owner",
        email: `owner-${Date.now()}@example.com`,
      }).returning();

      const [restaurant] = await txDb.insert(restaurants).values({
        clerkOrgId: `org_test_${Date.now()}`,
        ownerId: user.id,
        name: "Test Restaurant",
        slug: `test-${Date.now()}`,
        email: `restaurant-${Date.now()}@example.com`,
      }).returning();

      // 2. Use the ACTUAL repository (not duplicate Drizzle code!)
      const table = await TableRepository.create({
        restaurantId: restaurant.id,
        number: 1,
        capacity: 4,
        status: "available",
        location: null,
        isActive: true,
      });

      // 3. Test the result
      const found = await TableRepository.findById(table.id);
      expect(found).not.toBeNull();
      expect(found!.number).toBe(1);
      expect(found!.capacity).toBe(4);
      
      // 4. Auto-rollback happens - no cleanup needed!
    });
  });
});
```

**Why This Approach:**

- ✅ **Zero data persistence** - Transaction automatically rolls back
- ✅ **No cleanup code** - No need for `afterEach` cleanup
- ✅ **Fast** - No cleanup overhead, test runs isolated
- ✅ **Reliable** - Rollback guaranteed even if test crashes
- ✅ **Simple** - Minimal boilerplate, clear intent

## Directory Structure

```
test/integration/
├── README.md                                    # This file
├── repositories/
│   ├── user.repository.integration.test.ts     # ✅ Using runInTestTransaction()
│   ├── table.repository.integration.test.ts    # ✅ Using runInTestTransaction()
│   ├── restaurant.repository.test.ts
│   ├── reservation.repository.test.ts
│   └── ...
└── seeders/
    └── integration-seeders.ts                   # Reusable test data factories
```

## Running Integration Tests

```bash
# Run all integration tests
bun run test:integration

# Run a specific test file
bun test test/integration/repositories/table.repository.integration.test.ts

# Run with verbose output
bun test test/integration --verbose
```

## Prerequisites

1. **Database URL**: Set `DATABASE_URL` environment variable
2. **Test Database**: Use a dedicated test database (not production!)
3. **Schema**: Ensure migrations are applied to test database

```bash
# Example .env.test
DATABASE_URL="postgresql://user:password@localhost:5432/pixeat_test"
```

## Writing Tests: Step by Step

### 1. Create Test Setup Function

Factor out common setup to avoid repetition:

```typescript
import { users, restaurants, tables } from "@/db/schemas";

async function createTestSetup(txDb: any) {
  // Create user
  const [user] = await txDb.insert(users).values({
    clerkUserId: `user_${Date.now()}`,
    firstName: "Test",
    lastName: "Owner",
    email: `owner-${Date.now()}@example.com`,
  }).returning();

  // Create restaurant
  const [restaurant] = await txDb.insert(restaurants).values({
    clerkOrgId: `org_${Date.now()}`,
    ownerId: user.id,
    name: "Test Restaurant",
    slug: `test-${Date.now()}`,
    email: `rest-${Date.now()}@example.com`,
  }).returning();

  return { user, restaurant };
}

// Use in tests
test("example test", async () => {
  await runInTestTransaction(async (txDb) => {
    const { user, restaurant } = await createTestSetup(txDb);
    // ... rest of test
  });
});
```

### 2. Test CRUD Operations

```typescript
describe("TableRepository", () => {
  test("creates table with correct fields", async () => {
    await runInTestTransaction(async (txDb) => {
      const { restaurant } = await createTestSetup(txDb);

      const table = await TableRepository.create({
        restaurantId: restaurant.id,
        number: 1,
        capacity: 4,
        status: "available",
        location: null,
        isActive: true,
      });

      expect(table.id).toBeDefined();
      expect(table.number).toBe(1);
      expect(table.capacity).toBe(4);
      expect(table.restaurantId).toBe(restaurant.id);
    });
  });

  test("returns null when table not found", async () => {
    await runInTestTransaction(async () => {
      const found = await TableRepository.findById("00000000-0000-0000-0000-000000000000");
      expect(found).toBeNull();
    });
  });
});
```

### 3. Test Updates

```typescript
test("updates table and sets updatedAt", async () => {
  await runInTestTransaction(async (txDb) => {
    const { restaurant } = await createTestSetup(txDb);

    // Create table
    const original = await TableRepository.create({
      restaurantId: restaurant.id,
      number: 1,
      capacity: 4,
      status: "available",
      location: null,
      isActive: true,
    });

    // Update
    const updated = await TableRepository.update(original.id, {
      capacity: 8,
      status: "reserved",
    });

    expect(updated.capacity).toBe(8);
    expect(updated.status).toBe("reserved");
    expect(updated.updatedAt).not.toBeNull();
    expect(updated.updatedAt).toBeGreaterThan(original.createdAt);
  });
});
```

### 4. Test Deletes

```typescript
test("deletes table permanently", async () => {
  await runInTestTransaction(async (txDb) => {
    const { restaurant } = await createTestSetup(txDb);

    const table = await TableRepository.create({
      restaurantId: restaurant.id,
      number: 1,
      capacity: 4,
      status: "available",
      location: null,
      isActive: true,
    });

    // Delete
    const deleted = await TableRepository.delete(table.id);
    expect(deleted).toBe(true);

    // Verify deletion
    const found = await TableRepository.findById(table.id);
    expect(found).toBeNull();
  });
});
```

### 5. Test Filters and Pagination

```typescript
test("finds tables by restaurant with pagination", async () => {
  await runInTestTransaction(async (txDb) => {
    const { restaurant } = await createTestSetup(txDb);

    // Create 5 tables
    for (let i = 1; i <= 5; i++) {
      await TableRepository.create({
        restaurantId: restaurant.id,
        number: i,
        capacity: 4,
        status: "available",
        location: null,
        isActive: true,
      });
    }

    // Pagination test
    const page1 = await TableRepository.findByRestaurantIdPaginated(
      restaurant.id,
      2,  // limit
      0   // offset
    );
    expect(page1.length).toBe(2);
    expect(page1[0].number).toBe(1);
    expect(page1[1].number).toBe(2);

    const page2 = await TableRepository.findByRestaurantIdPaginated(
      restaurant.id,
      2,
      2
    );
    expect(page2.length).toBe(2);
    expect(page2[0].number).toBe(3);
  });
});
```

### 6. Test Constraints

```typescript
test("enforces unique constraint on email", async () => {
  await runInTestTransaction(async (txDb) => {
    const email = "duplicate@example.com";

    // Create first user
    await txDb.insert(users).values({
      clerkUserId: `user_${Date.now()}`,
      firstName: "First",
      lastName: "User",
      email,
    });

    // Try to create second with same email
    await expect(
      txDb.insert(users).values({
        clerkUserId: `user_${Date.now()}`,
        firstName: "Second",
        lastName: "User",
        email, // Duplicate
      })
    ).rejects.toThrow();
  });
});
```

### 7. Test Foreign Key Constraints

```typescript
test("enforces foreign key constraint", async () => {
  await runInTestTransaction(async (txDb) => {
    // Try to create table with non-existent restaurant
    await expect(
      TableRepository.create({
        restaurantId: "00000000-0000-0000-0000-000000000000",
        number: 1,
        capacity: 4,
        status: "available",
        location: null,
        isActive: true,
      })
    ).rejects.toThrow();
  });
});
```

## Repository Interface Summary

| Repository | Has `create` method? | Has `findById`? | Has `update`? | Has `delete`? |
|--|--|--|--|--|
| `TableRepository` | ✅ | ✅ | ✅ | ✅ |
| `ReservationRepository` | ✅ | ✅ | ✅ | ✅ |
| `MenuCategoryRepository` | ✅ | ✅ | ✅ | ✅ |
| `MenuItemRepository` | ✅ | ✅ | ✅ | ✅ |
| `OrderRepository` | ✅ | ✅ | ✅ | ✅ |
| `QRCodeRepository` | ✅ | ✅ | ✅ | ✅ |
| `UserRepository` | ❌ (via Clerk) | ✅ | ✅ | ✅ |
| `RestaurantRepository` | ❌ (via Clerk) | ✅ | ✅ | ✅ |
| `RestaurantMemberRepository` | ❌ (via Clerk) | ✅ | ✅ | ✅ |

**Note:** User and Restaurant creation is handled via Clerk webhooks, not direct API. Use raw Drizzle `insert` to seed them in tests.

## Best Practices

1. **Always use `runInTestTransaction()`** - Zero setup/teardown code
2. **Don't test the repository twice** - Test actual repository code, not duplicated Drizzle
3. **Seed dependencies in order** - Create user before restaurant before table
4. **Use setup functions** - Factor out common seeding to reduce boilerplate
5. **Test edge cases** - NULL values, constraints, boundary conditions
6. **Test relationships** - Foreign keys, cascades, joins
7. **Test pagination** - Verify limit, offset, and ordering
8. **Verify timestamps** - `createdAt` and `updatedAt` are set correctly

## Common Testing Issues

### "Foreign key constraint violation"

Ensure dependent entities exist before referencing:

```typescript
// ✅ CORRECT - Create in dependency order
const { user, restaurant } = await createTestSetup(txDb);
const table = await TableRepository.create({
  restaurantId: restaurant.id,  // Restaurant exists
  // ...
});

// ❌ WRONG - Restaurant doesn't exist
const table = await TableRepository.create({
  restaurantId: "non-existent-id",  // FK violation
  // ...
});
```

### "Test is slow"

- Minimize data creation - seed only what test needs
- Use setup functions to factor out common operations
- Avoid nested transactions (not supported)

### "Test data persists"

This **should never happen** with `runInTestTransaction()`. If data persists:

1. Verify you're inside `runInTestTransaction()`
2. Check that Drizzle operations use `txDb` parameter, not global `db`
3. Ensure no `await db.commit()` or manual commits in test

## Performance Targets

- Unit tests: <100ms per test
- Integration tests: 1-5s per test
- Total integration suite: <30 seconds

## Advanced: Custom Test Setup

For complex multi-module tests, create reusable seeders:

```typescript
// test/integration/seeders/integration-seeders.ts
export async function seedTestRestaurant(txDb: any, overrides = {}) {
  const [user] = await txDb.insert(users).values({
    clerkUserId: `user_${Date.now()}`,
    firstName: "Test",
    lastName: "Owner",
    email: `test-${Date.now()}@example.com`,
    ...overrides.user,
  }).returning();

  const [restaurant] = await txDb.insert(restaurants).values({
    clerkOrgId: `org_${Date.now()}`,
    ownerId: user.id,
    name: "Test Restaurant",
    slug: `test-${Date.now()}`,
    email: `test-${Date.now()}@example.com`,
    ...overrides.restaurant,
  }).returning();

  return { user, restaurant };
}

// Usage in tests
test("example", async () => {
  await runInTestTransaction(async (txDb) => {
    const { restaurant, user } = await seedTestRestaurant(txDb, {
      restaurant: { name: "My Custom Restaurant" }
    });
    // ...
  });
});
```

### 2. Test CRUD Operations

```typescript
describe("create", () => {
  test("creates entity with all required fields", async () => {
    const { restaurant } = await createTestSetup(tracker);

    // Use actual repository
    const table = await TableRepository.create({
      restaurantId: restaurant.id,
      number: 1,
      capacity: 4,
      status: "available",
      location: null,
      isActive: true,
    });
    tracker.track("tables", table.id);

    expect(table.id).toBeDefined();
    expect(table.number).toBe(1);
    expect(table.capacity).toBe(4);
  });
});

describe("findById", () => {
  test("returns entity when found", async () => {
    const { restaurant } = await createTestSetup(tracker);
    
    const created = await TableRepository.create({ ... });
    tracker.track("tables", created.id);

    const found = await TableRepository.findById(created.id);
    
    expect(found).not.toBeNull();
    expect(found!.id).toBe(created.id);
  });

  test("returns null when not found", async () => {
    const found = await TableRepository.findById("00000000-0000-0000-0000-000000000000");
    expect(found).toBeNull();
  });
});
```

### 3. Test Filters and Pagination

```typescript
describe("findByRestaurantIdPaginated", () => {
  test("returns paginated results", async () => {
    const { restaurant } = await createTestSetup(tracker);

    // Create multiple entities
    for (let i = 1; i <= 5; i++) {
      const table = await TableRepository.create({
        restaurantId: restaurant.id,
        number: i,
        ...
      });
      tracker.track("tables", table.id);
    }

    const page1 = await TableRepository.findByRestaurantIdPaginated(
      restaurant.id,
      2, // limit
      0  // offset
    );
    expect(page1.length).toBe(2);

    const page2 = await TableRepository.findByRestaurantIdPaginated(
      restaurant.id,
      2,
      2
    );
    expect(page2.length).toBe(2);
  });

  test("filters by status", async () => {
    // ... create entities with different statuses
    
    const results = await TableRepository.findByRestaurantIdPaginated(
      restaurant.id,
      10,
      0,
      { status: "available" }
    );

    expect(results.every(t => t.status === "available")).toBe(true);
  });
});
```

### 4. Test Constraints

```typescript
describe("database constraints", () => {
  test("enforces unique constraint", async () => {
    const email = "duplicate@example.com";
    await createTestUser(tracker, { email });

    // Try to create another with same email
    const db = getTestDb();
    await expect(
      db.insert(users).values({
        clerkUserId: generateClerkUserId(),
        firstName: "Another",
        lastName: "User",
        email, // Same email - should fail
      }).returning()
    ).rejects.toThrow();
  });
});
```

## Repository Method Availability

| Repository | Has `create` method? | Testing approach |
|------------|---------------------|------------------|
| `TableRepository` | ✅ Yes | Use `TableRepository.create()` directly |
| `ReservationRepository` | ✅ Yes | Use `ReservationRepository.create()` directly |
| `MenuCategoryRepository` | ✅ Yes | Use `MenuCategoryRepository.create()` directly |
| `MenuItemRepository` | ✅ Yes | Use `MenuItemRepository.create()` directly |
| `OrderRepository` | ✅ Yes | Use `OrderRepository.create()` directly |
| `QRCodeRepository` | ✅ Yes | Use `QRCodeRepository.create()` directly |
| `UserRepository` | ❌ No | Seed with `db.insert(users)` |
| `RestaurantRepository` | ❌ No | Seed with `db.insert(restaurants)` |
| `RestaurantMemberRepository` | ❌ No | Seed with `db.insert(restaurantMembers)` |

**Note:** `UserRepository` and `RestaurantRepository` don't have `create` methods because entities are created via Clerk webhooks, not direct API calls.

## Best Practices

1. **Use actual repositories**: Don't duplicate Drizzle queries - use the infra layer!
2. **Track all created entities**: Call `tracker.track()` for proper cleanup
3. **Test edge cases**: NULL values, constraints, unique violations
4. **Verify relationships**: Test foreign keys, cascades, and joins
5. **Test pagination**: Verify limit, offset, and ordering
6. **Test filters**: Verify WHERE clause conditions work correctly
7. **Use descriptive test names**: Clearly state what's being tested

## Common Issues

### "Foreign key constraint violation"

Seed dependent entities in correct order and track in reverse order:

```typescript
// ✅ Create in order of dependencies
const user = await createTestUser(tracker);        // First
const restaurant = await createTestRestaurant(tracker, user.id);  // Second
const table = await TableRepository.create({ restaurantId: restaurant.id, ... });
tracker.track("tables", table.id);  // Track child first for cleanup order
```

### Tests leaking data

Ensure cleanup is called in `afterEach`:

```typescript
afterEach(async () => {
  await tracker.cleanup(getTestDb()); // Always cleanup!
});
```

### Connection not closed

Always close in `afterAll`:

```typescript
afterAll(async () => {
  await closeTestConnection();
});
```

## Performance Tips

- Integration tests are slower than unit tests (~1-5s each)
- Seed only what you need for each test
- Use parallel test execution across files (Bun default)
- Consider using `test.only()` during development
- Use `--timeout 30000` for long-running tests
