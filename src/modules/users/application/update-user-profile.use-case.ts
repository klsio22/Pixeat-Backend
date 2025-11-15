import { User } from '../domain/user.entity';
import { UserRepository } from '../infra/user.repository';
import { UpdateUserProfileInput } from './user.dto';
import { clerkClient } from '@/modules/shared/infra/clerkClient';

export const updateUserProfileUseCase = async (
    userId: string,
    input: UpdateUserProfileInput
): Promise<User> => {
    const user = await UserRepository.findById(userId);
    if (!user) {
        throw new Error('User not found');
    }

    const promises: Promise<any>[] = [];

    // Atualizar campos do Clerk
    if (input.clerkFields && Object.keys(input.clerkFields).length > 0) {
        promises.push(
            clerkClient.users.updateUser(user.clerkUserId, input.clerkFields)
        );
    }

    // Atualizar campos do app
    if (input.appFields && Object.keys(input.appFields).length > 0) {
        promises.push(
            UserRepository.update(userId, input.appFields)
        );
    }

    await Promise.all(promises);

    // Buscar usuário atualizado
    const updatedUser = await UserRepository.findById(userId);
    return updatedUser!;
};