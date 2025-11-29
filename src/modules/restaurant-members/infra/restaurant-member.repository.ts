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

	async create(
		data: Omit<RestaurantMember, "id" | "createdAt" | "updatedAt">,
	): Promise<RestaurantMember> {
		// Cria membership diretamente no DB
		// Nota: Clerk SDK não tem método direto para adicionar membro a org
		// Isso normalmente é feito via dashboard ou invitation flow
		try {
			const [created] = await db
				.insert(restaurantMembers)
				.values({
					restaurantId: data.restaurantId,
					userId: data.userId,
					clerkMembershipId: data.clerkMembershipId || "",
					role: data.role,
					permissions: data.permissions,
					isActive: data.isActive,
				})
				.returning();

			if (!created) {
				throw new Error("Failed to create member");
			}

			return created as RestaurantMember;
		} catch (err) {
			const message = err instanceof Error ? err.message : String(err);
			throw new Error(`Failed to create member: ${message}`);
		}
	}

	async update(
		id: string,
		data: Partial<RestaurantMember>,
	): Promise<RestaurantMember> {
		// Atualiza campos diretamente no DB
		// Role é gerenciado pelo Clerk mas não há API direta para update
		// Use case é responsável por validar e emitir warnings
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
	async delete(id: string): Promise<boolean> {
		// Soft delete - Clerk SDK não expõe delete de membership diretamente
		try {
			const [deleted] = await db
				.update(restaurantMembers)
				.set({ isActive: false, updatedAt: new Date() })
				.where(eq(restaurantMembers.id, id))
				.returning();

			return !!deleted;
		} catch (err) {
			const message = err instanceof Error ? err.message : String(err);
			throw new Error(`Failed to delete member: ${message}`);
		}
	}

	async deleteByClerkMembershipId(clerkMembershipId: string): Promise<boolean> {
		try {
			const [deleted] = await db
				.update(restaurantMembers)
				.set({ isActive: false, updatedAt: new Date() })
				.where(eq(restaurantMembers.clerkMembershipId, clerkMembershipId))
				.returning();

			return !!deleted;
		} catch (err) {
			const message = err instanceof Error ? err.message : String(err);
			throw new Error(`Failed to delete member: ${message}`);
		}
	}
}

export const RestaurantMemberRepository = new RestaurantMemberRepositoryImpl();
