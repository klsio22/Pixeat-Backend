import { UserRepository } from '../infra/user.repository';
import type { User } from '../domain/user.entity';

export const getUserUseCase = async (id: string): Promise<User> => {
  const user = await UserRepository.findById(id);
  if (!user) {
    throw new Error('User not found');
  }
  return user;
};