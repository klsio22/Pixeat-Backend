import type { SessionAuthObject } from "elysia-clerk";
import type { Operation } from "@/modules/restaurant-members/domain/restaurant-member.entity";
import { RestaurantMemberRepository } from "@/modules/restaurant-members/infra/restaurant-member.repository";
import { UserRepository } from "@/modules/users/infra/user.repository";
import {
	AuthenticationError,
	OrganizationError,
	PermissionError,
} from "./errors";

/**
 * Sistema de Autorização simplificado
 *
 * Role (admin/member) vem do JWT via authPlugin (orgRole)
 * Este módulo verifica apenas as permissões granulares para members
 * Admins têm permissão total automaticamente
 */

/**
 * Garante que o usuário está autenticado
 * @throws AuthenticationError if auth is undefined or userId is not present
 * @returns userId como string (narrowing)
 */
export const ensureAuthenticated = (
	auth: SessionAuthObject | undefined | null,
): string => {
	if (!auth || !auth.userId) {
		throw new AuthenticationError();
	}
	return auth.userId;
};

/**
 * Checks if user is admin (based on orgRole from JWT)
 */
export const isAdmin = (
	auth: SessionAuthObject | undefined | null,
): boolean => {
	return auth?.orgRole === "admin" || auth?.orgRole === "org:admin";
};

/**
 * Ensures there is an active organization
 * @throws OrganizationError if no active organization
 * @returns orgId as string (narrowing)
 */
export const ensureActiveOrganization = (
	orgId: string | null | undefined,
): string => {
	if (!orgId) {
		throw new OrganizationError(
			"No active organization. Please select a restaurant first.",
		);
	}
	return orgId;
};

/**
 * Ensures user is admin
 * @throws AuthenticationError if auth is undefined
 * @throws PermissionError if not admin
 */
export const ensureAdmin = (
	auth: SessionAuthObject | undefined | null,
): void => {
	if (!auth || !auth.userId) {
		throw new AuthenticationError();
	}
	if (!isAdmin(auth)) {
		throw new PermissionError(
			"Only organization admins can perform this action",
		);
	}
};

/**
 * Verifica se o usuário tem permissão para realizar uma operação
 * - Admin: sempre retorna true
 * - Member: verifica permissões granulares no banco
 *
 * NOTA: auth.userId é o Clerk User ID, mas a tabela RESTAURANT_MEMBERS.user_id
 * é o UUID interno da tabela USERS. Por isso, primeiro buscamos o usuário pelo
 * clerkUserId para obter o id interno.
 */
export const hasPermission = async (
	auth: SessionAuthObject | undefined | null,
	restaurantId: string,
	entity: string,
	operation: Operation,
): Promise<boolean> => {
	// Validar auth e userId presente
	if (!auth || !auth.userId) {
		return false;
	}

	// Admin tem permissão total
	if (isAdmin(auth)) {
		return true;
	}

	// Buscar usuário pelo clerk_user_id para obter o id interno (UUID)
	const user = await UserRepository.findByClerkUserId(auth.userId);
	if (!user) {
		return false;
	}

	// Member precisa verificar permissões granulares
	const member = await RestaurantMemberRepository.findByRestaurantAndUser(
		restaurantId,
		user.id, // Use internal UUID, not clerk_user_id
	);

	if (!member || !member.permissions) {
		return false;
	}

	// Verificar permissão específica
	const entityPerms =
		member.permissions[entity as keyof typeof member.permissions];
	if (!entityPerms) {
		return false;
	}

	return (entityPerms as Record<string, boolean>)[operation] ?? false;
};

/**
 * Garante que o usuário tem permissão para realizar uma operação
 * @throws AuthenticationError se auth for undefined
 * @throws PermissionError if doesn't have permission
 */
export const requirePermission = async (
	auth: SessionAuthObject | undefined | null,
	restaurantId: string,
	entity: string,
	operation: Operation,
): Promise<void> => {
	if (!auth || !auth.userId) {
		throw new AuthenticationError();
	}

	const allowed = await hasPermission(auth, restaurantId, entity, operation);

	if (!allowed) {
		throw new PermissionError(
			`You do not have permission to ${operation} ${entity}`,
		);
	}
};
