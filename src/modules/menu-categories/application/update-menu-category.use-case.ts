import type { SessionAuthObject } from "elysia-clerk";
import { MenuCategoryRepository } from "@/modules/menu-categories/infra/menu-category.repository";
import { logAuditEvent } from "@/modules/shared/infra/audit-logger";
import { NotFoundError } from "@/modules/shared/infra/errors";
import { requirePermission } from "@/modules/shared/infra/permissions";
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";
import type { MenuCategory } from "../domain/menu-category.entity";
import type { UpdateMenuCategoryInput } from "./menu-category.dto";

/**
 * Use case to update a menu category
 *
 * This use case is responsible for:
 * 1. Validate active organization and fetch restaurant
 * 2. Validate permissions (menuCategories.update)
 * 3. Check if category exists and belongs to restaurant
 * 4. If changing name, validate it's not in use
 * 5. Update category in database
 *
 * Business rules:
 * - Category must belong to active restaurant
 * - Category name must remain unique per restaurant
 * - Cannot change restaurantId
 * - updatedAt is automatically updated
 * - Supports displayOrder update for reordering
 *
 * @param authContext Authentication context with orgId
 * @param categoryId ID of category to be updated
 * @param data Data to be updated
 * @returns Promise<MenuCategory> Updated category
 * @throws OrganizationError if no active organization
 * @throws NotFoundError if restaurant or category not found
 * @throws PermissionError if user doesn't have permission
 * @throws Error if category name already exists
 */
export const updateMenuCategoryUseCase = async (
    authContext: SessionAuthObject,
    categoryId: string,
    data: UpdateMenuCategoryInput,
): Promise<MenuCategory> => {
    // Validar organização ativa e buscar restaurante
    const restaurant = await getActiveRestaurant(authContext);

    // Validar permissões
    await requirePermission(
        authContext,
        restaurant.id,
        "menuCategories",
        "update",
    );

    // Check if category exists and belongs to restaurant
    const existingCategory = await MenuCategoryRepository.findById(categoryId);

    if (!existingCategory || existingCategory.restaurantId !== restaurant.id) {
        throw new NotFoundError("Menu Category");
    }

    // Capturar estado anterior para auditoria
    const { name, description, displayOrder, isActive } = existingCategory;
    const beforeState = { name, description, displayOrder, isActive };

    // If changing name, check if not in use
    if (data.name && data.name !== existingCategory.name) {
        const categoryWithName = await MenuCategoryRepository.findByName(
            restaurant.id,
            data.name,
        );

        if (categoryWithName && categoryWithName.id !== categoryId) {
            throw new Error(
                `Category with name "${data.name}" already exists in this restaurant`,
            );
        }
    }

    // Atualizar categoria
    const updatedCategory = await MenuCategoryRepository.update(categoryId, data);

    // Register update audit log
    await logAuditEvent({
        restaurantId: restaurant.id,
        userId: authContext.userId,
        action: "update",
        entityType: "menu_categories",
        entityId: categoryId,
        changes: {
            before: beforeState,
            after: data,
        },
    });

    return updatedCategory;
};
