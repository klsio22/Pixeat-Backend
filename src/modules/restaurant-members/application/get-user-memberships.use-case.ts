import type { RestaurantMember } from "../domain/restaurant-member.entity";
import { RestaurantMemberRepository } from "../infra/restaurant-member.repository";

/**
 * Use Case: Obter todos os memberships de um usuário
 *
 * Retorna todos os restaurantes que o usuário é membro (não apenas owner)
 */
export const getUserMembershipsUseCase = async (
	userId: string,
): Promise<RestaurantMember[]> => {
	return await RestaurantMemberRepository.findByUserId(userId);
};
