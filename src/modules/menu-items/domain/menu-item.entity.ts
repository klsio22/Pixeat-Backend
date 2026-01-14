import { type Static, t } from "elysia";

/**
 * Menu Item Entity
 *
 * Represents a menu item (dish/product) in a restaurant's menu.
 * Supports categories, pricing, customization options, allergen information and availability control.
 *
 * Note: priceInCents stores value in cents (e.g., $10.50 = 1050 cents)
 * to avoid floating point rounding issues.
 */
export const MenuItemEntity = t.Object({
    id: t.String({
        format: "uuid",
        description: "Unique menu item ID",
    }),
    restaurantId: t.String({
        format: "uuid",
        description: "Owner restaurant ID",
    }),
    categoryId: t.Nullable(
        t.String({
            format: "uuid",
            description: "Category ID this item belongs to",
        }),
    ),
    name: t.String({
        minLength: 2,
        maxLength: 100,
        description: "Dish/product name",
    }),
    description: t.Nullable(
        t.String({
            maxLength: 500,
            description: "Detailed item description",
        }),
    ),
    priceInCents: t.Integer({
        minimum: 0,
        description: "Price in cents (e.g., $10.50 = 1050)",
    }),
    imageUrl: t.Nullable(
        t.String({
            format: "uri",
            description: "Main item image URL",
        }),
    ),
    imageThumbnailUrl: t.Nullable(
        t.String({
            format: "uri",
            description: "Image thumbnail URL",
        }),
    ),
    options: t.Nullable(
        t.Record(t.String(), t.Unknown(), {
            description: "Item customization options (e.g., size, extras)",
        }),
    ),
    allergens: t.Nullable(
        t.Array(t.String(), {
            description: "List of allergens present in the item",
        }),
    ),
    tags: t.Nullable(
        t.Array(t.String(), {
            description: "Tags for categorization and search (e.g., vegetarian, spicy)",
        }),
    ),
    isAvailable: t.Boolean({
        default: true,
        description: "Flag indicating if item is available for ordering",
    }),
    isFeatured: t.Boolean({
        default: false,
        description: "Flag indicating if item is featured on menu",
    }),
    displayOrder: t.Nullable(
        t.Number({
            minimum: 0,
            description: "Display order within category",
        }),
    ),
    isActive: t.Boolean({
        default: true,
        description: "Flag indicating if item is active in system",
    }),
    createdAt: t.Date({
        description: "Record creation timestamp",
    }),
    updatedAt: t.Nullable(
        t.Date({
            description: "Last update timestamp",
        }),
    ),
});

export type MenuItem = Static<typeof MenuItemEntity>;
