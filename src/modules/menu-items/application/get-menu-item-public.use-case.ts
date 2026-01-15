import { NotFoundError } from "@/modules/shared/infra/errors";
import type { MenuItem } from "../domain/menu-item.entity";
import { MenuItemRepository } from "../infra/menu-item.repository";

/**
 * Use Case: Get Menu Item (Public)
 *
 * Responsibilities:
 * 1. Find menu item by ID
 * 2. No authentication - public access
 *
 * Business rules:
 * - Menu is public information for any restaurant
 *
 * @param id Menu item ID
 * @returns Menu item details
 * @throws NotFoundError if item not found
 */
export const getMenuItemPublicUseCase = async (id: string): Promise<MenuItem> => {
    const menuItem = await MenuItemRepository.findById(id);

    if (!menuItem) {
        throw new NotFoundError("Menu item");
    }

    return menuItem;
};
