import { clerkClient } from "@/modules/shared/infra/clerkClient";
import type { User } from "../domain/user.entity";
import type { CreateUserInput } from "../domain/user.repository";

/**
 * Use case to create user via Clerk SDK
 *
 * This use case is responsible for:
 * 1. Call Clerk SDK to create user
 * 2. Return User object based on Clerk response
 * 3. Webhook will sync data to DB automatically
 *
 * Note: Format validations are done in DTO when called via controller.
 * This use case focuses only on business logic.
 *
 * @param data User data to be created
 * @returns Promise<User> User object created in Clerk
 */
export const createUserFromClerkUseCase = async (
	data: CreateUserInput,
): Promise<User> => {
	// Criar usuário via Clerk SDK
	const clerkUserData: Record<string, unknown> = {
		emailAddress: [data.email],
		firstName: data.firstName,
		lastName: data.lastName,
	};

	// Add password or skip requirement based on input
	if (data.skipPasswordRequirement) {
		clerkUserData.skipPasswordRequirement = true;
	} else if (data.password) {
		clerkUserData.password = data.password;
	} else {
		throw new Error(
			"Either password or skipPasswordRequirement must be provided",
		);
	}

	const clerkUser = await clerkClient.users.createUser(clerkUserData);

	// Retorna um User parcial com os dados do Clerk
	// O webhook irá inserir/atualizar o registro completo no DB
	return {
		id: clerkUser.id, // temporariamente usando clerkId como id
		clerkUserId: clerkUser.id,
		firstName: clerkUser.firstName ?? data.firstName,
		lastName: clerkUser.lastName ?? data.lastName,
		email: clerkUser.emailAddresses[0]?.emailAddress ?? data.email,
		avatarUrl: clerkUser.imageUrl,
		phone: clerkUser.phoneNumbers[0]?.phoneNumber,
		metadata: {},
		createdAt: new Date(clerkUser.createdAt),
		updatedAt: new Date(clerkUser.updatedAt),
	} as User;
};
