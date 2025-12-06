import type { RestaurantRole } from "../domain/restaurant-member.entity";
import { RestaurantMemberRepository } from "../infra/restaurant-member.repository";

/**
 * Use case para obter o role de um membro
 *
 * Este use case é responsável por:
 * 1. Buscar o membro no banco de dados
 * 2. Retornar o role (admin ou member)
 *
 * @param restaurantId ID do restaurante
 * @param userId ID do usuário
 * @returns Promise<RestaurantRole | null> Role do membro ou null se não existir
 */
export const getMemberRoleUseCase = async (
	restaurantId: string,
	userId: string,
): Promise<RestaurantRole | null> => {
	try {
		const member = await RestaurantMemberRepository.findByRestaurantAndUser(
			restaurantId,
			userId,
		);

		if (!member) {
			return null;
		}

		return member.role;
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		console.error(`Failed to get member role: ${message}`);
		return null;
	}
};
