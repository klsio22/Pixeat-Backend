# GitHub Copilot Instructions - Pixeat Backend

## Project Overview

Pixeat is a **B2B SaaS self-service ordering platform** for restaurants, built with Clean Architecture principles. The system enables restaurants to offer QR code-based self-ordering, table reservations, and order management.

### Core Business Model

**Self-Service Ordering Flow:**
1. Restaurant registers tables and generates QR codes
2. QR codes are printed and placed on tables (or on order slips/"comandas")
3. Customers scan QR codes to access the digital menu
4. Orders are placed and linked to the specific table or order slip
5. Kitchen receives and prepares orders for delivery to the table

**Key Features:**
- **Table Management**: Register tables, generate unique QR codes per table
- **Order Slip Mode**: Alternative to tables - QR codes on "comandas" for flexible ordering
- **Table Reservations**: Customers can reserve tables in advance
- **Self-Service Orders**: QR code scanning → menu browsing → order placement
- **Future**: Loyalty program

**Billing Model (Pay-as-you-go):**
- Each plan includes a monthly quota of self-service orders
- **Free plan**: 200 orders/month
- When quota is reached, user is notified to upgrade
- Smart billing: Even with a paid plan subscription, users are only charged if they exceed the free tier quota

### External Integrations

**Clerk Webhook Sync** (handled by Supabase Edge Function - external to this project):
- Automatically syncs `users`, `restaurants`, and `restaurant_members` tables
- This backend does NOT handle webhook processing directly
- Clerk-managed fields are updated via Clerk API, then synced to DB via webhooks

## Design Principles

### Decoupling from External Services

**CRITICAL RULE**: The system must NEVER use external service IDs (like Clerk IDs) as foreign keys or primary identifiers in the database.

**Why?**
- Maintains independence from third-party services
- Enables easier migration to different auth providers
- Prevents vendor lock-in
- Keeps internal data model clean

**Pattern: External ID to Internal UUID Conversion**

All external IDs (Clerk user IDs, Clerk org IDs, etc.) must be converted to internal UUIDs before being stored in relations or foreign keys.

**Example - Users:**
```typescript
// ✅ CORRECT: Use internal UUID for foreign keys
users table:
- id: UUID (primary key, internal)
- clerkUserId: VARCHAR (external reference, indexed)

audit_logs table:
- userId: UUID → references users.id ✅
```

```typescript
// ❌ WRONG: Using Clerk ID directly
audit_logs table:
- userId: VARCHAR → stores "user_xxx" directly ❌
```

**Implementation Pattern - Audit Logger:**

When receiving external IDs (e.g., from `SessionAuthObject`), always convert to internal UUIDs:

```typescript
export const logAuditEvent = async (data: CreateAuditLogData): Promise<void> => {
  try {
    // Convert Clerk user ID to internal UUID
    let internalUserId: string | null = null;
    if (data.userId) {
      const isClerkId = data.userId.startsWith("user_");
      if (isClerkId) {
        const user = await UserRepository.findByClerkUserId(data.userId);
        internalUserId = user?.id ?? null;
      } else {
        internalUserId = data.userId; // Already internal UUID
      }
    }
    
    await AuditLogRepository.create({
      userId: internalUserId, // ✅ Internal UUID stored
      // ...
    });
  } catch (error) {
    console.error("Failed to create audit log:", error);
  }
};
```

