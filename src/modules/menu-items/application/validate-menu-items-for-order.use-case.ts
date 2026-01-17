import { NotFoundError } from "@/modules/shared/infra/errors";
import { MenuItemRepository } from "../infra/menu-item.repository";
import type {
    MenuItemForOrder,
    ValidatedMenuItemForOrder,
} from "./validate-menu-items.dto";

/**
 * Validate Menu Items for Order Use Case
 *
 * Responsibilities:
 * 1. Validate all menu items exist
 * 2. Validate items belong to the specified restaurant
 * 3. Validate items are active and available for ordering
 * 4. Calculate subtotals and total order amount
 * 5. Return validated items with snapshot data
 *
 * Business rules:
 * - All menu items must exist in database
 * - All items must belong to the same restaurant
 * - Items must be active (isActive = true)
 * - Items must be available (isAvailable = true)
 * - Subtotal = priceInCents * quantity
 *
 * @param restaurantId Restaurant UUID
 * @param items Array of menu items with quantities
 * @returns Validated items with snapshot data and calculated amounts
 * @throws NotFoundError if any menu item not found
 * @throws Error if items belong to different restaurant or are unavailable
 */
export const validateMenuItemsForOrderUseCase = async (
    restaurantId: string,
    items: MenuItemForOrder[],
): Promise<{
    validatedItems: ValidatedMenuItemForOrder[];
    totalInCents: number;
}> => {
    // 1. Fetch all menu items in parallel
    const menuItems = await Promise.all(
        items.map(async (item) => {
            const menuItem = await MenuItemRepository.findById(item.menuItemId);

            if (!menuItem) {
                throw new NotFoundError(`Menu item with ID ${item.menuItemId}`);
            }

            return { menuItem, orderData: item };
        }),
    );

    // 2. Validate all items
    const validatedItems: ValidatedMenuItemForOrder[] = [];
    let totalInCents = 0;

    for (const { menuItem, orderData } of menuItems) {
        // Validate item belongs to the same restaurant
        if (menuItem.restaurantId !== restaurantId) {
            throw new Error(
                `Menu item ${menuItem.id} does not belong to restaurant ${restaurantId}`,
            );
        }

        // Validate item is available for ordering
        if (!menuItem.isActive || !menuItem.isAvailable) {
            throw new Error(
                `Menu item "${menuItem.name}" is not available for ordering`,
            );
        }

        // Calculate subtotal
        const subtotalInCents = menuItem.priceInCents * orderData.quantity;
        totalInCents += subtotalInCents;

        // Build validated item with snapshot data
        validatedItems.push({
            id: menuItem.id,
            restaurantId: menuItem.restaurantId,
            name: menuItem.name,
            priceInCents: menuItem.priceInCents,
            quantity: orderData.quantity,
            selectedOptions: orderData.selectedOptions ?? null,
            notes: orderData.notes ?? null,
            subtotalInCents,
        });
    }

    return {
        validatedItems,
        totalInCents,
    };
};
