import { User } from "../domain/user.entity";
import { UserRepository } from "../infra/user.repository";

export const getUserByClerkIdUseCase = async (clerkUserId: string): Promise<User> => {
    const user = await UserRepository.findByClerkUserId(clerkUserId);
    if (!user) {
        throw new Error('User not found');
    }
    return user;
};