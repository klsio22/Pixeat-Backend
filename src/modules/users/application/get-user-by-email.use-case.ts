import { NotFoundError } from "@/modules/shared/infra/errors";
import type { User } from "../domain/user.entity";
import { UserRepository } from "../infra/user.repository";

/**
 * Use case to fetch user by email
 *
 * @param email User's email
 * @returns Promise<User | null> Found user or null
 * @throws Error if email not provided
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
