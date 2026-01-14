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
    confirmedAt: t.Nullable(t.Date({ description: "Order confirmation timestamp" })),
    preparingAt: t.Nullable(t.Date({ description: "Preparation start timestamp" })),
    readyAt: t.Nullable(t.Date({ description: "Order ready timestamp" })),
    completedAt: t.Nullable(t.Date({ description: "Order completion timestamp" })),
    cancelledAt: t.Nullable(t.Date({ description: "Cancellation timestamp" })),
    createdAt: t.Date({
        description: "Record creation timestamp",
    }),
    updatedAt: t.Nullable(
        t.Date({
            description: "Last update timestamp",
        }),
    ),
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
    id: t.String({
        format: "uuid",
        description: "Unique order item ID",
    }),
    orderId: t.String({
        format: "uuid",
        description: "Order ID this item belongs to",
    }),
    menuItemId: t.String({
        format: "uuid",
        description: "Reference to menu item (for current data)",
    }),
    restaurantId: t.String({
        format: "uuid",
        description: "Restaurant ID (for efficient queries)",
    }),
    name: t.String({
        description: "Snapshot of item name at order time",
        maxLength: 200,
    }),
    priceInCents: t.Number({
        description: "Snapshot of price in cents at order time",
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
                "Selected options/modifiers (e.g., size, extras, customizations)",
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
            description: "Individual item status for kitchen tracking",
            default: "pending",
        },
    ),
    createdAt: t.Date({
        description: "Record creation timestamp",
    }),
    updatedAt: t.Nullable(
        t.Date({
            description: "Last update timestamp",
        }),
    ),
});

export type OrderItem = Static<typeof OrderItemEntity>;
