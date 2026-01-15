import type { SessionAuthObject } from "elysia-clerk";
import { MenuCategoryRepository } from "@/modules/menu-categories/infra/menu-category.repository";
import { logAuditEvent } from "@/modules/shared/infra/audit-logger";
import { NotFoundError } from "@/modules/shared/infra/errors";
import { requirePermission } from "@/modules/shared/infra/permissions";
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";

/**
 * Use case to delete a menu category (hard delete)
 *
 * This use case is responsible for:
 * 1. Validate active organization and fetch restaurant
 * 2. Validate permissions (menuCategories.delete)
 * 3. Check if category exists and belongs to restaurant
 * 4. Delete category permanently from database
 *
 * Business rules:
 * - Category must belong to active restaurant
 * - Hard delete: category is permanently removed
 * - Related menu items will have categoryId = NULL (ON DELETE SET NULL)
 * - Data is removed from database to save space
 *
 * @param authContext Authentication context with orgId
 * @param categoryId ID of category to be deleted
 * @returns Promise<void>
 * @throws OrganizationError if no active organization
 * @throws NotFoundError if restaurant or category not found
 * @throws PermissionError if user doesn't have permission
 */
export const deleteMenuCategoryUseCase = async (
    authContext: SessionAuthObject,
    categoryId: string,
): Promise<void> => {
    // Validar organização ativa e buscar restaurante
    const restaurant = await getActiveRestaurant(authContext);

    // Validar permissões
    await requirePermission(
        authContext,
        restaurant.id,
        "menuCategories",
        "delete",
    );

    // Check if category exists and belongs to restaurant
    const existingCategory = await MenuCategoryRepository.findById(categoryId);

    if (!existingCategory || existingCategory.restaurantId !== restaurant.id) {
        throw new NotFoundError("Menu Category");
    }

    // Capturar snapshot completo antes de deletar
    const { id: categoryIdSnapshot, name, description, displayOrder, isActive } = existingCategory;
    const categorySnapshot = { id: categoryIdSnapshot, name, description, displayOrder, isActive };

    // Deletar categoria permanentemente
    await MenuCategoryRepository.delete(categoryId);

    // Register deletion audit log
    await logAuditEvent({
        restaurantId: restaurant.id,
        userId: authContext.userId,
        action: "delete",
        entityType: "menu_categories",
        entityId: categoryId,
        changes: categorySnapshot,
    });
};
