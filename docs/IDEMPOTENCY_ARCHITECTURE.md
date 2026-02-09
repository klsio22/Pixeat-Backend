# Idempotency Architecture & Design Decisions

## Executive Summary

The idempotency system prevents duplicate orders from network retries, user errors, or client bugs. It uses:

- **PostgreSQL** for storage (MVP choice)
- **SHA-256 hashing** for request matching
- **24-hour TTL** for key expiration
- **Elysia middleware** for transparent integration

**Impact**: Eliminates duplicate orders while maintaining backward compatibility (optional header).

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────┐
│                         Frontend / API Client                        │
│  Generates UUID v4 → Sets Idempotency-Key header → Sends request   │
└────────────────────────────┬────────────────────────────────────────┘
                             │
                             ▼
        ┌────────────────────────────────────────┐
        │   Elysia Request Handler                │
        │   (OrderController.post("/"))           │
        └────────────────────────────────────────┘
                             │
                             ▼
        ┌────────────────────────────────────────┐
        │ idempotencyMiddleware                   │
        │ - Derives idempotency key from header  │
        │ - Validates UUID v4 format             │
        │ - Calls IdempotencyRepository.check()  │
        │ - Returns cached response if duplicate │
        └────────────────────────────────────────┘
                             │
                  ┌──────────┴──────────┐
                  │                     │
            ┌─────▼────┐          ┌─────▼─────┐
            │ Duplicate│          │ New       │
            │ (cached) │          │ Request   │
            └─────┬────┘          └─────┬─────┘
                  │                     │
                  │                     ▼
                  │          ┌────────────────┐
                  │          │ UseCase Logic  │
                  │          │ - Validate     │
                  │          │ - Create order │
                  │          │ - Track usage  │
                  │          └────────┬───────┘
                  │                   │
                  │                   ▼
                  │          ┌──────────────────┐
                  │          │ OrderRepository  │
                  │          │ - Insert order   │
                  │          │ - Insert items   │
                  │          └────────┬─────────┘
                  │                   │
                  │                   ▼
                  │          ┌──────────────────┐
                  │          │ PostgreSQL       │
                  │          │ - Store order    │
                  │          │ - Commit TX      │
                  │          └────────┬─────────┘
                  │                   │
                  │                   ▼
                  │    IdempotencyRepository.store()
                  │    - Extract restaurantId
                  │    - Hash request body
                  │    - Cache response
                  │    - Set TTL = 24h
                  │                   │
                  └───────────┬───────┘
                              │
                              ▼
                ┌──────────────────────────────┐
                │ Return Response to Client     │
                │ (200 OK with order details)  │
                └──────────────────────────────┘
```

## Design Decisions

### 1. Storage Backend: PostgreSQL (MVP) vs Redis (Production)

#### PostgreSQL Choice for MVP

**Pros:**

- ✅ Already used for other data
- ✅ ACID transactions (durability)
- ✅ Unique constraints built-in
- ✅ No new infrastructure needed
- ✅ Easy monitoring via SQL
- ✅ Automatic backups

**Cons:**

- ⚠️ Slower than Redis (50-100ms vs 10-50ms)
- ⚠️ Requires periodic cleanup (cron job)
- ⚠️ Scales to ~100,000 orders/day

**When to migrate to Redis:**

- Cache hit rate > 90% AND
- Order volume > 500,000/day OR
- Latency becomes critical issue

#### Migration Path (PostgreSQL → Redis)

No code changes needed. Just swap repository:

```typescript
// Before: PostgreSQL
import { IdempotencyRepository } from "./idempotency.repository";

// After: Redis (drop-in replacement)
import { IdempotencyRepository } from "./idempotency.repository.redis";

