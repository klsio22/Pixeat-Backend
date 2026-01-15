import type { Restaurant } from "../domain/restaurant.entity";
import { RestaurantRepository } from "../infra/restaurant.repository";

/**
 * Use Case: Fetch a restaurant by Clerk Organization ID
 *
 * Useful for getting restaurant based on orgId from Clerk authentication context
 */
export const getRestaurantByClerkOrgIdUseCase = async (
	clerkOrgId: string,
): Promise<Restaurant | null> => {
	return await RestaurantRepository.findByClerkOrgId(clerkOrgId);
};
