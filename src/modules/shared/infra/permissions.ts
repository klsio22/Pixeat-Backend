/**
 * Utilitários para controle de acesso e permissões
 */

export interface AuthContext {
	userId: string;
	orgId?: string;
	sessionId?: string;
	orgRole?: string;
	orgSlug?: string;
}

/**
 * Verifica se o usuário tem permissões administrativas
 *
 * Por enquanto implementação básica, pode ser expandida para:
 * - Verificar roles específicos no Clerk
 * - Verificar permissões no banco de dados
 * - Verificar membership em organizações
 *
 * @param auth Contexto de autenticação do Clerk
 * @returns true se o usuário tem permissões admin
 */
export const hasAdminPermissions = (auth: AuthContext): boolean => {
	// TODO: Implementar lógica de permissões específica
	// Exemplos:
	// - auth.orgRole === 'admin'
	// - Verificar tabela restaurant_members
	// - Verificar claims customizadas do JWT

	return !!auth.userId; // Por enquanto, qualquer usuário autenticado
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
