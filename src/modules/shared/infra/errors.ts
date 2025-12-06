/**
 * Custom Error Classes para tratamento consistente de erros
 */

/**
 * Erro de permissão - quando usuário não tem permissão para realizar ação
 */
export class PermissionError extends Error {
	constructor(message: string) {
		super(message);
		this.name = "PermissionError";
	}
}

/**
 * Erro de autenticação - quando usuário não está autenticado
 */
export class AuthenticationError extends Error {
	constructor(message = "Authentication required") {
		super(message);
		this.name = "AuthenticationError";
	}
}

/**
 * Erro de organização - quando não há organização ativa
 */
export class OrganizationError extends Error {
	constructor(
		message = "No active organization. Please select a restaurant first.",
	) {
		super(message);
		this.name = "OrganizationError";
	}
}

/**
 * Erro de recurso não encontrado
 */
export class NotFoundError extends Error {
	constructor(resource: string) {
		super(`${resource} not found`);
		this.name = "NotFoundError";
	}
}
