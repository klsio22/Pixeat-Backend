import type { SessionAuthObject } from "elysia-clerk";
import { MenuCategoryRepository } from "@/modules/menu-categories/infra/menu-category.repository";
import { logAuditEvent } from "@/modules/shared/infra/audit-logger";
import { requirePermission } from "@/modules/shared/infra/permissions";
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";
import type { MenuCategory } from "../domain/menu-category.entity";
import type { CreateMenuCategoryInput } from "./menu-category.dto";

/**
 * Use case to create a new menu category
 *
 * This use case is responsible for:
 * 1. Validate active organization and fetch restaurant
 * 2. Validate permissions (menuCategories.create)
 * 3. Validate that category name is unique in restaurant
 * 4. Create category in database
 *
 * Business rules:
 * - Category name must be unique per restaurant (DB constraint)
 * - Default displayOrder is 0 (managed manually by client)
 * - Category is created as active (isActive = true)
 *
 * @param authContext Authentication context with orgId
 * @param data Category data to be created
 * @returns Promise<MenuCategory> Created category
 * @throws OrganizationError if no active organization
 * @throws NotFoundError if restaurant not found
 * @throws PermissionError if user doesn't have permission
 * @throws Error if category name already exists
 */
export const createMenuCategoryUseCase = async (
    authContext: SessionAuthObject,
    data: CreateMenuCategoryInput,
): Promise<MenuCategory> => {
    // Validar organização ativa e buscar restaurante
    const restaurant = await getActiveRestaurant(authContext);

    // Validar permissões
    await requirePermission(
        authContext,
        restaurant.id,
        "menuCategories",
        "create",
    );

    // Check if category with this name already exists in restaurant
    const existingCategory = await MenuCategoryRepository.findByName(
        restaurant.id,
        data.name,
    );

    if (existingCategory) {
        throw new Error(
            `Category with name "${data.name}" already exists in this restaurant`,
        );
    }

    // Criar categoria
    const category = await MenuCategoryRepository.create({
        restaurantId: restaurant.id,
        name: data.name,
        description: data.description ?? null,
        imageUrl: data.imageUrl ?? null,
        displayOrder: data.displayOrder ?? 0,
        isActive: true,
    });

    // Register creation audit log
    await logAuditEvent({
        restaurantId: restaurant.id,
        userId: authContext.userId,
        action: "create",
        entityType: "menu_categories",
        entityId: category.id,
        changes: {
            name: category.name,
            description: category.description,
            displayOrder: category.displayOrder,
        },
    });

    return category;
};
