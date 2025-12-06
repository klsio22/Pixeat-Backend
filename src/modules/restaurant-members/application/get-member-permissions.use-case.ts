import type { RestaurantMember } from "../domain/restaurant-member.entity";
import { RestaurantMemberRepository } from "../infra/restaurant-member.repository";

/**
 * Use case para obter permissões de um membro
 *
 * Este use case é responsável por:
 * 1. Buscar o membro no banco de dados
 * 2. Retornar as permissões granulares (JSONB)
 *
 * @param restaurantId ID do restaurante
 * @param userId ID do usuário
 * @returns Promise<RestaurantMember['permissions']> Permissões do membro
 * @throws Error se membro não existir
 */
export const getMemberPermissionsUseCase = async (
	restaurantId: string,
	userId: string,
): Promise<RestaurantMember["permissions"]> => {
	try {
		const member = await RestaurantMemberRepository.findByRestaurantAndUser(
			restaurantId,
			userId,
		);

		if (!member) {
			throw new Error("Member not found in this restaurant");
		}

		return member.permissions;
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		throw new Error(`Failed to get member permissions: ${message}`);
	}
};
