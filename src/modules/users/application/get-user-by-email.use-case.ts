import { NotFoundError } from "@/modules/shared/infra/errors";
import type { User } from "../domain/user.entity";
import { UserRepository } from "../infra/user.repository";

/**
 * Use case para buscar usuário por email
 *
 * @param email Email do usuário
 * @returns Promise<User | null> Usuário encontrado ou null
 * @throws Error se email não fornecido
 */
export const getUserByEmailUseCase = async (
	email: string,
): Promise<User | null> => {
	if (!email?.trim()) {
		throw new NotFoundError("Email is required");
	}

	const user = await UserRepository.findByEmail(email);
	return user;
};