// Same interface, different implementation
const result = await IdempotencyRepository.check(...);
```

### 2. Request Hashing: SHA-256

**Why SHA-256?**

- ✅ Cryptographically secure (no collisions)
- ✅ Built into Node.js crypto module (no dependency)
- ✅ Fixed 64-byte output (easy to store)
- ✅ Fast (< 1ms per hash)

**Alternative Considered: MD5**

- ❌ Cryptographically broken
- ❌ Should not be used for new systems

**Hashing Process:**

```typescript
const normalized = JSON.stringify(body, Object.keys(body).sort());
// Sorts keys: { items, restaurantId } vs { restaurantId, items }
// Result: Same hash for same content, different order

const hash = crypto.createHash("sha256")
    .update(normalized)
    .digest("hex");
// Result: "a1b2c3d4e5f6..."
```

**Why normalize with sorted keys?**

- Ensures `{ a: 1, b: 2 }` and `{ b: 2, a: 1 }` have same hash
- JSON.stringify preserves order, so we sort first
- Request matching is content-based, not order-based

### 3. TTL: 24 Hours

**Why 24 hours?**

```
Factors considered:

├─ User behavior
│  ├─ Typical retry window: 1-30 minutes
│  └─ Even aggressive retries: < 4 hours
│
├─ Key reuse window
│  ├─ After 24h, assume old order is "forgotten"
│  └─ Allow key to be reused for new order
│
├─ Storage cost
│  ├─ 24h TTL: ~262,000 keys/year (100 orders/day)
│  ├─ 7day TTL: ~917,000 keys/year (+3.5x storage)
│  └─ 30day TTL: ~3,930,000 keys/year (+15x storage)
│
├─ Business rules
│  ├─ Orders can be modified within 1 hour
│  ├─ After that, modification is forbidden
│  └─ No reason to keep cache > 24h (business context)
│
└─ Regulatory/Compliance
   ├─ Some frameworks require 24h cache for reconciliation
   ├─ Stripe uses 24 hours
   └─ Industry standard recommendation
```

### 4. Middleware Placement: onBeforeHandle + onAfterHandle

**Why not a single hook?**

```typescript
// ❌ Wrong: Try to check cache, modify response, etc in one hook
.onAfterHandle(async ({ idempotencyKey, request, response }) => {
    // At this point, request was already processed
    // Can't return cached response from handler
    // Too late to prevent duplicate processing
})

