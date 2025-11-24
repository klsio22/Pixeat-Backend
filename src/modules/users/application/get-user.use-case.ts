import type { User } from "../domain/user.entity";
import { UserRepository } from "../infra/user.repository";

/**
 * Use case para buscar usuário por ID interno
 *
 * Este use case é responsável por:
 * 1. Validar o ID fornecido
 * 2. Buscar o usuário no banco de dados
 * 3. Retornar o usuário encontrado ou erro se não existir
 *
 * @param id ID interno do usuário no sistema
 * @returns Promise<User> Usuário encontrado
 * @throws Error se usuário não for encontrado
 */
export const getUserUseCase = async (id: string): Promise<User> => {
	// Validar entrada
	if (!id?.trim()) {
		throw new Error("User ID is required");
	}

	try {
		const user = await UserRepository.findById(id);
		if (!user) {
			throw new Error("User not found");
		}
		return user;
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		throw new Error(`Failed to get user: ${message}`);
	}
};
