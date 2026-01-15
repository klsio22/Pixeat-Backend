import { NotFoundError } from "@/modules/shared/infra/errors";
import type { MenuCategory } from "../domain/menu-category.entity";
import { MenuCategoryRepository } from "../infra/menu-category.repository";

/**
 * Use Case: Validate Category Ownership
 *
 * Responsibilities:
 * 1. Verify that category exists
 * 2. Validate that category belongs to specified restaurant
 *
 * Business rules:
 * - Category must exist in system
 * - Category must belong to specified restaurant
 *
 * @param categoryId Category ID
 * @param restaurantId Restaurant ID
 * @returns Validated category
 * @throws NotFoundError if category not found
 * @throws Error if category belongs to different restaurant
 */
export const validateCategoryOwnershipUseCase = async (
    categoryId: string,
    restaurantId: string,
): Promise<MenuCategory> => {
    const category = await MenuCategoryRepository.findById(categoryId);

    if (!category) {
        throw new NotFoundError("Menu category");
    }

    if (category.restaurantId !== restaurantId) {
        throw new Error("Menu category does not belong to this restaurant");
    }

    return category;
};
