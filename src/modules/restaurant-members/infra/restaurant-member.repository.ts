import { and, eq } from "drizzle-orm";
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
	): Promise<RestaurantMember[]> {
		const members = await db
			.select()
			.from(restaurantMembers)
			.where(
				and(
					eq(restaurantMembers.restaurantId, restaurantId),
					eq(restaurantMembers.isActive, true),
				),
			)
			.limit(limit)
			.offset(offset);

		return members as RestaurantMember[];
	}

	async countByRestaurantId(restaurantId: string): Promise<number> {
		const result = await db
			.select()
			.from(restaurantMembers)
			.where(
				and(
					eq(restaurantMembers.restaurantId, restaurantId),
					eq(restaurantMembers.isActive, true),
				),
			);

		return result.length;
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
