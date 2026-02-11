---
description: Enforce Clean Architecture principles (Domain, Application, Infrastructure layers) and standardization.
---

# Clean Architecture Skill

This skill ensures that all code in the Pixeat Backend follows strict Clean Architecture principles.

## 1. Core Architecture Principles

### 3-Layer Structure
Every module must follow this strict hierarchy:

```
src/modules/{entity}/
├── domain/          # Entities, interfaces, business rules (framework-independent)
├── application/     # Use cases, DTOs, orchestration logic
└── infra/          # Controllers, repositories (impl), external integrations
```

**Dependency Rules:**
1.  **Domain Layer**: NO dependencies on other layers.
    -   Contains: Entities, Repository Interfaces, Domain Errors.
2.  **Application Layer**: Depends ONLY on Domain.
    -   Contains: Use Cases, DTOs, Application Services.
3.  **Infrastructure Layer**: Depends on Application and Domain.
    -   Contains: Controllers, Repository Implementations, External Services, Database Config.

### Module Organization
Each entity module contains:

1.  **Domain (`domain/`)**:
    -   `{entity}.entity.ts`: TypeBox schema and type definition.
    -   `{entity}.repository.ts`: Interface definitions (`I{Entity}Repository`).

2.  **Application (`application/`)**:
    -   `{entity}.dto.ts`: Input/Output DTOs.
    -   `*.use-case.ts`: One file per operation (e.g., `create-{entity}.use-case.ts`).
    -   `index.ts`: Centralized exports.

3.  **Infrastructure (`infra/`)**:
    -   `{entity}.controller.ts`: Elysia controllers/routes.
    -   `{entity}.repository.ts`: Drizzle ORM implementation of the repository interface.

## 2. Naming Conventions

### Files and Folders
-   **Files**: kebab-case (`create-restaurant.use-case.ts`, `user-profile.entity.ts`).
-   **Folders**: kebab-case (`user-profiles`, `order-items`).

### Code Identifiers
-   **Classes/Interfaces**: PascalCase (`RestaurantEntity`, `IUserRepository`).
-   **Variables/Functions**: camelCase (`createRestaurant`, `userId`).
-   **Database Columns**: snake_case (`clerk_user_id`, `created_at`).

### Standard Patterns
-   **Entity**: `{Entity}Entity`
-   **Repo Interface**: `I{Entity}Repository`
-   **Repo Implementation**: `{Entity}Repository` (The instance is exported).
-   **DTOs**: `{Operation}{Entity}DTO`
-   **Use Case**: `{operation}{Entity}UseCase`
-   **Controller**: `{Entity}Controller`

## 3. Component Responsibilities & Verification

### Domain Layer (Entities)
-   **Must** use TypeBox for validation schemas.
-   **Must** include `description` property for every field.
-   **Must** export both the schema (`const`) and the type (`type`).

```typescript
export const EntityEntity = t.Object({
  id: t.String({ format: "uuid", description: "Unique entity ID" }),
  // ...
});
export type Entity = Static<typeof EntityEntity>;
```

### Application Layer (Use Cases)
-   **Single Responsibility**: One use case = One business operation.
-   **Dependency Management**: Import the repository implementation directly from the module's own `infra` layer (Elysia does not provide DI).
-   **Cross-Module Communication**: Use Cases must NEVER import repositories from other modules. If logic from another module is required, call that module's Use Case.
-   **Validation**:
    1.  Authentication (`authContext`).
    2.  Organization Context (`orgId`).
    3.  Permissions (`requirePermission`).
    4.  Business Rules.
-   **Return Types**: Return Domain Entities, NOT DTOs.

### Infrastructure Layer (Controllers)
-   **Framework**: Use Elysia.
-   **Auth**: Always use `authPlugin` for protected routes.
-   **Responsibility**:
    1.  Extract data from request (body, query, params).
    2.  Call Use Case.
    3.  Return result (formatted if necessary).
    4.  Handle HTTP specific errors (global error handler does most of this).
-   **RESTful Design**:
    -   **GET**: Retrieve resources.
    -   **POST**: Create resources.
    -   **PATCH**: Partial updates (status changes in body).
    -   **DELETE**: Remove resources.
    -   **URLs**: Nouns only (`/reservations`, NOT `/reservations/cancel`).

### Infrastructure Layer (Repositories)
-   **Implementation**: Use Drizzle ORM.
-   **Return Types**: Domain Entities (`as Entity`).
-   **Hard Deletes**: Use `db.delete()` NOT soft deletes.
-   **Updates**: Use `.returning()` to get updated data.

## 4. RESTful API Checklist
When creating or reviewing controllers:
-   [ ] No action verbs in URLs (`/cancel`, `/confirm`).
-   [ ] Status changes via `PATCH` with body `{ status: "..." }`.
-   [ ] Resource names are plural nouns.
-   [ ] HTTP methods match semantics (GET, POST, PATCH, DELETE).
