import type { Restaurant } from "../domain/restaurant.entity";
import { RestaurantRepository } from "../infra/restaurant.repository";

/**
 * Use Case: Buscar um restaurante por Clerk Organization ID
 *
 * Útil para obter o restaurante baseado no orgId do contexto de autenticação do Clerk
 */
export const getRestaurantByClerkOrgIdUseCase = async (
	clerkOrgId: string,
): Promise<Restaurant | null> => {
	return await RestaurantRepository.findByClerkOrgId(clerkOrgId);
};
