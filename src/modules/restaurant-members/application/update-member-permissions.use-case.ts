import type { RestaurantMember } from "../domain/restaurant-member.entity";
import { RestaurantMemberRepository } from "../infra/restaurant-member.repository";

/**
 * Use case para atualizar permissões de um membro
 *
 * Este use case é responsável por:
 * 1. Verificar existência do membro
 * 2. Atualizar as permissões granulares (JSONB)
 * 3. Retornar membro atualizado
 *
 * Nota: Este use case NÃO valida se o usuário executante tem permissão.
 * A validação de permissão deve ser feita no controller usando requirePermission.
 *
 * @param memberId ID interno do membro
 * @param permissions Novas permissões granulares
 * @returns Promise<RestaurantMember> Membro atualizado
 * @throws Error se membro não existir
 */
export const updateMemberPermissionsUseCase = async (
	memberId: string,
	permissions: RestaurantMember["permissions"],
): Promise<RestaurantMember> => {
	try {
		const member = await RestaurantMemberRepository.findById(memberId);
		if (!member) {
			throw new Error("Member not found");
		}

		// Atualizar apenas as permissões
		const updatedMember = await RestaurantMemberRepository.update(memberId, {
			permissions,
		});

		return updatedMember;
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		throw new Error(`Failed to update member permissions: ${message}`);
	}
};
