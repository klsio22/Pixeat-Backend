import Elysia from "elysia";
import {
	AuthenticationError,
	NotFoundError,
	OrganizationError,
	PermissionError,
} from "./errors";

/**
 * Middleware centralizado para tratamento de erros
 *
 * Captura erros conhecidos e retorna respostas HTTP adequadas:
 * - AuthenticationError → 401
 * - PermissionError → 403
 * - NotFoundError → 404
 * - OrganizationError → 400
 * - Erros com "already exists" → 409
 * - Outros erros → 500
 */
export const errorHandler = new Elysia({ name: "error-handler" }).onError(
	({ error, set }) => {
		// Erros de autenticação
		if (error instanceof AuthenticationError) {
			set.status = 401;
			return { message: error.message };
		}

		// Erros de permissão
		if (error instanceof PermissionError) {
			set.status = 403;
			return { message: error.message };
		}

		// Erros de recurso não encontrado
		if (error instanceof NotFoundError) {
			set.status = 404;
			return { message: error.message };
		}

		// Erros de organização/restaurante
		if (error instanceof OrganizationError) {
			set.status = 400;
			return { message: error.message };
		}

		// Erros de conflito (unicidade, etc)
		if (error instanceof Error && error.message.includes("already exists")) {
			set.status = 409;
			return { message: error.message };
		}

		// Erros de validação do Elysia
		if ("code" in error && error.code === "VALIDATION") {
			set.status = 400;
			return {
				message: "Validation error",
				errors: "all" in error ? error.all : undefined,
			};
		}

		// Log de erros não tratados
		console.error("Unhandled error:", error);

		// Erro genérico
		set.status = 500;
		return {
			message: "Internal server error",
			...(process.env.NODE_ENV === "development" && {
				error: error instanceof Error ? error.message : String(error),
			}),
		};
	},
).as("global");
