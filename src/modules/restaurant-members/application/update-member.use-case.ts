import { RestaurantRepository } from "@/modules/restaurants/infra/restaurant.repository";
import { clerkClient } from "@/modules/shared/infra/clerkClient";
import type { RestaurantMember } from "../domain/restaurant-member.entity";
import { ROLE_HIERARCHY } from "../domain/restaurant-member.entity";
import { RestaurantMemberRepository } from "../infra/restaurant-member.repository";
import type { UpdateRestaurantMemberInput } from "./restaurant-member.dto";

/**
 * Use case para atualizar membro de restaurante
 *
 * Este use case é responsável por:
 * 1. Verificar existência do membro
 * 2. Atualizar role via Clerk SDK (se fornecido)
 * 3. Atualizar campos no banco de dados (permissions, isActive)
 * 4. Retornar membro atualizado (webhook irá sincronizar role assincronamente)
 *
 * Nota: Validações de formato são feitas no DTO quando chamado via controller.
 * Este use case valida apenas regras de negócio (role hierarchy).
 *
 * @param memberId ID interno do membro
 * @param input Dados para atualização (campos Clerk e/ou app)
 * @returns Promise<RestaurantMember> Membro atualizado
 * @throws Error se membro não existir ou role inválido
 */
export const updateMemberUseCase = async (
	memberId: string,
	input: UpdateRestaurantMemberInput,
): Promise<RestaurantMember> => {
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
		}

		// Buscar restaurante para obter clerkOrgId
		const restaurant = await RestaurantRepository.findById(member.restaurantId);
		if (!restaurant) {
			throw new Error("Restaurant not found");
		}

		// Atualizar role via Clerk SDK se fornecido
		if (input.clerkFields?.role) {
			try {
				await clerkClient.organizations.updateOrganizationMembership({
					organizationId: restaurant.clerkOrgId,
					userId: member.userId,
					role: input.clerkFields.role,
				});
			} catch (err) {
				const message = err instanceof Error ? err.message : String(err);
				throw new Error(`Failed to update role via Clerk: ${message}`);
			}
		}

		// Preparar dados para atualização no DB (apenas campos do app)
		const updateData: Partial<RestaurantMember> = {};

		// Adicionar campos do app
		if (input.appFields) {
			if (input.appFields.permissions !== undefined) {
				updateData.permissions = input.appFields.permissions;
			}
			if (input.appFields.isActive !== undefined) {
				updateData.isActive = input.appFields.isActive;
			}
		}

		// Atualizar no banco de dados (webhook irá atualizar role assincronamente)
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
