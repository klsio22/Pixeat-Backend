import { type Static, t } from "elysia";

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
	id: t.String({
		format: "uuid",
		description: "Unique member ID in the system",
	}),
	restaurantId: t.String({
		format: "uuid",
		description: "Restaurant ID this member belongs to",
	}),
	userId: t.String({
		format: "uuid",
		description: "User ID of the member",
	}),
	clerkMembershipId: t.Nullable(
		t.String({
			description: "Membership ID in Clerk",
		}),
	),

	// Campo sincronizado com Clerk (via OrganizationMembership)
	// Apenas 'admin' e 'member' disponíveis no plano gratuito
	role: t.Union([t.Literal("admin"), t.Literal("member")], {
		description: "Member role: admin (full access) or member (granular permissions)",
	}),

	// Campos exclusivos da aplicação
	// Permissões granulares: { [entidade]: { [operação]: boolean } }
	permissions: t.Nullable(
		t.Object(
			{
				restaurants: t.Optional(
					t.Object(
						{
							update: t.Boolean({
								description: "Permission to update restaurant",
							}),
							delete: t.Boolean({
								description: "Permission to delete restaurant",
							}),
						},
						{
							description: "Permissions to manage restaurant",
						},
					),
				),
				menuCategories: t.Optional(
					t.Object(
						{
							create: t.Boolean({
								description: "Permission to create categories",
							}),
							update: t.Boolean({
								description: "Permission to update categories",
							}),
							delete: t.Boolean({
								description: "Permission to delete categories",
							}),
						},
						{
							description: "Permissions to manage menu categories",
						},
					),
				),
				menuItems: t.Optional(
					t.Object(
						{
							create: t.Boolean({
								description: "Permission to create menu items",
							}),
							update: t.Boolean({
								description: "Permission to update menu items",
							}),
							delete: t.Boolean({
								description: "Permission to delete menu items",
							}),
						},
						{
							description: "Permissions to manage menu items",
						},
					),
				),
				orders: t.Optional(
					t.Object(
						{
							create: t.Boolean({
								description: "Permission to create orders",
							}),
							update: t.Boolean({
								description: "Permission to update orders",
							}),
							delete: t.Boolean({
								description: "Permission to delete orders",
							}),
						},
						{
							description: "Permissions to manage orders",
						},
					),
				),
				tables: t.Optional(
					t.Object(
						{
							create: t.Boolean({
								description: "Permission to create tables",
							}),
							update: t.Boolean({
								description: "Permission to update tables",
							}),
							delete: t.Boolean({
								description: "Permission to delete tables",
							}),
						},
						{
							description: "Permissions to manage tables",
						},
					),
				),
				qrCodes: t.Optional(
					t.Object(
						{
							create: t.Boolean({
								description: "Permission to create QR codes",
							}),
							update: t.Boolean({
								description: "Permission to update QR codes",
							}),
							delete: t.Boolean({
								description: "Permission to delete QR codes",
							}),
						},
						{
							description: "Permissions to manage QR codes",
						},
					),
				),
				reservations: t.Optional(
					t.Object(
						{
							create: t.Boolean({
								description: "Permission to create reservations",
							}),
							update: t.Boolean({
								description: "Permission to update reservations",
							}),
							delete: t.Boolean({
								description: "Permission to delete reservations",
							}),
						},
						{
							description: "Permissions to manage reservations",
						},
					),
				),
				restaurantMembers: t.Optional(
					t.Object(
						{
							create: t.Boolean({
								description: "Permission to invite members",
							}),
							update: t.Boolean({
								description: "Permission to update member permissions",
							}),
							delete: t.Boolean({
								description: "Permission to remove members",
							}),
						},
						{
							description: "Permissions to manage restaurant members",
						},
					),
				),
				auditLogs: t.Optional(
					t.Object(
						{
							read: t.Boolean({
								description: "Permission to view audit logs",
							}),
						},
						{
							description: "Permissions to access audit logs",
						},
					),
				),
			},
			{
				description: "Granular permissions by entity and operation (only for role=member)",
			},
		),
	),
	isActive: t.Boolean({
		default: true,
		description: "Flag indicating if member is active in restaurant",
	}),

	createdAt: t.Date({
		description: "Record creation timestamp",
	}),
	updatedAt: t.Nullable(
		t.Date({
			description: "Last update timestamp",
		}),
	),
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
