import { type Static, t } from "elysia";

/**
 * Menu Category Entity Schema
 */
export const MenuCategoryEntity = t.Object({
    id: t.String({ format: "uuid" }),
    restaurantId: t.String({ format: "uuid" }),
    name: t.String({ minLength: 2, maxLength: 100 }),
    description: t.Nullable(t.String({ maxLength: 500 })),
    imageUrl: t.Nullable(t.String({ format: "uri" })),
    displayOrder: t.Number({ minimum: 0, default: 0 }),
    isActive: t.Boolean({ default: true }),
    createdAt: t.Date(),
    updatedAt: t.Nullable(t.Date()),
});

export type MenuCategory = Static<typeof MenuCategoryEntity>;
