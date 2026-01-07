import type { MenuItem } from "./menu-item.entity";

export interface ListMenuItemsFilters {
	categoryId?: string;
	isAvailable?: boolean;
	isFeatured?: boolean;
	isActive?: boolean;
	name?: string;
	minPrice?: number;
	maxPrice?: number;
}

export interface IMenuItemRepository {
	findById(id: string): Promise<MenuItem | null>;
	findByRestaurantId(
		restaurantId: string,
		pagination: { page: number; limit: number },
		filters?: ListMenuItemsFilters,
	): Promise<{
		data: MenuItem[];
		meta: { total: number; page: number; limit: number; totalPages: number };
	}>;
	findByCategoryId(
		categoryId: string,
		pagination: { page: number; limit: number },
	): Promise<MenuItem[]>;
	create(data: Partial<MenuItem>): Promise<MenuItem>;
	update(id: string, data: Partial<MenuItem>): Promise<MenuItem>;
	delete(id: string): Promise<boolean>;
	countByRestaurantId(
		restaurantId: string,
		filters?: ListMenuItemsFilters,
	): Promise<number>;
	countByCategoryId(categoryId: string): Promise<number>;
}
