# Webhook E2E Tests - Critical Infrastructure Validation

## Overview

This directory contains **critical end-to-end tests** that validate the Clerk webhook synchronization between Clerk and the PostgreSQL database via Supabase Edge Functions.

**⚠️ CRITICAL**: These tests **MUST** pass before any other tests run. If webhook sync is broken, all business logic fails because:
- Internal UUIDs won't exist (foreign key violations)
- Authorization checks fail (missing user/restaurant records)
- Audit logs break (can't convert Clerk IDs to internal UUIDs)

## Test Files

### 1. `user-webhooks.test.ts` (7 tests)
Tests user lifecycle webhooks:
- ✅ `user.created` → DB insert with all Clerk fields
- ✅ `user.updated` → DB update (firstName, lastName, avatarUrl)
- ✅ `user.deleted` → DB hard delete
- ✅ Uniqueness constraints
- ✅ Null value handling

**Status**: ✅ All tests passing (~21s)

### 2. `restaurant-webhooks.test.ts` (7 tests)
Tests organization (restaurant) lifecycle webhooks:
- ✅ `organization.created` → DB insert with owner lookup
- ✅ `organization.updated` → DB update (name, slug, avatarUrl)
- ✅ `organization.deleted` → Cascade delete (members, tables, orders)
- ✅ Uniqueness constraints
- ✅ Owner ID mapping from Clerk user

**Status**: ✅ All tests passing (~28s)

### 3. `restaurant-member-webhooks.test.ts` (6 tests)
Tests organization membership webhooks:
- ✅ `organizationMembership.created` → DB insert (admin/member)
- ✅ `organizationMembership.updated` → Role changes
- ✅ `organizationMembership.deleted` → Member removal
- ✅ Permission initialization

**Status**: ✅ All tests passing (~35s)

## Running the Tests

### Quick Start

```bash
# Run all critical webhook tests (recommended before any dev work)
bun run test:webhooks:critical

# Run specific test file
bun test test/webhooks/user-webhooks.test.ts
bun test test/webhooks/restaurant-webhooks.test.ts
bun test test/webhooks/restaurant-member-webhooks.test.ts
```

### CI/CD Pipeline

```bash
# Full test suite with fail-fast on webhooks
bun run test:all
# Runs: validate → webhooks:critical → unit → integration

# CI mode (stops on first failure)
bun run test:ci
```

## Test Architecture

### Polling Strategy

Tests use **exponential backoff** to wait for webhook sync:

```typescript
// Wait up to 30s with: 500ms → 1s → 2s → 4s → 8s → 8s...
await waitForRecordCreation(
  () => UserRepository.findByClerkUserId(clerkUserId),
  "user.created webhook"
);
```

**Why 30s timeout?**
- Webhook delivery: ~1-5s (Clerk → Supabase)
- Edge Function execution: ~2-10s (Supabase → DB)
- Total typical: 3-15s, max 30s for safety

### Cleanup Strategy

All Clerk resources are tracked and cleaned up:

```typescript
const cleaner = createClerkCleanup();
cleaner.trackUser(clerkUserId);
cleaner.trackOrganization(clerkOrgId);

afterAll(async () => {
  await cleaner.cleanup(); // Deletes all tracked resources
});
```

**Note**: Cleanup errors like "Not Found" are expected—webhooks often delete resources before the test cleanup runs. This is fine!

## What Gets Tested

### User Webhooks (`user.*`)
- [x] User creation syncs all Clerk fields to DB
- [x] User updates sync immediately (firstName, lastName, email, avatarUrl)
- [x] User deletion hard-deletes from DB
- [x] Email normalization (Clerk lowercases emails)
- [x] Avatar URL handling (null or string)
- [x] Unique constraint on `clerkUserId`

### Restaurant Webhooks (`organization.*`)
- [x] Organization creation creates restaurant + owner lookup
- [x] Organization updates sync name, slug, avatarUrl
- [x] Organization deletion cascades to:
  - Restaurant members
  - Tables
  - QR codes
  - Menu items
  - Orders
  - Reservations
- [x] Owner ID mapping (Clerk user → internal UUID)
- [x] Unique constraint on `clerkOrgId`

### Member Webhooks (`organizationMembership.*`)
- [x] Membership creation syncs admin/member role
- [x] Role changes sync (member ↔ admin)
- [x] Membership deletion removes member record
- [x] Default permissions initialization
- [x] Unique constraint on `clerkMembershipId`

## Performance Metrics

| Test Suite | Tests | Time | Avg per Test |
|------------|-------|------|--------------|
| User Webhooks | 7 | ~21s | ~3s |
| Restaurant Webhooks | 7 | ~28s | ~4s |
| Member Webhooks | 6 | ~35s | ~5.8s |
| **Total** | **20** | **~84s** | **~4.2s** |

**Slow webhook warnings**: Tests log warnings if sync takes >5s (typically 3-4s is normal).

## Environment Variables

Required in `.env`:

```bash
# Clerk Authentication (required)
CLERK_SECRET_KEY="sk_test_..."
CLERK_PUBLISHABLE_KEY="pk_test_..."

# Database
DATABASE_URL="postgresql://..."

# Optional: Supabase (for webhook function health checks)
SUPABASE_URL="https://xxx.supabase.co"
SUPABASE_SERVICE_ROLE_KEY="eyJ..."
```

## Troubleshooting

### Webhooks are slow (>10s)

**Possible causes**:
1. Supabase Edge Function cold start (first request after deployment)
2. Database connection pool exhaustion
3. Network latency (Clerk → Supabase → Database)

**Solutions**:
- Check Supabase function logs: `supabase functions logs <function-name>`
- Verify Edge Function is deployed: `supabase functions list`
- Test webhook delivery manually with Clerk dashboard

### Tests timeout after 30s

**Possible causes**:
1. Webhook endpoint is down
2. Webhook secret mismatch
3. Edge Function error/crash

**Solutions**:
```bash
# Check Edge Function health
curl https://<project-ref>.supabase.co/functions/v1/<function-name>/health

# View function logs
supabase functions logs <function-name> --follow

# Test webhook locally
supabase functions serve <function-name>
```

### "Not Found" errors during cleanup

**Expected behavior!** Webhooks often delete resources (e.g., `organization.deleted` cascades to members) before test cleanup runs. These errors are logged but don't fail tests.

### Email mismatch errors

Clerk normalizes email addresses to lowercase. Tests compare `email.toLowerCase()` to handle this.

### Cascade delete not working

Verify foreign key constraints in database schema:

```sql
-- Check cascade rules
SELECT 
  conname AS constraint_name,
  confdeltype AS delete_action
FROM pg_constraint
WHERE contype = 'f' AND confrelid = 'restaurants'::regclass;
```

Expected: `delete_action = 'c'` (CASCADE)

## Test Development Guidelines

### Adding New Webhook Tests

1. **Create test file**: `test/webhooks/<entity>-webhooks.test.ts`
2. **Use cleanup manager**: Track all Clerk resources
3. **Wait for webhooks**: Use polling utilities
4. **Validate data integrity**: Check all synced fields
5. **Test edge cases**: Null values, updates, deletions

Example:

```typescript
test("webhook syncs new entity to database", async () => {
  // 1. Create via Clerk API
  const clerkResource = await clerkClient.entities.create({...});
  cleaner.trackEntity(clerkResource.id);

  // 2. Wait for webhook sync
  await waitForRecordCreation(
    () => EntityRepository.findByClerkId(clerkResource.id),
    "entity.created webhook"
  );

  // 3. Validate data
  const dbEntity = await EntityRepository.findByClerkId(clerkResource.id);
  expect(dbEntity).not.toBeNull();
  expect(dbEntity?.someField).toBe(expectedValue);
});
```

### Best Practices

- ✅ Always use `setDefaultTimeout(60000)` for webhook tests
- ✅ Track all Clerk resources for cleanup
- ✅ Use descriptive operation names in polling functions
- ✅ Validate data integrity, not just existence
- ✅ Test cascade deletes with related data
- ❌ Don't create E2E tests for webhook edge cases—use unit tests
- ❌ Don't manually clean up resources—use ClerkCleanupManager
- ❌ Don't use fixed delays—use polling with exponential backoff

## Monitoring & Alerts

### Production Monitoring

Consider adding:
1. **Synthetic tests**: Run webhook tests against production every 5-10 minutes
2. **Webhook latency alerts**: Alert if sync takes >10s
3. **Failure alerts**: Alert if webhook delivery fails
4. **Drift detection**: Compare Clerk vs DB records periodically

### Health Checks

```bash
# Check webhook function is deployed
curl https://<project-ref>.supabase.co/functions/v1/webhooks/health

# Check recent webhook deliveries in Clerk dashboard
# https://dashboard.clerk.com → Webhooks → Delivery History
```

## FAQ

**Q: Why do tests take so long?**  
A: Webhook delivery + Edge Function execution + DB sync = 3-15s per operation. This is expected for E2E tests.

**Q: Can I speed up tests?**  
A: Not significantly. These are true E2E tests hitting real APIs. Consider unit tests for faster feedback.

**Q: Why not mock webhooks?**  
A: These tests validate the critical sync infrastructure. Mocking defeats the purpose.

**Q: What if webhooks fail in production?**  
A: Critical failure. All business logic breaks. Deploy fixes immediately and run `bun run test:webhooks:critical` to validate.

**Q: How do I debug webhook failures?**  
A:
1. Check Supabase function logs: `supabase functions logs`
2. Check Clerk webhook delivery status in dashboard
3. Verify webhook secret matches between Clerk and Supabase
4. Test webhook endpoint manually with curl

## Related Documentation

- [Test Strategy](../TEST_STRATEGY.md) - Overall testing approach
- [Test Helpers README](../helpers/README.md) - Shared utilities
- [Webhook Poller](../helpers/webhook-poller.ts) - Polling implementation
- [Clerk Cleanup](../helpers/clerk-cleanup.ts) - Resource cleanup utility
