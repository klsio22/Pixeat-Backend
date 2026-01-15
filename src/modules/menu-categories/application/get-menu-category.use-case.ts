import type { SessionAuthObject } from "elysia-clerk";
import { MenuCategoryRepository } from "@/modules/menu-categories/infra/menu-category.repository";
import { NotFoundError } from "@/modules/shared/infra/errors";
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";
import type { MenuCategory } from "../domain/menu-category.entity";

/**
 * Use case to fetch a menu category by ID
 *
 * This use case is responsible for:
 * 1. Validate active organization and fetch restaurant
 * 2. Fetch category by ID
 * 3. Validate that category belongs to active restaurant
 *
 * Business rules:
 * - Category must belong to active restaurant
 * - Only restaurant members can view
 *
 * @param authContext Authentication context with orgId
 * @param categoryId Category ID
 * @returns Promise<MenuCategory> Found category
 * @throws OrganizationError if no active organization
 * @throws NotFoundError if restaurant or category not found
 */
export const getMenuCategoryUseCase = async (
    authContext: SessionAuthObject,
    categoryId: string,
): Promise<MenuCategory> => {
    // Validar organização ativa e buscar restaurante
    const restaurant = await getActiveRestaurant(authContext);

    // Buscar categoria
    const category = await MenuCategoryRepository.findById(categoryId);

    if (!category) {
        throw new NotFoundError("Menu Category");
    }

    // Validate that category belongs to restaurant
    if (category.restaurantId !== restaurant.id) {
        throw new NotFoundError("Menu Category");
    }

    return category;
};
