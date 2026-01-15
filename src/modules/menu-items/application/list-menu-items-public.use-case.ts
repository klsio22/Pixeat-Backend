import type { MenuItem } from "../domain/menu-item.entity";
import type { ListMenuItemsFilters } from "../domain/menu-item.repository";
import { MenuItemRepository } from "../infra/menu-item.repository";

/**
 * Use Case: List Menu Items (Public)
 *
 * Responsibilities:
 * 1. List menu items from a specific restaurant
 * 2. No authentication - public access
 *
 * Business rules:
 * - Menu is public information for any restaurant
 * - Supports pagination (default: page=1, limit=10)
 * - Supports optional filters: categoryId, isAvailable, isFeatured, isActive, name, price range
 *
 * @param restaurantId Restaurant ID
 * @param pagination Pagination settings (page, limit)
 * @param filters Optional filters
 * @returns Paginated menu items with metadata
 */
export const listMenuItemsPublicUseCase = async (
    restaurantId: string,
    pagination: { page: number; limit: number },
    filters?: ListMenuItemsFilters,
): Promise<{
    data: MenuItem[];
    meta: { total: number; page: number; limit: number; totalPages: number };
}> => {
    return await MenuItemRepository.findByRestaurantId(
        restaurantId,
        pagination,
        filters,
    );
};
