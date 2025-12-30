import { and, count, eq, sql } from "drizzle-orm";
import { db } from "@/db/connection";
import { restaurantMembers } from "@/db/schemas/restaurantMembers";
import type { RestaurantMember } from "../domain/restaurant-member.entity";
import type { IRestaurantMemberRepository } from "../domain/restaurant-member.repository";

/**
 * Implementação do repositório de RestaurantMembers usando Drizzle ORM
 */
class RestaurantMemberRepositoryImpl implements IRestaurantMemberRepository {
	async findById(id: string): Promise<RestaurantMember | null> {
		const result = await db
			.select()
			.from(restaurantMembers)
			.where(eq(restaurantMembers.id, id))
			.limit(1);

		return (result[0] as RestaurantMember) || null;
	}

	async findByRestaurantAndUser(
		restaurantId: string,
		userId: string,
	): Promise<RestaurantMember | null> {
		const result = await db
			.select()
			.from(restaurantMembers)
			.where(
				and(
					eq(restaurantMembers.restaurantId, restaurantId),
					eq(restaurantMembers.userId, userId),
				),
			)
			.limit(1);

		return (result[0] as RestaurantMember) || null;
	}

	async findByIdAndRestaurantId(
		id: string,
		restaurantId: string,
	): Promise<RestaurantMember | null> {
		const result = await db
			.select()
			.from(restaurantMembers)
			.where(
				and(
					eq(restaurantMembers.id, id),
					eq(restaurantMembers.restaurantId, restaurantId),
					eq(restaurantMembers.isActive, true),
				),
			)
			.limit(1);

		return (result[0] as RestaurantMember) || null;
	}

	async findByUserId(userId: string): Promise<RestaurantMember[]> {
		const members = await db
			.select()
			.from(restaurantMembers)
			.where(
				and(
					eq(restaurantMembers.userId, userId),
					eq(restaurantMembers.isActive, true),
				),
			);

		return members as RestaurantMember[];
	}

	async findByRestaurantId(restaurantId: string): Promise<RestaurantMember[]> {
		const members = await db
			.select()
			.from(restaurantMembers)
			.where(
				and(
					eq(restaurantMembers.restaurantId, restaurantId),
					eq(restaurantMembers.isActive, true),
				),
			);

		return members as RestaurantMember[];
	}

	async findByRestaurantIdPaginated(
		restaurantId: string,
		limit: number,
		offset: number,
		filters?: {
			name?: string;
			role?: string;
			isActive?: boolean;
		},
	): Promise<RestaurantMember[]> {
		const conditions = [
			eq(restaurantMembers.restaurantId, restaurantId),
			filters?.isActive !== undefined
				? eq(restaurantMembers.isActive, filters.isActive)
				: eq(restaurantMembers.isActive, true),
		];

		// Filtro por role
		if (filters?.role) {
			conditions.push(eq(restaurantMembers.role, filters.role));
		}

		// Se houver filtro por nome, fazer JOIN com users
		if (filters?.name) {
			const { users } = await import("@/db/schemas/users");
			const membersWithUsers = await db
				.select({
					id: restaurantMembers.id,
					restaurantId: restaurantMembers.restaurantId,
					userId: restaurantMembers.userId,
					role: restaurantMembers.role,
					permissions: restaurantMembers.permissions,
					isActive: restaurantMembers.isActive,
					createdAt: restaurantMembers.createdAt,
					updatedAt: restaurantMembers.updatedAt,
					clerkMembershipId: restaurantMembers.clerkMembershipId,
				})
				.from(restaurantMembers)
				.innerJoin(users, eq(restaurantMembers.userId, users.id))
				.where(
					and(
						...conditions,
						sql`LOWER(CONCAT(${users.firstName}, ' ', ${users.lastName})) LIKE LOWER(${"%" + filters.name + "%"})`,
					),
				)
				.limit(limit)
				.offset(offset);

			return membersWithUsers as RestaurantMember[];
		}

		// Sem filtro de nome, consulta simples
		const members = await db
			.select()
			.from(restaurantMembers)
			.where(and(...conditions))
			.limit(limit)
			.offset(offset);

		return members as RestaurantMember[];
	}

	async countByRestaurantId(
		restaurantId: string,
		filters?: {
			name?: string;
			role?: string;
			isActive?: boolean;
		},
	): Promise<number> {
		const conditions = [
			eq(restaurantMembers.restaurantId, restaurantId),
			filters?.isActive !== undefined
				? eq(restaurantMembers.isActive, filters.isActive)
				: eq(restaurantMembers.isActive, true),
		];

		// Filtro por role
		if (filters?.role) {
			conditions.push(eq(restaurantMembers.role, filters.role));
		}

		// Se houver filtro por nome, fazer JOIN com users
		if (filters?.name) {
			const { users } = await import("@/db/schemas/users");
			const result = await db
				.select({ count: count() })
				.from(restaurantMembers)
				.innerJoin(users, eq(restaurantMembers.userId, users.id))
				.where(
					and(
						...conditions,
						sql`LOWER(CONCAT(${users.firstName}, ' ', ${users.lastName})) LIKE LOWER(${"%" + filters.name + "%"})`,
					),
				);

			return result[0]?.count ?? 0;
		}

		// Sem filtro de nome, contagem simples
		const result = await db
			.select({ count: count() })
			.from(restaurantMembers)
			.where(and(...conditions));

		return result[0]?.count ?? 0;
	}

	async findByRestaurantIdAndRole(
		restaurantId: string,
		role: string,
	): Promise<RestaurantMember[]> {
		const members = await db
			.select()
			.from(restaurantMembers)
			.where(
				and(
					eq(restaurantMembers.restaurantId, restaurantId),
					eq(restaurantMembers.role, role),
					eq(restaurantMembers.isActive, true),
				),
			);

		return members as RestaurantMember[];
	}

	async isUserMember(restaurantId: string, userId: string): Promise<boolean> {
		const result = await db
			.select()
			.from(restaurantMembers)
			.where(
				and(
					eq(restaurantMembers.restaurantId, restaurantId),
					eq(restaurantMembers.userId, userId),
					eq(restaurantMembers.isActive, true),
				),
			)
			.limit(1);

		return !!result[0];
	}

	async getUserRole(
		restaurantId: string,
		userId: string,
	): Promise<string | null> {
		const result = await db
			.select({ role: restaurantMembers.role })
			.from(restaurantMembers)
			.where(
				and(
					eq(restaurantMembers.restaurantId, restaurantId),
					eq(restaurantMembers.userId, userId),
					eq(restaurantMembers.isActive, true),
				),
			)
			.limit(1);

		return result[0]?.role || null;
	}

	async update(
		id: string,
		data: Partial<RestaurantMember>,
	): Promise<RestaurantMember> {
		// Atualiza campos diretamente no DB
		// Este método é usado pelos use cases e webhooks
		// Drizzle faz o mapeamento automático de camelCase -> snake_case

		// Filter out null/undefined values and build update object
		const updateData: Record<string, unknown> = {};
		for (const [key, value] of Object.entries(data)) {
			if (value !== null && value !== undefined) {
				updateData[key] = value;
			}
		}

		const result = await db
			.update(restaurantMembers)
			.set({
				...updateData,
				updatedAt: new Date(),
			} as typeof restaurantMembers.$inferInsert)
			.where(eq(restaurantMembers.id, id))
			.returning();

		if (!result || !result[0]) {
			throw new Error("Member not found");
		}

		return result[0] as RestaurantMember;
	}
}

export const RestaurantMemberRepository = new RestaurantMemberRepositoryImpl();
