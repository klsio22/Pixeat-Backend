import type { Restaurant } from "../domain/restaurant.entity";
import { RestaurantRepository } from "../infra/restaurant.repository";

/**
 * Use Case: Listar todos os restaurantes que o usuário possui (como owner)
 *
 * Este use case retorna apenas os restaurantes onde o usuário é o dono,
 * não os restaurantes onde é apenas membro.
 */
export const listUserRestaurantsUseCase = async (
	userId: string,
): Promise<Restaurant[]> => {
	return await RestaurantRepository.findByOwnerId(userId);
};
