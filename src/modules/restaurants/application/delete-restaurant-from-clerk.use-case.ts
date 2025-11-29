import { RestaurantRepository } from "../infra/restaurant.repository";

/**
 * Use case para deletar restaurante via Clerk SDK
 *
 * Este use case é responsável por:
 * 1. Validar parâmetros de entrada
 * 2. Chamar Clerk SDK para deletar organização
 * 3. O webhook removerá os dados do DB automaticamente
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
	// Validar entrada
	if (!input.id && !input.clerkOrgId) {
		throw new Error("Either id or clerkOrgId must be provided");
	}

	if (input.id && input.clerkOrgId) {
		throw new Error("Provide either id or clerkOrgId, not both");
	}

	try {
		if (input.id) {
			// Deletar por ID interno
			const result = await RestaurantRepository.delete(input.id);

			if (!result) {
				throw new Error("Restaurant not found or already deleted");
			}

			return result;
		} else if (input.clerkOrgId) {
			// Deletar por clerkOrgId
			const result = await RestaurantRepository.deleteByClerkOrgId(
				input.clerkOrgId,
			);

			if (!result) {
				throw new Error("Restaurant not found or already deleted");
			}

			return result;
		} else {
			throw new Error("Invalid input: missing required identifiers");
		}
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		throw new Error(`Failed to delete restaurant from Clerk: ${message}`);
	}
};
