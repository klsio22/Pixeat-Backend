import { type Static, t } from "elysia";

/**
 * Menu Category Entity
 *
 * Represents a menu category in the restaurant's menu.
 * Groups related menu items for better organization.
 */
export const MenuCategoryEntity = t.Object({
    id: t.String({
        format: "uuid",
        description: "Unique category ID",
    }),
    restaurantId: t.String({
        format: "uuid",
        description: "Owner restaurant ID",
    }),
    name: t.String({
        minLength: 2,
        maxLength: 100,
        description: "Category name",
    }),
    description: t.Nullable(
        t.String({
            maxLength: 500,
            description: "Detailed category description",
        }),
    ),
    imageUrl: t.Nullable(
        t.String({
            format: "uri",
            description: "Category representative image URL",
        }),
    ),
    displayOrder: t.Number({
        minimum: 0,
        default: 0,
        description: "Display order in menu (lower appears first)",
    }),
    isActive: t.Boolean({
        default: true,
        description: "Flag indicating if category is active and visible",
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

export type MenuCategory = Static<typeof MenuCategoryEntity>;
