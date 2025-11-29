import { type Static, t } from "elysia";

/**
 * Entidade RestaurantMember seguindo Domain-Driven Design
 * Representa a relação de membership entre usuário e restaurante
 *
 * Campos gerenciados pelo Clerk (via OrganizationMembership):
 * - role: Role do membro na organização (owner, admin, manager, staff, member)
 * - clerkMembershipId: ID do membership no Clerk
 *
 * Campos gerenciados pela Aplicação:
 * - permissions: Permissões específicas customizadas (JSONB)
 * - isActive: Flag de ativação (soft delete)
 *
 * Nota: Clerk não expõe API direta para criar/deletar memberships.
 * Memberships são criados via:
 * - Aceitação de convites (createOrganizationInvitation)
 * - Dashboard do Clerk
 * Updates de role também devem ser feitos via Clerk Dashboard ou recriando membership
 */
export const RestaurantMemberEntity = t.Object({
	id: t.String({ format: "uuid" }),
	restaurantId: t.String({ format: "uuid" }),
	userId: t.String({ format: "uuid" }),
	clerkMembershipId: t.Nullable(t.String()),

	// Campo sincronizado com Clerk (via OrganizationMembership)
	role: t.String(), // owner, admin, manager, staff, member

	// Campos exclusivos da aplicação
	permissions: t.Nullable(t.Record(t.String(), t.Unknown())),
	isActive: t.Boolean({ default: true }),

	createdAt: t.String({ format: "date-time" }),
	updatedAt: t.Nullable(t.String({ format: "date-time" })),
});

export type RestaurantMember = Static<typeof RestaurantMemberEntity>;

/**
 * Tipos de roles disponíveis
 */
export type RestaurantRole = "owner" | "admin" | "manager" | "staff" | "member";

/**
 * Hierarquia de roles (ordem de maior para menor poder)
 */
export const ROLE_HIERARCHY: RestaurantRole[] = [
	"owner",
	"admin",
	"manager",
	"staff",
	"member",
];

/**
 * Verifica se um role tem mais ou igual poder que outro
 */
export const hasRoleOrHigher = (
	userRole: string,
	requiredRole: RestaurantRole,
): boolean => {
	const userIndex = ROLE_HIERARCHY.indexOf(userRole as RestaurantRole);
	const requiredIndex = ROLE_HIERARCHY.indexOf(requiredRole);

	// Se não encontrar o role, nega acesso
	if (userIndex === -1) return false;

	// Menor índice = maior poder
	return userIndex <= requiredIndex;
};
