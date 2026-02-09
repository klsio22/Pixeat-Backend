# Order Idempotency Guide

## Overview

The order creation endpoint (`POST /orders`) supports **idempotency** to prevent duplicate orders caused by:

- Network timeouts and retries
- User double-clicks on submit button
- Browser refresh after submission
- Network intermediaries (proxies, load balancers) retrying failed requests
- Client-side bugs causing multiple submissions

**Problem Solved:**
Without idempotency, a timeout or retry could create 2-3 identical orders, charging the customer multiple times and confusing the kitchen with duplicate tickets.

**Solution:**
Include a unique `Idempotency-Key` header with your request. If the same key is sent within 24 hours, the server returns the cached response without creating a duplicate order.

## How It Works

### Request Flow

```
┌─────────────────────────────────────────────────────────────────┐
│ Client submits order with Idempotency-Key header                │
└────────────────────────┬────────────────────────────────────────┘
                         │
                         ▼
        ┌────────────────────────────────┐
        │ Middleware checks idempotency  │
        │ key in database                │
        └────────────────────────────────┘
                    │
        ┌───────────┴──────────┐
        │                      │
        ▼                      ▼
   Key exists            Key not found
   and matches           (new request)
        │                      │
        │                      ▼
        │            Process order creation
        │                  (normal)
        │                      │
        │                      ▼
        │            Store response in cache
        │                      │
        │                      ▼
        └─────────────┬────────┘
                      │
                      ▼
     Return cached/new response
     with order details to client
```

### Key Concepts

**Idempotency Key:**

- Unique identifier for each order attempt
- Client-generated (UUID v4 format)
- Scope: Restaurant + Endpoint + 24-hour window
- Once used: cannot be changed or reused with different data

**Request Hash:**

- SHA-256 hash of request body
- Ensures same key isn't reused with different order data
- If you try to reuse a key with different items, server rejects it

**TTL (Time to Live):**

- Keys expire after 24 hours
- After expiration, same key can be reused for a new order
- Expired keys are automatically cleaned up

## Implementation

### JavaScript / TypeScript (Vanilla)

```typescript
import { v4 as uuidv4 } from 'uuid';

async function createOrder(orderData) {
    // Generate a NEW UUID for this order attempt
    // (not for retry - see below)
    const idempotencyKey = uuidv4();
    
    try {
        const response = await fetch('/api/v1/orders', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Idempotency-Key': idempotencyKey, // Include key
            },
            body: JSON.stringify(orderData),
        });
        
        if (!response.ok) {
            throw new Error(`Order failed: ${response.status}`);
        }
        
        const order = await response.json();
        console.log('Order created:', order.id);
        return order;
    } catch (error) {
        // Network error or server error
        // IMPORTANT: Retry with SAME idempotencyKey
        console.error('Order submission failed, retrying...');
        return retryCreateOrder(orderData, idempotencyKey);
    }
}

async function retryCreateOrder(orderData, idempotencyKey, maxRetries = 3) {
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
            // Wait before retry (exponential backoff)
            await new Promise(resolve => 
                setTimeout(resolve, Math.pow(2, attempt) * 1000)
            );
            
            const response = await fetch('/api/v1/orders', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Idempotency-Key': idempotencyKey, // SAME key
                },
                body: JSON.stringify(orderData),
            });
            
            if (response.ok) {
                return await response.json();
            }
            
            if (response.status >= 500 && attempt < maxRetries) {
                // Server error, retry
                continue;
            }
            
            throw new Error(`Order failed: ${response.status}`);
        } catch (error) {
            console.error(`Retry attempt ${attempt} failed:`, error);
            if (attempt === maxRetries) throw error;
        }
    }
}
```

### React Example

