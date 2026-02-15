---
description: Enforce strict business rules and domain logic (External IDs, Data Sync, Testing).
---

# Domain Business Rules Skill

This skill ensures that all business logic in the Pixeat Backend follows strict domain rules and policies.

## 1. External Integrations (Clerk & Others)

### External IDs
**CRITICAL RULE**: The system must NEVER use external service IDs (like Clerk IDs) as foreign keys or primary identifiers in the database.

-   **Pattern**: Always convert External IDs to Internal UUIDs before storing/using in relations.
-   **Storage**: Store external IDs only in their source entity (e.g., `users.clerk_user_id`).
-   **Lookups**: Index external ID columns for fast retrieval.

```typescript
// ✅ CORRECT: Use internal UUID
await AuditLogRepository.create({ userId: internalUserId });

// ❌ WRONG: Using Clerk ID directly
await AuditLogRepository.create({ userId: "user_xxx" });
```

### Dual Data Management
-   **Clerk Managed**: `firstName`, `lastName`, `email`, `avatarUrl`.
    -   Update via `clerkClient`.
    -   Sync to DB via Webhooks.
-   **App Managed**: `phone`, `metadata`, `settings`.
    -   Update directly in DB.

**Update Pattern**:
Separate fields in DTOs (`clerkFields`, `appFields`). Update Clerk fields via API, App fields via Repository.

## 2. Cross-Entity Communication

### Use Case Interaction
**CRITICAL RULE**: When a use case needs data/validation from another entity, it must call that entity's **use case**, NOT its repository directly.

-   **Why**: Encapsulation, Maintainability, Testability.
-   **Allowed**:
    -   Import repositories from **OWN** domain's infra layer.
    -   Import use cases from **OTHER** domains.
    -   Import shared helpers.

**Example**:
```typescript
// ✅ Correct
import { validateMenuItemsForOrderUseCase } from "@/modules/menu-items/application";
await validateMenuItemsForOrderUseCase(...);

// ❌ Wrong
import { MenuItemRepository } from "@/modules/menu-items/infra/menu-item.repository";
await MenuItemRepository.findById(...);
```

## 3. Database Policies

### Deletion Strategy
-   **Hard Deletes Only**: Use `DELETE FROM ...`. No soft deletes (`isActive = false`).
-   **Reason**: Save storage costs.
-   `isActive` field is for business logic only (e.g., hiding items), not for deletion.

### JSONB Usage
-   Use `t.Record` or `t.Object` in TypeBox schemas.
-   Use proper types in Drizzle schemas (`jsonb()`).
-   Use JSONB for flexible data (e.g., settings, metadata).

## 4. Error Handling

### Custom Errors
Location: `src/modules/shared/infra/errors.ts`

-   `AuthenticationError` -> 401
-   `PermissionError` -> 403
-   `NotFoundError` -> 404
-   `OrganizationError` -> 400
-   `ValidationError` -> 400

**Rule**: Throw specific errors in Use Cases. Let the global error handler manage HTTP responses. Do NOT catch errors in Controllers unless for specific transformation.

## 5. Security & Authorization

### Authentication
-   Extract `authContext` in Controller.
-   Pass `authContext` to Use Case.
-   Use helpers: `ensureAuthenticated(authContext)`.

### Authorization
-   **RBAC**: Admin vs Member.
-   **Granular Permissions**: JSONB based permissions.
-   **Helper**: `requirePermission(authContext, resourceId, "resource", "action")`.

**Pattern**:
1.  Validate Authentication.
2.  Validate Active Organization.
3.  Check Permissions.
4.  Execute Logic.

## 6. Testing Strategy

### Hierarchy
1.  **Unit Tests** (~60%):
    -   **Speed**: <100ms.
    -   **Scope**: Use Cases.
    -   **Mocks**: Mock all repositories/services.
    -   **Location**: `test/unit/{module}/{module}.use-cases.test.ts`.

2.  **Integration Tests** (~30%):
    -   **Speed**: 1-5s.
    -   **Scope**: Repositories, DB interactions.
    -   **Isolation**: Use `runInTestTransaction()` for automatic rollback.
    -   **Location**: `test/integration/repositories/{module}.repository.test.ts`.

3.  **E2E Tests** (~10%):
    -   **Speed**: 10s+.
    -   **Scope**: Full stack (Controller -> DB).
    -   **Cleanup**: MANUAL cleanup required (no transaction rollback).
    -   **Location**: `test/e2e/{module}.routes.test.ts`.

### Best Practices
-   **Factories**: Use `f.restaurant()`, `f.user()` helper factories.
-   **No Shared State**: Each test must be independent.
-   **Zero Persistence**: Always clean up (auto-rollback for integration, manual delete for E2E).
