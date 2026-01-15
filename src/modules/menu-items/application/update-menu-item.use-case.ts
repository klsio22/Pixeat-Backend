import type { SessionAuthObject } from "elysia-clerk";
import { validateCategoryOwnershipUseCase } from "@/modules/menu-categories/application";
import { logAuditEvent } from "@/modules/shared/infra/audit-logger";
import { NotFoundError } from "@/modules/shared/infra/errors";
import { requirePermission } from "@/modules/shared/infra/permissions";
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";
import type { MenuItem } from "../domain/menu-item.entity";
import { MenuItemRepository } from "../infra/menu-item.repository";
import type { UpdateMenuItemInput } from "./menu-item.dto";

/**
 * Use Case: Update Menu Item
 *
 * Responsibilities:
 * 1. Validate authentication and active restaurant
 * 2. Check "menuItems.update" permission
 * 3. Verify that menu item exists and belongs to restaurant
 * 4. If categoryId provided, validate category
 * 5. Update menu item
 *
 * Business rules:
 * - Only authorized users can update menu items
 * - If categoryId is updated, new category must exist and belong to same restaurant
 * - Can set categoryId to null to remove category
 *
 * @param authContext Authentication context
 * @param id Menu item ID
 * @param data Update data (all fields optional)
 * @returns Updated menu item
 * @throws AuthenticationError if not authenticated
 * @throws OrganizationError if no active restaurant
 * @throws PermissionError if user doesn't have "menuItems.update" permission
 * @throws NotFoundError if menu item not found
 * @throws NotFoundError if new category not found
 * @throws Error if menu item or category belongs to different restaurant
 */
export const updateMenuItemUseCase = async (
    authContext: SessionAuthObject,
    id: string,
    data: UpdateMenuItemInput,
): Promise<MenuItem> => {
    // 1. Validar restaurante ativo
    const restaurant = await getActiveRestaurant(authContext);

    // 2. Verificar permissões
    await requirePermission(authContext, restaurant.id, "menuItems", "update");

    // 3. Verify that menu item exists and belongs to restaurant
    const existing = await MenuItemRepository.findById(id);
    if (!existing) {
        throw new NotFoundError("Menu item");
    }
    if (existing.restaurantId !== restaurant.id) {
        throw new Error("Menu item does not belong to this restaurant");
    }

    // Capturar estado anterior para auditoria
    const { name, priceInCents, categoryId, isAvailable, isFeatured, displayOrder } = existing;
    const beforeState = { name, priceInCents, categoryId, isAvailable, isFeatured, displayOrder };

    // 4. Se categoryId está sendo atualizado, validar categoria
    if (data.categoryId !== undefined && data.categoryId !== null) {
        await validateCategoryOwnershipUseCase(data.categoryId, restaurant.id);
    }

    // 5. Converter preço de reais para centavos (se fornecido) e atualizar item de menu
    const updateData: Partial<Omit<MenuItem, 'id' | 'restaurantId' | 'createdAt' | 'updatedAt'>> & { price?: number } = { ...data };
    if (data.price !== undefined) {
        updateData.priceInCents = Math.round(data.price * 100);
        delete updateData.price;
    }

    const updated = await MenuItemRepository.update(id, updateData);

    // Register update audit log
    await logAuditEvent({
        restaurantId: restaurant.id,
        userId: authContext.userId,
        action: "update",
        entityType: "menu_items",
        entityId: id,
        changes: {
            before: beforeState,
            after: updateData,
        },
    });

    return updated;
};