```typescript
import { useState, useCallback } from 'react';
import { v4 as uuidv4 } from 'uuid';

export function OrderForm() {
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [idempotencyKey, setIdempotencyKey] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    const handleSubmit = useCallback(async (orderData) => {
        setIsSubmitting(true);
        setError(null);

        // Generate NEW key only for new order attempt
        // (not for automatic retries)
        const key = idempotencyKey || uuidv4();
        setIdempotencyKey(key);

        try {
            const response = await fetch('/api/v1/orders', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Idempotency-Key': key,
                },
                body: JSON.stringify(orderData),
            });

            if (!response.ok) {
                throw new Error(`Server error: ${response.status}`);
            }

            const order = await response.json();
            console.log('Order created:', order.id);

            // SUCCESS: Generate NEW key for next order
            // (User can now create a different order)
            setIdempotencyKey(null);
            return order;
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Unknown error');
            
            // Keep same key for next retry attempt
            // User can click "Retry" without generating new key
            throw err;
        } finally {
            setIsSubmitting(false);
        }
    }, [idempotencyKey]);

    const handleRetry = useCallback(async (orderData) => {
        // Retry with SAME key
        return handleSubmit(orderData);
    }, [handleSubmit]);

    return (
        <form onSubmit={(e) => {
            e.preventDefault();
            const orderData = { /* form data */ };
            handleSubmit(orderData).catch(() => {
                // Error already displayed
            });
        }}>
            {/* Form fields */}
            <button type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Submitting...' : 'Submit Order'}
            </button>

            {error && (
                <div className="error">
                    <p>{error}</p>
                    <button 
                        type="button" 
                        onClick={() => handleRetry(/* orderData */)}
                    >
                        Retry
                    </button>
                </div>
            )}
        </form>
    );
}
```

### Vue 3 Example

```typescript
import { ref } from 'vue';
import { v4 as uuidv4 } from 'uuid';

export function useOrderSubmit() {
    const isSubmitting = ref(false);
    const idempotencyKey = ref<string | null>(null);
    const error = ref<string | null>(null);

    const submitOrder = async (orderData) => {
        isSubmitting.value = true;
        error.value = null;

        // Generate NEW key for new order attempt
        const key = idempotencyKey.value || uuidv4();
        idempotencyKey.value = key;

        try {
            const response = await fetch('/api/v1/orders', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Idempotency-Key': key,
                },
                body: JSON.stringify(orderData),
            });

            if (!response.ok) {
                throw new Error(`Server error: ${response.status}`);
            }

            const order = await response.json();

            // SUCCESS: Reset key for next order
            idempotencyKey.value = null;
            return order;
        } catch (err) {
            error.value = err instanceof Error ? err.message : 'Unknown error';
            // Keep key for retry
            throw err;
        } finally {
            isSubmitting.value = false;
        }
    };

    const retryOrder = (orderData) => {
        // Retry with same key
        return submitOrder(orderData);
    };

    return {
        isSubmitting,
        error,
        submitOrder,
        retryOrder,
    };
}
```

## Key Rules

### DO ✅

- ✅ Generate ONE new UUID v4 key per independent order attempt
- ✅ Include key in `Idempotency-Key` header
- ✅ Reuse SAME key when retrying the same order after failure
- ✅ Generate NEW key when user submits a different order
- ✅ Use exponential backoff for retries (e.g., 1s, 2s, 4s, 8s)
- ✅ Handle HTTP 400 errors (may indicate bad data, not retriable)

### DON'T ❌

- ❌ Don't reuse keys across different orders
- ❌ Don't change request body with same key (will be rejected)
- ❌ Don't use auto-incrementing integers as keys
- ❌ Don't use the same key for multiple customers
- ❌ Don't ignore idempotency key validation errors
- ❌ Don't retry on 4xx errors (likely bad data, won't help)

## Error Handling

### 400: Invalid Idempotency Key

```
Client sends: Idempotency-Key: "not-a-valid-uuid"

Response:
{
    "message": "Invalid idempotency-key format. Must be a valid UUID v4. 
               Example: 550e8400-e29b-41d4-a716-446655440000"
}
```

**Action:** Generate a new valid UUID v4 and retry.

### 400: Key Reused with Different Body

