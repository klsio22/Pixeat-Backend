# Implementation Checklist & Deployment Guide

## Pre-Deployment Checklist

- [x] Create `idempotencyKeys` schema (`src/db/schemas/idempotencyKeys.ts`)
- [x] Create `IdempotencyRepository` (`src/modules/shared/infra/idempotency.repository.ts`)
- [x] Create `idempotencyMiddleware` (`src/modules/shared/infra/idempotency.middleware.ts`)
- [x] Apply middleware to `OrderController` (`src/modules/orders/infra/order.controller.ts`)
- [x] Write integration tests (`test/integration/repositories/idempotency.repository.integration.test.ts`)
- [x] Write E2E tests (`test/e2e/orders/order-creation-idempotency.test.ts`)
- [ ] Generate and run database migration
- [ ] Add scheduled cleanup task
- [ ] Update API documentation
- [ ] Deploy to staging environment
- [ ] Run full test suite
- [ ] Monitor production for issues
- [ ] Communicate to frontend team

## Database Migration

### Step 1: Generate Migration

```bash
# Generate migration from schema
bun run db:generate

# This will create a migration file:
# src/db/migrations/TIMESTAMP_add_idempotency_keys_table.sql
```

### Step 2: Review Migration

The migration should contain:

```sql
CREATE TABLE idempotency_keys (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    idempotency_key VARCHAR(255) NOT NULL,
    restaurant_id UUID NOT NULL,
    endpoint VARCHAR(100) NOT NULL,
    request_hash TEXT NOT NULL,
    response_status INTEGER NOT NULL,
    response_body JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL
);

-- Unique constraint on idempotency_key
ALTER TABLE idempotency_keys
ADD CONSTRAINT idempotency_keys_key_unique UNIQUE (idempotency_key);

-- Indexes for performance
CREATE INDEX idx_idempotency_keys_key ON idempotency_keys(idempotency_key);
CREATE INDEX idx_idempotency_keys_expires ON idempotency_keys(expires_at);
CREATE INDEX idx_idempotency_keys_restaurant ON idempotency_keys(restaurant_id);
```

### Step 3: Run Migration

```bash
# Push to development database
bun run db:push

# For production (with confirmation)
bun run db:push:prod
```

### Step 4: Verify

```bash
# Connect to database and verify table exists
psql $DATABASE_URL -c "SELECT * FROM idempotency_keys LIMIT 1;"

# Should show the table structure with all columns
```

## Scheduled Cleanup Task

### Setup Node-Cron (Recommended)

#### Step 1: Install Dependency

```bash
bun add node-cron
```

#### Step 2: Create Task File

**File**: `src/modules/shared/infra/scheduled-tasks.ts`

```typescript
import cron from "node-cron";
import { IdempotencyRepository } from "./idempotency.repository";

/**
 * Cleanup expired idempotency keys
 * 
 * Removes keys that have been in the database for more than 24 hours.
 * Prevents unbounded growth of the idempotency_keys table.
 * 
 * Benefits:
 * - Frees up database storage
 * - Maintains query performance
 * - Allows keys to be reused after expiration
 */
export async function cleanupExpiredIdempotencyKeys() {
 try {
  const startTime = Date.now();
  const deletedCount = await IdempotencyRepository.cleanupExpired();
  const duration = Date.now() - startTime;

  console.log(
   `✅ Cleaned up ${deletedCount} expired idempotency keys (${duration}ms)`,
  );

  // Log cleanup metrics (optional)
  if (deletedCount > 10000) {
   console.warn(
    `⚠️  Large cleanup detected: ${deletedCount} keys deleted. ` +
     `Consider increasing cleanup frequency.`,
   );
  }
 } catch (error) {
  console.error(
   "❌ Failed to cleanup idempotency keys:",
   error instanceof Error ? error.message : error,
  );
  // Don't throw - allow application to continue
 }
}

/**
 * Schedule cleanup tasks
 * 
 * Called once at application startup.
 * 
 * Configuration:
 * - Run daily at 2 AM UTC (off-peak)
 * - Idempotency TTL: 24 hours
 * - If cleanup is slow, increase interval to weekly
 */
export function scheduleCleanupTasks() {
 // Daily cleanup at 2 AM UTC
 // Cron format: minute (0-59) hour (0-23) day (1-31) month (1-12) weekday (0-6)
 const dailyCleanup = cron.schedule("0 2 * * *", cleanupExpiredIdempotencyKeys);

 console.log("✅ Scheduled: Idempotency key cleanup daily at 2 AM UTC");

 return {
  dailyCleanup,
  cleanup: cleanupExpiredIdempotencyKeys,
 };
}

/**
 * Stop all scheduled tasks
 * Called on application shutdown
 */
export function stopScheduledTasks(tasks: ReturnType<typeof scheduleCleanupTasks>) {
 tasks.dailyCleanup.stop();
 console.log("⏹️  Stopped scheduled tasks");
}
```

