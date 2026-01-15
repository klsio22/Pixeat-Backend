import type { Restaurant } from "./restaurant.entity";

/**
 * Restaurants Repository Interface
 * Defines the contracts that the infrastructure layer must implement
 */
export interface IRestaurantRepository {
	/**
	 * Find restaurant by ID
	 */
	findById(id: string): Promise<Restaurant | null>;

	/**
	 * Find restaurant by Clerk Organization ID
	 */
	findByClerkOrgId(clerkOrgId: string): Promise<Restaurant | null>;

	/**
	 * Find restaurant by slug
	 */
	findBySlug(slug: string): Promise<Restaurant | null>;

	/**
	 * List all restaurants a user owns (as owner)
	 */
	findByOwnerId(ownerId: string): Promise<Restaurant[]>;

	/**
	 * List all restaurants (with pagination)
	 */
	findAll(limit?: number, offset?: number): Promise<Restaurant[]>;

	/**
	 * Update existing restaurant
	 */
	update(id: string, data: Partial<Restaurant>): Promise<Restaurant | null>;
}