**Application Rules:**
1. ✅ Store external IDs only in their source entity (users.clerkUserId, restaurants.clerkOrgId)
2. ✅ Use internal UUIDs for all foreign keys and relations
3. ✅ Convert external IDs to internal UUIDs at service boundaries (helpers, loggers)
4. ✅ Index external ID columns for fast lookups
5. ✅ Always use `getInternalUserId()` helper before calling `logAuditEvent()`
6. ❌ Never use external IDs as foreign keys
7. ❌ Never pass external IDs to repositories expecting internal UUIDs
8. ❌ Never pass authContext.userId directly to logAuditEvent (it's a Clerk ID)

## Technology Stack

- **Runtime**: Bun v1.3.2
- **Framework**: Elysia (TypeScript-first web framework)
- **Authentication**: Clerk (@clerk/backend, elysia-clerk)
- **Database**: PostgreSQL via Supabase
- **ORM**: Drizzle ORM
- **Validation**: TypeBox (Elysia's built-in)
- **Architecture**: Clean Architecture with DDD principles

## Core Architecture Principles

### Clean Architecture Structure

Every module follows this strict three-layer architecture:

```
src/modules/{entity}/
├── domain/          # Entities, interfaces, business rules (framework-independent)
├── application/     # Use cases, DTOs, orchestration logic
└── infra/          # Controllers, repositories, external integrations
```

**Key Rules:**
- Domain layer has NO dependencies on other layers
- Application layer depends ONLY on domain
- Infrastructure layer depends on both but implements domain interfaces
- Business logic lives in use cases, NOT in controllers or repositories

### Module Organization

Each entity module contains:

1. **Domain Layer** (`domain/`)
   - `{entity}.entity.ts` - TypeBox schema and type definition
   - `{entity}.repository.ts` - Repository interface (contract)
   
2. **Application Layer** (`application/`)
   - `{entity}.dto.ts` - Input/output DTOs for API
   - Use cases files - One per operation (e.g., `create-{entity}.use-case.ts`)
   - `index.ts` - Centralized exports

3. **Infrastructure Layer** (`infra/`)
   - `{entity}.controller.ts` - HTTP routes and request handling
   - `{entity}.repository.ts` - Repository implementation (Drizzle ORM)

## Naming Conventions

### Files and Folders
- Use kebab-case for all file names: `create-restaurant.use-case.ts`
- Use PascalCase for class names and types: `RestaurantEntity`, `IUserRepository`
- Use camelCase for variables, functions, and methods: `createRestaurant`, `userId`

### Code Patterns
- **Entities**: `{Entity}Entity` (e.g., `UserEntity`, `RestaurantEntity`)
- **Repositories Interface**: `I{Entity}Repository`
- **Repository Implementation**: `{Entity}RepositoryImpl` exported as `{Entity}Repository`
- **DTOs**: `{Operation}{Entity}DTO` (e.g., `CreateRestaurantDTO`, `UpdateUserProfileDTO`)
- **Use Cases**: `{operation}{Entity}UseCase` (e.g., `createRestaurantUseCase`)
- **Controllers**: `{Entity}Controller`

### Database Conventions
- **Code**: camelCase (TypeScript)
- **Database**: snake_case (PostgreSQL)
- Drizzle ORM handles automatic conversion
- Example: `clerkUserId` (code) → `clerk_user_id` (DB)

## Authentication & Authorization

### Authentication Flow
1. Client sends JWT token via `Authorization: Bearer <token>` header
2. `authPlugin` (elysia-clerk) validates token and extracts session
3. Controllers access `auth()` to get `SessionAuthObject`
4. Use cases receive `authContext: SessionAuthObject` parameter

### Session Context Structure
```typescript
interface SessionAuthObject {
  userId: string;           // Clerk User ID
  orgId?: string;          // Clerk Organization ID (restaurant)
  orgRole?: "admin" | "member";
  // ... other session data
}
```

### Authorization System (Two-Level)

**Level 1: Role-Based (RBAC)**
- `admin` - Full access to all resources
- `member` - Controlled access via granular permissions

**Level 2: Granular Permissions (JSONB)**
```typescript
permissions: {
  restaurants: { update: true, delete: false },
  menuItems: { create: true, update: true, delete: false },
  orders: { create: true, update: true, delete: true },
  // ... other entities
}
```

### Permission Helpers (ALWAYS USE THESE)

**Location**: `src/modules/shared/infra/permissions.ts`

```typescript
// Validate authentication
const userId = ensureAuthenticated(authContext);

// Validate active organization
const orgId = ensureActiveOrganization(authContext.orgId);

// Check if user is admin
if (isAdmin(authContext)) { /* admin logic */ }

// Require admin role
ensureAdmin(authContext);

// Check specific permission
const canUpdate = await hasPermission(authContext, restaurantId, "restaurants", "update");

// Require specific permission (throws if not allowed)
await requirePermission(authContext, restaurantId, "restaurants", "update");
```

### Common Authorization Patterns

**Pattern 1: Admin-only operations**
```typescript
export const deleteRestaurantUseCase = async (
  authContext: SessionAuthObject
): Promise<boolean> => {
  ensureAdmin(authContext);
  const orgId = ensureActiveOrganization(authContext.orgId);
  // ... deletion logic
};
```

**Pattern 2: Admin or authorized members**
```typescript
export const updateRestaurantUseCase = async (
  authContext: SessionAuthObject,
  input: UpdateRestaurantInput
): Promise<Restaurant> => {
  const orgId = ensureActiveOrganization(authContext.orgId);
  const restaurant = await RestaurantRepository.findByClerkOrgId(orgId);
  
  // Validate permissions
  await requirePermission(authContext, restaurant.id, "restaurants", "update");
  // ... update logic
};
```

## Clerk Integration & Webhooks

### Dual Data Management Strategy

**Clerk manages (via Organization/User API):**
- User: firstName, lastName, email, avatarUrl
- Restaurant: name, slug, avatarUrl

**Application manages (direct DB updates):**
- User: phone, metadata
- Restaurant: email, phone, address, subscription details, settings

### Update Pattern (CRITICAL)

**ALWAYS separate Clerk and App fields in DTOs:**

```typescript
export const UpdateRestaurantDTO = t.Object({
  // Clerk fields - sync via Clerk API, webhook updates DB
  clerkFields: t.Optional(t.Object({
    name: t.Optional(t.String()),
    slug: t.Optional(t.String()),
  })),
  
  // App fields - direct DB update
  appFields: t.Optional(t.Object({
    email: t.Optional(t.String()),
    phone: t.Optional(t.String()),
    // ... other app-specific fields
  })),
});
```

### Use Case Update Pattern

```typescript
export const updateRestaurantUseCase = async (
  authContext: SessionAuthObject,
  input: UpdateRestaurantInput
): Promise<Restaurant> => {
  // Validation logic...
  
  const promises: Promise<unknown>[] = [];
  
  // Update Clerk fields (if provided)
  if (input.clerkFields && Object.keys(input.clerkFields).length > 0) {
    promises.push(
      clerkClient.organizations.updateOrganization(orgId, input.clerkFields)
    );
  }
  
  // Update App fields (if provided)
  if (input.appFields && Object.keys(input.appFields).length > 0) {
    promises.push(
      RestaurantRepository.update(restaurant.id, input.appFields)
    );
  }
  
  await Promise.all(promises);
  
  // Return updated entity
  const updated = await RestaurantRepository.findById(restaurant.id);
  return updated;
};
```

### Webhook Synchronization

**NEVER manually sync Clerk → DB in use cases**. Webhooks handle this automatically:

- `user.created` → Creates user in DB
- `user.updated` → Updates user fields in DB
- `user.deleted` → Removes user from DB
- `organization.created` → Creates restaurant in DB
- `organization.updated` → Updates restaurant fields in DB
- `organization.deleted` → Removes restaurant (cascade delete)
- `organizationMembership.created` → Creates member
- `organizationMembership.updated` → Updates member role
- `organizationMembership.deleted` → Removes member

## Cross-Entity Communication

### Use Cases Must Call Other Use Cases (Not Repositories)

**CRITICAL RULE**: When a use case needs data or validation from another entity, it must call that entity's **use case**, NOT its repository directly.

**Why This Rule Exists:**
1. **Encapsulation** - Respects entity boundaries and business rules
2. **Maintainability** - Changes to business logic stay in one place
3. **Testability** - Mock use cases, not repositories
4. **Clean Architecture** - Application layer should not cross module boundaries at infrastructure level

**CRITICAL - Cross-Domain Dependency Rules:**
- ✅ **Use cases CAN import** repositories from **their OWN domain's infra layer**
  - Example: `orders/application/create-order.use-case.ts` → `orders/infra/order.repository.ts` ✅
- ❌ **Use cases CANNOT import** repositories from **OTHER domains' infra layers**
  - Example: `orders/application/create-order.use-case.ts` → `menu-items/infra/menu-item.repository.ts` ❌
- ✅ **Use cases MUST call** use cases from **other domains**
  - Example: `orders/application/create-order.use-case.ts` → `menu-items/application/validate-menu-items.use-case.ts` ✅
- **Reason**: Application layer must not access Infrastructure layer across domain boundaries. Cross-domain communication happens at the application layer level only.

### Pattern: Cross-Entity Validation

❌ **WRONG - Use case accessing another entity's repository:**
```typescript
// orders/application/create-order.use-case.ts
import { MenuItemRepository } from "@/modules/menu-items/infra/menu-item.repository";

export const createOrderUseCase = async (authContext, data) => {
  // ❌ BAD: Directly accessing another domain's repository
  const menuItem = await MenuItemRepository.findById(item.menuItemId);
  if (!menuItem) throw new Error("Menu item not found");
  if (!menuItem.isAvailable) throw new Error("Item unavailable");
  // ...
};
```

✅ **CORRECT - Use case calling another entity's use case:**
```typescript
// menu-items/application/validate-menu-items-for-order.use-case.ts
export const validateMenuItemsForOrderUseCase = async (
  restaurantId: string,
  items: { menuItemId: string; quantity: number }[]
): Promise<ValidatedMenuItem[]> => {
  // Use MenuItemRepository here (same domain)
  const menuItems = await MenuItemRepository.findByIds(items.map(i => i.menuItemId));
  // Validation logic...
  return validatedItems;
};

// orders/application/create-order.use-case.ts
import { validateMenuItemsForOrderUseCase } from "@/modules/menu-items/application";

export const createOrderUseCase = async (authContext, data) => {
  // ✅ GOOD: Calling another domain's use case
  const validatedItems = await validateMenuItemsForOrderUseCase(
    data.restaurantId,
    data.items
  );
  // ...
};
```

### When to Create Helper Use Cases

Create small, reusable validation/query use cases when:
- Multiple entities need to validate relationships
- Business logic needs to be shared across modules
- You need to check ownership or permissions on another entity

Examples:
- `validateCategoryOwnershipUseCase` - Verify category exists and belongs to restaurant
- `validateTableOwnershipUseCase` - Verify table exists and belongs to restaurant
- `validateMenuItemsForOrderUseCase` - Validate menu items exist, are available, and calculate totals
- `getActiveRestaurantUseCase` - Get restaurant for current org (already exists as helper)

### Export Helper Use Cases

Always export helper use cases from the module's `application/index.ts`:

```typescript
// menu-categories/application/index.ts
export { validateCategoryOwnershipUseCase } from "./validate-category-ownership.use-case";
```

## Error Handling

### Custom Error Classes

**Location**: `src/modules/shared/infra/errors.ts`

```typescript
// User not authenticated
throw new AuthenticationError();

// Missing active organization
throw new OrganizationError("No active organization");

// Insufficient permissions
throw new PermissionError("You do not have permission to delete restaurants");

// Resource not found
throw new NotFoundError("Restaurant");
```

### Error Handler Middleware

Errors are automatically caught and converted to appropriate HTTP responses:

- `AuthenticationError` → 401
- `PermissionError` → 403
- `NotFoundError` → 404
- `OrganizationError` → 400
- Messages with "already exists" → 409
- Validation errors → 400
- Others → 500

**Controllers should NOT manually catch errors** - let the global error handler manage them.

## Repository Implementation

### Standard Repository Pattern

```typescript
import { and, eq } from "drizzle-orm";
import { db } from "@/db/connection";
import { restaurants } from "@/db/schemas/restaurants";
import type { Restaurant } from "../domain/restaurant.entity";
import type { IRestaurantRepository } from "../domain/restaurant.repository";

class RestaurantRepositoryImpl implements IRestaurantRepository {
  async findById(id: string): Promise<Restaurant | null> {
    const result = await db
      .select()
      .from(restaurants)
      .where(eq(restaurants.id, id))
      .limit(1);
    
    return (result[0] as Restaurant) || null;
  }
  
  async update(id: string, data: Partial<Restaurant>): Promise<Restaurant> {
    const result = await db
      .update(restaurants)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(restaurants.id, id))
      .returning();
    
    if (!result || !result[0]) {
      throw new Error("Restaurant not found");
    }
    
    return result[0] as Restaurant;
  }
}

export const RestaurantRepository = new RestaurantRepositoryImpl();
```

### Key Patterns
- Export repository as const singleton instance
- Cast Drizzle results to domain types: `as Restaurant`
- Always update `updatedAt` field
- Return `null` for not found, throw `Error` for update failures
- Use `returning()` for updates to get fresh data

### Delete Policy (HARD DELETE ONLY)

**IMPORTANT**: This application uses **hard deletes** (permanent removal) for all entities to save database storage costs in the cloud.

```typescript
// ✅ CORRECT - Hard delete (permanent removal)
async delete(id: string): Promise<boolean> {
  const result = await db
    .delete(tables)
    .where(eq(tables.id, id))
    .returning();
  return result.length > 0;
}

// ❌ WRONG - Do NOT use soft delete
async delete(id: string): Promise<boolean> {
  await db.update(tables).set({ isActive: false }).where(eq(tables.id, id));
}
```

**Note**: The `isActive` field exists in entities but is used for **business logic only** (e.g., reservation management, temporarily disabling items), NOT for soft deletes.

## Use Case Implementation

### Standard Use Case Structure

```typescript
import type { SessionAuthObject } from "elysia-clerk";
import { NotFoundError } from "@/modules/shared/infra/errors";
import { requirePermission } from "@/modules/shared/infra/permissions";
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";

/**
 * Use case documentation
 * 
 * Responsibilities:
 * 1. First responsibility
 * 2. Second responsibility
 * 
 * Business rules:
 * - Rule 1
 * - Rule 2
 * 
 * @param authContext Authentication context
 * @param data Input data
 * @returns Output type
 * @throws ErrorType if condition
 */
export const createEntityUseCase = async (
  authContext: SessionAuthObject,
  data: CreateEntityInput
): Promise<Entity> => {
  // 1. Validate active restaurant (if restaurant-scoped)
  const restaurant = await getActiveRestaurant(authContext);
  
  // 2. Check permissions
  await requirePermission(authContext, restaurant.id, "entities", "create");
  
  // 3. Business logic validation
  const existing = await EntityRepository.findByName(data.name);
  if (existing) {
    throw new Error("Entity with this name already exists");
  }
  
  // 4. Create entity
  const entity = await EntityRepository.create({
    restaurantId: restaurant.id,
    ...data,
  });
  
  return entity;
};
```

### Use Case Best Practices

1. **Single Responsibility**: One use case = one operation
2. **Documentation**: Always document responsibilities, business rules, parameters, and exceptions
3. **Validation Order**:
   - Authentication
   - Organization context
   - Permissions
   - Business rules
   - Data operations
4. **Error Handling**: Throw specific error types, let global handler manage HTTP responses
5. **Return Types**: Return domain entities, not DTOs (DTOs are controller responsibility)
6. **CRITICAL - Dependency Rules**:
   - ❌ **NEVER import `db` directly** - use cases must not access database connection
   - ❌ **NEVER receive repositories as parameters** - import and use repositories directly
   - ✅ **Import repositories from infra layer** - `import { EntityRepository } from "../infra/entity.repository"`
   - ✅ **Import use cases from other modules** - `import { validateOwnershipUseCase } from "@/modules/other/application"`
   - ✅ **Import shared helpers** - `import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper"`
   - **Reason**: Use cases orchestrate business logic, repositories handle data persistence. Keep separation of concerns clear.

## Controller Implementation

### Standard Controller Pattern

```typescript
import Elysia, { t } from "elysia";
import { authPlugin } from "@/modules/shared/infra/auth.middleware";
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";
import { CreateEntityDTO, createEntityUseCase } from "../application";
import { EntityEntity } from "../domain/entity.entity";

export const EntityController = new Elysia({ prefix: "/entities" })
  .use(authPlugin)
  
  // Create
  .post(
    "/",
    async ({ auth, body }) => {
      return await createEntityUseCase(auth(), body);
    },
    {
      body: CreateEntityDTO,
      response: {
        200: EntityEntity,
        400: t.Object({ message: t.String() }),
        401: t.Object({ message: t.String() }),
        403: t.Object({ message: t.String() }),
        404: t.Object({ message: t.String() }),
      },
      detail: {
        tags: ["Entities"],
        summary: "Create new entity",
        description: "Creates a new entity in the active restaurant.",
        security: [{ bearerAuth: [] }],
      },
    }
  )
  
  // List with pagination
  .get(
    "/",
    async ({ auth, query }) => {
      const restaurant = await getActiveRestaurant(auth());
      const page = query.page ?? 1;
      const limit = query.limit ?? 10;
      
      return await listEntitiesUseCase(restaurant.id, { page, limit });
    },
    {
      query: t.Object({
        page: t.Optional(t.Number({ minimum: 1, default: 1 })),
        limit: t.Optional(t.Number({ minimum: 1, maximum: 100, default: 10 })),
      }),
      response: {
        200: t.Object({
          data: t.Array(EntityEntity),
          meta: t.Object({
            total: t.Number(),
            page: t.Number(),
            limit: t.Number(),
            totalPages: t.Number(),
          }),
        }),
      },
      detail: {
        tags: ["Entities"],
        summary: "List entities",
        description: "Returns paginated entities.",
        security: [{ bearerAuth: [] }],
      },
    }
  );
```

### Controller Best Practices

1. **Use authPlugin**: Always include `authPlugin` for authenticated routes
2. **Call Use Cases**: Controllers orchestrate, use cases implement logic
3. **Access Auth**: Use `auth()` to get session context
4. **Define Responses**: Specify all possible response schemas (200, 400, 401, 403, 404, etc.)
5. **OpenAPI Documentation**: Always include `detail` with tags, summary, description, security
6. **Pagination**: Default page=1, limit=10, max limit=100
7. **RESTful Design**: Follow REST principles strictly (see RESTful API Design section below)

## RESTful API Design

### CRITICAL: Endpoints MUST Be RESTful

All API endpoints must follow REST principles strictly:

**✅ REST Principles:**
1. **Use HTTP methods correctly**:
   - `GET` - Retrieve resources (safe, idempotent)
   - `POST` - Create new resources
   - `PATCH` - Partial update of resources
   - `PUT` - Full replacement of resources (rarely used)
   - `DELETE` - Remove resources

2. **URLs are nouns (resources), NOT verbs (actions)**:
   - ✅ `PATCH /reservations/:id` with `{ status: "cancelled" }` in body
   - ❌ `POST /reservations/:id/cancel`
   - ✅ `PATCH /orders/:id` with `{ status: "completed" }`
   - ❌ `POST /orders/:id/complete`

3. **Status changes via PATCH with body**:
   ```typescript
   // ✅ CORRECT - RESTful status update
   PATCH /reservations/:id
   Body: { status: "confirmed" }
   
   // ❌ WRONG - Action verb in URL
   POST /reservations/:id/confirm
   ```

4. **Resource nesting should reflect relationships**:
   - ✅ `GET /restaurants/:restaurantId/tables`
   - ✅ `GET /reservations/code/:confirmationCode` (sub-resource access)
   - ❌ `/public/reservations` (authentication is not a resource hierarchy)

5. **Avoid action-based endpoints** (exceptions only for complex queries):
   - ❌ `/confirmReservation`, `/cancelOrder`, `/markCompleted`
   - ✅ Use PATCH with status in body instead
   - ⚠️ Acceptable: `/availability` (complex query, not a simple CRUD)

### RESTful Examples from Codebase

**Reservations Module (Correct Implementation):**
```typescript
// ✅ Public endpoints
POST   /reservations/public              // Create
GET    /reservations/availability        // Query (acceptable exception)
GET    /reservations/code/:confirmationCode    // Get by code
PATCH  /reservations/code/:confirmationCode    // Update/cancel by code

// ✅ Staff endpoints
POST   /reservations                     // Create with privileges
GET    /reservations                     // List
GET    /reservations/:id                 // Get by ID
PATCH  /reservations/:id                 // Update (including status changes)
DELETE /reservations/:id                 // Delete
```

**Common Mistakes to Avoid:**
```typescript
// ❌ WRONG - Action verbs in URLs
POST /reservations/:id/confirm
POST /reservations/:id/seat
POST /reservations/:id/complete
PATCH /reservations/:id/cancel

// ✅ CORRECT - Single update endpoint
PATCH /reservations/:id
Body: { status: "confirmed" | "seated" | "completed" | "cancelled" }

// ❌ WRONG - Duplicate endpoints for auth levels
POST /public/reservations
POST /reservations

// ✅ CORRECT - Single endpoint, auth controls behavior
POST /reservations
// If authenticated: staff privileges
// If not: public creation with limited fields
```

### REST Validation Checklist

Before implementing any controller, verify:
- [ ] No action verbs in URLs (`/cancel`, `/confirm`, `/activate`, etc.)
- [ ] All status changes use PATCH with status in request body
- [ ] Resource names are plural nouns (`/reservations`, `/orders`, `/tables`)
- [ ] HTTP methods match semantic meaning (GET=read, POST=create, PATCH=update, DELETE=remove)
- [ ] URL structure reflects resource relationships, not authentication levels
- [ ] OpenAPI documentation describes RESTful operations clearly

## Common Helper Functions

### Restaurant Context Helper

```typescript
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";

// Usage in use cases
const restaurant = await getActiveRestaurant(authContext);
// Automatically validates orgId and fetches restaurant from DB
// Throws OrganizationError or NotFoundError if invalid
```

### Clerk Client

```typescript
import { clerkClient } from "@/modules/shared/infra/clerkClient";

// Usage for Clerk API operations
await clerkClient.users.updateUser(userId, data);
await clerkClient.organizations.updateOrganization(orgId, data);
await clerkClient.organizations.createOrganizationInvitation({ ... });
```

## Testing Patterns

### Test Pyramid Strategy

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

### Directory Structure

```
test/
├── unit/                    # Fast, isolated tests with mocks ✅
│   ├── {module}/
│   │   └── {module}.use-cases.test.ts
├── integration/             # Database integration tests ✅
│   ├── repositories/
│   │   └── {module}.repository.test.ts
│   └── seeders/
│       └── integration-seeders.ts
├── helpers/                 # Shared utilities
│   ├── test-utils.ts        # V2 streamlined utilities (RECOMMENDED)
│   ├── db-transaction.ts    # Transaction isolation
│   └── README.md
└── TEST_STRATEGY.md         # Complete testing documentation
```

### Core Testing Principles

**CRITICAL**: All tests must be:
1. ✅ **Simple** - Easy to read and understand at a glance
2. ✅ **Maintainable** - Use shared helpers, avoid duplication
3. ✅ **Concise** - Minimize code lines, use utilities and factories
4. ✅ **Fast** - Unit tests <100ms, integration tests <5s
5. ✅ **Isolated** - No shared state, each test is independent
6. ✅ **Zero Data Persistence** - NEVER leave test data in database after test completes

### 1. Unit Tests (RECOMMENDED APPROACH)

**Purpose**: Test REAL use cases with mocked dependencies using Bun's `mock.module()`.

**Location**: `test/unit/{module}/{module}.use-cases.test.ts`

**Pattern**:
```typescript
import { describe, test, expect, beforeEach } from "bun:test";
import { setupUseCaseTest, f } from "../../helpers/test-utils";

// Setup mocks BEFORE importing use cases
const t = setupUseCaseTest();

describe("createTableUseCase", () => {
  beforeEach(() => t.reset());

  test("creates table successfully", async () => {
    // 1. Create test data with factories
    const restaurant = f.restaurant();
    const tableData = { number: 1, capacity: 4 };
    const createdTable = f.table({ ...tableData, restaurantId: restaurant.id });

    // 2. Setup mock return values
    t.mock.restaurant.getActive.mockResolvedValue(restaurant);
    t.mock.table.findByRestaurantAndNumber.mockResolvedValue(null);
    t.mock.table.create.mockResolvedValue(createdTable);

    // 3. Import REAL use case (uses mocked modules)
    const { createTableUseCase } = await import(
      "../../../src/modules/tables/application/create-table.use-case"
    );

    // 4. Execute use case
    const result = await createTableUseCase(t.auth.admin(), tableData);

    // 5. Assert results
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

**Key Benefits**:
- Tests actual production code, not re-implemented logic
- 70% less verbose than legacy approach
- Fast execution (<100ms per test)
- Easy to write with factory functions (`f.restaurant()`, `f.table()`)
- Clear mock setup: `t.mock.repository.method.mockResolvedValue(value)`

**Available Utilities**:
- `setupUseCaseTest()` - Sets up mocked dependencies
- `f.restaurant()`, `f.table()`, `f.reservation()` - Factory functions
- `t.auth.admin()`, `t.auth.member()` - Auth context helpers
- `t.mock.*` - Repository and service mocks
- `t.reset()` - Reset all mocks between tests

### 2. Integration Tests

**Purpose**: Test database operations with real queries in isolated transactions.

**Location**: `test/integration/repositories/{module}.repository.test.ts`

**CRITICAL - Database Isolation**: ALL integration tests MUST use `runInTestTransaction()` wrapper to ensure automatic rollback. This guarantees zero data persistence after test completion.

**Pattern - Use `runInTestTransaction()` for automatic rollback:**
```typescript
import { describe, expect, test } from "bun:test";
import { runInTestTransaction } from "../../helpers/db-transaction";
import { TableRepository } from "../../../src/modules/tables/infra/table.repository";
import { tables, restaurants, users } from "../../../src/db/schemas";

describe("TableRepository - Integration Tests", () => {
  test("creates and retrieves table", async () => {
    await runInTestTransaction(async (txDb) => {
      // Create test data in transaction
      const [user] = await txDb.insert(users).values({
        clerkUserId: `user_test_${Date.now()}`,
        firstName: "Test",
        lastName: "User",
        email: `test-${Date.now()}@example.com`,
      }).returning();

      const [restaurant] = await txDb.insert(restaurants).values({
        ownerId: user.id,
        clerkOrgId: `org_test_${Date.now()}`,
        name: "Test Restaurant",
        slug: `test-${Date.now()}`,
      }).returning();

      const [table] = await txDb.insert(tables).values({
        restaurantId: restaurant.id,
        number: 1,
        capacity: 4,
      }).returning();

      // Assert using real repository
      const retrieved = await TableRepository.findById(table.id);

      expect(retrieved).toBeDefined();
      expect(retrieved!.number).toBe(1);
      expect(retrieved!.capacity).toBe(4);
      
      // Auto-rollback happens - no cleanup needed!
    });
  });

  test("update - sets updatedAt timestamp", async () => {
    await runInTestTransaction(async (txDb) => {
      const [user] = await txDb.insert(users).values({...}).returning();
      const [restaurant] = await txDb.insert(restaurants).values({...}).returning();
      
      const [table] = await txDb.insert(tables).values({
        restaurantId: restaurant.id,
        number: 1,
        capacity: 4,
      }).returning();

      const updated = await TableRepository.update(table.id, {
        capacity: 6,
      });

      expect(updated.capacity).toBe(6);
      expect(updated.updatedAt).not.toBeNull();
      
      // Auto-rollback!
    });
  });
});
```

**Key Features**:
- ✅ Real database queries via Drizzle ORM
- ✅ Automatic transaction rollback (no cleanup needed)
- ✅ Tests actual repository implementation
- ✅ Medium speed (1-5s per test)
- ✅ Zero data persistence after test

**CRITICAL: NEVER use TestDataTracker or TestFactory - they are deprecated**

### 3. E2E Tests

**Purpose**: Full stack tests against real services.

**Location**: `test/{module}/{module}.routes.test.ts` or `test/e2e/`

**CRITICAL - Manual Cleanup Required**: E2E tests DO NOT use transactions and operate on the real database. You MUST manually delete all created resources at the end of each test to ensure zero data persistence.

**Pattern**:
```typescript
import { describe, expect, test } from "bun:test";
import { Elysia } from "elysia";
import { EntityController } from "../../src/modules/entities/infra/entity.controller";
import { errorHandler } from "../../src/modules/shared/infra/error-handler.middleware";

describe("Entity Routes", () => {
  const app = new Elysia().use(errorHandler).use(EntityController);
  const token = process.env.CLERK_TEST_TOKEN || "";
  
  test("POST /entities - creates entity", async () => {
    const response = await app.handle(
      new Request("http://localhost/entities", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ name: "Test Entity" }),
      })
    );
    
    expect(response.status).toBe(200);
    const entity = await response.json();
    expect(entity.name).toBe("Test Entity");
    
    // Cleanup required for E2E tests
    await EntityRepository.delete(entity.id);
  });
});
```

**⚠️ IMPORTANT**: Always delete test data in E2E tests. Unlike integration tests which use transactions, E2E tests persist data to the real database. Cleanup is NOT optional.

**When to Use**:
- Critical user flows
- Webhook synchronization
- Third-party API integration
- Smoke tests

### Best Practices

**1. Test Independence**
- Each test should be independent
- Don't rely on execution order
- Use `runInTestTransaction()` for integration tests (automatic rollback)
- Manually delete ALL created resources in E2E tests (no transactions)
- Verify database is clean after test suite completes

**2. Descriptive Test Names**
```typescript
// ❌ Bad
test("test1", async () => {...});

