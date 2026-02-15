import type { SessionAuthObject } from "elysia-clerk";
import { clerkClient } from "@/modules/shared/infra/clerkClient";
import { NotFoundError } from "@/modules/shared/infra/errors";
import { ensureAuthenticated } from "@/modules/shared/infra/permissions";
import type { User } from "../domain/user.entity";
import { UserRepository } from "../infra/user.repository";
import type { UpdateUserProfileInput } from "./user.dto";

/**
 * Use case to update user profile
 *
 * This use case is responsible for:
 * 1. Validate user authentication
 * 2. Check user existence
 * 3. Update Clerk fields (if provided)
 * 4. Update database fields (if provided)
 * 5. Return updated user
 *
 * Note: All format validations are done in DTO when called via controller.
 * This use case focuses only on operation orchestration.
 *
 * @param authContext User authentication context
 * @param input Update data (Clerk and/or app fields)
 * @returns Promise<User> Updated user
 * @throws AuthenticationError if user not authenticated
 * @throws NotFoundError if user doesn't exist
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
