import type { SessionAuthObject } from "elysia-clerk";
import type { Operation } from "@/modules/restaurant-members/domain/restaurant-member.entity";
import { RestaurantMemberRepository } from "@/modules/restaurant-members/infra/restaurant-member.repository";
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
 * @throws AuthenticationError se userId não estiver presente
 * @returns userId como string (narrowing)
 */
export const ensureAuthenticated = (auth: SessionAuthObject): string => {
	if (!auth.userId) {
		throw new AuthenticationError();
	}
	return auth.userId;
};

/**
 * Verifica se o usuário é admin (baseado no orgRole do JWT)
 */
export const isAdmin = (auth: SessionAuthObject): boolean => {
	return auth.orgRole === "admin";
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
 * @throws PermissionError se não for admin
 */
export const ensureAdmin = (auth: SessionAuthObject): void => {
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
 */
export const hasPermission = async (
	auth: SessionAuthObject,
	restaurantId: string,
	entity: string,
	operation: Operation,
): Promise<boolean> => {
	// Admin tem permissão total
	if (isAdmin(auth)) {
		return true;
	}

	// Validar userId presente
	if (!auth.userId) {
		return false;
	}

	// Member precisa verificar permissões granulares
	const member = await RestaurantMemberRepository.findByRestaurantAndUser(
		restaurantId,
		auth.userId,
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
 * @throws PermissionError se não tiver permissão
 */
export const requirePermission = async (
	auth: SessionAuthObject,
	restaurantId: string,
	entity: string,
	operation: Operation,
): Promise<void> => {
	const allowed = await hasPermission(auth, restaurantId, entity, operation);

	if (!allowed) {
		throw new PermissionError(
			`You do not have permission to ${operation} ${entity}`,
		);
	}
};