// ✅ Good
test("throws ValidationError when party size exceeds table capacity", async () => {...});
```

**3. Arrange-Act-Assert Pattern**
```typescript
test("creates reservation with confirmation code", async () => {
  // Arrange
  const restaurant = f.restaurant();
  t.mock.restaurant.getActive.mockResolvedValue(restaurant);

  // Act
  const result = await createReservationUseCase(t.auth.member(), input);

  // Assert
  expect(result.confirmationCode).toMatch(/^[A-Z0-9]{8}$/);
});
```

**4. Use Test Data Factories**
```typescript
import { f } from "../../helpers/test-utils";

// ✅ Use factories with sensible defaults
const restaurant = f.restaurant();
const table = f.table({ capacity: 10 });
const reservation = f.reservation({ partySize: 6 });
```

**5. Error Testing**
```typescript
// ✅ Test specific error types/messages
test("rejects invalid email format", async () => {
  await expect(createUser({ email: "invalid" }))
    .rejects.toThrow("Invalid email format");
});
```

### Test Scripts

```bash
# Run all tests
bun test

# Unit tests only (fast, recommended for development)
bun run test:unit

# Integration tests only
bun run test:integration

# E2E tests only
bun run test:e2e

# Fast mode (unit + integration, no E2E)
bun run test:fast