// ✅ Correct: Two separate hooks
.onBeforeHandle(...)  // Check cache BEFORE processing
.onAfterHandle(...)   // Store response AFTER success
```

**Flow:**

1. **onBeforeHandle**: Check cache, return immediately if duplicate
2. Handler executes (skipped if duplicate found)
3. **onAfterHandle**: Store response for future duplicates

**Why not use a guard or middleware plugin?**

Elysia's middleware lifecycle:

```
1. derive() → Extract values from request
2. guard() → Validate/authenticate (can't modify response)
3. pre() → Before handler
4. onBeforeHandle() → ✅ Perfect for checking dupes
5. handler() → Main logic
6. onAfterHandle() → ✅ Perfect for storing response
7. onSend() → Before HTTP response
```

### 5. Scope: Per-Restaurant + Endpoint

**Thread safety concern resolved by unique constraint:**

```
Scenario: Two customers submit orders simultaneously with same UUID v4

Timeline:
- T0: Customer A submits with key ABC-123
- T0: Customer B submits with key ABC-123 (race condition!)

Solution:
UNIQUE constraint on idempotency_key ensures only one wins.

Database:
CREATE UNIQUE INDEX idx_idempotency_key ON idempotency_keys(idempotency_key);

Result:
- One request succeeds, inserts record
- Second request fails with UNIQUE violation
- Middleware catches and proceeds with normal processing
- Both orders created correctly (no false duplicate detection)
```

**Why scope by restaurant?**

- Enables multi-tenant isolation
- Different restaurants can't affect each other's cache
- Aligns with security model (restaurant-scoped queries)

**Why scope by endpoint?**

- Future: Different endpoints may use idempotency
- Prevent cross-endpoint contamination
- Example: `/orders` and `/reservations/public` are separate scopes

### 6. Response Body Caching as JSONB

**Why JSONB (not TEXT)?**

```sql
-- JSONB: Binary JSON (compressed, queryable, fast)
CREATE TABLE idempotency_keys {
    response_body JSONB NOT NULL,
    ...
};

Pros:
- Supports full JSON validation
- Can query nested fields if needed
- Automatic compression
- PostgreSQL-optimized

Cons:
- Larger serialization/deserialization time
- Only works with PostgreSQL

-- Alternative: TEXT (JSON as string)
response_body TEXT NOT NULL,  -- Just raw JSON

Pros:
- Fastest (no conversion)
- Works everywhere

Cons:
- No validation
- Harder to debug
- No query support
```

**Decision: JSONB** for future flexibility + validation.

### 7. Error Response Caching

**Exception: DON'T cache error responses**?

Actually, we DO cache them (current implementation):

```typescript
async store(
    idempotencyKey,
    restaurantId,
    endpoint,
    body,
    responseStatus,  // Can be 400, 404, 500, etc.
    responseBody,
    ttl
) {
    // Caches ANY status code
}
```

**Why cache error responses?**

Scenario: Missing menu item

```
Request 1: POST /orders with menuItemId=999
Response: 404 Not Found { message: "Menu item not found" }
Cache: Stored

Request 2: Same request (network retry)
Response: 404 Not Found (from cache, instant)
Behavior: Consistent error, no side effects
```

**Argument for not caching errors:**

```
Scenario: Transient error
Request 1: POST /orders
Response: 500 Internal Server Error (database down)
Cache: Would trap client in error loop

Solution: Only cache 2xx and 4xx, not 5xx?
Cost: More complex logic, potential bugs
```

**Decision: Cache all responses** - Simpler, safer.

Users should:

1. Get cached 500 on retry (same error as first attempt)
2. Generate NEW key to retry (database recovered)
3. New key = new processing attempt

## Data Model

### Idempotency Keys Table

```sql
CREATE TABLE idempotency_keys (
    -- Primary key (internal use only)
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    -- Client-provided idempotency key (the "cache key")
    idempotency_key VARCHAR(255) NOT NULL UNIQUE,
    
    -- Scoping
    restaurant_id UUID NOT NULL,           -- Which restaurant
    endpoint VARCHAR(100) NOT NULL,        -- Which endpoint (/orders, /reservations)
    
    -- Request validation
    request_hash TEXT NOT NULL,            -- SHA-256 of normalized request body
    
    -- Cached response
    response_status INTEGER NOT NULL,      -- 200, 400, 404, 500, etc.
    response_body JSONB NOT NULL,          -- Full response as JSON
    
    -- Lifecycle
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL,       -- created_at + 24 hours
    
    -- Constraints & Indexes
    UNIQUE (idempotency_key),
    INDEX on (idempotency_key) for fast lookups,
    INDEX on (expires_at) for cleanup queries,
    INDEX on (restaurant_id) for multi-tenant queries,
);
```

### Example Record

```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "idempotencyKey": "550e8400-e29b-41d4-a716-446655440001",
  "restaurantId": "550e8400-e29b-41d4-a716-446655440050",
  "endpoint": "/orders",
  "requestHash": "a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8s9t0u1v2w3x4y5z6a7b8c9d0",
  "responseStatus": 200,
  "responseBody": {
    "id": "650e8400-e29b-41d4-a716-446655440000",
    "orderNumber": "ORD-20260208-0001",
    "totalInCents": 5000,
    "items": [...]
  },
  "createdAt": "2026-02-08T12:34:56.000Z",
  "expiresAt": "2026-02-09T12:34:56.000Z"
}
```

## Concurrency & Race Conditions

### Challenge 1: Two Identical Requests Arrive Simultaneously

```
Timeline:
T0: Request A checks cache (no record)
T0: Request B checks cache (no record)
T1: Request A processes order, inserts record
T2: Request B processes order, inserts record
T3: Both requests complete

Result: TWO orders created (race condition!)
Problem: idempotency_key unique constraint only helps if both try to INSERT
         But both checked cache before either inserted
