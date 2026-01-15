import type { SessionAuthObject } from "elysia-clerk";
import { MenuCategoryRepository } from "@/modules/menu-categories/infra/menu-category.repository";
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";
import type {
    ListMenuCategoriesFilters,
    ListMenuCategoriesPagination,
    ListMenuCategoriesResult,
} from "./menu-category.dto";

/**
 * Use case to list menu categories with pagination and filters
 *
 * This use case is responsible for:
 * 1. Validate active organization and fetch restaurant
 * 2. Apply pagination (default: page 1, limit 10)
 * 3. Apply optional filters (isActive, name)
 * 4. Return paginated result with metadata
 *
 * Business rules:
 * - Only restaurant members can list categories
 * - Sorting by displayOrder (ascending) and name
 * - Maximum limit of 100 records per page
 * - Name filter uses partial case-insensitive search (ILIKE)
 *
 * @param authContext Authentication context with orgId
 * @param pagination Pagination parameters (page, limit)
 * @param filters Optional filters (isActive, name)
 * @returns Promise<ListMenuCategoriesResult> Paginated result
 * @throws OrganizationError if no active organization
 * @throws NotFoundError if restaurant not found
 */
export const listMenuCategoriesUseCase = async (
    authContext: SessionAuthObject,
    pagination?: ListMenuCategoriesPagination,
    filters?: ListMenuCategoriesFilters,
): Promise<ListMenuCategoriesResult> => {
    // Validar organização ativa e buscar restaurante
    const restaurant = await getActiveRestaurant(authContext);

    // Aplicar valores padrão para paginação
    const page = pagination?.page ?? 1;
    const limit = Math.min(pagination?.limit ?? 10, 100);

    // Buscar categorias com paginação e filtros
    const [data, total] = await Promise.all([
        MenuCategoryRepository.findByRestaurantId(
            restaurant.id,
            page,
            limit,
            filters,
        ),
        MenuCategoryRepository.count(restaurant.id, filters),
    ]);

    // Calcular total de páginas
    const totalPages = Math.ceil(total / limit);

    return {
        data,
        meta: {
            total,
            page,
            limit,
            totalPages,
        },
    };
};
