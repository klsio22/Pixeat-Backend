import Elysia, { t } from "elysia";
import { authPlugin } from "@/modules/shared/infra/auth.middleware";
import {
    CreateMenuCategoryDTO,
    createMenuCategoryUseCase,
    deleteMenuCategoryUseCase,
    getMenuCategoryPublicUseCase,
    getMenuCategoryUseCase,
    listMenuCategoriesPublicUseCase,
    listMenuCategoriesUseCase,
    UpdateMenuCategoryDTO,
    updateMenuCategoryUseCase,
} from "../application";
import { MenuCategoryEntity } from "../domain/menu-category.entity";

/**
 * Menu Category Controller
 *
 * PUBLIC ROUTES (no auth):
 * - GET /restaurants/:restaurantId/menu-categories - List categories for a restaurant
 * - GET /menu-categories/:id - Get category details
 *
 * PROTECTED ROUTES (requires auth):
 * - GET /menu-categories - List all categories for active restaurant (staff)
 * - POST /menu-categories - Create new category
 * - PATCH /menu-categories/:id - Update category
 * - DELETE /menu-categories/:id - Delete category
 */
export const MenuCategoryController = new Elysia()
    // ========== PUBLIC ROUTES ==========

    // Listar categorias públicas do restaurante
    .get(
        "/restaurants/:restaurantId/menu-categories",
        async ({ params, query }) => {
            const page = query.page ?? 1;
            const limit = query.limit ?? 10;

            // Extrair filtros opcionais
            const filters: {
                isActive?: boolean;
                name?: string;
            } = {};

            if (query.isActive !== undefined) filters.isActive = query.isActive;
            if (query.name) filters.name = query.name;

            return await listMenuCategoriesPublicUseCase(
                params.restaurantId,
                { page, limit },
                Object.keys(filters).length > 0 ? filters : undefined,
            );
        },
        {
            params: t.Object({
                restaurantId: t.String({ format: "uuid" }),
            }),
            query: t.Object({
                page: t.Optional(t.Number({ minimum: 1, default: 1 })),
                limit: t.Optional(t.Number({ minimum: 1, maximum: 100, default: 10 })),
                isActive: t.Optional(t.Boolean()),
                name: t.Optional(t.String()),
            }),
            response: {
                200: t.Object({
                    data: t.Array(MenuCategoryEntity),
                    meta: t.Object({
                        total: t.Number(),
                        page: t.Number(),
                        limit: t.Number(),
                        totalPages: t.Number(),
                    }),
                }),
                400: t.Object({ message: t.String() }),
                404: t.Object({ message: t.String() }),
            },
            detail: {
                tags: ["Menu Categories (Public)"],
                summary: "List restaurant menu categories",
                description:
                    "Returns menu categories for a specific restaurant. Public route for customers. Supports pagination and optional filters.",
            },
        },
    )

    // Obter detalhes públicos de uma categoria específica
    .get(
        "/menu-categories/:id",
        async ({ params }) => {
            return await getMenuCategoryPublicUseCase(params.id);
        },
        {
            params: t.Object({
                id: t.String({ format: "uuid" }),
            }),
            response: {
                200: MenuCategoryEntity,
                400: t.Object({ message: t.String() }),
                404: t.Object({ message: t.String() }),
            },
            detail: {
                tags: ["Menu Categories (Public)"],
                summary: "Get menu category details",
                description:
                    "Returns details of a specific menu category. Public route.",
            },
        },
    )

    // ========== PROTECTED ROUTES ==========

    .group("/menu-categories", (app) =>
        app
            .use(authPlugin)

            // Listar categorias (staff)
            .get(
                "/",
                async ({ auth, query }) => {
                    const page = query.page ?? 1;
                    const limit = query.limit ?? 10;

                    // Extrair filtros
                    const filters: {
                        isActive?: boolean;
                        name?: string;
                    } = {};

                    if (query.isActive !== undefined) filters.isActive = query.isActive;
                    if (query.name) filters.name = query.name;

                    // Listar categorias com paginação e filtros
                    return await listMenuCategoriesUseCase(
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
                        isActive: t.Optional(t.Boolean()),
                        name: t.Optional(t.String()),
                    }),
                    response: {
                        200: t.Object({
                            data: t.Array(MenuCategoryEntity),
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
                        tags: ["Menu Categories"],
                        summary: "List menu categories (paginated with filters)",
                        description:
                            "Returns paginated menu categories of the currently active restaurant. Query parameters: 'page' (default: 1), 'limit' (default: 10, max: 100). Optional filters: 'isActive' (boolean), 'name' (partial search, case-insensitive).",
                        security: [{ bearerAuth: [] }],
                    },
                },
            )
            // Obter detalhes de uma categoria específica
            .get(
                "/:id",
                async ({ auth, params }) => {
                    return await getMenuCategoryUseCase(auth(), params.id);
                },
                {
                    params: t.Object({
                        id: t.String({ format: "uuid" }),
                    }),
                    response: {
                        200: MenuCategoryEntity,
                        400: t.Object({ message: t.String() }),
                        401: t.Object({ message: t.String() }),
                        403: t.Object({ message: t.String() }),
                        404: t.Object({ message: t.String() }),
                    },
                    detail: {
                        tags: ["Menu Categories"],
                        summary: "Get menu category details",
                        description:
                            "Returns details of a specific menu category from the restaurant.",
                        security: [{ bearerAuth: [] }],
                    },
                },
            )
            // Criar nova categoria
            .post(
                "/",
                async ({ auth, body }) => {
                    return await createMenuCategoryUseCase(auth(), body);
                },
                {
                    body: CreateMenuCategoryDTO,
                    response: {
                        200: MenuCategoryEntity,
                        400: t.Object({ message: t.String() }),
                        401: t.Object({ message: t.String() }),
                        403: t.Object({ message: t.String() }),
                        404: t.Object({ message: t.String() }),
                        409: t.Object({ message: t.String() }),
                    },
                    detail: {
                        tags: ["Menu Categories"],
                        summary: "Create menu category",
                        description:
                            "Creates a new menu category for the active restaurant. Category name must be unique within the restaurant. displayOrder defaults to 0 if not provided.",
                        security: [{ bearerAuth: [] }],
                    },
                },
            )
            // Atualizar categoria
            .patch(
                "/:id",
                async ({ auth, params, body }) => {
                    return await updateMenuCategoryUseCase(auth(), params.id, body);
                },
                {
                    params: t.Object({
                        id: t.String({ format: "uuid" }),
                    }),
                    body: UpdateMenuCategoryDTO,
                    response: {
                        200: MenuCategoryEntity,
                        400: t.Object({ message: t.String() }),
                        401: t.Object({ message: t.String() }),
                        403: t.Object({ message: t.String() }),
                        404: t.Object({ message: t.String() }),
                        409: t.Object({ message: t.String() }),
                    },
                    detail: {
                        tags: ["Menu Categories"],
                        summary: "Update menu category",
                        description:
                            "Updates an existing menu category. All fields are optional. If changing name, it must remain unique within the restaurant. Supports updating displayOrder for reordering.",
                        security: [{ bearerAuth: [] }],
                    },
                },
            )
            // Deletar categoria (hard delete)
            .delete(
                "/:id",
                async ({ auth, params }) => {
                    await deleteMenuCategoryUseCase(auth(), params.id);
                    return { message: "Menu category deleted successfully" };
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
                        tags: ["Menu Categories"],
                        summary: "Delete menu category",
                        description:
                            "Permanently deletes a menu category (hard delete). Related menu items will have their categoryId set to NULL.",
                        security: [{ bearerAuth: [] }],
                    },
                },
            ),
    );
