import type { RestaurantMember } from "../domain/restaurant-member.entity";
import { RestaurantMemberRepository } from "../infra/restaurant-member.repository";

/**
 * Use Case: Listar todos os membros de um restaurante
 */
export const listRestaurantMembersUseCase = async (
	restaurantId: string,
): Promise<RestaurantMember[]> => {
	return await RestaurantMemberRepository.findByRestaurantId(restaurantId);
};

/**
 * Lista membros filtrados por role específico
 */
export const listRestaurantMembersByRoleUseCase = async (
	restaurantId: string,
	role: string,
): Promise<RestaurantMember[]> => {
	return await RestaurantMemberRepository.findByRestaurantIdAndRole(
		restaurantId,
		role,
	);
};
