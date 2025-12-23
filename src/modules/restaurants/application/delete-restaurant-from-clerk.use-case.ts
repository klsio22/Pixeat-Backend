import type { SessionAuthObject } from "elysia-clerk";
import { clerkClient } from "@/modules/shared/infra/clerkClient";
import { NotFoundError, PermissionError } from "@/modules/shared/infra/errors";
import { RestaurantRepository } from "../infra/restaurant.repository";

/**
 * Use case para deletar restaurante via Clerk SDK
 *
 * Este use case é responsável por:
 * 1. Validar que apenas admins podem deletar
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
	authContext: SessionAuthObject;
}

interface DeleteRestaurantByClerkOrgIdInput {
	id?: never;
	clerkOrgId: string | null | undefined;
	authContext: SessionAuthObject;
}

export type DeleteRestaurantFromClerkInput =
	| DeleteRestaurantByIdInput
	| DeleteRestaurantByClerkOrgIdInput;

/**
 * Deleta restaurante via Clerk SDK
 *
 * @param input Dados para identificar o restaurante (id OU clerkOrgId) + authContext
 * @returns Promise<boolean> true se deletado com sucesso
 * @throws PermissionError se usuário não for admin
 * @throws NotFoundError se restaurante não existir
 */
export const deleteRestaurantFromClerkUseCase = async (
	input: DeleteRestaurantFromClerkInput,
): Promise<boolean> => {
	// Validar que apenas admins podem deletar
	if (input.authContext.orgRole !== "admin") {
		throw new PermissionError(
			"Only organization admins can delete the restaurant",
		);
	}

	let clerkOrgId: string;

	if (input.id) {
		// Buscar clerkOrgId pelo ID interno
		const restaurant = await RestaurantRepository.findById(input.id);
		if (!restaurant) {
			throw new NotFoundError("Restaurant");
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
};
