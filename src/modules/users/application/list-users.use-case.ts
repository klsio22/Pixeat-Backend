import { User } from "../domain/user.entity";
import { UserRepository } from "../infra/user.repository";

export const listUsersUseCase = async (): Promise<User[]> => {
    const users = await UserRepository.findAll();
    return users;
};

