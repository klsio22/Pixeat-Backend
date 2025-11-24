import type { User } from "../domain/user.entity";
import { UserRepository } from "../infra/user.repository";

/**
 * Use case para buscar usuário por email
 *
 * @param email Email do usuário
 * @returns Promise<User | null> Usuário encontrado ou null
 */
export const getUserByEmailUseCase = async (
	email: string,
): Promise<User | null> => {
	if (!email?.trim()) {
		throw new Error("Email is required");
	}

	try {
		const user = await UserRepository.findByEmail(email);
		return user;
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		throw new Error(`Failed to get user by email: ${message}`);
	}
};
