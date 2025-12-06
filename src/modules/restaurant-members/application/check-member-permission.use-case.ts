import { RestaurantMemberRepository } from "../infra/restaurant-member.repository";

/**
 * Tipo representando as entidades disponíveis no sistema
 */
export type PermissionEntity =
	| "restaurants"
	| "menuCategories"
	| "menuItems"
	| "orders"
	| "tables"
	| "qrCodes"
	| "reservations";

/**
 * Tipo representando as operações disponíveis
 */
export type PermissionOperation = "create" | "update" | "delete";

/**
 * Use case para verificar se um membro tem permissão específica
 *
 * Este use case é responsável por:
 * 1. Buscar o membro no banco de dados
 * 2. Verificar se o membro é admin (admin sempre tem todas permissões)
 * 3. Verificar a permissão específica no JSONB
 *
 * @param restaurantId ID do restaurante
 * @param userId ID do usuário
 * @param entity Entidade a ser verificada (ex: 'menuItems')
 * @param operation Operação a ser verificada (ex: 'create')
 * @returns Promise<boolean> True se tem permissão, false caso contrário
 */
export const checkMemberPermissionUseCase = async (
	restaurantId: string,
	userId: string,
	entity: PermissionEntity,
	operation: PermissionOperation,
): Promise<boolean> => {
	try {
		const member = await RestaurantMemberRepository.findByRestaurantAndUser(
			restaurantId,
			userId,
		);

		if (!member) {
			return false;
		}

		// Admin sempre tem todas as permissões
		if (member.role === "admin") {
			return true;
		}

		// Verificar permissão específica no JSONB
		if (!member.permissions) {
			return false;
		}

		const entityPermissions = member.permissions[entity];
		if (!entityPermissions) {
			return false;
		}

		return (
			entityPermissions[operation as keyof typeof entityPermissions] === true
		);
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		console.error(`Failed to check member permission: ${message}`);
		return false;
	}
};