```
Client sends (request 1):
Idempotency-Key: abc-123
Body: { items: [item1], restaurantId: "rest-1" }

Response 1: 200 OK { orderId: "ord-1" }

Client sends (request 2):
Idempotency-Key: abc-123  (SAME key)
Body: { items: [item2], restaurantId: "rest-1" }  (DIFFERENT body)

Response 2:
{
    "message": "Idempotency key reused with different request body. 
               Please generate a new key."
}
```

**Action:** Generate a completely new UUID v4. The old one is "locked" to the original request body.

### 200: Duplicate Return (Success)

```
Client sends (request 1):
Idempotency-Key: abc-123
Body: { items: [item1], restaurantId: "rest-1" }

Response 1: 200 OK
{
    "id": "ord-1",
    "orderNumber": "ORD-20260208-0001",
    "total": 5000
}

Client sends (request 2):  (timeout from first request, now retrying)
Idempotency-Key: abc-123  (SAME key)
Body: { items: [item1], restaurantId: "rest-1" }  (SAME body)

Response 2: 200 OK
{
    "id": "ord-1",      (SAME order!)
    "orderNumber": "ORD-20260208-0001",
    "total": 5000
}
```

**Result:** Same order returned, no duplicate created. ✅

## API Specification

### POST /orders (Create Order - Public)

**Headers:**

```
Content-Type: application/json
Idempotency-Key: 550e8400-e29b-41d4-a716-446655440000  [Optional but recommended]
```

**Request Body:**

```json
{
    "restaurantId": "550e8400-e29b-41d4-a716-446655440000",
    "items": [
        {
            "menuItemId": "550e8400-e29b-41d4-a716-446655440100",
            "quantity": 2,
            "selectedOptions": [{"optionId": "123", "value": "large"}],
            "notes": "No onions"
        }
    ],
    "qrCodeId": "550e8400-e29b-41d4-a716-446655440200",
    "specialRequests": "Extra napkins please"
}
```

**Success Response (200):**

```json
{
    "id": "550e8400-e29b-41d4-a716-446655440300",
    "restaurantId": "550e8400-e29b-41d4-a716-446655440000",
    "orderNumber": "ORD-20260208-0001",
    "status": "pending",
    "totalInCents": 5000,
    "items": [
        {
            "id": "550e8400-e29b-41d4-a716-446655440400",
            "orderId": "550e8400-e29b-41d4-a716-446655440300",
            "menuItemId": "550e8400-e29b-41d4-a716-446655440100",
            "name": "Margherita Pizza",
            "priceInCents": 2500,
            "quantity": 2,
            "status": "pending"
        }
    ],
    "createdAt": "2026-02-08T12:34:56.000Z",
    "updatedAt": null
}
```

**Error Response (400):**

```json
{
    "message": "Error description"
}
```

**Possible Status Codes:**

- `200 OK` - Order created (or duplicate returned)
- `400 Bad Request` - Invalid request data, invalid key, or key reused with different body
- `404 Not Found` - Restaurant or menu items not found
- `402 Payment Required` - Monthly quota exceeded (need to upgrade plan)

## Best Practices

### 1. Generate Keys Correctly

```typescript
// ✅ CORRECT: UUID v4
import { v4 as uuidv4 } from 'uuid';
const key = uuidv4();  // "550e8400-e29b-41d4-a716-446655440000"

// ❌ WRONG: Not a UUID
const key = Math.random().toString();  // "0.123456789"
const key = Date.now();                 // "1707408896000"
const key = "order-1";                  // Custom format
```

### 2. One Key per Order Attempt

```typescript
// ✅ CORRECT: New key for each order
const order1 = await createOrder({ items: [item1] }, uuidv4());
const order2 = await createOrder({ items: [item2] }, uuidv4());

// ❌ WRONG: Reusing same key across orders
const key = uuidv4();
const order1 = await createOrder({ items: [item1] }, key);
const order2 = await createOrder({ items: [item2] }, key);  // Collision!
```

### 3. Retry with Same Key

