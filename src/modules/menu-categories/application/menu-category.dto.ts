import { type Static, t } from "elysia";

/**
 * DTO para criação de categoria de menu
 */
export const CreateMenuCategoryDTO = t.Object({
    name: t.String({ minLength: 2, maxLength: 100 }),
    description: t.Optional(t.String({ maxLength: 500 })),
    imageUrl: t.Optional(t.String({ format: "uri" })),
    displayOrder: t.Optional(t.Number({ minimum: 0, default: 0 })),
});

export type CreateMenuCategoryInput = Static<typeof CreateMenuCategoryDTO>;

/**
 * DTO para atualização de categoria de menu
 */
export const UpdateMenuCategoryDTO = t.Object({
    name: t.Optional(t.String({ minLength: 2, maxLength: 100 })),
    description: t.Optional(t.String({ maxLength: 500 })),
    imageUrl: t.Optional(t.String({ format: "uri" })),
    displayOrder: t.Optional(t.Number({ minimum: 0 })),
    isActive: t.Optional(t.Boolean()),
});

export type UpdateMenuCategoryInput = Static<typeof UpdateMenuCategoryDTO>;

/**
 * Filtros para listagem de categorias
 */
export interface ListMenuCategoriesFilters {
    isActive?: boolean;
    name?: string;
}

/**
 * Parâmetros de paginação
 */
export interface ListMenuCategoriesPagination {
    page?: number;
    limit?: number;
}

/**
 * Resultado paginado de categorias
 */
export interface ListMenuCategoriesResult {
    data: Array<{
        id: string;
        restaurantId: string;
        name: string;
        description: string | null;
        imageUrl: string | null;
        displayOrder: number;
        isActive: boolean;
        createdAt: Date;
        updatedAt: Date | null;
    }>;
    meta: {
        total: number;
        page: number;
        limit: number;
        totalPages: number;
    };
}
