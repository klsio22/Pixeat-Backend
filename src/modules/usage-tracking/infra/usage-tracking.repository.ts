import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db/connection";
import { usageTracking } from "@/db/schemas/usageTracking";
import type { UsageTracking } from "../domain/usage-tracking.entity";
import type { IUsageTrackingRepository } from "../domain/usage-tracking.repository";
import { getCurrentPeriod } from "@/modules/shared/infra/usage-tracking.helper";

class UsageTrackingRepositoryImpl implements IUsageTrackingRepository {
	async findByRestaurantAndPeriod(
		restaurantId: string,
		period: string,
	): Promise<UsageTracking | null> {
		const result = await db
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
	): Promise<UsageTracking> {
		const result = await db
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

	async incrementOrderCount(
		restaurantId: string,
		period: string,
	): Promise<void> {
		await db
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

	async decrementOrderCount(
		restaurantId: string,
		period: string,
	): Promise<void> {
		const existing = await this.findByRestaurantAndPeriod(restaurantId, period);

		if (!existing) {
			return;
		}

		await db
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
