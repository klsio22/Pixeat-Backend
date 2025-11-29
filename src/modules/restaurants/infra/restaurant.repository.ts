import { eq } from "drizzle-orm";
import { db } from "@/db/connection";
import { restaurants } from "@/db/schemas/restaurants";
import { clerkClient } from "@/modules/shared/infra/clerkClient";
import type { Restaurant } from "../domain/restaurant.entity";
import type { IRestaurantRepository } from "../domain/restaurant.repository";

/**
 * Implementação do repositório de Restaurants usando Drizzle ORM
 */
class RestaurantRepositoryImpl implements IRestaurantRepository {
	async findById(id: string): Promise<Restaurant | null> {
		const result = await db
			.select()
			.from(restaurants)
			.where(eq(restaurants.id, id))
			.limit(1);

		return (result[0] as Restaurant) || null;
	}

	async findByClerkOrgId(clerkOrgId: string): Promise<Restaurant | null> {
		const result = await db
			.select()
			.from(restaurants)
			.where(eq(restaurants.clerkOrgId, clerkOrgId))
			.limit(1);

		return (result[0] as Restaurant) || null;
	}

	async findBySlug(slug: string): Promise<Restaurant | null> {
		const result = await db
			.select()
			.from(restaurants)
			.where(eq(restaurants.slug, slug))
			.limit(1);

		return (result[0] as Restaurant) || null;
	}

	async findByOwnerId(ownerId: string): Promise<Restaurant[]> {
		const results = await db
			.select()
			.from(restaurants)
			.where(eq(restaurants.ownerId, ownerId));

		return results as Restaurant[];
	}

	async findAll(limit = 50, offset = 0): Promise<Restaurant[]> {
		const results = await db
			.select()
			.from(restaurants)
			.limit(limit)
			.offset(offset);

		return results as Restaurant[];
	}

	async create(
		data: Omit<Restaurant, "id" | "createdAt" | "updatedAt">,
	): Promise<Restaurant> {
		// Cria organização via Clerk SDK - o webhook sincronizará no DB assincronamente
		try {
			const clerkOrg = await clerkClient.organizations.createOrganization({
				name: data.name,
				slug: data.slug || undefined,
				createdBy: data.ownerId,
			});

			// Retorna um Restaurant parcial com os dados do Clerk
			// O webhook irá inserir/atualizar o registro completo no DB
			return {
				id: clerkOrg.id, // temporariamente usando clerkOrgId como id
				clerkOrgId: clerkOrg.id,
				ownerId: data.ownerId,
				name: clerkOrg.name,
				slug: clerkOrg.slug,
				email: data.email,
				phone: data.phone,
				address: data.address,
				subscriptionStatus: data.subscriptionStatus,
				subscriptionPlan: data.subscriptionPlan,
				subscriptionEndsAt: data.subscriptionEndsAt,
				trialEndsAt: data.trialEndsAt,
				settings: data.settings,
				metadata: data.metadata,
				isActive: true,
				avatarUrl: clerkOrg.imageUrl,
				createdAt: new Date(clerkOrg.createdAt),
				updatedAt: new Date(clerkOrg.updatedAt),
			} as Restaurant;
		} catch (err) {
			const message = err instanceof Error ? err.message : String(err);
			throw new Error(`Failed to create restaurant via Clerk: ${message}`);
		}
	}

	async update(id: string, data: Partial<Restaurant>): Promise<Restaurant> {
		// Atualiza apenas campos da aplicação diretamente no DB
		// Campos do Clerk (name, slug) devem ser atualizados via use case que chama Clerk SDK
		// Drizzle faz o mapeamento automático de camelCase -> snake_case
		const result = await db
			.update(restaurants)
			.set({ ...data, updatedAt: new Date() })
			.where(eq(restaurants.id, id))
			.returning();

		if (!result || !result[0]) {
			throw new Error("Restaurant not found");
		}

		return result[0] as Restaurant;
	}

	async delete(id: string): Promise<boolean> {
		// Busca restaurante pelo ID para obter clerkOrgId
		const restaurant = await this.findById(id);
		if (!restaurant) return false;

		// Deleta via Clerk SDK - o webhook removerá do DB assincronamente
		try {
			await clerkClient.organizations.deleteOrganization(restaurant.clerkOrgId);
			return true;
		} catch (err) {
			const message = err instanceof Error ? err.message : String(err);
			throw new Error(`Failed to delete restaurant via Clerk: ${message}`);
		}
	}

	async deleteByClerkOrgId(clerkOrgId: string): Promise<boolean> {
		// Deleta via Clerk SDK - o webhook removerá do DB assincronamente
		try {
			await clerkClient.organizations.deleteOrganization(clerkOrgId);
			return true;
		} catch (err) {
			const message = err instanceof Error ? err.message : String(err);
			throw new Error(`Failed to delete restaurant via Clerk: ${message}`);
		}
	}
}

export const RestaurantRepository = new RestaurantRepositoryImpl();
