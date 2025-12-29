import { and, count, eq, sql } from "drizzle-orm";
import { db } from "@/db/connection";
import { tables } from "@/db/schemas/tables";
import type { Table } from "../domain/table.entity";
import type { TableRepository as ITableRepository } from "../domain/table.repository";

/**
 * Implementação do repositório de Tables usando Drizzle ORM
 */
export const TableRepository: ITableRepository = {
	async findByRestaurantIdPaginated(
		restaurantId: string,
		limit: number,
		offset: number,
		filters?: {
			status?: Table["status"];
			zone?: string;
		},
	): Promise<Table[]> {
		const conditions = [
			eq(tables.restaurantId, restaurantId),
			eq(tables.isActive, true),
		];

		if (filters?.status) {
			conditions.push(eq(tables.status, filters.status));
		}

		if (filters?.zone) {
			conditions.push(sql`${tables.location}->>'zone' = ${filters.zone}`);
		}

		const result = await db
			.select()
			.from(tables)
			.where(and(...conditions))
			.limit(limit)
			.offset(offset)
			.orderBy(tables.number);

		return result.map((row) => ({
			...row,
			status: row.status as Table["status"],
			location: row.location as Table["location"],
			updatedAt: row.updatedAt ?? null,
		}));
	},

	async findById(id: string): Promise<Table | null> {
		const result = await db
			.select()
			.from(tables)
			.where(and(eq(tables.id, id), eq(tables.isActive, true)))
			.limit(1);

		if (result.length === 0) return null;

		const row = result[0];
		return {
			...row,
			status: row.status as Table["status"],
			location: row.location as Table["location"],
			updatedAt: row.updatedAt ?? null,
		};
	},

	async findByIdAndRestaurantId(
		id: string,
		restaurantId: string,
	): Promise<Table | null> {
		const result = await db
			.select()
			.from(tables)
			.where(
				and(
					eq(tables.id, id),
					eq(tables.restaurantId, restaurantId),
					eq(tables.isActive, true),
				),
			)
			.limit(1);

		if (result.length === 0) return null;

		const row = result[0];
		return {
			...row,
			status: row.status as Table["status"],
			location: row.location as Table["location"],
			updatedAt: row.updatedAt ?? null,
		};
	},

	async findByRestaurantAndNumber(
		restaurantId: string,
		number: number,
	): Promise<Table | null> {
		const result = await db
			.select()
			.from(tables)
			.where(
				and(
					eq(tables.restaurantId, restaurantId),
					eq(tables.number, number),
					eq(tables.isActive, true),
				),
			)
			.limit(1);

		if (result.length === 0) return null;

		const row = result[0];
		return {
			...row,
			status: row.status as Table["status"],
			location: row.location as Table["location"],
			updatedAt: row.updatedAt ?? null,
		};
	},

	async create(
		data: Omit<Table, "id" | "createdAt" | "updatedAt">,
	): Promise<Table> {
		const result = await db
			.insert(tables)
			.values({
				restaurantId: data.restaurantId,
				number: data.number,
				capacity: data.capacity,
				status: data.status,
				location: data.location as typeof tables.$inferInsert.location,
				isActive: data.isActive,
			})
			.returning();

		const row = result[0];
		return {
			...row,
			status: row.status as Table["status"],
			location: row.location as Table["location"],
			updatedAt: row.updatedAt ?? null,
		};
	},

	async update(
		id: string,
		data: Partial<Omit<Table, "id" | "restaurantId" | "createdAt">>,
	): Promise<Table> {
		const updateData: {
			updatedAt: Date;
			number?: number;
			capacity?: number;
			status?: string;
			location?: typeof tables.$inferInsert.location;
			isActive?: boolean;
		} = {
			updatedAt: new Date(),
		};

		if (data.number !== undefined) updateData.number = data.number;
		if (data.capacity !== undefined) updateData.capacity = data.capacity;
		if (data.status !== undefined) updateData.status = data.status;
		if (data.location !== undefined)
			updateData.location =
				data.location as typeof tables.$inferInsert.location;
		if (data.isActive !== undefined) updateData.isActive = data.isActive;

		const result = await db
			.update(tables)
			.set(updateData)
			.where(eq(tables.id, id))
			.returning();

		const row = result[0];
		return {
			...row,
			status: row.status as Table["status"],
			location: row.location as Table["location"],
			updatedAt: row.updatedAt ?? null,
		};
	},

	async delete(id: string): Promise<boolean> {
		const result = await db
			.update(tables)
			.set({
				isActive: false,
				updatedAt: new Date(),
			})
			.where(eq(tables.id, id))
			.returning();

		return result.length > 0;
	},

	async updateStatus(id: string, status: Table["status"]): Promise<Table> {
		const result = await db
			.update(tables)
			.set({
				status,
				updatedAt: new Date(),
			})
			.where(eq(tables.id, id))
			.returning();

		const row = result[0];
		return {
			...row,
			status: row.status as Table["status"],
			location: row.location as Table["location"],
			updatedAt: row.updatedAt ?? null,
		};
	},

	async countByRestaurantId(
		restaurantId: string,
		filters?: {
			status?: Table["status"];
		},
	): Promise<number> {
		const conditions = [
			eq(tables.restaurantId, restaurantId),
			eq(tables.isActive, true),
		];

		if (filters?.status) {
			conditions.push(eq(tables.status, filters.status));
		}

		const result = await db
			.select({ count: count() })
			.from(tables)
			.where(and(...conditions));

		return result[0]?.count ?? 0;
	},
};
