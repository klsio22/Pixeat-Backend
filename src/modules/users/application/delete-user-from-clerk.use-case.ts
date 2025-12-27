import type { SessionAuthObject } from "elysia-clerk";
import { clerkClient } from "@/modules/shared/infra/clerkClient";
import { ensureAuthenticated } from "@/modules/shared/infra/permissions";

/**
 * Use case para deletar usuário via Clerk SDK
 *
 * Este use case é responsável por:
 * 1. Validar autenticação do usuário
 * 2. Chamar Clerk SDK para deletar usuário
 * 3. O webhook removerá os dados do DB automaticamente
 *
 * @param authContext Contexto de autenticação do usuário
 * @returns Promise<boolean> true se deletado com sucesso
 * @throws AuthenticationError se usuário não autenticado
 */
export const deleteUserFromClerkUseCase = async (
	authContext: SessionAuthObject,
): Promise<boolean> => {
	// Validar autenticação usando helper centralizado
	const userId = ensureAuthenticated(authContext);

	// Deletar via Clerk SDK - o webhook removerá do DB assincronamente
	await clerkClient.users.deleteUser(userId);
	return true;
};