# With coverage
bun run test:coverage
```

### Performance Targets

- **Unit tests**: <100ms per test
- **Integration tests**: 1-5s per test
- **E2E tests**: 10-60s per test
- **Total suite**: <5 minutes

### Testing Anti-Patterns (DO NOT DO)

❌ **Using manual cleanup instead of transactions**
```typescript
// WRONG - Manual cleanup can fail
test("creates user", async () => {
  const user = await db.insert(users).values({...}).returning();
  try {
    expect(user).toBeDefined();
  } finally {
    await db.delete(users).where(eq(users.id, user.id)); // May fail!
  }
});

// CORRECT - Use automatic transaction rollback
test("creates user", async () => {
  await runInTestTransaction(async (txDb) => {
    const [user] = await txDb.insert(users).values({...}).returning();
    expect(user).toBeDefined();
    // Auto-rollback - no cleanup needed!
  });
});
```

❌ **Code duplication in tests**
```typescript
// WRONG - Duplicating setup logic
test("test 1", async () => {
  const restaurant = { id: "123", name: "Test" };
  // ... test
});
test("test 2", async () => {
  const restaurant = { id: "123", name: "Test" };
  // ... test
});

// CORRECT - Use factories
test("test 1", async () => {
  const restaurant = f.restaurant();
  // ... test
});
```

❌ **Re-implementing use case logic in tests**
```typescript
// WRONG - Testing mock logic, not production code
test("creates reservation", async () => {
  const result = await mockImplementation(input); // Not real use case
});

