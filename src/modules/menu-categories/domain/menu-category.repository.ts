import type { MenuCategory } from "./menu-category.entity";

/**
 * Menu Categories Repository Interface
 * Defines the contracts that the infrastructure layer must implement
 */
export interface IMenuCategoryRepository {
    /**
     * Find category by ID
     */
    findById(id: string): Promise<MenuCategory | null>;

    /**
     * List restaurant categories with pagination
     */
    findByRestaurantId(
        restaurantId: string,
        page: number,
        limit: number,
        filters?: {
            isActive?: boolean;
            name?: string;
        },
    ): Promise<MenuCategory[]>;

    /**
     * Find category by name (uniqueness validation)
     */
    findByName(
        restaurantId: string,
        name: string,
    ): Promise<MenuCategory | null>;

    /**
     * Count total restaurant categories
     */
    count(
        restaurantId: string,
        filters?: {
            isActive?: boolean;
            name?: string;
        },
    ): Promise<number>;

    /**
     * Create new category
     */
    create(
        data: Omit<MenuCategory, "id" | "createdAt" | "updatedAt">,
    ): Promise<MenuCategory>;

    /**
     * Update existing category
     */
    update(
        id: string,
        data: Partial<Omit<MenuCategory, "id" | "restaurantId" | "createdAt">>,
    ): Promise<MenuCategory>;

    /**
     * Update category display order
     */
    updateDisplayOrder(id: string, displayOrder: number): Promise<MenuCategory>;

    /**
     * Delete category (hard delete - categoryId of items will be NULL)
     */
    delete(id: string): Promise<boolean>;
}
