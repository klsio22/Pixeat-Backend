import type { Context } from "elysia";
import {
	AuthenticationError,
	OrganizationError,
} from "@/modules/shared/infra/errors";

/**
 * Middleware que valida contexto de organização
 * Garante que userId e orgId estão presentes antes de prosseguir
 *
 * @throws AuthenticationError se userId não estiver presente
 * @throws OrganizationError se orgId não estiver presente
 */
export const requireOrgContext = (context: {
	auth: () => {
		userId?: string | null;
		orgId?: string | null;
		orgRole?: string | null;
	};
	set: Context["set"];
}): { userId: string; orgId: string; orgRole: string | null } => {
	const authData = context.auth();

	if (!authData.userId) {
		throw new AuthenticationError();
	}

	if (!authData.orgId) {
		throw new OrganizationError();
	}

	return {
		userId: authData.userId,
		orgId: authData.orgId,
		orgRole: authData.orgRole ?? null,
	};
};

/**
 * Middleware que valida apenas autenticação (sem necessidade de orgId)
 * Útil para rotas que não precisam de organização ativa
 *
 * @throws AuthenticationError se userId não estiver presente
 */
export const requireAuth = (context: {
	auth: () => { userId?: string | null; orgRole?: string | null };
	set: Context["set"];
}): { userId: string; orgRole: string | null } => {
	const authData = context.auth();

	if (!authData.userId) {
		throw new AuthenticationError();
	}

	return {
		userId: authData.userId,
		orgRole: authData.orgRole ?? null,
	};
};