// CORRECT - Testing real use case
test("creates reservation", async () => {
  const { createReservationUseCase } = await import("...");
  const result = await createReservationUseCase(t.auth.member(), input);
});
```

❌ **Shared state between tests**
```typescript
// WRONG - Global state breaks parallelization
let sharedRestaurant: any;
test("test 1", async () => { sharedRestaurant = ...; });
test("test 2", async () => { /* uses sharedRestaurant */ });

// CORRECT - Isolated state
test("test 1", async () => {
  const restaurant = f.restaurant();
  // ...
});
```

❌ **Forgetting to clean up E2E test data**
```typescript
// WRONG - E2E test without cleanup (leaves data in DB)
test("creates order via API", async () => {
  const response = await app.handle(new Request(...));
  expect(response.status).toBe(200);
  const order = await response.json();
  // ❌ Test data stays in database forever!
});

// CORRECT - Always clean up E2E test data
test("creates order via API", async () => {
  const response = await app.handle(new Request(...));
  expect(response.status).toBe(200);
  const order = await response.json();
  
  // ✅ Cleanup - delete all created resources
  await OrderRepository.delete(order.id);
});
```

## Creating New Modules

When creating a new module, follow this checklist:

### 1. Domain Layer
- [ ] Create `{entity}.entity.ts` with TypeBox schema
- [ ] Create `{entity}.repository.ts` interface
- [ ] Define entity types and business rules

### 2. Application Layer
- [ ] Create `{entity}.dto.ts` with input/output DTOs
- [ ] Create use case files (one per operation)
- [ ] Create `index.ts` with centralized exports
- [ ] Document all use cases with JSDoc

### 3. Infrastructure Layer
- [ ] Implement repository in `{entity}.repository.ts`
- [ ] Create controller in `{entity}.controller.ts`
- [ ] Add routes to `src/app.routes.ts`

### 4. Database Schema
- [ ] Create schema in `src/db/schemas/{entities}.ts`
- [ ] Define relationships with other tables
- [ ] Add indexes for performance
- [ ] Run migrations: `bun run db:push`

### 5. Testing
- [ ] Create unit tests in `test/unit/{module}/{module}.use-cases.test.ts`
- [ ] Create integration tests in `test/integration/repositories/{module}.repository.test.ts`
- [ ] Create E2E tests if needed

## TypeBox Validation Patterns

### Entity Schemas

**CRITICAL: All entity fields MUST include `description` property for documentation.**

```typescript
import { type Static, t } from "elysia";

