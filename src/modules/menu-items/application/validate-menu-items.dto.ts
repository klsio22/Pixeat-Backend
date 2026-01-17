import { type Static, t } from "elysia";

/**
 * Menu Item for Order DTO
 *
 * Represents a menu item selection for order validation.
 * Used when validating items before creating an order.
 */
export const MenuItemForOrderDTO = t.Object({
    menuItemId: t.String({
        format: "uuid",
        description: "Menu item UUID",
    }),
    quantity: t.Integer({
        minimum: 1,
        description: "Item quantity (must be positive)",
    }),
    selectedOptions: t.Optional(
        t.Nullable(
            t.Record(t.String(), t.Unknown(), {
                description: "Selected customization options (e.g., size, extras)",
            }),
        ),
    ),
    notes: t.Optional(
        t.Nullable(
            t.String({
                maxLength: 500,
                description: "Special instructions for this item",
            }),
        ),
    ),
});

export type MenuItemForOrder = Static<typeof MenuItemForOrderDTO>;

/**
 * Validated Menu Item for Order
 *
 * Represents a validated menu item with snapshot data ready for order creation.
 * Includes calculated subtotal and all necessary data for order items.
 */
export const ValidatedMenuItemForOrderDTO = t.Object({
    id: t.String({
        format: "uuid",
        description: "Menu item UUID",
    }),
    restaurantId: t.String({
        format: "uuid",
        description: "Restaurant UUID",
    }),
    name: t.String({
        description: "Menu item name (snapshot)",
    }),
    priceInCents: t.Integer({
        minimum: 0,
        description: "Price in cents (snapshot)",
    }),
    quantity: t.Integer({
        minimum: 1,
        description: "Item quantity",
    }),
    selectedOptions: t.Nullable(
        t.Record(t.String(), t.Unknown(), {
            description: "Selected customization options",
        }),
    ),
    notes: t.Nullable(
        t.String({
            description: "Special instructions",
        }),
    ),
    subtotalInCents: t.Integer({
        minimum: 0,
        description: "Subtotal (price * quantity)",
    }),
});

export type ValidatedMenuItemForOrder = Static<
    typeof ValidatedMenuItemForOrderDTO
>;
