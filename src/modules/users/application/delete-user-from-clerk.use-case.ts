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
		if (input.id) {
			// Deletar por ID interno
			const result = await UserRepository.delete(input.id);

			if (!result) {
				throw new Error("User not found or already deleted");
			}

			return result;
		} else if (input.clerkUserId) {
			// Deletar por clerkUserId
			const result = await UserRepository.deleteByClerkUserId(
				input.clerkUserId,
			);

			if (!result) {
				throw new Error("User not found or already deleted");
			}

			return result;
		} else {
			throw new Error("Invalid input: missing required identifiers");
		}
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		throw new Error(`Failed to delete user from Clerk: ${message}`);
	}
};
