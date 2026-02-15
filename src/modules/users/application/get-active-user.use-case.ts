import type { SessionAuthObject } from "elysia-clerk";
import { NotFoundError } from "@/modules/shared/infra/errors";
import { ensureAuthenticated } from "@/modules/shared/infra/permissions";
import type { User } from "../domain/user.entity";
import { UserRepository } from "../infra/user.repository";

/**
 * Use case to fetch user by Clerk ID
 *
 * This use case is responsible for:
 * 1. Validate user authentication
 * 2. Fetch user from database
 * 3. Return found user or throw error if doesn't exist
 *
 * @param authContext User authentication context
 * @returns Promise<User> Found user
 * @throws AuthenticationError if user not authenticated
 * @throws NotFoundError if user not found
 */
export const getActiveUserUseCase = async (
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
