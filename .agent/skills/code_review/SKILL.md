---
description: A comprehensive guide for reviewing Pull Requests (PRs) to ensure adherence to Clean Architecture, security standards, and coding conventions in the Pixeat project.
---

# Code Reviewer Skill

This skill outlines the standards and checks required when reviewing code for the Pixeat project. It serves as a checklist and guide to ensure high-quality, secure, and architecturally sound contributions.

## 1. Architectural Integrity

### Layer Boundaries
- [ ] **Strict Layering**: Verify that imports adhere to the dependency rule:
    -   `Domain` must NOT import from `Application` or `Infrastructure`.
    -   `Application` must NOT import from `Infrastructure` (except for types/interfaces if absolutely necessary, but generally should only import `Domain`).
    -   `Infrastructure` can import from `Domain` and `Application`.
- [ ] **No Cross-Domain Infra Access**:
    -   ❌ `Application` (Use Case) checking `OtherModuleRepository`.
    -   ✅ `Application` (Use Case) calling `OtherModuleUseCase`.
- [ ] **Business Logic Placement**:
    -   Ensure business logic (validations, rules, calculations) is in **Use Cases** or **Entities**.
    -   ❌ **Controllers** should only handle HTTP req/res, strict validation, and calling use cases.
    -   ❌ **Repositories** should only handle DB operations.

### Cross-Cutting Concerns
- [ ] **DTOs**: Ensure DTOs are defined in the `Application` layer (or `Domain` if simple) and used in Controllers.
- [ ] **Entities**: Domain entities should be pure TypeBox schemas.

## 2. Code Standards & Naming

### Naming Conventions
- [ ] **Files**: `kebab-case.ts` (e.g., `create-user.use-case.ts`).
- [ ] **Classes/Types**: `PascalCase` (e.g., `UserEntity`, `CreateUserDTO`).
- [ ] **Variables/Functions**: `camelCase`.
- [ ] **Interfaces**: Prefix with `I` (e.g., `IUserRepository`).

### Type Safety
- [ ] **TypeBox**: Ensure TypeBox is used for structural validation (Entities, DTOs).
- [ ] **Explicit Returns**: All public functions (Use Cases, Repositories, Controller handlers) must have explicit return types.
- [ ] **No `any`**: Avoid `any` strictly. Use `unknown` with narrowing if dynamic typing is needed.

## 3. Security & Authentication

### Authentication
- [ ] **Clerk Integration**:
    -   Verify `clerkClient` is used for **mutations** of user/org data (e.g., changing names, roles).
    -   **NEVER** update Clerk-managed fields (email, name, roles) directly in the DB.
    -   **ALWAYS** sync local DB versions via Webhooks (ensure logic handles this if touching related code).
- [ ] **Session Context**:
    -   Use cases should receive `SessionAuthObject`.
    -   Controllers should extract it via `.use(authPlugin)`.

### Authorization
- [ ] **Permission Checks**:
    -   Every Use Case changing data MUST call `requirePermission` or `ensureAdmin` early in the execution flow.
    -   Read operations should also verify access (e.g., `ensureActiveOrganization`).
- [ ] **No External IDs as Foreign Keys**:
    -   Ensure database schemas use internal `UUID`s for foreign keys.
    -   External IDs (Clerk IDs) should only be stored as reference fields and indexed.

## 4. Database & Persistence

### Drizzle ORM
- [ ] **Hard Deletes**: Verify `delete` is used, NOT soft deletes (unless specifically justified by a unique requirement, but standard is Hard Delete).
- [ ] **Returning**: Updates and Deletes should use `.returning()` to provide feedback/confirmation.
- [ ] **Repositories**:
    -   Should be Singletons (`export const XRepository = new XRepositoryImpl()`).
    -   Should implement Domain interfaces.

## 5. Testing Standards

### Test Coverage
- [ ] **Use Cases**: Must have Unit Tests mocking dependencies (Repositories).
- [ ] **Repositories**: Must have Integration Tests using real DB (wrapped in transactions).
- [ ] **Controllers**: Should have E2E tests for critical paths.

### Test Quality
- [ ] **Mocks**: Ensure mocks in unit tests are strictly typed and reset between tests.
- [ ] **Assertions**: Check for meaningful assertions (not just "it calls the function").

## 6. Common Code Review Flags to Watch For

-   **"Magic Numbers/Strings"**: Require constants for permissions, roles, or status values.
-   **Console Logs**: Remove `console.log` in production code (use a proper logger if needed).
-   **Commented Out Code**: Remove it.
-   **Large Functions**: Suggest breaking down Use Cases if they exceed ~50-60 lines of logic (excluding imports/types).
