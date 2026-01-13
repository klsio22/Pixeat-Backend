import { type Static, t } from "elysia";

/**
 * Order Entity
 *
 * Represents a customer order in the system (QR code self-service ordering).
 * Supports optional authentication (customerId nullable for guest orders).
 *
 * State Machine:
 * pending → confirmed → preparing → ready → completed
 * Any state → cancelled (except completed)
 */
export const OrderEntity = t.Object({
    id: t.String({ format: "uuid" }),
    orderNumber: t.String({
        description:
            "Unique order number in format #ORD-YYYYMMDD-NNNN (e.g., #ORD-20240115-0001)",
    }),
    restaurantId: t.String({ format: "uuid" }),
    qrCodeId: t.Nullable(
        t.String({
            format: "uuid",
            description: "QR code scanned to initiate order (optional)",
        }),
    ),
    tableId: t.Nullable(
        t.String({
            format: "uuid",
            description: "Table assigned to order (optional for order slip mode)",
        }),
    ),
    customerId: t.Nullable(
        t.String({
            format: "uuid",
            description:
                "Customer who placed order (nullable for guest/unauthenticated orders)",
        }),
    ),
    type: t.Union([t.Literal("dine_in")], {
        description: "Order type (currently only dine_in)",
        default: "dine_in",
    }),
    status: t.Union(
        [
            t.Literal("pending"),
            t.Literal("confirmed"),
            t.Literal("preparing"),
            t.Literal("ready"),
            t.Literal("completed"),
            t.Literal("cancelled"),
        ],
        {
            description: "Order status following state machine",
            default: "pending",
        },
    ),
    totalInCents: t.Number({
        description: "Total order amount in cents (sum of all item subtotals, no taxes/fees)",
        minimum: 0,
    }),
    notes: t.Nullable(
        t.String({
            description: "Internal notes about the order (staff only)",
            maxLength: 1000,
        }),
    ),
    specialRequests: t.Nullable(
        t.String({
            description: "Customer special requests or dietary restrictions",
            maxLength: 500,
        }),
    ),
    confirmedAt: t.Nullable(t.Date({ description: "When order was confirmed" })),
    preparingAt: t.Nullable(t.Date({ description: "When order started preparing" })),
    readyAt: t.Nullable(t.Date({ description: "When order became ready" })),
    completedAt: t.Nullable(t.Date({ description: "When order was completed" })),
    cancelledAt: t.Nullable(t.Date({ description: "When order was cancelled" })),
    createdAt: t.Date(),
    updatedAt: t.Nullable(t.Date()),
});

export type Order = Static<typeof OrderEntity>;

/**
 * Order Item Entity
 *
 * Represents individual items within an order.
 * Uses snapshot pattern: stores item name and price at order time
 * for historical integrity (menu changes don't affect past orders).
 */
export const OrderItemEntity = t.Object({
    id: t.String({ format: "uuid" }),
    orderId: t.String({ format: "uuid" }),
    menuItemId: t.String({
        format: "uuid",
        description: "Reference to menu item (for current data)",
    }),
    restaurantId: t.String({ format: "uuid" }),
    name: t.String({
        description: "Snapshot of item name at order time",
        maxLength: 200,
    }),
    priceInCents: t.Number({
        description: "Snapshot of item price at order time in cents",
        minimum: 0,
    }),
    quantity: t.Number({
        description: "Quantity ordered",
        minimum: 1,
        default: 1,
    }),
    selectedOptions: t.Nullable(
        t.Record(t.String(), t.Unknown(), {
            description:
                "JSONB with selected options/modifiers (e.g., size, extras, customizations)",
        }),
    ),
    notes: t.Nullable(
        t.String({
            description: "Special notes for this item (e.g., 'no onions')",
            maxLength: 200,
        }),
    ),
    status: t.Union(
        [
            t.Literal("pending"),
            t.Literal("preparing"),
            t.Literal("ready"),
            t.Literal("served"),
        ],
        {
            description: "Item-level status for kitchen tracking",
            default: "pending",
        },
    ),
    createdAt: t.Date(),
    updatedAt: t.Nullable(t.Date()),
});

export type OrderItem = Static<typeof OrderItemEntity>;