#### Step 3: Initialize in Application

**File**: `src/app.ts`

```typescript
import { scheduleCleanupTasks, stopScheduledTasks } from "@/modules/shared/infra/scheduled-tasks";

// ... existing code ...

// Start scheduled tasks
const tasks = scheduleCleanupTasks();

// Handle graceful shutdown
process.on("SIGTERM", () => {
 stopScheduledTasks(tasks);
 process.exit(0);
});
```

### Alternative: Database Strategy

If you don't want scheduled tasks, use PostgreSQL `VACUUM ANALYZE` and partitioning:

```sql
-- Partition idempotency_keys table by creation date
CREATE TABLE idempotency_keys_2026_02 PARTITION OF idempotency_keys
    FOR VALUES FROM ('2026-02-01') TO ('2026-03-01');

-- Schedule daily VACUUM (built-in to PostgreSQL)
-- This requires PostgreSQL 10+
ANALYZE idempotency_keys;
```

## Configuration Options

### MVP (Optional Idempotency)

Ideal for testing without breaking API contracts:

```typescript
.use(
    idempotencyMiddleware({
        endpoints: ["/orders"],
        required: false,  // ← Clients don't HAVE to use it
        ttlHours: 24,
    })
)
```

**Trade-off**: Clients can still create duplicates if they don't use the header.
**Benefit**: No breaking changes, gradual adoption.

### Production (Required Idempotency)

Once clients are updated:

```typescript
.use(
    idempotencyMiddleware({
        endpoints: ["/orders"],
        required: true,  // ← Force clients to use it
        ttlHours: 24,
    })
)
```

**Benefit**: Guaranteed protection against duplicates.
**Risk**: Breaks clients that don't send the header.

## Protecting Additional Endpoints

### Public Reservation Creation

**File**: `src/modules/reservations/infra/reservation.controller.ts`

```typescript
import { idempotencyMiddleware } from "@/modules/shared/infra/idempotency.middleware";

export const ReservationController = new Elysia({ prefix: "/reservations" })
    .use(
        idempotencyMiddleware({
            endpoints: ["/reservations/public"],
            required: false,
            ttlHours: 24,
        })
    )
    .post("/public", async ({ body }) => {
        return await createReservationPublicUseCase(body);
    })
```

### Other Endpoints

Consider adding idempotency to:

- `POST /reservations` (staff creation) - Lower priority
- `POST /menu-items` (menu creation) - Staff endpoint, less critical
- `POST /tables` (table setup) - Staff endpoint, can lose if connection drops

## Monitoring & Observability

### Key Metrics to Monitor

```typescript
// In IdempotencyRepository, add metrics:

async check(...) {
    // Track duplicate detection rate
    const cacheHitRate = duplicates / totalChecks;
    
    // Track expiration rate
    const expirationRate = expiredKeys / totalChecks;
    
    // Monitor hash collisions (should be ~0)
    const hashCollisions = differentBodySameKey / totalChecks;
}
```

### Dashboard Queries (Prometheus)

