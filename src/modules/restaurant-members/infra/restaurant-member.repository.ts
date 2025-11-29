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

		return result[0] ? this.mapToEntity(result[0]) : null;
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

		return result[0] ? this.mapToEntity(result[0]) : null;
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

		return members.map((m) => this.mapToEntity(m));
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

		return members.map((m) => this.mapToEntity(m));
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

		return members.map((m) => this.mapToEntity(m));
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

			return this.mapToEntity(created);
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
		const dbPayload: Record<string, unknown> = {};

		for (const [key, value] of Object.entries(data)) {
			// Converte camelCase para snake_case
			const snakeKey = key.replace(
				/[A-Z]/g,
				(letter) => `_${letter.toLowerCase()}`,
			);
			dbPayload[snakeKey] = value;
		}

		dbPayload.updated_at = new Date().toISOString();

		const result = await db
			.update(restaurantMembers)
			.set(dbPayload)
			.where(eq(restaurantMembers.id, id))
			.returning();

		if (!result || !result[0]) {
			throw new Error("Member not found");
		}

		return this.mapToEntity(result[0]);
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

	/**
	 * Converte o registro do banco para a entidade do domínio
	 */
	private mapToEntity(
		record: typeof restaurantMembers.$inferSelect,
	): RestaurantMember {
		return {
			id: record.id,
			restaurantId: record.restaurantId,
			userId: record.userId,
			clerkMembershipId: record.clerkMembershipId,
			role: record.role,
			permissions: record.permissions as Record<string, unknown> | null,
			isActive: record.isActive || false,
			createdAt: record.createdAt.toISOString(),
			updatedAt: record.updatedAt?.toISOString() || null,
		};
	}
}

export const RestaurantMemberRepository = new RestaurantMemberRepositoryImpl();
