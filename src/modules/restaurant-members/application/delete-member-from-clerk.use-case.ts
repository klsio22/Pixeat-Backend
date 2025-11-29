import { RestaurantMemberRepository } from "../infra/restaurant-member.repository";

/**
 * Use case para deletar membership
 *
 * @param memberId ID do membership
 * @returns Promise<boolean> true se deletado com sucesso
 */
export const deleteMemberFromClerkUseCase = async (
	memberId: string,
): Promise<boolean> => {
	if (!memberId?.trim()) {
		throw new Error("Member ID is required");
	}

	try {
		const result = await RestaurantMemberRepository.delete(memberId);

		if (!result) {
			throw new Error("Membership not found or already deleted");
		}

		return result;
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		throw new Error(`Failed to delete member from Clerk: ${message}`);
	}
};
