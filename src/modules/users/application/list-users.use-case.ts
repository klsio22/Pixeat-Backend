import type { User } from "../domain/user.entity";
import { UserRepository } from "../infra/user.repository";

/**
 * Use case para listar todos os usuários
 *
 * Este use case é responsável por:
 * 1. Buscar todos os usuários no banco de dados
 * 2. Retornar lista de usuários encontrados
 * 3. Aplicar ordenação padrão (por data de criação)
 *
 * @returns Promise<User[]> Lista de todos os usuários
 * @throws Error se houver falha na busca
 */
export const listUsersUseCase = async (): Promise<User[]> => {
	try {
		const users = await UserRepository.findAll();
		return users;
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		throw new Error(`Failed to list users: ${message}`);
	}
};
