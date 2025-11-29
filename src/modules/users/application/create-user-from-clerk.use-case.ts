import { clerkClient } from "@/modules/shared/infra/clerkClient";
import type { User } from "../domain/user.entity";
import type { CreateUserInput } from "../domain/user.repository";

/**
 * Use case para criar usuário via Clerk SDK
 *
 * Este use case é responsável por:
 * 1. Chamar Clerk SDK para criar usuário
 * 2. Retornar objeto User baseado na resposta do Clerk
 * 3. O webhook sincronizará os dados no DB automaticamente
 *
 * Nota: Validações de formato são feitas no DTO quando chamado via controller.
 * Este use case foca apenas na lógica de negócio.
 *
 * @param data Dados do usuário a ser criado
 * @returns Promise<User> Objeto usuário criado no Clerk
 */
export const createUserFromClerkUseCase = async (
	data: CreateUserInput,
): Promise<User> => {
	try {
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
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		throw new Error(`Failed to create user from Clerk: ${message}`);
	}
};