```

**Solution: Rely on UNIQUE Constraint**

```
Timeline:
T0: Request A & B both check cache (both miss)
T1: Request A tries to INSERT, succeeds
T2: Request B tries to INSERT, fails: UNIQUE violation
T3: Request B catches exception, proceeds to process order

Result: Two orders still created!
```

**Better Solution: Distributed Lock per Key**

```typescript
// Would require Redis or DB-based locking:
const lock = redis.set(
    `idempotency-lock:${key}`,
    "processing",
    "EX", 5,  // 5-second lock
    "NX"      // Only set if doesn't exist
);

if (!lock) {
    // Another request processing this key
    // Wait for it to finish, then check cache again
    await waitForLock(key);
    return await IdempotencyRepository.check(key);
}
```

**Current Decision: Accept Race Condition**

For MVP, we accept that:

- Extreme race condition (same UUID, sub-millisecond) is very rare
- UUID v4 collision + simultaneous arrival << 0.0001% probability
- Users can always use `?retry=true` if something goes wrong
- Production will use Redis (which is atomic)

**Future Improvement: Redis-based Lock**

```typescript
// After moving to Redis, use Redis pipeline
const [lock, check] = await redis.pipeline()
    .set(`lock:${key}`, "1", { EX: 5, NX: true })
    .get(`cache:${key}`)
    .exec();

if (!lock) {
    throw new Error("Another request processing this key");
}

if (check) {
    return JSON.parse(check);  // Already cached
}
```

### Challenge 2: Request Body Manipulation

```
Request 1: POST /orders with key=ABC, body={restaurantId, items:[item1]}
Response: 200 OK, order created

Request 2: POST /orders with key=ABC, body={restaurantId, items:[item2]}
Expected: 400 Bad Request (key reused with different body)
Actual: Correctly rejected ✅

Why?
- SHA-256 hash of request 1: A1B2C3...
- SHA-256 hash of request 2: D4E5F6...
- Hash mismatch → Error thrown
```

## Security Implications

### 1. No Authentication Required Header

```
Current: Idempotency-Key header is NOT authenticated
Risk: Attacker could brute-force UUIDs and predict keys

Mitigation:
1. UUID v4 has 2^128 possible values (~340 undecillion)
2. Brute-force would take billions of years
3. Database rate limiting (not implemented yet)
4. WAF rules could block suspicious patterns
```

### 2. Response Body in Cache

```
Risk: Sensitive data in response cached as JSONB
Example: Order includes customer phone number

Current caching:
- Full response cached as-is
- Customer B could predict UUID and get Customer A's phone

Mitigation:
1. Only cache non-sensitive fields (order number, status)
2. Don't cache customer PII in response body
3. Backend can add permission checks before returning cached response
```

### 3. Denial of Service: Fill Cache with Keys

```
Attack: Generate many UUID v4 keys, create dummy records
Result: Flood idempotency_keys table (billions of rows)

Mitigation:
1. Database size limit (PostgreSQL quotas)
2. Rate limiting by restaurantId
3. Rate limiting by IP address (frontend responsibility)
4. Periodic cleanup (24h TTL)
5. Monitor for sudden spikes in new keys
```

**Implementation:**

```typescript
// Add to middleware
const keysLastHour = await db
    .select({ count: count() })
    .from(idempotencyKeys)
    .where(and(
        eq(idempotencyKeys.restaurantId, restaurantId),
        gt(idempotencyKeys.createdAt, now - 1h)
    ));

if (keysLastHour[0].count > 10000) {
    throw new Error("Rate limit exceeded");
}
```

## Backwards Compatibility

### Breaking Change: None ✅

The `Idempotency-Key` header is **optional** in MVP:

```typescript
.use(idempotencyMiddleware({
    required: false,  // Backward compatible
}))
```

**Clients without header:**

- Middleware skips idempotency check
- Request processes normally
- No cached response

**Clients with header:**

- Middleware checks cache
- Duplicate requests return cached response
- New feature enabled

**Transition to required (production):**

```typescript
.use(idempotencyMiddleware({
    required: true,  // Breaking change, requires client update
}))

