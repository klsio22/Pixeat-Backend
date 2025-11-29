/**
 * Exports para RestaurantMembers Use Cases
 *
 * Use cases organizados por responsabilidade:
 * - Read: Operações de leitura permitidas no backend
 * - Update: Operações de atualização permitidas no backend
 * - Authorization: Verificações de acesso e permissões
 * - Clerk Sync: Operações usadas APENAS para testes (produção usa webhooks)
 */

export type { RestaurantAccessResult } from "./check-restaurant-access.use-case";
// ========== AUTHORIZATION (Produção) ==========
export {
	checkRestaurantAccessUseCase,
	checkRestaurantAccessWithRoleUseCase,
} from "./check-restaurant-access.use-case";
// ========== CLERK SYNC (Apenas Testes) ==========
export { createMemberFromClerkUseCase } from "./create-member-from-clerk.use-case";
export { deleteMemberFromClerkUseCase } from "./delete-member-from-clerk.use-case";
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
export type { UpdateRestaurantMemberInput } from "./restaurant-member.dto";
// ========== DTOs ==========
export * from "./restaurant-member.dto";
// ========== UPDATE OPERATIONS (Produção) ==========
export { updateMemberUseCase } from "./update-member.use-case";
