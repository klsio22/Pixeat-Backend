import type { Restaurant } from "../domain/restaurant.entity";
import { RestaurantRepository } from "../infra/restaurant.repository";

/**
 * Use Case: Buscar um restaurante por ID
 */
export const getRestaurantUseCase = async (
	restaurantId: string,
): Promise<Restaurant | null> => {
	return await RestaurantRepository.findById(restaurantId);
};
