import Elysia, { t } from "elysia";
import { authPlugin } from "@/modules/shared/infra/auth.middleware";
import {
    CreateMenuItemDTO,
    createMenuItemUseCase,
    deleteMenuItemUseCase,
    getMenuItemUseCase,
    listMenuItemsUseCase,
    UpdateMenuItemDTO,
    updateMenuItemUseCase,
} from "../application";
import { MenuItemEntity } from "../domain/menu-item.entity";

/**
 * Menu Item Controller
 *
 * Rotas para gerenciamento de itens de menu:
 * - GET /menu-items - Listar itens do restaurante ativo (com paginação e filtros)
 * - GET /menu-items/:id - Obter detalhes de um item específico
 * - POST /menu-items - Criar novo item
 * - PATCH /menu-items/:id - Atualizar item
 * - DELETE /menu-items/:id - Deletar item (hard delete)
 */
export const MenuItemController = new Elysia({ prefix: "/menu-items" })
    .use(authPlugin)
    // Listar itens do restaurante ativo (com paginação e filtros)
    .get(
        "/",
        async ({ auth, query }) => {
            const page = query.page ?? 1;
            const limit = query.limit ?? 10;

            // Extrair filtros
            const filters: {
                categoryId?: string;
                isAvailable?: boolean;
                isFeatured?: boolean;
                isActive?: boolean;
                name?: string;
                minPrice?: number;
                maxPrice?: number;
            } = {};

            if (query.categoryId) filters.categoryId = query.categoryId;
            if (query.isAvailable !== undefined)
                filters.isAvailable = query.isAvailable;
            if (query.isFeatured !== undefined)
                filters.isFeatured = query.isFeatured;
            if (query.isActive !== undefined) filters.isActive = query.isActive;
            if (query.name) filters.name = query.name;
            if (query.minPrice !== undefined) filters.minPrice = query.minPrice;
            if (query.maxPrice !== undefined) filters.maxPrice = query.maxPrice;

            // Listar itens com paginação e filtros
            return await listMenuItemsUseCase(
                auth(),
                { page, limit },
                Object.keys(filters).length > 0 ? filters : undefined,
            );
        },
        {
            query: t.Object({
                page: t.Optional(t.Number({ minimum: 1, default: 1 })),
                limit: t.Optional(
                    t.Number({ minimum: 1, maximum: 100, default: 10 }),
                ),
                categoryId: t.Optional(t.String({ format: "uuid" })),
                isAvailable: t.Optional(t.Boolean()),
                isFeatured: t.Optional(t.Boolean()),
                isActive: t.Optional(t.Boolean()),
                name: t.Optional(t.String()),
                minPrice: t.Optional(t.Number({ minimum: 0 })),
                maxPrice: t.Optional(t.Number({ minimum: 0 })),
            }),
            response: {
                200: t.Object({
                    data: t.Array(MenuItemEntity),
                    meta: t.Object({
                        total: t.Number(),
                        page: t.Number(),
                        limit: t.Number(),
                        totalPages: t.Number(),
                    }),
                }),
                400: t.Object({ message: t.String() }),
                401: t.Object({ message: t.String() }),
                404: t.Object({ message: t.String() }),
            },
            detail: {
                tags: ["Menu Items"],
                summary: "List menu items (paginated with filters)",
                description:
                    "Returns paginated menu items of the currently active restaurant. Query parameters: 'page' (default: 1), 'limit' (default: 10, max: 100). Optional filters: 'categoryId', 'isAvailable', 'isFeatured', 'isActive', 'name' (partial search, case-insensitive), 'minPrice', 'maxPrice'.",
                security: [{ bearerAuth: [] }],
            },
        },
    )
    // Obter detalhes de um item específico
    .get(
        "/:id",
        async ({ auth, params }) => {
            return await getMenuItemUseCase(auth(), params.id);
        },
        {
            params: t.Object({
                id: t.String({ format: "uuid" }),
            }),
            response: {
                200: MenuItemEntity,
                400: t.Object({ message: t.String() }),
                401: t.Object({ message: t.String() }),
                403: t.Object({ message: t.String() }),
                404: t.Object({ message: t.String() }),
            },
            detail: {
                tags: ["Menu Items"],
                summary: "Get menu item details",
                description:
                    "Returns details of a specific menu item from the restaurant.",
                security: [{ bearerAuth: [] }],
            },
        },
    )
    // Criar novo item
    .post(
        "/",
        async ({ auth, body }) => {
            return await createMenuItemUseCase(auth(), body);
        },
        {
            body: CreateMenuItemDTO,
            response: {
                200: MenuItemEntity,
                400: t.Object({ message: t.String() }),
                401: t.Object({ message: t.String() }),
                403: t.Object({ message: t.String() }),
                404: t.Object({ message: t.String() }),
                409: t.Object({ message: t.String() }),
            },
            detail: {
                tags: ["Menu Items"],
                summary: "Create menu item",
                description:
                    "Creates a new menu item for the active restaurant. Category is optional. Images should be uploaded to CDN/S3 first, then URLs provided here.",
                security: [{ bearerAuth: [] }],
            },
        },
    )
    // Atualizar item
    .patch(
        "/:id",
        async ({ auth, params, body }) => {
            return await updateMenuItemUseCase(auth(), params.id, body);
        },
        {
            params: t.Object({
                id: t.String({ format: "uuid" }),
            }),
            body: UpdateMenuItemDTO,
            response: {
                200: MenuItemEntity,
                400: t.Object({ message: t.String() }),
                401: t.Object({ message: t.String() }),
                403: t.Object({ message: t.String() }),
                404: t.Object({ message: t.String() }),
                409: t.Object({ message: t.String() }),
            },
            detail: {
                tags: ["Menu Items"],
                summary: "Update menu item",
                description:
                    "Updates an existing menu item. All fields are optional. Can set categoryId to null to remove category. Supports updating availability and featured status.",
                security: [{ bearerAuth: [] }],
            },
        },
    )
    // Deletar item (hard delete)
    .delete(
        "/:id",
        async ({ auth, params }) => {
            await deleteMenuItemUseCase(auth(), params.id);
            return { message: "Menu item deleted successfully" };
        },
        {
            params: t.Object({
                id: t.String({ format: "uuid" }),
            }),
            response: {
                200: t.Object({ message: t.String() }),
                400: t.Object({ message: t.String() }),
                401: t.Object({ message: t.String() }),
                403: t.Object({ message: t.String() }),
                404: t.Object({ message: t.String() }),
            },
            detail: {
                tags: ["Menu Items"],
                summary: "Delete menu item",
                description:
                    "Permanently deletes a menu item (hard delete). Related order items will preserve historical data.",
                security: [{ bearerAuth: [] }],
            },
        },
    );
