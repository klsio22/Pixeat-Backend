import type { SessionAuthObject } from "elysia-clerk";
import { getRestaurantByClerkOrgIdUseCase } from "@/modules/restaurants/application";
import { AuthenticationError, NotFoundError, OrganizationError } from "./errors";

/**
 * Helper para obter restaurante ativo do contexto de autenticação
 * Valida orgId e retorna o restaurante ou lança erro
 *
 * @param authContext - Contexto de autenticação do Clerk (resultado de auth())
 * @returns Restaurant entity
 * @throws AuthenticationError se authContext for undefined (token inválido)
 * @throws OrganizationError se não houver orgId ativo
 * @throws NotFoundError se restaurante não for encontrado
 */
export async function getActiveRestaurant(
	authContext: SessionAuthObject | undefined | null,
) {
	// Verificar se authContext existe (token válido)
	if (!authContext || !authContext.userId) {
		throw new AuthenticationError();
	}

	const orgId = authContext.orgId;

	if (!orgId) {
		throw new OrganizationError(
			"No active organization. Please select a restaurant first.",
		);
	}

	const restaurant = await getRestaurantByClerkOrgIdUseCase(orgId);

	if (!restaurant) {
		throw new NotFoundError("Restaurant");
	}

	return restaurant;
}