/**
 * Entity Name
 *
 * Brief description of what this entity represents.
 *
 * Main fields:
 * - field1: Description of field1
 * - field2: Description of field2
 *
 * Business rules:
 * - Rule 1
 * - Rule 2
 */
export const EntityEntity = t.Object({
  id: t.String({
    format: "uuid",
    description: "Unique entity ID",
  }),
  restaurantId: t.String({
    format: "uuid",
    description: "Owner restaurant ID",
  }),
  name: t.String({
    minLength: 2,
    maxLength: 100,
    description: "Entity name",
  }),
  description: t.Nullable(
    t.String({
      maxLength: 500,
      description: "Detailed entity description",
    }),
  ),
  isActive: t.Boolean({
    default: true,
    description: "Flag indicating if entity is active",
  }),
  createdAt: t.Date({
    description: "Record creation timestamp",
  }),
  updatedAt: t.Nullable(
    t.Date({
      description: "Last update timestamp",
    }),
  ),
});

export type Entity = Static<typeof EntityEntity>;
```

**Entity Documentation Standards:**
1. ✅ **JSDoc comment** above entity with description, main fields, and business rules
2. ✅ **description property** on EVERY field (required)
3. ✅ **Validation constraints** where applicable (minLength, maxLength, minimum, maximum, format, pattern)
4. ✅ **JSONB objects** use `t.Object()` or `t.Record(t.String(), t.Unknown())`
5. ✅ **Enums** use `t.Union([t.Literal("value1"), t.Literal("value2")])` with description
6. ✅ **Nullable fields** wrap with `t.Nullable()`, optional fields use `t.Optional()`
7. ✅ **Export type** using `Static<typeof EntityEntity>`

### Input DTOs

```typescript
export const CreateEntityDTO = t.Object({
  name: t.String({ minLength: 2, maxLength: 100 }),
  description: t.Optional(t.String({ maxLength: 500 })),
  price: t.Number({ minimum: 0 }),
  tags: t.Optional(t.Array(t.String())),
});

