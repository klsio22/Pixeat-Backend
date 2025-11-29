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

		return result[0] ? this.mapToEntity(result[0]) : null;
	}

	async findByClerkOrgId(clerkOrgId: string): Promise<Restaurant | null> {
		const result = await db
			.select()
			.from(restaurants)
			.where(eq(restaurants.clerkOrgId, clerkOrgId))
			.limit(1);

		return result[0] ? this.mapToEntity(result[0]) : null;
	}

	async findBySlug(slug: string): Promise<Restaurant | null> {
		const result = await db
			.select()
			.from(restaurants)
			.where(eq(restaurants.slug, slug))
			.limit(1);

		return result[0] ? this.mapToEntity(result[0]) : null;
	}

	async findByOwnerId(ownerId: string): Promise<Restaurant[]> {
		const results = await db
			.select()
			.from(restaurants)
			.where(eq(restaurants.ownerId, ownerId));

		return results.map((r) => this.mapToEntity(r));
	}

	async findAll(limit = 50, offset = 0): Promise<Restaurant[]> {
		const results = await db
			.select()
			.from(restaurants)
			.limit(limit)
			.offset(offset);

		return results.map((r) => this.mapToEntity(r));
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
				createdAt: new Date(clerkOrg.createdAt).toISOString(),
				updatedAt: new Date(clerkOrg.updatedAt).toISOString(),
			} as Restaurant;
		} catch (err) {
			const message = err instanceof Error ? err.message : String(err);
			throw new Error(`Failed to create restaurant via Clerk: ${message}`);
		}
	}

	async update(id: string, data: Partial<Restaurant>): Promise<Restaurant> {
		// Atualiza apenas campos da aplicação diretamente no DB
		// Campos do Clerk (name, slug) devem ser atualizados via use case que chama Clerk SDK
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
			.update(restaurants)
			.set(dbPayload)
			.where(eq(restaurants.id, id))
			.returning();

		if (!result || !result[0]) {
			throw new Error("Restaurant not found");
		}

		return this.mapToEntity(result[0]);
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

	/**
	 * Converte o registro do banco para a entidade do domínio
	 */
	private mapToEntity(record: typeof restaurants.$inferSelect): Restaurant {
		return {
			id: record.id,
			clerkOrgId: record.clerkOrgId,
			ownerId: record.ownerId,
			name: record.name,
			slug: record.slug,
			email: record.email,
			phone: record.phone,
			address: record.address as Record<string, unknown> | null,
			subscriptionStatus: record.subscriptionStatus,
			subscriptionPlan: record.subscriptionPlan,
			subscriptionEndsAt: record.subscriptionEndsAt,
			trialEndsAt: record.trialEndsAt,
			settings: record.settings as Record<string, unknown> | null,
			metadata: record.metadata as Record<string, unknown> | null,
			isActive: record.isActive || false,
			avatarUrl: record.avatarUrl,
			createdAt: record.createdAt.toISOString(),
			updatedAt: record.updatedAt?.toISOString() || null,
		};
	}
}

export const RestaurantRepository = new RestaurantRepositoryImpl();
