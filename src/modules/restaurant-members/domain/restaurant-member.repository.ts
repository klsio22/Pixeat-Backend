import type { RestaurantMember } from "./restaurant-member.entity";

/**
 * RestaurantMembers Repository Interface
 * Defines the contracts that the infrastructure layer must implement
 */
export interface IRestaurantMemberRepository {
	/**
	 * Find membership by ID
	 */
	findById(id: string): Promise<RestaurantMember | null>;

	/**
	 * Find specific membership by restaurant and user
	 */
	findByRestaurantAndUser(
		restaurantId: string,
		userId: string,
	): Promise<RestaurantMember | null>;

	/**
	 * List all user's memberships
	 */
	findByUserId(userId: string): Promise<RestaurantMember[]>;

	/**
	 * List all restaurant members
	 */
	findByRestaurantId(restaurantId: string): Promise<RestaurantMember[]>;

	/**
	 * List restaurant members filtered by role
	 */
	findByRestaurantIdAndRole(
		restaurantId: string,
		role: string,
	): Promise<RestaurantMember[]>;

	/**
	 * Check if user is a restaurant member
	 */
	isUserMember(restaurantId: string, userId: string): Promise<boolean>;

	/**
	 * Get user's role in a restaurant
	 */
	getUserRole(restaurantId: string, userId: string): Promise<string | null>;

	/**
	 * Update existing membership
	 */
	update(
		id: string,
		data: Partial<RestaurantMember>,
	): Promise<RestaurantMember | null>;
}
