import parsePhoneNumberFromString from "libphonenumber-js";
import { clerkClient } from "@/modules/shared/infra/clerkClient";
import type { User } from "../domain/user.entity";
import { UserRepository } from "../infra/user.repository";
import type { UpdateUserProfileInput } from "./user.dto";

/**
 * Use case para atualizar perfil do usuário
 *
 * Este use case é responsável por:
 * 1. Validar dados de entrada e existência do usuário
 * 2. Atualizar campos no Clerk (se fornecidos)
 * 3. Atualizar campos no banco de dados (se fornecidos)
 * 4. Validar formato de telefone brasileiro
 * 5. Retornar usuário atualizado
 *
 * @param userId ID interno do usuário
 * @param input Dados para atualização (campos Clerk e/ou app)
 * @returns Promise<User> Usuário atualizado
 * @throws Error se usuário não existir ou dados inválidos
 */
export const updateUserProfileUseCase = async (
	userId: string,
	input: UpdateUserProfileInput,
): Promise<User> => {
	// Validar entrada
	if (!userId?.trim()) {
		throw new Error("User ID is required");
	}

	if (
		!input ||
		(Object.keys(input.clerkFields || {}).length === 0 &&
			Object.keys(input.appFields || {}).length === 0)
	) {
		throw new Error("At least one field must be provided for update");
	}

	try {
		const user = await UserRepository.findById(userId);
		if (!user) {
			throw new Error("User not found");
		}

		const promises: Promise<unknown>[] = [];

		// Atualizar campos do Clerk
		if (input.clerkFields && Object.keys(input.clerkFields).length > 0) {
			promises.push(
				clerkClient.users.updateUser(user.clerkUserId, input.clerkFields),
			);
		}

		// Atualizar campos do app
		if (input.appFields && Object.keys(input.appFields).length > 0) {
			// validate telefone BR
			if (input.appFields.phone) {
				const phone = parsePhoneNumberFromString(input.appFields.phone, "BR");
				if (!phone || !phone.isValid()) {
					throw new Error("Invalid Brazilian phone number format");
				}
			}
			promises.push(UserRepository.update(userId, input.appFields));
		}

		await Promise.all(promises);

		// Buscar usuário atualizado
		const updatedUser = await UserRepository.findById(userId);
		if (!updatedUser) {
			throw new Error("Failed to retrieve updated user");
		}
		return updatedUser;
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		throw new Error(`Failed to update user profile: ${message}`);
	}
};
