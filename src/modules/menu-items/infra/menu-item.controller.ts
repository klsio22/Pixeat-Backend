import Elysia, { t } from "elysia";
import { authPlugin } from "@/modules/shared/infra/auth.middleware";
import {
    CreateMenuItemDTO,
    createMenuItemUseCase,
    deleteMenuItemUseCase,
    getMenuItemPublicUseCase,
    listMenuItemsPublicUseCase,
    listMenuItemsUseCase,
    UpdateMenuItemDTO,
    updateMenuItemUseCase,
} from "../application";
import { MenuItemEntity } from "../domain/menu-item.entity";

/**
 * Menu Items Controller
 *
 * PUBLIC ROUTES (no auth):
 * - GET /restaurants/:restaurantId/menu-items - List menu items for a restaurant
 * - GET /menu-items/:id - Get menu item details
 *
 * PROTECTED ROUTES (requires auth):
 * - GET /menu-items - List all menu items for active restaurant (staff)
 * - POST /menu-items - Create new menu item
 * - PATCH /menu-items/:id - Update menu item
 * - DELETE /menu-items/:id - Delete menu item
 */
export const MenuItemController = new Elysia()
    // ========== PUBLIC ROUTES ==========

    // Listar itens públicos do restaurante
    .get(
        "/restaurants/:restaurantId/menu-items",
        async ({ params, query }) => {
            const page = query.page ?? 1;
            const limit = query.limit ?? 10;

            // Extrair filtros opcionais
            const filters: {
                categoryId?: string;
                isAvailable?: boolean;
                isFeatured?: boolean;
                name?: string;
                minPrice?: number;
                maxPrice?: number;
            } = {};

            if (query.categoryId) filters.categoryId = query.categoryId;
            if (query.isFeatured !== undefined)
                filters.isFeatured = query.isFeatured;
            if (query.name) filters.name = query.name;
            if (query.minPrice !== undefined) filters.minPrice = query.minPrice;
            if (query.maxPrice !== undefined) filters.maxPrice = query.maxPrice;

            return await listMenuItemsPublicUseCase(
                params.restaurantId,
                { page, limit },
                filters,
            );
        },
        {
            params: t.Object({
                restaurantId: t.String({ format: "uuid" }),
            }),
            query: t.Object({
                page: t.Optional(t.Number({ minimum: 1, default: 1 })),
                limit: t.Optional(
                    t.Number({ minimum: 1, maximum: 100, default: 10 }),
                ),
                categoryId: t.Optional(t.String({ format: "uuid" })),
                isFeatured: t.Optional(t.Boolean()),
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
                404: t.Object({ message: t.String() }),
            },
            detail: {
                tags: ["Menu Items (Public)"],
                summary: "List restaurant menu items",
                description:
                    "Returns menu items for a specific restaurant. Public route for customers. Supports pagination and optional filters.",
            },
        },
    )

    // Obter detalhes públicos de um item específico
    .get(
        "/menu-items/:id",
        async ({ params }) => {
            return await getMenuItemPublicUseCase(params.id);
        },
        {
            params: t.Object({
                id: t.String({ format: "uuid" }),
            }),
            response: {
                200: MenuItemEntity,
                400: t.Object({ message: t.String() }),
                404: t.Object({ message: t.String() }),
            },
            detail: {
                tags: ["Menu Items (Public)"],
                summary: "Get menu item details",
                description:
                    "Returns details of a specific menu item. Public route.",
            },
        },
    )

    // ========== PROTECTED ROUTES ==========

    .group("/menu-items", (app) =>
        app
            .use(authPlugin)

            // Listar itens (staff)
            .get(
                "/",
                async ({ auth, query }) => {
                    const page = query.page ?? 1;
                    const limit = query.limit ?? 10;

                    // Extrair filtros opcionais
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
                    if (query.isAvailable !== undefined) filters.isAvailable = query.isAvailable;
                    if (query.isFeatured !== undefined) filters.isFeatured = query.isFeatured;
                    if (query.isActive !== undefined) filters.isActive = query.isActive;
                    if (query.name) filters.name = query.name;
                    if (query.minPrice !== undefined) filters.minPrice = query.minPrice;
                    if (query.maxPrice !== undefined) filters.maxPrice = query.maxPrice;

                    return await listMenuItemsUseCase(auth(), { page, limit }, filters);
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
                        tags: ["Menu Items (Staff)"],
                        summary: "List menu items (staff)",
                        description:
                            "Returns all menu items for the active restaurant. Staff can see all items including inactive/unavailable.",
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
                        tags: ["Menu Items (Staff)"],
                        summary: "Create menu item (staff only)",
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
                        tags: ["Menu Items (Staff)"],
                        summary: "Update menu item (staff only)",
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
                        tags: ["Menu Items (Staff)"],
                        summary: "Delete menu item (staff only)",
                        description:
                            "Permanently deletes a menu item (hard delete). Related order items will preserve historical data.",
                        security: [{ bearerAuth: [] }],
                    },
                },
            ),
    );
