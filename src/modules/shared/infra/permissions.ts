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
 * @throws AuthenticationError se auth for undefined ou userId não estiver presente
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
 * Verifica se o usuário é admin (baseado no orgRole do JWT)
 */
export const isAdmin = (auth: SessionAuthObject | undefined | null): boolean => {
	return auth?.orgRole === "admin";
};

/**
 * Garante que há organização ativa
 * @throws OrganizationError se não houver organização ativa
 * @returns orgId como string (narrowing)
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
 * Garante que o usuário é admin
 * @throws AuthenticationError se auth for undefined
 * @throws PermissionError se não for admin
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
		user.id, // Usar o UUID interno, não o clerk_user_id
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
 * @throws PermissionError se não tiver permissão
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
