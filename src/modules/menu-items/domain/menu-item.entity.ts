import { type Static, t } from "elysia";

/**
 * Schema da Entidade Menu Item
 *
 * Representa um item de menu (prato/produto) no cardápio de um restaurante.
 * Suporta categorias, precificação, opções de customização, informações de alérgenos e controle de disponibilidade.
 *
 * Nota: priceInCents armazena o valor em centavos (ex: R$ 10.50 = 1050 centavos)
 * para evitar problemas de arredondamento com ponto flutuante.
 */
export const MenuItemEntity = t.Object({
    id: t.String({ format: "uuid" }),
    restaurantId: t.String({ format: "uuid" }),
    categoryId: t.Nullable(t.String({ format: "uuid" })),
    name: t.String({ minLength: 2, maxLength: 100 }),
    description: t.Nullable(t.String({ maxLength: 500 })),
    priceInCents: t.Integer({ minimum: 0 }),
    imageUrl: t.Nullable(t.String({ format: "uri" })),
    imageThumbnailUrl: t.Nullable(t.String({ format: "uri" })),
    options: t.Nullable(t.Record(t.String(), t.Unknown())),
    allergens: t.Nullable(t.Array(t.String())),
    tags: t.Nullable(t.Array(t.String())),
    isAvailable: t.Boolean({ default: true }),
    isFeatured: t.Boolean({ default: false }),
    displayOrder: t.Nullable(t.Number({ minimum: 0 })),
    isActive: t.Boolean({ default: true }),
    createdAt: t.Date(),
    updatedAt: t.Nullable(t.Date()),
});

export type MenuItem = Static<typeof MenuItemEntity>;
