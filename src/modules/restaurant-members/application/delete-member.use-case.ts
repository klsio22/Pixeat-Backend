import { RestaurantRepository } from "@/modules/restaurants/infra/restaurant.repository";
import { clerkClient } from "@/modules/shared/infra/clerkClient";
import { RestaurantMemberRepository } from "../infra/restaurant-member.repository";

/**
 * Use case para deletar um membro do restaurante
 *
 * Este use case é responsável por:
 * 1. Verificar existência do membro
 * 2. Buscar o restaurante para obter clerkOrgId
 * 3. Deletar o membership via Clerk SDK
 * 4. O webhook do Clerk irá deletar automaticamente do banco
 *
 * @param memberId ID interno do membro (UUID)
 * @returns Promise<void>
 * @throws Error se membro não existir ou falhar ao deletar
 */
export const deleteMemberUseCase = async (memberId: string): Promise<void> => {
	try {
		// Buscar o membro no banco
		const member = await RestaurantMemberRepository.findById(memberId);
		if (!member) {
			throw new Error("Member not found");
		}

		if (!member.clerkMembershipId) {
			throw new Error("Member does not have a Clerk membership ID");
		}

		// Buscar o restaurante para obter clerkOrgId
		const restaurant = await RestaurantRepository.findById(member.restaurantId);
		if (!restaurant) {
			throw new Error("Restaurant not found");
		}

		// Deletar o membership via Clerk SDK
		await clerkClient.organizations.deleteOrganizationMembership({
			organizationId: restaurant.clerkOrgId,
			userId: member.clerkMembershipId,
		});

		// O webhook irá automaticamente remover o registro do banco de dados
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		throw new Error(`Failed to delete member: ${message}`);
	}
};
