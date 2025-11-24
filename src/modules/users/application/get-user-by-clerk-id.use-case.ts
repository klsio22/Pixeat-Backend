import type { User } from "../domain/user.entity";
import { UserRepository } from "../infra/user.repository";

/**
 * Use case para buscar usuário por Clerk ID
 *
 * Este use case é responsável por:
 * 1. Validar o clerkUserId fornecido
 * 2. Buscar o usuário no banco de dados
 * 3. Retornar o usuário encontrado ou erro se não existir
 *
 * @param clerkUserId ID único do usuário no Clerk
 * @returns Promise<User> Usuário encontrado
 * @throws Error se usuário não for encontrado
 */
export const getUserByClerkIdUseCase = async (
	clerkUserId: string,
): Promise<User> => {
	// Validar entrada
	if (!clerkUserId?.trim()) {
		throw new Error("Clerk user ID is required");
	}

	try {
		const user = await UserRepository.findByClerkUserId(clerkUserId);
		if (!user) {
			throw new Error("User not found");
		}
		return user;
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		throw new Error(`Failed to get user by Clerk ID: ${message}`);
	}
};
