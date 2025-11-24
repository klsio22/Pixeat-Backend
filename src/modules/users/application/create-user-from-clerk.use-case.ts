import type { User } from "../domain/user.entity";
import type { CreateUserInput } from "../domain/user.repository";
import { UserRepository } from "../infra/user.repository";

/**
 * Use case para criar usuário via Clerk SDK
 *
 * Este use case é responsável por:
 * 1. Validar dados de entrada
 * 2. Chamar Clerk SDK para criar usuário
 * 3. Retornar objeto User baseado na resposta do Clerk
 * 4. O webhook sincronizará os dados no DB automaticamente
 *
 * @param data Dados do usuário a ser criado
 * @returns Promise<User> Objeto usuário criado no Clerk
 */
export const createUserFromClerkUseCase = async (
	data: CreateUserInput,
): Promise<User> => {
	// Validar dados obrigatórios
	if (!data.firstName?.trim()) {
		throw new Error("First name is required");
	}

	if (!data.lastName?.trim()) {
		throw new Error("Last name is required");
	}

	if (!data.email?.trim()) {
		throw new Error("Email is required");
	}

	// Validar formato básico de email
	const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
	if (!emailRegex.test(data.email)) {
		throw new Error("Invalid email format");
	}

	try {
		// Criar usuário via Clerk SDK
		const user = await UserRepository.create(data);

		return user;
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		throw new Error(`Failed to create user from Clerk: ${message}`);
	}
};