export type CreateEntityInput = Static<typeof CreateEntityDTO>;
```

### Common Validations

```typescript
// Email
t.String({ format: "email" })

// Phone (Brazilian format)
t.String({ pattern: "^\\+55\\d{10,11}$" })

// UUID
t.String({ format: "uuid" })

// URL
t.String({ format: "uri" })

// Date/Time
t.String({ format: "date-time" })

// Nullable field
t.Nullable(t.String())

// Optional field
t.Optional(t.String())

// Union (enum-like)
t.Union([t.Literal("active"), t.Literal("inactive")])

// Numeric constraints
t.Number({ minimum: 0, maximum: 100 })

// String length
t.String({ minLength: 2, maxLength: 50 })

// Array
t.Array(t.String())

// JSONB object
t.Record(t.String(), t.Unknown())
```

## Database Relationships with Drizzle

### Defining Relationships

```typescript
import { relations } from "drizzle-orm/relations";
import { restaurants } from "./restaurants";
import { menuItems } from "./menuItems";

export const menuItemsRelations = relations(menuItems, ({ one, many }) => ({
  // Many-to-one
  restaurant: one(restaurants, {
    fields: [menuItems.restaurantId],
    references: [restaurants.id],
  }),
  
  // One-to-many
  orderItems: many(orderItems),
}));
```

### Common Query Patterns

```typescript
// Simple select
const users = await db.select().from(users).where(eq(users.id, id));

// With join
const items = await db
  .select()
  .from(menuItems)
  .innerJoin(categories, eq(menuItems.categoryId, categories.id))
  .where(eq(menuItems.restaurantId, restaurantId));

// Pagination
const items = await db
  .select()
  .from(menuItems)
  .limit(limit)
  .offset(offset)
  .orderBy(menuItems.createdAt);

// Count
const result = await db
  .select({ count: count() })
  .from(menuItems)
  .where(eq(menuItems.restaurantId, restaurantId));

// Multiple conditions
const items = await db
  .select()
  .from(menuItems)
  .where(and(
    eq(menuItems.restaurantId, restaurantId),
    eq(menuItems.isActive, true),
    eq(menuItems.status, "available")
  ));

// Update with returning
const updated = await db
  .update(menuItems)
  .set({ name: "New Name", updatedAt: new Date() })
  .where(eq(menuItems.id, id))
  .returning();
```

## Environment Variables

Required environment variables:

```bash
# Database
DATABASE_URL="postgresql://user:password@host:port/database"

# Clerk Authentication
CLERK_PUBLISHABLE_KEY="pk_test_..."
CLERK_SECRET_KEY="sk_test_..."
CLERK_WEBHOOK_SECRET="whsec_..."

# Supabase (for webhooks)
SUPABASE_URL="https://xxx.supabase.co"
SUPABASE_SERVICE_ROLE_KEY="eyJ..."

