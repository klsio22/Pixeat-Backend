import { eq } from "drizzle-orm";
import { db } from "@/db/connection";
import { restaurants } from "@/db/schemas/restaurants";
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

	async update(id: string, data: Partial<Restaurant>): Promise<Restaurant> {
		// Atualiza campos diretamente no DB
		// Este método é usado pelos use cases e webhooks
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
}

export const RestaurantRepository = new RestaurantRepositoryImpl();
