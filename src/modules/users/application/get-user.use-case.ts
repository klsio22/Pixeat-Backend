import type { User } from "../domain/user.entity";
import { UserRepository } from "../infra/user.repository";

export const getUserUseCase = async (id: string): Promise<User> => {
	const user = await UserRepository.findById(id);
	if (!user) {
		throw new Error("User not found");
	}
	return user;
};
