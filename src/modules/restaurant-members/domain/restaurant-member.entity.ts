import { type Static, t } from "elysia";
import { restaurantMembers } from '../../../db/schemas/restaurantMembers';

/**
 * Entidade RestaurantMember seguindo Domain-Driven Design
 * Representa a relação de membership entre usuário e restaurante
 *
 * Campos gerenciados pelo Clerk (via OrganizationMembership):
 * - role: Role do membro na organização (admin ou member - plano gratuito do Clerk)
 * - clerkMembershipId: ID do membership no Clerk
 *
 * Campos gerenciados pela Aplicação:
 * - permissions: Permissões granulares por entidade e operação (JSONB)
 * - isActive: Flag de ativação (para controle de acesso)
 *
 * Nota: Clerk não expõe API direta para criar/deletar memberships.
 * Memberships são criados via:
 * - Aceitação de convites (createOrganizationInvitation)
 * - Dashboard do Clerk
 */
export const RestaurantMemberEntity = t.Object({
	id: t.String({ format: "uuid" }),
	restaurantId: t.String({ format: "uuid" }),
	userId: t.String({ format: "uuid" }),
	clerkMembershipId: t.Nullable(t.String()),

	// Campo sincronizado com Clerk (via OrganizationMembership)
	// Apenas 'admin' e 'member' disponíveis no plano gratuito
	role: t.Union([t.Literal("admin"), t.Literal("member")]),

	// Campos exclusivos da aplicação
	// Permissões granulares: { [entidade]: { [operação]: boolean } }
	permissions: t.Nullable(
		t.Object({
			restaurants: t.Optional(
				t.Object({
					update: t.Boolean(),
					delete: t.Boolean(),
				}),
			),
			menuCategories: t.Optional(
				t.Object({
					create: t.Boolean(),
					update: t.Boolean(),
					delete: t.Boolean(),
				}),
			),
			menuItems: t.Optional(
				t.Object({
					create: t.Boolean(),
					update: t.Boolean(),
					delete: t.Boolean(),
				}),
			),
			orders: t.Optional(
				t.Object({
					create: t.Boolean(),
					update: t.Boolean(),
					delete: t.Boolean(),
				}),
			),
			tables: t.Optional(
				t.Object({
					create: t.Boolean(),
					update: t.Boolean(),
					delete: t.Boolean(),
				}),
			),
			qrCodes: t.Optional(
				t.Object({
					create: t.Boolean(),
					update: t.Boolean(),
					delete: t.Boolean(),
				}),
			),
			reservations: t.Optional(
				t.Object({
					create: t.Boolean(),
					update: t.Boolean(),
					delete: t.Boolean(),
				}),
			),
			restaurantMembers: t.Optional(
				t.Object({
					create: t.Boolean(),
					update: t.Boolean(),
					delete: t.Boolean(),
				}),
			),
			auditLogs: t.Optional(
				t.Object({
					read: t.Boolean(),
				}),
			),
		}),
	),
	isActive: t.Boolean({ default: true }),

	createdAt: t.Date(),
	updatedAt: t.Nullable(t.Date()),
});

export type RestaurantMember = Static<typeof RestaurantMemberEntity>;

/**
 * Tipos de roles disponíveis no plano gratuito do Clerk
 */
export type RestaurantRole = "admin" | "member";

/**
 * Permissões padrão para novos membros
 */
export const DEFAULT_MEMBER_PERMISSIONS = {
	restaurants: { update: false, delete: false },
	menuCategories: { create: false, update: false, delete: false },
	menuItems: { create: false, update: false, delete: false },
	orders: { create: true, update: true, delete: false },
	tables: { create: false, update: false, delete: false },
	qrCodes: { create: false, update: false, delete: false },
	reservations: { create: true, update: true, delete: false },
	restaurantMembers: { create: false, update: false, delete: false },
	auditLogs: { read: false },
} as const;

/**
 * Permissões padrão para admins (acesso total)
 */
export const DEFAULT_ADMIN_PERMISSIONS = {
	restaurants: { update: true, delete: true },
	menuCategories: { create: true, update: true, delete: true },
	menuItems: { create: true, update: true, delete: true },
	orders: { create: true, update: true, delete: true },
	tables: { create: true, update: true, delete: true },
	qrCodes: { create: true, update: true, delete: true },
	reservations: { create: true, update: true, delete: true },
	restaurantMembers: { create: true, update: true, delete: true },
	auditLogs: { read: true },
} as const;

/**
 * Tipo para operações disponíveis
 */
export type Operation = "create" | "update" | "delete" | "read";

/**
 * Verifica se o usuário é admin
 */
export const isAdmin = (role: RestaurantRole): boolean => {
	return role === "admin";
};

/**
 * Verifica se o usuário tem permissão para uma operação específica
 */
export const hasPermission = (
	permissions: RestaurantMember["permissions"],
	entity: keyof NonNullable<RestaurantMember["permissions"]>,
	operation: Operation,
): boolean => {
	if (!permissions || !permissions[entity]) return false;
	const entityPerms = permissions[entity] as Record<string, boolean>;
	return entityPerms?.[operation] ?? false;
};
