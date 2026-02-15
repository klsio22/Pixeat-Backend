import type { SessionAuthObject } from "elysia-clerk";
import { getRestaurantByClerkOrgIdUseCase } from "@/modules/restaurants/application";
import {
	AuthenticationError,
	NotFoundError,
	OrganizationError,
} from "./errors";

/**
 * Helper to get active restaurant from authentication context
 * Validates orgId and returns restaurant or throws error
 *
 * @param authContext - Clerk authentication context (result of auth())
 * @returns Restaurant entity
 * @throws AuthenticationError if authContext is undefined (invalid token)
 * @throws OrganizationError if no active orgId
 * @throws NotFoundError if restaurant not found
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
