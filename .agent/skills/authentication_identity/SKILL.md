---
name: Authentication & Identity
description: Guidelines for Clerk integration, JWT authentication flow, RBAC, granular permissions, and authorization helpers.
---

# Authentication & Identity

This skill outlines the authentication and authorization strategy for the Pixeat Backend, using Clerk for identity management and a custom two-level permission system.

## Authentication Flow

1.  **Client Request**: Sends JWT token via `Authorization: Bearer <token>` header.
2.  **Validation**: `authPlugin` (elysia-clerk) validates the token.
3.  **Context Extraction**: Controllers access `auth()` to retrieve the `SessionAuthObject`.
4.  **Use Case Injection**: Use cases receive `authContext: SessionAuthObject` as a mandatory parameter.

### Session Context Structure

```typescript
interface SessionAuthObject {
  userId: string;           // Clerk User ID
  orgId?: string;           // Clerk Organization ID (restaurant)
  orgRole?: "admin" | "member";
  // ... other session data
}
```

## Authorization System (Two-Level)

### Level 1: Role-Based (RBAC)
-   **admin**: Full access to all resources within the organization.
-   **member**: Restricted access, controlled by granular permissions.

### Level 2: Granular Permissions (JSONB)
Permissions are stored in a `permissions` JSONB column on the `organization_memberships` table.

```typescript
permissions: {
  restaurants: { update: true, delete: false },
  menuItems: { create: true, update: true, delete: false },
  orders: { create: true, update: true, delete: true },
  // ... other entities
}
```

## Mandatory Helpers

Always use these helpers located in `src/modules/shared/infra/permissions.ts` to enforce security rules.

| Helper | Purpose |
| :--- | :--- |
| `ensureAuthenticated(authContext)` | Validates that a user is logged in. Returns `userId`. |
| `ensureActiveOrganization(authContext.orgId)` | Validates that an organization is active in the session. Returns `orgId`. |
| `isAdmin(authContext)` | Returns `true` if the user has the `admin` role. |
| `requirePermission(authContext, resourceId, resource, action)` | Throws `PermissionError` if the user lacks the specific permission. |

### Usage Examples

**Admin-Only Operation:**
```typescript
export const deleteRestaurantUseCase = async (authContext: SessionAuthObject): Promise<boolean> => {
  ensureAdmin(authContext); // Enforces admin role
  const orgId = ensureActiveOrganization(authContext.orgId);
  // ... deletion logic
};
```

**Member with Permissions:**
```typescript
export const updateRestaurantUseCase = async (authContext: SessionAuthObject, input: UpdateRestaurantInput): Promise<Restaurant> => {
  const orgId = ensureActiveOrganization(authContext.orgId);
  const restaurant = await RestaurantRepository.findByClerkOrgId(orgId);
  
  // Validate specific permission
  await requirePermission(authContext, restaurant.id, "restaurants", "update");
  // ... update logic
};
```

## Clerk Integration

### Dual Data Management Strategy

-   **Clerk Management**: `firstName`, `lastName`, `email`, `avatarUrl`, `slug` (restaurants). Updated via Clerk API.
-   **App Management**: `phone`, `metadata`, `settings`, subscription details. Updated directly in DB.

### Critical Rules

1.  **Never Use External IDs as Foreign Keys**: Always convert Clerk IDs to internal UUIDs for database relationships.
2.  **No Manual Sync in Use Cases**: Webhooks handle synchronization of Clerk data to the database (`user.created`, `organization.updated`, etc.). **Do not** manually create/update the local user/organization record inside a use case when the trigger is a Clerk event (like signup).
3.  **Update Pattern**: When updating an entity that has both Clerk and App fields, separate the operations.

```typescript
// Example: Updating a Restaurant
const promises: Promise<unknown>[] = [];

// 1. Update Clerk fields (if present)
if (input.clerkFields) {
  promises.push(clerkClient.organizations.updateOrganization(orgId, input.clerkFields));
}

// 2. Update App fields (if present)
if (input.appFields) {
  promises.push(RestaurantRepository.update(restaurant.id, input.appFields));
}

await Promise.all(promises);
```
