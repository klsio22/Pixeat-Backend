import {
	hasRoleOrHigher,
	type RestaurantRole,
} from "../domain/restaurant-member.entity";
import { RestaurantMemberRepository } from "../infra/restaurant-member.repository";

export interface RestaurantAccessResult {
	hasAccess: boolean;
	role: string | null;
	hasRequiredRole?: boolean;
}

/**
 * Verifica se o usuário é membro do restaurante
 */
export const checkRestaurantAccessUseCase = async (
	userId: string,
	restaurantId: string,
): Promise<RestaurantAccessResult> => {
	const isMember = await RestaurantMemberRepository.isUserMember(
		restaurantId,
		userId,
	);

	const role = await RestaurantMemberRepository.getUserRole(
		restaurantId,
		userId,
	);

	return {
		hasAccess: isMember,
		role,
	};
};

/**
 * Verifica se o usuário tem um role mínimo específico
 */
export const checkRestaurantAccessWithRoleUseCase = async (
	userId: string,
	restaurantId: string,
	requiredRole: RestaurantRole,
): Promise<RestaurantAccessResult> => {
	const role = await RestaurantMemberRepository.getUserRole(
		restaurantId,
		userId,
	);

	if (!role) {
		return {
			hasAccess: false,
			role: null,
			hasRequiredRole: false,
		};
	}

	const hasRequiredRole = hasRoleOrHigher(role, requiredRole);

	return {
		hasAccess: !!role,
		role,
		hasRequiredRole,
	};
};
