import { MenuCategoryRepository } from "@/modules/menu-categories/infra/menu-category.repository";
import { NotFoundError } from "@/modules/shared/infra/errors";
import type { MenuCategory } from "../domain/menu-category.entity";

/**
 * Use case to get menu category (Public)
 *
 * Responsibilities:
 * 1. Fetch category by ID
 * 2. No authentication - public access
 *
 * Business rules:
 * - Categories are public information for any restaurant
 *
 * @param id Category ID
 * @returns Promise<MenuCategory> Found category
 * @throws NotFoundError if category not found
 */
export const getMenuCategoryPublicUseCase = async (
    id: string,
): Promise<MenuCategory> => {
    const category = await MenuCategoryRepository.findById(id);

    if (!category) {
        throw new NotFoundError("Menu category");
    }

    return category;
};
