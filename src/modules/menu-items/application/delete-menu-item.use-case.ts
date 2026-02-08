import type { SessionAuthObject } from "elysia-clerk";
import {
	getInternalUserId,
	logAuditEvent,
} from "@/modules/shared/infra/audit-logger";
import { NotFoundError } from "@/modules/shared/infra/errors";
import { requirePermission } from "@/modules/shared/infra/permissions";
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";
import { MenuItemRepository } from "../infra/menu-item.repository";

/**
 * Use Case: Delete Menu Item
 *
 * Responsibilities:
 * 1. Validate authentication and active restaurant
 * 2. Check "menuItems.delete" permission
 * 3. Verify that menu item exists and belongs to restaurant
 * 4. Permanently delete menu item
 *
 * Business rules:
 * - Only authorized users can delete menu items
 * - Permanent deletion (hard delete) - no soft delete
 * - Related order items will preserve historical data (not affected)
 *
 * @param authContext Authentication context
 * @param id Menu item ID
 * @returns Success status
 * @throws AuthenticationError if not authenticated
 * @throws OrganizationError if no active restaurant
 * @throws PermissionError if user doesn't have "menuItems.delete" permission
 * @throws NotFoundError if menu item not found
 * @throws Error if menu item belongs to different restaurant
 */
export const deleteMenuItemUseCase = async (
	authContext: SessionAuthObject,
	id: string,
): Promise<boolean> => {
	// 1. Validar restaurante ativo
	const restaurant = await getActiveRestaurant(authContext);

	// 2. Verificar permissões
	await requirePermission(authContext, restaurant.id, "menuItems", "delete");

	// 3. Verify that menu item exists and belongs to restaurant
	const existing = await MenuItemRepository.findById(id);
	if (!existing) {
		throw new NotFoundError("Menu item");
	}
	if (existing.restaurantId !== restaurant.id) {
		throw new Error("Menu item does not belong to this restaurant");
	}

	// Capturar snapshot completo antes de deletar
	const {
		id: itemId,
		name,
		priceInCents,
		categoryId,
		isAvailable,
		isFeatured,
		displayOrder,
	} = existing;
	const itemSnapshot = {
		id: itemId,
		name,
		priceInCents,
		categoryId,
		isAvailable,
		isFeatured,
		displayOrder,
	};

	// 4. Exclusão permanente
	const result = await MenuItemRepository.delete(id);

	// Register deletion audit log
	const internalUserId = await getInternalUserId(authContext);
	await logAuditEvent({
		restaurantId: restaurant.id,
		userId: internalUserId,
		action: "delete",
		entityType: "menu_items",
		entityId: id,
		changes: itemSnapshot,
	});

	return result;
};
