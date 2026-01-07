import { type Static, t } from "elysia";

/**
 * DTO de Criação de Item de Menu
 *
 * Dados de entrada para criar um novo item de menu.
 * - Todos os campos são obrigatórios exceto: description, categoryId, imageUrl, imageThumbnailUrl, options, allergens, tags, displayOrder
 * - Campo JSONB options espera estrutura de objeto como: { "size": ["Pequeno", "Médio", "Grande"], "extras": ["Queijo", "Bacon"] }
 * - allergens e tags são arrays simples de strings
 * - Imagens devem ser enviadas para CDN/S3 primeiro, depois as URLs fornecidas aqui * - price: Valor em reais (ex: 10.50) - será convertido automaticamente para centavos internamente */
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
 * DTO de Atualização de Item de Menu
 *
 * Dados de entrada para atualizar um item de menu existente.
 * - Todos os campos são opcionais
 * - Pode definir categoryId como null para remover categoria
 * - Suporta atualizações parciais (apenas campos fornecidos são atualizados)
 * - price: Valor em reais (ex: 10.50) - será convertido automaticamente para centavos internamente */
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
