import { clerkClient } from "@/modules/shared/infra/clerkClient";
import { RestaurantRepository } from "../infra/restaurant.repository";

/**
 * Use case para deletar restaurante via Clerk SDK
 *
 * Este use case é responsável por:
 * 1. Chamar Clerk SDK para deletar organização
 * 2. O webhook removerá os dados do DB automaticamente
 *
 * Suporta duas formas de deletar:
 * - Por ID interno do restaurante (busca clerkOrgId primeiro)
 * - Por clerkOrgId diretamente
 */

interface DeleteRestaurantByIdInput {
	id: string;
	clerkOrgId?: never;
}

interface DeleteRestaurantByClerkOrgIdInput {
	id?: never;
	clerkOrgId: string;
}

export type DeleteRestaurantFromClerkInput =
	| DeleteRestaurantByIdInput
	| DeleteRestaurantByClerkOrgIdInput;

/**
 * Deleta restaurante via Clerk SDK
 *
 * @param input Dados para identificar o restaurante (id OU clerkOrgId)
 * @returns Promise<boolean> true se deletado com sucesso
 */
export const deleteRestaurantFromClerkUseCase = async (
	input: DeleteRestaurantFromClerkInput,
): Promise<boolean> => {
	try {
		let clerkOrgId: string;

		if (input.id) {
			// Buscar clerkOrgId pelo ID interno
			const restaurant = await RestaurantRepository.findById(input.id);
			if (!restaurant) {
				throw new Error("Restaurant not found");
			}
			clerkOrgId = restaurant.clerkOrgId;
		} else if (input.clerkOrgId) {
			clerkOrgId = input.clerkOrgId;
		} else {
			throw new Error("Invalid input: missing required identifiers");
		}

		// Deletar via Clerk SDK - o webhook removerá do DB assincronamente
		await clerkClient.organizations.deleteOrganization(clerkOrgId);
		return true;
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		throw new Error(`Failed to delete restaurant from Clerk: ${message}`);
	}
};