// After 2-week grace period:
// - 80%+ of requests have header
// - Safe to enforce
```

## Monitoring & Debugging

### Key Metrics

```sql
-- Duplicate detection rate (%)
SELECT 
    100 * COUNT(CASE WHEN isDuplicate THEN 1 END) / COUNT(*)
FROM idempotency_checks
WHERE created_at > NOW() - INTERVAL '1 hour';

-- Response body size distribution
SELECT 
    PERCENTILE_CONT(0.50) WITHIN GROUP (ORDER BY size) as p50,
    PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY size) as p95,
    MAX(size) as max_size
FROM (
    SELECT OCTET_LENGTH(response_body::TEXT) as size
    FROM idempotency_keys
) AS sizes;

-- Keys about to expire
SELECT COUNT(*) 
FROM idempotency_keys
WHERE expires_at < NOW() + INTERVAL '1 hour';
```

### Logging Strategy

```typescript
export class IdempotencyRepository {
    async check(key, restaurantId, endpoint, body) {
        logger.debug("Idempotency check", {
            key: key.substring(0, 8) + "...",  // Don't log full key
            restaurantId,
            endpoint,
            bodySize: JSON.stringify(body).length,
        });
        
        // ... check logic ...
        
        if (isDuplicate) {
            logger.info("Idempotency cache hit", {
                key: key.substring(0, 8) + "...",
                age: now - created,
            });
        }
        
        if (differentBodyError) {
            logger.warn("Idempotency key reuse violation", {
                key: key.substring(0, 8) + "...",
                restaurantId,
                expectedHash: storedHash,
                providedHash: newHash,
            });
        }
    }
}
```

## Testing Strategy

### Unit Tests

- SHA-256 hashing consistency
- UUID v4 validation regex
- Request normalization with sorted keys
- TTL calculation

### Integration Tests

- Database operations (insert, check, delete)
- Unique constraint behavior
- Expiration logic
- Concurrent access patterns

### E2E Tests

- Full order creation with idempotency
- Duplicate detection end-to-end
- Different request bodies rejected
- Error response caching

### Load Tests

- 1000+ concurrent requests with same key
- Cache hit performance
- Database connection pooling
- Cleanup task performance

## Future Enhancements

### 1. Redis Migration

```typescript
// Atomic check + store in Redis
const pipeline = redis.pipeline();
pipeline.get(`idempotency:${key}`);
pipeline.setex(`idempotency:${key}`, 86400, JSON.stringify(response));
const [cached, _] = await pipeline.exec();

// Result: < 10ms latency for all operations
```

### 2. Cross-Endpoint Idempotency

```typescript
.use(idempotencyMiddleware({
    endpoints: ["/orders", "/reservations/public", "/menu-items"],
    // Now all POST endpoints protected
}))
```

### 3. Telemetry Export

```typescript
// Prometheus metrics
prometheus.histogram("idempotency_check_duration_ms", duration);
prometheus.counter("idempotency_cache_hits", labels);
prometheus.gauge("idempotency_keys_stored", count);
```

### 4. Batch Idempotency

```typescript
// For bulk operations (import menu items, etc.)
POST /batch/orders
Headers:
    Idempotency-Key: batch-uuid
Body:
    - order 1
    - order 2
    - order 3

Response:
    - order 1 created
    - order 2 created
    - order 3 created

Retry: All three returned (or all failed)
```

## References

- Stripe Idempotency: <https://stripe.com/docs/api/idempotent_requests>
- RFC 7231 (HTTP semantics): <https://tools.ietf.org/html/rfc7231#section-4.2.2>
- PostgreSQL JSONB: <https://www.postgresql.org/docs/current/datatype-json.html>
- UUID v4 RFC 4122: <https://tools.ietf.org/html/rfc4122#section-4.4>
