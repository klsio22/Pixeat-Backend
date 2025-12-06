import type { Operation } from "@/modules/restaurant-members/domain/restaurant-member.entity";
import { RestaurantMemberRepository } from "@/modules/restaurant-members/infra/restaurant-member.repository";

/**
 * Sistema de Autorização simplificado
 *
 * Role (admin/member) vem do JWT via authPlugin (orgRole)
 * Este módulo verifica apenas as permissões granulares para members
 * Admins têm permissão total automaticamente
 */

export interface AuthContext {
	userId: string;
	orgId?: string;
	sessionId?: string;
	orgRole?: string | null; // 'admin' | 'member' - vem do JWT
	orgSlug?: string;
}

/**
 * Verifica se o usuário é admin (baseado no orgRole do JWT)
 */
export const isAdmin = (auth: AuthContext): boolean => {
	return auth.orgRole === "admin";
};

/**
 * Verifica se o usuário tem permissão para realizar uma operação
 * - Admin: sempre retorna true
 * - Member: verifica permissões granulares no banco
 */
export const hasPermission = async (
	auth: AuthContext,
	restaurantId: string,
	entity: string,
	operation: Operation,
): Promise<boolean> => {
	// Admin tem permissão total
	if (isAdmin(auth)) {
		return true;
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
 * @throws Error se não tiver permissão
 */
export const requirePermission = async (
	auth: AuthContext,
	restaurantId: string,
	entity: string,
	operation: Operation,
): Promise<void> => {
	const allowed = await hasPermission(auth, restaurantId, entity, operation);

	if (!allowed) {
		throw new Error(`Você não tem permissão para ${operation} em ${entity}`);
	}
};

/**
 * Garante que o usuário é admin
 * @throws Error se não for admin
 */
export const requireAdmin = (auth: AuthContext): void => {
	if (!isAdmin(auth)) {
		throw new Error("Apenas admins podem realizar esta ação");
	}
};
