import type { SessionAuthObject } from "elysia-clerk";
import { clerkClient } from "@/modules/shared/infra/clerkClient";
import { NotFoundError } from "@/modules/shared/infra/errors";
import { ensureAuthenticated } from "@/modules/shared/infra/permissions";
import type { User } from "../domain/user.entity";
import { UserRepository } from "../infra/user.repository";
import type { UpdateUserProfileInput } from "./user.dto";

/**
 * Use case para atualizar perfil do usuário
 *
 * Este use case é responsável por:
 * 1. Validar autenticação do usuário
 * 2. Verificar existência do usuário
 * 3. Atualizar campos no Clerk (se fornecidos)
 * 4. Atualizar campos no banco de dados (se fornecidos)
 * 5. Retornar usuário atualizado
 *
 * Nota: Todas as validações de formato são feitas no DTO quando chamado via controller.
 * Este use case foca apenas na orquestração das operações.
 *
 * @param authContext Contexto de autenticação do usuário
 * @param input Dados para atualização (campos Clerk e/ou app)
 * @returns Promise<User> Usuário atualizado
 * @throws AuthenticationError se usuário não autenticado
 * @throws NotFoundError se usuário não existir
 */
export const updateUserProfileUseCase = async (
	authContext: SessionAuthObject,
	input: UpdateUserProfileInput,
): Promise<User> => {
	// Validar autenticação usando helper centralizado
	const userId = ensureAuthenticated(authContext);

	// Buscar usuário pelo clerkUserId
	const user = await UserRepository.findByClerkUserId(userId);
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
		promises.push(UserRepository.update(user.id, input.appFields));
	}

	await Promise.all(promises);

	// Buscar usuário atualizado
	const updatedUser = await UserRepository.findById(user.id);
	if (!updatedUser) {
		throw new NotFoundError("User");
	}
	return updatedUser;
};
