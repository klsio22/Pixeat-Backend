import { clerkClient } from "@/modules/shared/infra/clerkClient";
import { NotFoundError } from "@/modules/shared/infra/errors";
import type { User } from "../domain/user.entity";
import { UserRepository } from "../infra/user.repository";
import type { UpdateUserProfileInput } from "./user.dto";

/**
 * Use case para atualizar perfil do usuário
 *
 * Este use case é responsável por:
 * 1. Verificar existência do usuário
 * 2. Atualizar campos no Clerk (se fornecidos)
 * 3. Atualizar campos no banco de dados (se fornecidos)
 * 4. Retornar usuário atualizado
 *
 * Nota: Todas as validações de formato são feitas no DTO quando chamado via controller.
 * Este use case foca apenas na orquestração das operações.
 *
 * @param userId ID interno do usuário
 * @param input Dados para atualização (campos Clerk e/ou app)
 * @returns Promise<User> Usuário atualizado
 * @throws NotFoundError se usuário não existir
 */
export const updateUserProfileUseCase = async (
	userId: string,
	input: UpdateUserProfileInput,
): Promise<User> => {
	const user = await UserRepository.findById(userId);
	if (!user) {
		throw new NotFoundError("User");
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
		promises.push(UserRepository.update(userId, input.appFields));
	}

	await Promise.all(promises);

	// Buscar usuário atualizado
	const updatedUser = await UserRepository.findById(userId);
	if (!updatedUser) {
		throw new NotFoundError("User");
	}
	return updatedUser;
};
