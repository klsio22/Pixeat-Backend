import { NotFoundError } from "@/modules/shared/infra/errors";
import type { User } from "../domain/user.entity";
import { UserRepository } from "../infra/user.repository";

/**
 * Use case para buscar usuário por Clerk ID
 *
 * Este use case é responsável por:
 * 1. Validar o clerkUserId fornecido
 * 2. Buscar o usuário no banco de dados
 * 3. Retornar o usuário encontrado ou lançar erro se não existir
 *
 * @param clerkUserId ID único do usuário no Clerk
 * @returns Promise<User> Usuário encontrado
 * @throws NotFoundError se usuário não for encontrado
 */
export const getUserByClerkIdUseCase = async (
	clerkUserId: string,
): Promise<User> => {
	// Validar entrada
	if (!clerkUserId?.trim()) {
		throw new Error("Clerk user ID is required");
	}

	const user = await UserRepository.findByClerkUserId(clerkUserId);
	if (!user) {
		throw new NotFoundError("User");
	}
	return user;
};
