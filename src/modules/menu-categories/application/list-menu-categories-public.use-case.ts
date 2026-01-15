import { MenuCategoryRepository } from "@/modules/menu-categories/infra/menu-category.repository";
import type {
    ListMenuCategoriesFilters,
    ListMenuCategoriesPagination,
    ListMenuCategoriesResult,
} from "./menu-category.dto";

/**
 * Use case to list menu categories (Public)
 *
 * Responsibilities:
 * 1. List categories from a specific restaurant
 * 2. No authentication - public access
 *
 * Business rules:
 * - Categories are public information for any restaurant
 * - Sorting by displayOrder (ascending) and name
 * - Supports pagination and optional filters
 *
 * @param restaurantId Restaurant ID
 * @param pagination Pagination parameters (page, limit)
 * @param filters Optional filters (isActive, name)
 * @returns Promise<ListMenuCategoriesResult> Paginated result
 */
export const listMenuCategoriesPublicUseCase = async (
    restaurantId: string,
    pagination?: ListMenuCategoriesPagination,
    filters?: ListMenuCategoriesFilters,
): Promise<ListMenuCategoriesResult> => {
    // Aplicar valores padrão para paginação
    const page = pagination?.page ?? 1;
    const limit = Math.min(pagination?.limit ?? 10, 100);

    // Buscar categorias com paginação e filtros
    const [data, total] = await Promise.all([
        MenuCategoryRepository.findByRestaurantId(restaurantId, page, limit, filters),
        MenuCategoryRepository.count(restaurantId, filters),
    ]);

    // Retornar resultado paginado
    return {
        data,
        meta: {
            total,
            page,
            limit,
            totalPages: Math.ceil(total / limit),
        },
    };
};
