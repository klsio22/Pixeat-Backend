import type { SessionAuthObject } from "elysia-clerk";
import { NotFoundError } from "@/modules/shared/infra/errors";
import { ensureAuthenticated } from "@/modules/shared/infra/permissions";
import type { User } from "../domain/user.entity";
import { UserRepository } from "../infra/user.repository";

/**
 * Use case para buscar usuário por Clerk ID
 *
 * Este use case é responsável por:
 * 1. Validar autenticação do usuário
 * 2. Buscar o usuário no banco de dados
 * 3. Retornar o usuário encontrado ou lançar erro se não existir
 *
 * @param authContext Contexto de autenticação do usuário
 * @returns Promise<User> Usuário encontrado
 * @throws AuthenticationError se usuário não autenticado
 * @throws NotFoundError se usuário não for encontrado
 */
export const getUserByClerkIdUseCase = async (
	authContext: SessionAuthObject,
): Promise<User> => {
	// Validar autenticação usando helper centralizado
	const userId = ensureAuthenticated(authContext);

	const user = await UserRepository.findByClerkUserId(userId);
	if (!user) {
		throw new NotFoundError("User");
	}
	return user;
};
