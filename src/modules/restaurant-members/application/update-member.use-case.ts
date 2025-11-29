import type { RestaurantMember } from "../domain/restaurant-member.entity";
import { ROLE_HIERARCHY } from "../domain/restaurant-member.entity";
import { RestaurantMemberRepository } from "../infra/restaurant-member.repository";
import type { UpdateRestaurantMemberInput } from "./restaurant-member.dto";

/**
 * Use case para atualizar membro de restaurante
 *
 * Este use case é responsável por:
 * 1. Validar dados de entrada e existência do membro
 * 2. Atualizar role no Clerk (se fornecido) - NOTA: Clerk não expõe API direta
 *    Role updates devem ser feitos via Clerk Dashboard em produção
 * 3. Atualizar campos no banco de dados (permissions, isActive)
 * 4. Retornar membro atualizado
 *
 * @param memberId ID interno do membro
 * @param input Dados para atualização (campos Clerk e/ou app)
 * @returns Promise<RestaurantMember> Membro atualizado
 * @throws Error se membro não existir ou dados inválidos
 */
export const updateMemberUseCase = async (
	memberId: string,
	input: UpdateRestaurantMemberInput,
): Promise<RestaurantMember> => {
	// Validar entrada
	if (!memberId?.trim()) {
		throw new Error("Member ID is required");
	}

	if (
		!input ||
		(Object.keys(input.clerkFields || {}).length === 0 &&
			Object.keys(input.appFields || {}).length === 0)
	) {
		throw new Error("At least one field must be provided for update");
	}

	try {
		const member = await RestaurantMemberRepository.findById(memberId);
		if (!member) {
			throw new Error("Member not found");
		}

		// Validar se está tentando atualizar role
		if (input.clerkFields?.role) {
			// Validar role
			if (!ROLE_HIERARCHY.includes(input.clerkFields.role as never)) {
				throw new Error(
					`Invalid role. Must be one of: ${ROLE_HIERARCHY.join(", ")}`,
				);
			}

			console.warn(
				"[WARNING] Role updates should be done via Clerk Dashboard. " +
					"This direct DB update is for testing/MVP only.",
			);
			// Em produção, deveria lançar erro:
			// throw new Error("Role updates must be done via Clerk Dashboard");
		}

		// Preparar dados para atualização
		const updateData: Partial<RestaurantMember> = {};

		// Adicionar campos do Clerk (role) se fornecido
		if (input.clerkFields?.role) {
			updateData.role = input.clerkFields.role;
		}

		// Adicionar campos do app
		if (input.appFields) {
			if (input.appFields.permissions !== undefined) {
				updateData.permissions = input.appFields.permissions;
			}
			if (input.appFields.isActive !== undefined) {
				updateData.isActive = input.appFields.isActive;
			}
		}

		// Atualizar no banco de dados
		const updatedMember = await RestaurantMemberRepository.update(
			memberId,
			updateData,
		);

		return updatedMember;
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		throw new Error(`Failed to update member: ${message}`);
	}
};
