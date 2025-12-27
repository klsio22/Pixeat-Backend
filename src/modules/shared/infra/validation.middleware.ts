import type { Context } from "elysia";
import { AuthenticationError } from "@/modules/shared/infra/errors";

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
