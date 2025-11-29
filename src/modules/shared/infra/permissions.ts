import {
	checkRestaurantAccessUseCase,
	checkRestaurantAccessWithRoleUseCase,
} from "@/modules/restaurant-members/application/check-restaurant-access.use-case";
import { getUserMembershipsUseCase } from "@/modules/restaurant-members/application/get-user-memberships.use-case";
import type { RestaurantRole } from "@/modules/restaurant-members/domain/restaurant-member.entity";

/**
 * Sistema de Autorização baseado em Clean Architecture
 *
 * Utiliza os use cases de RestaurantMembers para verificar acesso
 * aos recursos dos restaurantes
 */

export interface AuthContext {
	userId: string;
	orgId?: string;
	sessionId?: string;
	orgRole?: string;
	orgSlug?: string;
}

/**
 * Verifica se o usuário tem permissões administrativas globais
 */
export const hasAdminPermissions = (auth: AuthContext): boolean => {
	return !!(auth.orgId && auth.orgRole === "admin");
};

/**
 * Verifica se o usuário pode acessar dados de outro usuário
 *
 * @param auth Contexto de autenticação
 * @param targetUserId ID do usuário que está sendo acessado
 * @returns true se pode acessar
 */
export const canAccessUser = (
	auth: AuthContext,
	targetUserId: string,
): boolean => {
	// Pode acessar seus próprios dados
	if (auth.userId === targetUserId) {
		return true;
	}

	// Ou se tem permissões admin
	return hasAdminPermissions(auth);
};

/**
 * Lança erro se usuário não tiver permissões admin
 *
 * @param auth Contexto de autenticação
 * @throws Error se não tiver permissões
 */
export const requireAdminPermissions = (auth: AuthContext): void => {
	if (!hasAdminPermissions(auth)) {
		throw new Error("Admin permissions required");
	}
};

/**
 * Lança erro se usuário não puder acessar o recurso
 *
 * @param auth Contexto de autenticação
 * @param targetUserId ID do usuário sendo acessado
 * @throws Error se não puder acessar
 */
export const requireUserAccess = (
	auth: AuthContext,
	targetUserId: string,
): void => {
	if (!canAccessUser(auth, targetUserId)) {
		throw new Error("Access denied: insufficient permissions");
	}
};

/**
 * Verifica se o usuário é membro de um restaurante
 */
export const isRestaurantMember = async (
	userId: string,
	restaurantId: string,
): Promise<boolean> => {
	const result = await checkRestaurantAccessUseCase(userId, restaurantId);
	return result.hasAccess;
};

/**
 * Verifica se o usuário tem um role mínimo específico em um restaurante
 */
export const hasRestaurantRole = async (
	userId: string,
	restaurantId: string,
	requiredRole: RestaurantRole,
): Promise<boolean> => {
	const result = await checkRestaurantAccessWithRoleUseCase(
		userId,
		restaurantId,
		requiredRole,
	);
	return result.hasRequiredRole || false;
};

/**
 * Obtém o role do usuário em um restaurante
 */
export const getRestaurantRole = async (
	userId: string,
	restaurantId: string,
): Promise<string | null> => {
	const result = await checkRestaurantAccessUseCase(userId, restaurantId);
	return result.role;
};

/**
 * Lista todos os restaurantes que o usuário é membro
 */
export const getUserRestaurants = async (userId: string) => {
	return await getUserMembershipsUseCase(userId);
};

/**
 * Garante que o usuário é membro de um restaurante
 * @throws Error se não for membro
 */
export const requireRestaurantMembership = async (
	userId: string,
	restaurantId: string,
): Promise<void> => {
	const isMember = await isRestaurantMember(userId, restaurantId);

	if (!isMember) {
		throw new Error("Você não tem acesso a este restaurante");
	}
};

/**
 * Garante que o usuário tem um role mínimo específico
 * @throws Error se não tiver o role necessário
 */
export const requireRestaurantRole = async (
	userId: string,
	restaurantId: string,
	requiredRole: RestaurantRole,
): Promise<void> => {
	const hasRole = await hasRestaurantRole(userId, restaurantId, requiredRole);

	if (!hasRole) {
		throw new Error(
			`Você precisa ser ${requiredRole} ou superior neste restaurante`,
		);
	}
};
