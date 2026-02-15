import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db/connection";
import { usageTracking } from "@/db/schemas/usageTracking";
import type { TransactionClient } from "@/modules/shared/infra/transaction.helper";
import { getCurrentPeriod } from "@/modules/shared/infra/usage-tracking.helper";
import type { UsageTracking } from "../domain/usage-tracking.entity";
import type { IUsageTrackingRepository } from "../domain/usage-tracking.repository";

class UsageTrackingRepositoryImpl implements IUsageTrackingRepository {
	async findByRestaurantAndPeriod(
		restaurantId: string,
		period: string,
		tx?: TransactionClient,
	): Promise<UsageTracking | null> {
		const client = tx ?? db;
		const result = await client
			.select()
			.from(usageTracking)
			.where(
				and(
					eq(usageTracking.restaurantId, restaurantId),
					eq(usageTracking.period, period),
				),
			)
			.limit(1);

		return (result[0] as UsageTracking) || null;
	}

	async getCurrentUsage(restaurantId: string): Promise<UsageTracking | null> {
		const period = getCurrentPeriod();
		return this.findByRestaurantAndPeriod(restaurantId, period);
	}

	async getHistoricalUsage(
		restaurantId: string,
		limit: number,
		offset: number,
	): Promise<UsageTracking[]> {
		const result = await db
			.select()
			.from(usageTracking)
			.where(eq(usageTracking.restaurantId, restaurantId))
			.orderBy(desc(usageTracking.period))
			.limit(limit)
			.offset(offset);

		return result as UsageTracking[];
	}

	async countHistoricalRecords(restaurantId: string): Promise<number> {
		const result = await db
			.select({ count: sql<number>`count(*)::int` })
			.from(usageTracking)
			.where(eq(usageTracking.restaurantId, restaurantId));

		return result[0]?.count ?? 0;
	}

	async upsert(
		restaurantId: string,
		period: string,
		data: Partial<UsageTracking>,
		tx?: TransactionClient,
	): Promise<UsageTracking> {
		const client = tx ?? db;
		const result = await client
			.insert(usageTracking)
			.values({
				restaurantId,
				period,
				...data,
			})
			.onConflictDoUpdate({
				target: [usageTracking.restaurantId, usageTracking.period],
				set: {
					...data,
					updatedAt: new Date(),
				},
			})
			.returning();

		if (!result || !result[0]) {
			throw new Error("Failed to upsert usage tracking record");
		}

		return result[0] as UsageTracking;
	}

	/**
	 * Increment order count for a period within transaction support
	 *
	 * Creates or updates usage record atomically.
	 * Should be called INSIDE order creation transaction.
	 *
	 * @param restaurantId Restaurant ID
	 * @param period Period in YYYY-MM format
	 * @param tx Optional transaction client (for atomicity with order creation)
	 */
	async incrementOrderCount(
		restaurantId: string,
		period: string,
		tx?: TransactionClient,
	): Promise<void> {
		const client = tx ?? db;
		await client
			.insert(usageTracking)
			.values({
				restaurantId,
				period,
				ordersCount: 1,
			})
			.onConflictDoUpdate({
				target: [usageTracking.restaurantId, usageTracking.period],
				set: {
					ordersCount: sql`${usageTracking.ordersCount} + 1`,
					updatedAt: new Date(),
				},
			});
	}

	/**
	 * Decrement order count for a period within transaction support
	 *
	 * Used when orders are cancelled (to adjust billing).
	 * Will not go below 0.
	 *
	 * @param restaurantId Restaurant ID
	 * @param period Period in YYYY-MM format
	 * @param tx Optional transaction client (for atomicity with order update)
	 */
	async decrementOrderCount(
		restaurantId: string,
		period: string,
		tx?: TransactionClient,
	): Promise<void> {
		const existing = await this.findByRestaurantAndPeriod(
			restaurantId,
			period,
			tx,
		);

		if (!existing) {
			return;
		}

		const client = tx ?? db;
		await client
			.update(usageTracking)
			.set({
				ordersCount: sql`GREATEST(0, ${usageTracking.ordersCount} - 1)`,
				updatedAt: new Date(),
			})
			.where(
				and(
					eq(usageTracking.restaurantId, restaurantId),
					eq(usageTracking.period, period),
				),
			);
	}
}

export const UsageTrackingRepository = new UsageTrackingRepositoryImpl();