```promql
# Idempotency key creation rate
rate(idempotency_keys_inserted[5m])

# Cache hit rate (% of requests served from cache)
100 * (rate(idempotency_duplicates[5m]) / rate(idempotency_checks[5m]))

# Key expiration rate
rate(idempotency_keys_expired[5m])

# Database size of idempotency_keys table
pg_table_size{table="idempotency_keys"}
```

### Logging

```typescript
// Log suspicious patterns
if (differentBodyError) {
    console.warn(
        `Idempotency abuse: Key reused with different body. ` +
        `RestaurantId: ${restaurantId}, Key: ${idempotencyKey}`
    );
}

if (duplicateCount > 10) {
    console.info(
        `High duplicate rate: ${duplicateCount} duplicates / ${totalCount} requests. ` +
        `Possible network issues or client retry bug.`
    );
}
```

## Rollback Plan

If issues occur after deployment:

### Option 1: Disable Idempotency (Graceful)

```typescript
export const OrderController = new Elysia({ prefix: "/orders" })
    // .use(idempotencyMiddleware({...}))  // Commented out
    .post("/", async ({ body }) => {
        return await createOrderUseCase(null, body as CreateOrderInput);
    })
```

### Option 2: Remove Middleware from Specific Endpoints

```typescript
export const OrderController = new Elysia({ prefix: "/orders" })
    .use(
        idempotencyMiddleware({
            endpoints: [],  // Empty = no protection
        })
    )
```

### Option 3: Full Database Rollback

```bash
# If migration caused issues
bun run db:rollback

# Or manually:
DROP TABLE idempotency_keys;
```

## Performance Benchmarks

### Expected Performance

Running idempotency middleware on a typical order request:

```
Request without middleware:     ~50ms   (validation + DB write)
Request with idempotency check:  ~80ms   (check + cache + validation + DB write)
Duplicate request (cached):      ~10ms   (cache hit, instant response)

Performance impact:              +30ms (60% increase for new requests)
                                 -40ms (80% faster for duplicates)
```

### Optimization Points

If latency becomes an issue:

1. **Add Redis caching** - Future optimization
2. **Move to in-process cache** - For < 1000 keys
3. **Index optimization** - Already done (idx_idempotency_keys_key)
4. **Connection pooling** - Tune PostgreSQL pool size

```typescript
// Future: In-process cache wrapper
import NodeCache from "node-cache";

const cache = new NodeCache({ stdTTL: 24 * 3600 });

async function checkWithCache(key: string, ...) {
    // Check in-memory first
    if (cache.has(key)) {
        return cache.get(key);
    }
    
    // Fall back to database
    const result = await IdempotencyRepository.check(...);
    cache.set(key, result);
    return result;
}
```

## Testing Before Deployment

### 1. Run Test Suite Locally

```bash
# Unit + Integration tests
bun run test:fast

# Full suite (includes E2E)
bun run test

# Idempotency tests only
bun test test/integration/repositories/idempotency.repository.integration.test.ts
bun test test/e2e/orders/order-creation-idempotency.test.ts
```

### 2. Load Testing

```bash
# Using autocannon or Artillery
bun install -g autocannon

autocannon -c 100 -d 30 \
  -H "Idempotency-Key: 550e8400-e29b-41d4-a716-446655440000" \
  -H "Content-Type: application/json" \
  -b '{"restaurantId":"rest-1","items":[]}' \
  http://localhost:3000/orders
```

Expected result:

- Response time: < 100ms
- Error rate: 0%
- No duplicate orders created

### 3. Staging Deployment

Before going to production:

```bash
# Deploy to staging
git push staging main

# Run smoke tests
bun run test:e2e

# Manual testing
# 1. Create order with idempotency key
# 2. Retry with same key → should return same order
# 3. Create with different key → should create new order
# 4. Verify database: should have exactly 2 orders
```

## Post-Deployment Validation

### Day 1: Monitor Errors

```typescript
// Expected errors (normal):
// - 400: Invalid UUID format
// - 400: Key reused with different body
// - 400: Missing restaurantId

// Unexpected errors (investigate):
// - 409: Unique constraint violation (shouldn't happen)
// - 500: Database errors
```

