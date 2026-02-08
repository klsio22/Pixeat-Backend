# Test Helpers Documentation

## Token Validation Test

### Overview

The `token-validator.test.ts` file provides a comprehensive validation suite that **MUST** run before all other tests to ensure the test environment is properly configured.

### What It Validates

1. ✅ **CLERK_TEST_TOKEN** environment variable exists
2. ✅ Token is a valid JWT format (3 parts)
3. ✅ Token contains valid `userId` (sub claim) starting with `user_`
4. ✅ Token contains valid `orgId` (org_id claim) starting with `org_`
5. ✅ User exists in database (synced from Clerk webhook)
6. ✅ Restaurant exists in database (synced from Clerk webhook)
7. ✅ User has access to the restaurant organization

### Running the Validation

#### Before All Tests (Recommended)

```bash
# Run validation first
bun run test:validate

# Run all tests after validation passes
bun test
```

#### Combined Command

```bash
# Validate and run all tests in sequence
bun run test:all
```

#### Standalone Validation

```bash
# Just check token validity
bun test test/helpers/token-validator.test.ts
```

### Expected Output

When successful, you'll see:

```
✅ Test User ID: user_xxxxx
✅ Test Org ID: org_xxxxx
✅ Test User found in DB: { id: "...", email: "...", ... }
✅ Test Restaurant found in DB: { id: "...", name: "...", ... }

============================================================
🧪 TEST ENVIRONMENT CONFIGURATION
============================================================

📋 Token Information:
  • User ID (Clerk): user_xxxxx
  • Org ID (Clerk): org_xxxxx

👤 Test User:
  • Internal ID: uuid
  • Email: test@example.com
  • Name: Test User

🏪 Test Restaurant:
  • Internal ID: uuid
  • Name: Test Restaurant
  • Slug: test-restaurant
  • Status: Active

============================================================
✅ All validations passed! Tests can proceed.
============================================================
```

### Common Errors & Solutions

#### ❌ Error: CLERK_TEST_TOKEN not set

**Problem**: Environment variable is missing.

**Solution**:
```bash
# Copy .env.example to .env
cp .env.example .env

# Add your test token to .env
CLERK_TEST_TOKEN="your_jwt_token_here"
```

#### ❌ Error: Token does not contain org_id

**Problem**: The JWT token doesn't have an active organization.

**Solution**:
1. Log into Clerk Dashboard
2. Select a user that belongs to an organization
3. Generate a new session token with `org_id` claim
4. Update `CLERK_TEST_TOKEN` in `.env`

#### ❌ Error: User not found in database

**Problem**: User exists in Clerk but not synced to database.

**Solution**:
1. Check if Clerk webhooks are configured correctly
2. Verify Supabase Edge Function is processing webhooks
3. Manually trigger sync or wait for webhook processing

#### ❌ Error: Restaurant not found in database

**Problem**: Organization exists in Clerk but not synced to database.

**Solution**:
1. Verify organization webhook (`organization.created`) was processed
2. Check Supabase Edge Function logs
3. Ensure organization has required fields (name, slug)

### Using Token Validation in Test Suites

#### Method 1: Helper Function (Recommended)

```typescript
import { validateTestToken } from "../helpers/token-validator.test";

describe("My Feature Tests", () => {
  let testData: {
    userId: string;
    orgId: string;
    userInternalId: string;
    restaurantId: string;
  };

  beforeAll(async () => {
    // Validates token and returns test data
    testData = await validateTestToken();
  });

  test("my test", () => {
    // Use testData.restaurantId, etc.
  });
});
```

#### Method 2: Manual Validation

```typescript
import { getTestUserId, getTestOrgId } from "../helpers/auth.helper";

describe("My Feature Tests", () => {
  beforeAll(() => {
    // Basic token check
    const userId = getTestUserId();
    const orgId = getTestOrgId();
    
    if (!orgId) {
      throw new Error("Test requires active organization");
    }
    
    console.log("Running tests with:", { userId, orgId });
  });
});
```

### Helper Functions

#### `getTestUserId()`
Extracts and returns the `sub` claim (userId) from `CLERK_TEST_TOKEN`.

```typescript
import { getTestUserId } from "../helpers/auth.helper";

const userId = getTestUserId(); // "user_xxxxx"
```

#### `getTestOrgId()`
Extracts and returns the `org_id` claim from `CLERK_TEST_TOKEN`.

```typescript
import { getTestOrgId } from "../helpers/auth.helper";

const orgId = getTestOrgId(); // "org_xxxxx" or undefined
```

#### `validateTestToken()`
Validates full environment and returns all test data.

```typescript
import { validateTestToken } from "../helpers/token-validator.test";

const {
  userId,           // Clerk user ID
  orgId,            // Clerk org ID
  userInternalId,   // Internal DB UUID
  restaurantId      // Internal restaurant UUID
} = await validateTestToken();
```

#### `createMockAuthContext()`
Creates a mock authentication context for use cases.

```typescript
import { createMockAuthContext } from "../helpers/auth.helper";

const authContext = createMockAuthContext(
  "user_123",   // userId
  "org_456",    // orgId (optional)
  "admin"       // role (optional, defaults to "admin")
);
```

### Best Practices

1. **Always run validation first** when setting up a new test environment
2. **Use `validateTestToken()`** in `beforeAll()` for complex test suites
3. **Cache validation results** to avoid repeated database queries
4. **Never commit** `.env` file with real tokens
5. **Rotate tokens** regularly for security

### CI/CD Integration

In your GitHub Actions or CI pipeline:

```yaml
- name: Validate Test Token
  run: bun run test:validate
  env:
    CLERK_TEST_TOKEN: ${{ secrets.CLERK_TEST_TOKEN }}
    DATABASE_URL: ${{ secrets.DATABASE_URL }}

- name: Run Tests
  run: bun test
  if: success()
```

### Troubleshooting

Run validation with verbose output:

```bash
# See detailed logs
bun test test/helpers/token-validator.test.ts --verbose

# Check environment variables
echo $CLERK_TEST_TOKEN | cut -d. -f2 | base64 -d | jq
```

### Related Files

- `auth.helper.ts` - Token decoding and mock auth utilities
- `test-client.ts` - HTTP client for API testing
- `../restaurants/restaurants.routes.test.ts` - Example usage

---

**Last Updated**: Token validation test suite implementation  
**Author**: Pixeat Backend Team
