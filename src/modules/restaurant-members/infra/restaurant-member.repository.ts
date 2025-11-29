import { and, eq } from "drizzle-orm";
import { db } from "@/db/connection";
import { restaurantMembers } from "@/db/schemas/restaurantMembers";
import { restaurants } from "@/db/schemas/restaurants";
import { clerkClient } from "@/modules/shared/infra/clerkClient";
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
		// Atualiza apenas campos da aplicação diretamente no DB
		// Campos do Clerk (role) devem ser atualizados via use case que chama Clerk SDK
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
		// Busca member pelo ID para obter clerkOrgId e userId
		const member = await this.findById(id);
		if (!member || !member.clerkMembershipId) return false;

		// Busca restaurante para obter clerkOrgId via JOIN
		const result = await db
			.select({ clerkOrgId: restaurants.clerkOrgId })
			.from(restaurantMembers)
			.innerJoin(
				restaurants,
				eq(restaurantMembers.restaurantId, restaurants.id),
			)
			.where(eq(restaurantMembers.id, id))
			.limit(1);

		if (!result[0]) return false;

		// Deleta via Clerk SDK - o webhook soft deletará no DB assincronamente
		try {
			await clerkClient.organizations.deleteOrganizationMembership({
				organizationId: result[0].clerkOrgId,
				userId: member.userId,
			});
			return true;
		} catch (err) {
			const message = err instanceof Error ? err.message : String(err);
			throw new Error(`Failed to delete member via Clerk: ${message}`);
		}
	}
	async deleteByClerkMembershipId(clerkMembershipId: string): Promise<boolean> {
		// Busca member com JOIN para obter organizationId e userId
		const result = await db
			.select({
				userId: restaurantMembers.userId,
				clerkOrgId: restaurants.clerkOrgId,
			})
			.from(restaurantMembers)
			.innerJoin(
				restaurants,
				eq(restaurantMembers.restaurantId, restaurants.id),
			)
			.where(eq(restaurantMembers.clerkMembershipId, clerkMembershipId))
			.limit(1);

		if (!result[0]) return false;

		// Deleta via Clerk SDK - o webhook soft deletará no DB assincronamente
		try {
			await clerkClient.organizations.deleteOrganizationMembership({
				organizationId: result[0].clerkOrgId,
				userId: result[0].userId,
			});
			return true;
		} catch (err) {
			const message = err instanceof Error ? err.message : String(err);
			throw new Error(`Failed to delete member via Clerk: ${message}`);
		}
	}
}

export const RestaurantMemberRepository = new RestaurantMemberRepositoryImpl();