### Week 1: Check Metrics

- Cache hit rate: Should grow over time (80%+ by end of week)
- Error rate: Should match pre-deployment baseline
- Database growth: Should be < 1GB for 1M orders
- Query latency: Should remain < 100ms

### Sample Production Queries

```sql
-- Count orders created today
SELECT COUNT(*) FROM orders WHERE created_at > NOW() - INTERVAL '1 day';

-- Count idempotency keys stored
SELECT COUNT(*) FROM idempotency_keys;

-- Oldest unexpired key
SELECT idempotency_key, created_at, expires_at 
FROM idempotency_keys 
ORDER BY created_at ASC 
LIMIT 1;

-- Average response size
SELECT AVG(octet_length(response_body::text)) as avg_size_bytes
FROM idempotency_keys;

-- Find any orphaned keys (shouldn't exist)
SELECT * FROM idempotency_keys 
WHERE restaurant_id NOT IN (SELECT id FROM restaurants);
```

## Frontend Communication

### Before Deployment

Send to frontend team:

```markdown
# Idempotency Implementation - API Update

## What's Changing?
The POST /orders endpoint now supports idempotency keys to prevent duplicate orders from network retries.

## What You Need to Do
1. Read docs/API_IDEMPOTENCY.md
2. Update your order creation code to:
   - Generate a UUID v4 for each order
   - Include "Idempotency-Key" header
   - Retry with SAME key on failure

## Timeline
- MVP (optional key): Feb 8, 2026
- Production (required key): Feb 15, 2026 (+ 1 week for adoption)

## Example
See docs/API_IDEMPOTENCY.md for TypeScript, React, Vue examples

## Support
- Questions? Check FAQ in docs
- Issues? Contact backend team
```

### After Deployment

Monitor adoption:

```sql
-- Check what % of requests include idempotency key
SELECT 
    COUNT(*) as total_requests,
    COUNT(CASE WHEN idempotency_key IS NOT NULL THEN 1 END) as with_key,
    ROUND(100 * COUNT(CASE WHEN idempotency_key IS NOT NULL THEN 1 END) / COUNT(*)) as pct_with_key
FROM idempotency_keys
WHERE created_at > NOW() - INTERVAL '1 week';
```

Expect gradual adoption:

- Week 1: 10-20% of requests
- Week 2: 40-60% of requests
- Week 3: 80%+ of requests

## Troubleshooting

### Issue: "Unique constraint violation on idempotency_keys"

**Cause**: Concurrent requests with same key
**Solution**: This is a race condition. Middleware handles it gracefully (log warning, proceed with processing)

### Issue: Idempotency check takes > 200ms

**Cause**: Database is slow
**Solution**:

- Check PostgreSQL connection pool
- Add index on idempotency_key (already done)
- Consider Redis for caching

### Issue: Database size growing quickly

**Cause**: Cleanup task not running
**Solution**:

- Verify cron job is running: `ps aux | grep cron`
- Check logs for cleanup errors
- Manually run: `cleanupExpiredIdempotencyKeys()`

### Issue: Clients still getting duplicates

**Cause**: Not using idempotency key
**Solution**:

- If optional: promote adoption via docs/examples
- If required: enforce at API level (will break non-compliant clients)

## Success Criteria

✅ Deployment successful when:

- [x] All tests pass locally
- [ ] Feature branch passes CI/CD
- [ ] Staging deployment successful
- [ ] E2E tests pass on staging
- [ ] No duplicate orders created in production
- [ ] Cache hit rate > 70%
- [ ] Request latency impact < 50ms
- [ ] Database growth < 1GB/month
- [ ] Frontend team updated their code
- [ ] Zero critical issues in first week

## Next Steps

1. **Week 1**: Monitor adoption, fix any bugs
2. **Week 2**: Analyze metrics, optimize if needed
3. **Month 1**: Consider making idempotency required (production)
4. **Month 2**: Extend to reservations endpoint
5. **Q2 2026**: Evaluate Redis migration for scale
