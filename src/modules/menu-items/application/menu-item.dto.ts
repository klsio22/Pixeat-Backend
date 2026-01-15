import { type Static, t } from "elysia";

/**
 * Menu Item Creation DTO
 *
 * Input data for creating a new menu item.
 * - All fields required except: description, categoryId, imageUrl, imageThumbnailUrl, options, allergens, tags, displayOrder
 * - JSONB options field expects object structure like: { "size": ["Small", "Medium", "Large"], "extras": ["Cheese", "Bacon"] }
 * - allergens and tags are simple string arrays
 * - Images must be uploaded to CDN/S3 first, then URLs provided here
 * - price: Value in reais (e.g., 10.50) - will be automatically converted to cents internally
 */
export const CreateMenuItemDTO = t.Object({
    name: t.String({ minLength: 2, maxLength: 100 }),
    description: t.Optional(t.String({ maxLength: 500 })),
    price: t.Number({ minimum: 0 }),
    categoryId: t.Optional(t.String({ format: "uuid" })),
    imageUrl: t.Optional(t.String({ format: "uri" })),
    imageThumbnailUrl: t.Optional(t.String({ format: "uri" })),
    options: t.Optional(t.Record(t.String(), t.Unknown())),
    allergens: t.Optional(t.Array(t.String())),
    tags: t.Optional(t.Array(t.String())),
    isAvailable: t.Optional(t.Boolean({ default: true })),
    isFeatured: t.Optional(t.Boolean({ default: false })),
    displayOrder: t.Optional(t.Number({ minimum: 0 })),
});

export type CreateMenuItemInput = Static<typeof CreateMenuItemDTO>;

/**
 * Menu Item Update DTO
 *
 * Input data for updating an existing menu item.
 * - All fields are optional
 * - Can set categoryId to null to remove category
 * - Supports partial updates (only provided fields are updated)
 * - price: Value in reais (e.g., 10.50) - will be automatically converted to cents internally
 */
export const UpdateMenuItemDTO = t.Object({
    name: t.Optional(t.String({ minLength: 2, maxLength: 100 })),
    description: t.Optional(t.Nullable(t.String({ maxLength: 500 }))),
    price: t.Optional(t.Number({ minimum: 0 })),
    categoryId: t.Optional(t.Nullable(t.String({ format: "uuid" }))),
    imageUrl: t.Optional(t.Nullable(t.String({ format: "uri" }))),
    imageThumbnailUrl: t.Optional(t.Nullable(t.String({ format: "uri" }))),
    options: t.Optional(t.Nullable(t.Record(t.String(), t.Unknown()))),
    allergens: t.Optional(t.Nullable(t.Array(t.String()))),
    tags: t.Optional(t.Nullable(t.Array(t.String()))),
    isAvailable: t.Optional(t.Boolean()),
    isFeatured: t.Optional(t.Boolean()),
    displayOrder: t.Optional(t.Nullable(t.Number({ minimum: 0 }))),
    isActive: t.Optional(t.Boolean()),
});

export type UpdateMenuItemInput = Static<typeof UpdateMenuItemDTO>;