# Testing (optional)
CLERK_TEST_TOKEN="your-test-jwt-token"
CLERK_TEST_USER_ID="user_xxxxx"
```

## Code Style Guidelines

### Prefer Libraries Over Manual Implementations

**CRITICAL RULE**: Always prefer well-tested libraries over manual implementations to reduce code complexity and potential bugs.

**Examples:**

❌ **WRONG - Manual regex for UUID validation:**
```typescript
const UUID_V4_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
if (!UUID_V4_REGEX.test(value)) { ... }
```

✅ **CORRECT - Use uuid library:**
```typescript
import { validate as uuidValidate, version as uuidVersion } from "uuid";
const isValidUuidV4 = (value: string) => uuidValidate(value) && uuidVersion(value) === 4;
```

**Guidelines:**
1. ✅ Use `uuid` library for UUID generation and validation
2. ✅ Use `validator` library for email, URL, phone validation
3. ✅ Use `date-fns` or `dayjs` for date manipulation
4. ✅ Use `lodash` for complex object/array operations
5. ❌ Never write manual regex for common patterns (emails, UUIDs, URLs, phones)
6. ❌ Never implement hashing/crypto manually - use `crypto` or dedicated libraries

**Why?**
- Libraries are battle-tested with edge cases
- Reduces code to maintain
- Better error handling
- Consistent behavior across codebase

## Common Pitfalls to Avoid

### 1. DO NOT Access Other Entity's Repository Directly

❌ Wrong:
```typescript
// create-menu-item.use-case.ts
import { MenuCategoryRepository } from "@/modules/menu-categories/infra/menu-category.repository";

export const createMenuItemUseCase = async (authContext, data) => {
  // ❌ BAD: Use case accessing another entity's repository
  const category = await MenuCategoryRepository.findById(data.categoryId);
  if (!category) throw new Error("Category not found");
  // ...
};
```

✅ Correct:
```typescript
// create-menu-item.use-case.ts
import { validateCategoryOwnershipUseCase } from "@/modules/menu-categories/application";

export const createMenuItemUseCase = async (authContext, data) => {
  // ✅ GOOD: Use case calling another entity's use case
  if (data.categoryId) {
    await validateCategoryOwnershipUseCase(data.categoryId, restaurant.id);
  }
  // ...
};
```

### 2. DO NOT Update DB Directly for Clerk-Managed Fields

❌ Wrong:
```typescript
await UserRepository.update(id, { firstName: "John" });
```

✅ Correct:
```typescript
await clerkClient.users.updateUser(clerkUserId, { firstName: "John" });
// Webhook will sync to DB automatically
```

### 3. DO NOT Skip Permission Checks

❌ Wrong:
```typescript
export const deleteRestaurantUseCase = async (restaurantId: string) => {
  await RestaurantRepository.delete(restaurantId);
};
```

✅ Correct:
```typescript
export const deleteRestaurantUseCase = async (
  authContext: SessionAuthObject
) => {
  ensureAdmin(authContext);
  const orgId = ensureActiveOrganization(authContext.orgId);
  // ... deletion logic
};
```

### 4. DO NOT Put Business Logic in Controllers

❌ Wrong:
```typescript
.post("/", async ({ auth, body }) => {
  const restaurant = await getActiveRestaurant(auth());
  const existing = await EntityRepository.findByName(body.name);
  if (existing) throw new Error("Already exists");
  return await EntityRepository.create({ ...body, restaurantId: restaurant.id });
});
```

✅ Correct:
```typescript
.post("/", async ({ auth, body }) => {
  return await createEntityUseCase(auth(), body);
});
```

### 5. DO NOT Forget to Export from index.ts

Always export use cases and DTOs from `application/index.ts`:

```typescript
// application/index.ts
export { createEntityUseCase } from "./create-entity.use-case";
export { updateEntityUseCase } from "./update-entity.use-case";
export type { CreateEntityInput, UpdateEntityInput } from "./entity.dto";
export { CreateEntityDTO, UpdateEntityDTO } from "./entity.dto";
```

### 6. DO NOT Mix Domain Types with DTOs

❌ Wrong:
```typescript
export const createEntityUseCase = async (
  authContext: SessionAuthObject,
  data: CreateEntityDTO // DTO schema, not type
): Promise<Entity> => { ... };
```

✅ Correct:
```typescript
export const createEntityUseCase = async (
  authContext: SessionAuthObject,
  data: CreateEntityInput // Extracted type from DTO
): Promise<Entity> => { ... };
```

## Quick Reference: File Templates

### Use Case Template

```typescript
import type { SessionAuthObject } from "elysia-clerk";
import { requirePermission } from "@/modules/shared/infra/permissions";
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";
import type { Entity } from "../domain/entity.entity";
import type { CreateEntityInput } from "./entity.dto";

export const createEntityUseCase = async (
  authContext: SessionAuthObject,
  data: CreateEntityInput
): Promise<Entity> => {
  const restaurant = await getActiveRestaurant(authContext);
  await requirePermission(authContext, restaurant.id, "entities", "create");
  
  // Business logic here
  
  return entity;
};
```

### Controller Template

```typescript
import Elysia, { t } from "elysia";
import { authPlugin } from "@/modules/shared/infra/auth.middleware";
import { CreateEntityDTO, createEntityUseCase } from "../application";
import { EntityEntity } from "../domain/entity.entity";

export const EntityController = new Elysia({ prefix: "/entities" })
  .use(authPlugin)
  .post(
    "/",
    async ({ auth, body }) => await createEntityUseCase(auth(), body),
    {
      body: CreateEntityDTO,
      response: { 200: EntityEntity },
      detail: {
        tags: ["Entities"],
        summary: "Create entity",
        security: [{ bearerAuth: [] }],
      },
    }
  );
```

### Unit Test Template

```typescript
import { describe, test, expect, beforeEach } from "bun:test";
import { setupUseCaseTest, f } from "../../helpers/test-utils";

const t = setupUseCaseTest();

describe("createEntityUseCase", () => {
  beforeEach(() => t.reset());

  test("creates entity successfully", async () => {
    const restaurant = f.restaurant();
    const entity = f.entity({ restaurantId: restaurant.id });

    t.mock.restaurant.getActive.mockResolvedValue(restaurant);
    t.mock.entity.create.mockResolvedValue(entity);

    const { createEntityUseCase } = await import(
      "../../../src/modules/entities/application/create-entity.use-case"
    );

    const result = await createEntityUseCase(t.auth.admin(), { name: "Test" });

    expect(result.id).toBe(entity.id);
  });
});
```

---

## Questions or Clarifications?

If you need clarification on any pattern or have questions about implementing a specific feature, feel free to ask. This project values consistency and maintainability, so following these patterns helps keep the codebase clean and predictable.
