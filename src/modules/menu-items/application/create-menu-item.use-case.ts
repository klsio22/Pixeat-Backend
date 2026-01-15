import type { SessionAuthObject } from "elysia-clerk";
import { validateCategoryOwnershipUseCase } from "@/modules/menu-categories/application";
import { logAuditEvent } from "@/modules/shared/infra/audit-logger";
import { requirePermission } from "@/modules/shared/infra/permissions";
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";
import type { MenuItem } from "../domain/menu-item.entity";
import { MenuItemRepository } from "../infra/menu-item.repository";
import type { CreateMenuItemInput } from "./menu-item.dto";

/**
 * Use Case: Create Menu Item
 *
 * Responsibilities:
 * 1. Validate authentication and active restaurant
 * 2. Check "menuItems.create" permission
 * 3. If categoryId provided, validate that category exists and belongs to restaurant
 * 4. Create menu item
 *
 * Business rules:
 * - Menu items must belong to a restaurant
 * - Category is optional, but if provided, must exist and belong to same restaurant
 * - Price must be >= 0
 * - Name must be unique within restaurant
 *
 * @param authContext Authentication context
 * @param data Menu item creation data
 * @returns Created menu item
 * @throws AuthenticationError if not authenticated
 * @throws OrganizationError if no active restaurant
 * @throws PermissionError if user doesn't have "menuItems.create" permission
 * @throws NotFoundError if category not found
 * @throws Error if category belongs to different restaurant
 * @throws Error if item with same name already exists
 */
export const createMenuItemUseCase = async (
    authContext: SessionAuthObject,
    data: CreateMenuItemInput,
): Promise<MenuItem> => {
    // 1. Validate active restaurant
    const restaurant = await getActiveRestaurant(authContext);

    // 2. Check permissions
    await requirePermission(authContext, restaurant.id, "menuItems", "create");

    // 3. If categoryId provided, validate that category exists and belongs to restaurant
    if (data.categoryId) {
        await validateCategoryOwnershipUseCase(data.categoryId, restaurant.id);
    }

    // 4. Check if item with same name already exists
    const existingItems = await MenuItemRepository.findByRestaurantId(
        restaurant.id,
        { page: 1, limit: 1 },
        { name: data.name },
    );

    if (existingItems.data.length > 0) {
        throw new Error(
            "A menu item with this name already exists in your restaurant",
        );
    }

    // 5. Convert price from reais to cents and create menu item
    const priceInCents = Math.round(data.price * 100);

    const menuItem = await MenuItemRepository.create({
        restaurantId: restaurant.id,
        priceInCents,
        categoryId: data.categoryId ?? null,
        description: data.description ?? null,
        imageUrl: data.imageUrl ?? null,
        imageThumbnailUrl: data.imageThumbnailUrl ?? null,
        options: data.options ?? null,
        allergens: data.allergens ?? null,
        tags: data.tags ?? null,
        isAvailable: data.isAvailable ?? true,
        isFeatured: data.isFeatured ?? false,
        displayOrder: data.displayOrder ?? null,
        isActive: true,
        name: data.name,
    });

    // Register creation audit log
    await logAuditEvent({
        restaurantId: restaurant.id,
        userId: authContext.userId,
        action: "create",
        entityType: "menu_items",
        entityId: menuItem.id,
        changes: {
            name: menuItem.name,
            priceInCents: menuItem.priceInCents,
            categoryId: menuItem.categoryId,
            isAvailable: menuItem.isAvailable,
            isFeatured: menuItem.isFeatured,
        },
    });

    return menuItem;
};
