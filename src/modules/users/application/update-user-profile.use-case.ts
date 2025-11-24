import parsePhoneNumberFromString from "libphonenumber-js";
import { clerkClient } from "@/modules/shared/infra/clerkClient";
import type { User } from "../domain/user.entity";
import { UserRepository } from "../infra/user.repository";
import type { UpdateUserProfileInput } from "./user.dto";

export const updateUserProfileUseCase = async (
	userId: string,
	input: UpdateUserProfileInput,
): Promise<User> => {
	const user = await UserRepository.findById(userId);
	if (!user) {
		throw new Error("User not found");
	}

	const promises: Promise<any>[] = [];

	// Atualizar campos do Clerk
	if (input.clerkFields && Object.keys(input.clerkFields).length > 0) {
		promises.push(
			clerkClient.users.updateUser(user.clerkUserId, input.clerkFields),
		);
	}

	// Atualizar campos do app
	if (input.appFields && Object.keys(input.appFields).length > 0) {
		// validate telefone BR
		if (input.appFields.phone) {
			const phone = parsePhoneNumberFromString(input.appFields.phone, "BR");
			if (!phone || !phone.isValid()) {
				throw new Error("Invalid Brazilian phone number format");
			}
		}
		promises.push(UserRepository.update(userId, input.appFields));
	}

	await Promise.all(promises);

	// Buscar usuário atualizado
	const updatedUser = await UserRepository.findById(userId);
	return updatedUser!;
};
