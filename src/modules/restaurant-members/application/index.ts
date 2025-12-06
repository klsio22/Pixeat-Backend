/**
 * Exports para RestaurantMembers Use Cases
 *
 * Use cases organizados por responsabilidade:
 * - Read: Operações de leitura permitidas no backend
 * - Update: Operações de atualização permitidas no backend
 * - Permissions: Operações de gerenciamento de permissões
 * - Authorization: Verificações de acesso e permissões
 * - Clerk Sync: Operações usadas APENAS para testes (produção usa webhooks)
 */

export type {
	PermissionEntity,
	PermissionOperation,
} from "./check-member-permission.use-case";
export { checkMemberPermissionUseCase } from "./check-member-permission.use-case";
// ========== CLERK SYNC (Apenas Testes) ==========
export { createMemberFromClerkUseCase } from "./create-member-from-clerk.use-case";
// ========== DELETE OPERATIONS (Produção) ==========
export { deleteMemberUseCase } from "./delete-member.use-case";
export { deleteMemberFromClerkUseCase } from "./delete-member-from-clerk.use-case";
// ========== PERMISSIONS OPERATIONS (Produção) ==========
export { getMemberPermissionsUseCase } from "./get-member-permissions.use-case";
export { getMemberRoleUseCase } from "./get-member-role.use-case";
// ========== READ OPERATIONS (Produção) ==========
export { getUserMembershipsUseCase } from "./get-user-memberships.use-case";
export type {
	InviteMemberInput,
	InviteMemberOutput,
} from "./invite-member.use-case";
// ========== INVITATION OPERATIONS (Produção) ==========
export { inviteMemberUseCase } from "./invite-member.use-case";
export {
	listRestaurantMembersByRoleUseCase,
	listRestaurantMembersUseCase,
} from "./list-restaurant-members.use-case";
// ========== DTOs ==========
export * from "./restaurant-member.dto";
// ========== UPDATE OPERATIONS (Produção) ==========
export { updateMemberUseCase } from "./update-member.use-case";
export { updateMemberPermissionsUseCase } from "./update-member-permissions.use-case";
