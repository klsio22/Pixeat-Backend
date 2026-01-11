import type { SessionAuthObject } from "elysia-clerk";
import { logAuditEvent } from "@/modules/shared/infra/audit-logger";
import { NotFoundError } from "@/modules/shared/infra/errors";
import { requirePermission } from "@/modules/shared/infra/permissions";
import type { RestaurantMember } from "../domain/restaurant-member.entity";
import { RestaurantMemberRepository } from "../infra/restaurant-member.repository";

/**
 * Use case para atualizar permissões de um membro
 *
 * Este use case é responsável por:
 * 1. Validar permissões (admin ou member com restaurants.update)
 * 2. Verificar existência do membro no restaurante específico
 * 3. Atualizar as permissões granulares (JSONB)
 * 4. Retornar membro atualizado
 *
 * @param memberId ID interno do membro
 * @param restaurantId ID do restaurante para validação
 * @param permissions Novas permissões granulares
 * @param authContext Contexto de autenticação do usuário
 * @returns Promise<RestaurantMember> Membro atualizado
 * @throws NotFoundError se membro não existir ou não pertencer ao restaurante
 * @throws PermissionError se usuário não tiver permissão
 */
export const updateMemberPermissionsUseCase = async (
	memberId: string,
	restaurantId: string,
	permissions: RestaurantMember["permissions"],
	authContext: SessionAuthObject,
): Promise<RestaurantMember> => {
	// Validar permissões usando helper centralizado
	await requirePermission(authContext, restaurantId, "restaurants", "update");

	// Validar que o membro existe e pertence ao restaurante
	const member = await RestaurantMemberRepository.findByIdAndRestaurantId(
		memberId,
		restaurantId,
	);

	if (!member) {
		throw new NotFoundError("Member");
	}

	// Capturar permissões anteriores para auditoria
	const beforePermissions = member.permissions;

	// Atualizar apenas as permissões
	const updatedMember = await RestaurantMemberRepository.update(memberId, {
		permissions,
	});

	// Registrar auditoria de mudança de permissões
	await logAuditEvent({
		restaurantId: restaurantId,
		userId: authContext.userId,
		action: "update",
		entityType: "restaurant_members",
		entityId: memberId,
		changes: {
			before: { permissions: beforePermissions },
			after: { permissions },
		},
		metadata: {
			memberUserId: member.userId,
			memberRole: member.role,
		},
	});

	return updatedMember;
};
