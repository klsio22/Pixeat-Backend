import type { SessionAuthObject } from "elysia-clerk";
import { clerkClient } from "@/modules/shared/infra/clerkClient";
import { ensureAuthenticated } from "@/modules/shared/infra/permissions";

/**
 * Use case to delete user via Clerk SDK
 *
 * This use case is responsible for:
 * 1. Validate user authentication
 * 2. Call Clerk SDK to delete user
 * 3. Webhook will remove data from DB automatically
 *
 * @param authContext User authentication context
 * @returns Promise<boolean> true if deleted successfully
 * @throws AuthenticationError if user not authenticated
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