```typescript
// ✅ CORRECT: Retry with same key
const key = uuidv4();
try {
    const order = await createOrder(data, key);
    return order;
} catch (error) {
    // Timeout or network error
    return retryCreateOrder(data, key);  // Same key!
}

// ❌ WRONG: New key on retry
const key = uuidv4();
try {
    const order = await createOrder(data, key);
    return order;
} catch (error) {
    return createOrder(data, uuidv4());  // Different key = duplicate!
}
```

### 4. Handle Network Issues

```typescript
// ✅ CORRECT: Exponential backoff with max retries
async function createOrderWithRetry(data, maxAttempts = 3) {
    const key = uuidv4();
    let lastError;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
        try {
            // Wait before retry: 1s, 2s, 4s, 8s...
            if (attempt > 0) {
                await new Promise(r => 
                    setTimeout(r, Math.pow(2, attempt) * 1000)
                );
            }

            return await createOrder(data, key);
        } catch (error) {
            // Only retry on network/timeout errors
            if (error instanceof TypeError) {
                lastError = error;
                continue;
            }
            // Don't retry on bad data errors
            throw error;
        }
    }

    throw lastError;
}
```

## Performance Considerations

### Latency Impact

- **Idempotency check**: < 50ms (database lookup)
- **Response caching**: Minimal overhead (JSON serialization)
- **Overall impact**: Less than 100ms added to request time

### Database Requirements

- **Storage**: ~200 bytes per key (small JSONB response)
- **Expiration**: 24 hours (1 year = ~260,000 keys per restaurant)
- **Indexes**: Optimized with index on idempotency_key

### Scaling

- For MVP (PostgreSQL): Up to 100,000 orders/day per restaurant
- For high volume (Redis): 1,000,000+ orders/day per restaurant
- Migration path: PostgreSQL → Redis (transparent to API clients)

## FAQ

**Q: What if I lose the idempotency key?**
A: After 24 hours, the key expires and you can reuse it. Better to save it anywhere until you get a response.

**Q: Can I use the same key for multiple restaurants?**
A: Keys are scoped by restaurant, so technically yes, but it's bad practice. Generate new keys per order.

**Q: What if the server crashes after storing the key but before returning?**
A: The key is committed to the database before the response is sent, so retry will get the cached response.

**Q: Is idempotency only for orders?**
A: Currently it's implemented for orders. It can be added to other endpoints (reservations, etc.) using the same pattern.

**Q: How is the response cached?**
A: As JSONB in the database. Only successful responses (200) are cached. Errors (400, 404) are also cached for consistency.

**Q: Can I cache error responses?**
A: Yes. If your first request got a 404 because the restaurant didn't exist, the second request with the same key will also get 404 (without processing again).

## Support

For issues or questions about idempotency:

1. Check that Idempotency-Key header is a valid UUID v4
2. Ensure request body hasn't changed (if reusing key)
3. Verify restaurantId is included in request body
4. Contact support if the issue persists

## Examples by Framework

### Fetch API (Vanilla JS)

See "JavaScript / TypeScript" section above

### Axios

```typescript
import axios from 'axios';
import { v4 as uuidv4 } from 'uuid';

const idempotencyKey = uuidv4();

const response = await axios.post('/api/v1/orders', orderData, {
    headers: {
        'Idempotency-Key': idempotencyKey,
    },
});
```

### jQuery

```javascript
const idempotencyKey = generateUUID();

$.ajax({
    url: '/api/v1/orders',
    type: 'POST',
    headers: {
        'Idempotency-Key': idempotencyKey,
    },
    data: JSON.stringify(orderData),
    contentType: 'application/json',
    success: function(response) {
        console.log('Order created:', response.id);
    },
});
```

### cURL

```bash
curl -X POST http://localhost:3000/api/v1/orders \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: 550e8400-e29b-41d4-a716-446655440000" \
  -d '{
    "restaurantId": "550e8400-e29b-41d4-a716-446655440000",
    "items": [{"menuItemId": "item1", "quantity": 2}]
  }'
```

---

**Last Updated**: February 8, 2026
**API Version**: v1
