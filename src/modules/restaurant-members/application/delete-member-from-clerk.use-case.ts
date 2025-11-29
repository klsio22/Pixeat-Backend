import { RestaurantRepository } from "@/modules/restaurants/infra/restaurant.repository";
import { clerkClient } from "@/modules/shared/infra/clerkClient";
import { RestaurantMemberRepository } from "../infra/restaurant-member.repository";

/**
 * Use case para deletar membership via Clerk SDK
 *
 * Este use case é responsável por:
 * 1. Buscar member e restaurant para obter clerkOrgId
 * 2. Chamar Clerk SDK para remover membership
 * 3. O webhook soft deletará no DB automaticamente
 *
 * @param memberId ID do membership
 * @returns Promise<boolean> true se deletado com sucesso
 */
export const deleteMemberFromClerkUseCase = async (
	memberId: string,
): Promise<boolean> => {
	try {
		// Buscar member para obter userId e restaurantId
		const member = await RestaurantMemberRepository.findById(memberId);
		if (!member) {
			throw new Error("Member not found");
		}

		// Buscar restaurant para obter clerkOrgId
		const restaurant = await RestaurantRepository.findById(member.restaurantId);
		if (!restaurant) {
			throw new Error("Restaurant not found");
		}

		// Deletar via Clerk SDK - o webhook soft deletará no DB assincronamente
		await clerkClient.organizations.deleteOrganizationMembership({
			organizationId: restaurant.clerkOrgId,
			userId: member.userId,
		});

		return true;
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		throw new Error(`Failed to delete member from Clerk: ${message}`);
	}
};
