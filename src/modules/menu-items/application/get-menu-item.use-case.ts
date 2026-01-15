import type { SessionAuthObject } from "elysia-clerk";
import { NotFoundError } from "@/modules/shared/infra/errors";
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";
import type { MenuItem } from "../domain/menu-item.entity";
import { MenuItemRepository } from "../infra/menu-item.repository";

/**
 * Use Case: Get Menu Item (Staff)
 *
 * Responsibilities:
 * 1. Validate authentication and active restaurant
 * 2. Find menu item by ID
 * 3. Verify that menu item belongs to restaurant
 *
 * Business rules:
 * - Users can only view menu items from their own restaurant
 *
 * @param authContext Authentication context
 * @param id Menu item ID
 * @returns Menu item details
 * @throws AuthenticationError if not authenticated
 * @throws OrganizationError if no active restaurant
 * @throws NotFoundError if menu item not found
 * @throws Error if menu item belongs to different restaurant
 */
export const getMenuItemUseCase = async (
    authContext: SessionAuthObject,
    id: string,
): Promise<MenuItem> => {
    // 1. Validar restaurante ativo
    const restaurant = await getActiveRestaurant(authContext);

    // 2. Buscar item de menu
    const menuItem = await MenuItemRepository.findById(id);
    if (!menuItem) {
        throw new NotFoundError("Menu item");
    }

    // 3. Verificar propriedade
    if (menuItem.restaurantId !== restaurant.id) {
        throw new Error("Menu item does not belong to this restaurant");
    }

    return menuItem;
};
