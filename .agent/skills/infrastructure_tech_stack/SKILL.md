---
description: Infrastructure and Technology Stack Guidelines
---

# Infrastructure and Technology Stack

This skill outlines the core technology stack, environment configuration, and code style guidelines for infrastructure-related tasks.

## Core Technology Stack

- **Runtime**: Bun v1.3.2
- **Framework**: Elysia (TypeScript-first web framework)
- **Authentication**: Clerk (@clerk/backend, elysia-clerk)
- **Database**: PostgreSQL via Supabase
- **ORM**: Drizzle ORM
- **Validation**: TypeBox (Elysia's built-in)
- **Architecture**: Clean Architecture with DDD principles

## Code Style Guidelines

### Validations and Utilities

**CRITICAL RULE**: Always prefer well-tested libraries over manual implementations to reduce code complexity and potential bugs.

- **UUIDs**: Use the `uuid` library for generation and validation. Do NOT use manual regex.
  ```typescript
  import { validate as uuidValidate, version as uuidVersion } from "uuid";
  const isValidUuidV4 = (value: string) => uuidValidate(value) && uuidVersion(value) === 4;
  ```

- **Strings**: Use the `validator` library for email, URL, and phone validation. Do NOT use manual regex for these common patterns.

- **Dates**: Use `date-fns` or `dayjs` for date manipulation.

- **Hashing/Crypto**: Use Node's `crypto` module or dedicated libraries. Do NOT implement manual hashing.

### Elysia Plugins

All Elysia applications must use the following standard plugins:

1.  **TypeBox**: For schema validation (included in Elysia).
2.  **Swagger**: For API documentation (via `detail` in route definitions).

Example controller setup:

```typescript
import Elysia, { t } from "elysia";
import { authPlugin } from "@/modules/shared/infra/auth.middleware";

export const ExampleController = new Elysia({ prefix: "/examples" })
  .use(authPlugin)
  .post(
    "/",
    async ({ auth, body }) => {
      // Implementation...
    },
    {
      body: CreateExampleDTO,
      response: { 200: ExampleEntity },
      detail: {
        tags: ["Examples"],
        summary: "Create example",
        description: "Creates a new example entity.",
        security: [{ bearerAuth: [] }],
      },
    }
  );
```

## Environment Configuration

The application requires the following environment variables. Ensure these are set in your `.env` file.

### Database
- `DATABASE_URL`: Connection string for PostgreSQL (e.g., `postgresql://user:password@host:port/database`).

### Clerk Authentication
- `CLERK_PUBLISHABLE_KEY`: Public key from Clerk dashboard.
- `CLERK_SECRET_KEY`: Secret key from Clerk dashboard.
- `CLERK_WEBHOOK_SECRET`: Secret for verifying Clerk webhooks.

### Supabase (External Services)
- `SUPABASE_URL`: URL for the Supabase project.
- `SUPABASE_SERVICE_ROLE_KEY`: Service role key for administrative access (used for webhooks/sync).

### Testing (Optional)
- `CLERK_TEST_TOKEN`: JWT token for testing.
- `CLERK_TEST_USER_ID`: User ID for testing contexts.
