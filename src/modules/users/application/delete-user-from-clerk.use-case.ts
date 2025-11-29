import { clerkClient } from "@/modules/shared/infra/clerkClient";
import { UserRepository } from "../infra/user.repository";

/**
 * Use case para deletar usuário via Clerk SDK
 *
 * Este use case é responsável por:
 * 1. Validar parâmetros de entrada
 * 2. Chamar Clerk SDK para deletar usuário
 * 3. O webhook removerá os dados do DB automaticamente
 *
 * Suporta duas formas de deletar:
 * - Por ID interno do usuário (busca clerkUserId primeiro)
 * - Por clerkUserId diretamente
 */

interface DeleteUserByIdInput {
	id: string;
	clerkUserId?: never;
}

interface DeleteUserByClerkIdInput {
	id?: never;
	clerkUserId: string;
}

export type DeleteUserFromClerkInput =
	| DeleteUserByIdInput
	| DeleteUserByClerkIdInput;

/**
 * Deleta usuário via Clerk SDK
 *
 * @param input Dados para identificar o usuário (id OU clerkUserId)
 * @returns Promise<boolean> true se deletado com sucesso
 */
export const deleteUserFromClerkUseCase = async (
	input: DeleteUserFromClerkInput,
): Promise<boolean> => {
	// Validar entrada
	if (!input.id && !input.clerkUserId) {
		throw new Error("Either id or clerkUserId must be provided");
	}

	if (input.id && input.clerkUserId) {
		throw new Error("Provide either id or clerkUserId, not both");
	}

	try {
		let clerkUserId: string;

		if (input.id) {
			// Buscar clerkUserId pelo ID interno
			const user = await UserRepository.findById(input.id);
			if (!user) {
				throw new Error("User not found");
			}
			clerkUserId = user.clerkUserId;
		} else if (input.clerkUserId) {
			clerkUserId = input.clerkUserId;
		} else {
			throw new Error("Invalid input: missing required identifiers");
		}

		// Deletar via Clerk SDK - o webhook removerá do DB assincronamente
		await clerkClient.users.deleteUser(clerkUserId);
		return true;
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		throw new Error(`Failed to delete user from Clerk: ${message}`);
	}
};
