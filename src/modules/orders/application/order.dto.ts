import { type Static, t } from "elysia";

/**
 * Create Order DTO
 *
 * Input for creating a new order via public API.
 * Authentication is optional (guests can order via QR code).
 */
export const CreateOrderDTO = t.Object({
    restaurantId: t.String({
        format: "uuid",
        description: "Restaurant where order is placed",
    }),
    qrCodeId: t.Optional(
        t.String({
            format: "uuid",
            description: "QR code scanned to initiate order (optional)",
        }),
    ),
    tableId: t.Optional(
        t.String({
            format: "uuid",
            description: "Table number/ID (optional for order slip mode)",
        }),
    ),
    type: t.Optional(
        t.Union([t.Literal("dine_in")], {
            description: "Order type",
            default: "dine_in",
        }),
    ),
    items: t.Array(
        t.Object({
            menuItemId: t.String({
                format: "uuid",
                description: "Menu item being ordered",
            }),
            quantity: t.Number({
                minimum: 1,
                default: 1,
                description: "Quantity to order",
            }),
            selectedOptions: t.Optional(
                t.Record(t.String(), t.Unknown(), {
                    description:
                        "Selected options/modifiers (e.g., {size: 'large', extras: ['cheese']})",
                }),
            ),
            notes: t.Optional(
                t.String({
                    maxLength: 200,
                    description: "Special notes for this item (e.g., 'no onions')",
                }),
            ),
        }),
        {
            minItems: 1,
            description: "Order items (at least one required)",
        },
    ),
    specialRequests: t.Optional(
        t.String({
            maxLength: 500,
            description: "Customer special requests or dietary restrictions",
        }),
    ),
});

export type CreateOrderInput = Static<typeof CreateOrderDTO>;

/**
 * Update Order Status DTO
 *
 * Input for updating order status (staff only).
 * Validates state machine transitions.
 */
export const UpdateOrderStatusDTO = t.Object({
    status: t.Union(
        [
            t.Literal("confirmed"),
            t.Literal("preparing"),
            t.Literal("ready"),
            t.Literal("completed"),
        ],
        {
            description:
                "New status (pending → confirmed → preparing → ready → completed)",
        },
    ),
    notes: t.Optional(
        t.String({
            maxLength: 1000,
            description: "Internal notes about status change",
        }),
    ),
});

export type UpdateOrderStatusInput = Static<typeof UpdateOrderStatusDTO>;

/**
 * Cancel Order DTO
 *
 * Input for cancelling an order (staff only).
 * Only allowed if order is pending or confirmed.
 */
export const CancelOrderDTO = t.Object({
    reason: t.Optional(
        t.String({
            maxLength: 500,
            description: "Reason for cancellation",
        }),
    ),
});

export type CancelOrderInput = Static<typeof CancelOrderDTO>;

/**
 * List Orders Query DTO
 *
 * Query parameters for filtering and paginating orders.
 */
export const ListOrdersQueryDTO = t.Object({
    status: t.Optional(
        t.Union([
            t.Literal("pending"),
            t.Literal("confirmed"),
            t.Literal("preparing"),
            t.Literal("ready"),
            t.Literal("completed"),
            t.Literal("cancelled"),
        ]),
    ),
    tableId: t.Optional(t.String({ format: "uuid" })),
    customerId: t.Optional(t.String({ format: "uuid" })),
    startDate: t.Optional(t.String({ format: "date-time" })),
    endDate: t.Optional(t.String({ format: "date-time" })),
    page: t.Optional(t.Number({ minimum: 1, default: 1 })),
    limit: t.Optional(t.Number({ minimum: 1, maximum: 100, default: 10 })),
});

export type ListOrdersQuery = Static<typeof ListOrdersQueryDTO>;
