import type { SessionAuthObject } from "elysia-clerk";
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";
import type { MenuItem } from "../domain/menu-item.entity";
import type { ListMenuItemsFilters } from "../domain/menu-item.repository";
import { MenuItemRepository } from "../infra/menu-item.repository";

/**
 * Use Case: List Menu Items (Staff)
 *
 * Responsibilities:
 * 1. Validate authentication and active restaurant
 * 2. Find paginated menu items with optional filters
 *
 * Business rules:
 * - Users can only list menu items from their own restaurant
 * - Supports pagination (default: page=1, limit=10)
 * - Supports filters: categoryId, isAvailable, isFeatured, isActive, name (partial search), minPrice, maxPrice
 *
 * @param authContext Authentication context
 * @param pagination Pagination settings (page, limit)
 * @param filters Optional filters
 * @returns Paginated menu items with metadata
 * @throws AuthenticationError if not authenticated
 * @throws OrganizationError if no active restaurant
 */
export const listMenuItemsUseCase = async (
    authContext: SessionAuthObject,
    pagination: { page: number; limit: number },
    filters?: ListMenuItemsFilters,
): Promise<{
    data: MenuItem[];
    meta: { total: number; page: number; limit: number; totalPages: number };
}> => {
    // 1. Validar restaurante ativo
    const restaurant = await getActiveRestaurant(authContext);

    // 2. Listar itens de menu com paginação e filtros
    return await MenuItemRepository.findByRestaurantId(
        restaurant.id,
        pagination,
        filters,
    );
};
