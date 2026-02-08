# Integration Tests

Integration tests verify that our database operations work correctly with real PostgreSQL queries, while maintaining test isolation through cleanup after each test.

## Overview

Unlike unit tests that mock repositories, integration tests:

- Use a **real database connection**
- Execute **actual SQL queries** via Drizzle ORM
- Use the **actual repository implementations** from the infra layer
- Maintain **isolation through cleanup** (tracked entities deleted after each test)
- Mock **external services only** (Clerk, etc.)

## Two Testing Approaches

### ✅ Recommended: Using Actual Repositories (Simplified)

This approach uses the **actual infra layer repositories** directly, making tests simpler and more realistic:

```typescript
import { afterAll, afterEach, beforeEach, describe, expect, test } from "bun:test";
import { TableRepository } from "@/modules/tables/infra/table.repository";
import { closeTestConnection, getTestDb, TestDataTracker } from "../../helpers/db-transaction";

describe("TableRepository Integration Tests", () => {
  const tracker = new TestDataTracker();

  beforeEach(() => {
    tracker.reset();
  });

  afterEach(async () => {
    await tracker.cleanup(getTestDb());
  });

  afterAll(async () => {
    await closeTestConnection();
  });

  test("creates and finds table", async () => {
    // Use the ACTUAL repository - no duplication!
    const table = await TableRepository.create({
      restaurantId: restaurant.id,
      number: 1,
      capacity: 4,
      status: "available",
      location: null,
      isActive: true,
    });
    tracker.track("tables", table.id);

    const found = await TableRepository.findById(table.id);
    expect(found).not.toBeNull();
    expect(found!.number).toBe(1);
  });
});
```

**Benefits:**
- Tests the actual code paths (real repository implementations)
- No duplication of Drizzle queries
- Simpler test code
- More realistic coverage

### Alternative: Raw Drizzle Queries

For repositories that don't have `create` methods (like `UserRepository`), seed data directly:

```typescript
import { users } from "@/db/schemas/users";
import { UserRepository } from "@/modules/users/infra/user.repository";

test("finds user by email", async () => {
  // Seed using raw insert (UserRepository has no create method)
  const db = getTestDb();
  const [seeded] = await db.insert(users).values({
    clerkUserId: "user_test123",
    firstName: "Test",
    lastName: "User",
    email: "test@example.com",
  }).returning();
  tracker.track("users", seeded.id);

  // Test using ACTUAL repository
  const found = await UserRepository.findByEmail("test@example.com");
  expect(found).not.toBeNull();
  expect(found!.id).toBe(seeded.id);
});
```

## Directory Structure

```
test/integration/
├── README.md                                    # This file
├── repositories/
│   ├── user.repository.integration.test.ts     # ✅ Simplified approach
│   ├── table.repository.integration.test.ts    # ✅ Simplified approach
│   ├── restaurant.repository.test.ts           # Legacy approach
│   ├── reservation.repository.test.ts
│   ├── menu-category.repository.test.ts
│   ├── order.repository.test.ts
│   └── ...
└── seeders/
    └── integration-seeders.ts                   # Reusable test data seeders
```

## Running Integration Tests

```bash
# Run all integration tests
bun run test:integration

# Run repository integration tests only
bun run test:integration:repos

# Run a specific test file
bun test test/integration/repositories/table.repository.integration.test.ts

# Run with verbose output
bun test test/integration --verbose
```

## Prerequisites

1. **Database URL**: Set `DATABASE_URL` environment variable
2. **Test Database**: Use a dedicated test database (not production!)
3. **Schema**: Ensure migrations are applied to the test database

```bash
# Example .env.test
DATABASE_URL="postgresql://user:password@localhost:5432/pixeat_test"
```

## Test Isolation with TestDataTracker

The `TestDataTracker` utility tracks created entities and cleans them up after each test:

```typescript
import { TestDataTracker, getTestDb, closeTestConnection } from "../../helpers/db-transaction";

describe("My Repository Tests", () => {
  const tracker = new TestDataTracker();

  beforeEach(() => {
    tracker.reset(); // Clear tracking for new test
  });

  afterEach(async () => {
    await tracker.cleanup(getTestDb()); // Delete tracked entities
  });

  afterAll(async () => {
    await closeTestConnection(); // Close DB connection
  });

  test("creates entity", async () => {
    const entity = await MyRepository.create({ ... });
    tracker.track("table_name", entity.id); // Track for cleanup
    
    // ... assertions
  });
});
```

**Important:** Track entities in the order they can be deleted (child before parent for foreign keys).

## Writing Tests: Step by Step

### 1. Setup Dependencies

Most entities have dependencies. Create them in order:

```typescript
const createTestSetup = async (tracker: TestDataTracker) => {
  const db = getTestDb();
  
  // 1. Create user (no dependencies)
  const [user] = await db.insert(users).values({
    clerkUserId: `user_${Date.now()}`,
    firstName: "Test",
    lastName: "Owner",
    email: `owner-${Date.now()}@example.com`,
  }).returning();
  tracker.track("users", user.id);

  // 2. Create restaurant (depends on user)
  const [restaurant] = await db.insert(restaurants).values({
    clerkOrgId: `org_${Date.now()}`,
    ownerId: user.id,
    name: "Test Restaurant",
    slug: `test-${Date.now()}`,
    email: `restaurant-${Date.now()}@example.com`,
  }).returning();
  tracker.track("restaurants", restaurant.id);

  return { user, restaurant };
};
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
