import { sql } from "drizzle-orm";
import { db } from "@/db/connection";
import { usageTracking } from "@/db/schemas/usageTracking";

/**
 * Usage Tracking Helper
 *
 * Utilities for tracking restaurant usage metrics for billing (pay-as-you-go).
 * Tracks monthly quotas per restaurant (200 orders/month free tier).
 *
 * Period format: YYYY-MM (e.g., "2024-01")
 */

/**
 * Get current period in format YYYY-MM
 */
export const getCurrentPeriod = (): string => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    return `${year}-${month}`;
};

/**
 * Increment orders count for current period
 *
 * Creates or updates usage tracking record for current month.
 * Used after successful order creation.
 *
 * @param restaurantId Restaurant UUID
 * @returns Updated ordersCount
 */
export const incrementOrdersCount = async (
    restaurantId: string,
): Promise<number> => {
    const period = getCurrentPeriod();

    // Upsert usage tracking record
    const result = await db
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
        })
        .returning();

    return result[0]?.ordersCount ?? 1;
};

/**
 * Decrement orders count for current period
 *
 * Used when an order is cancelled (to adjust billing).
 * Will not go below 0.
 *
 * @param restaurantId Restaurant UUID
 * @returns Updated ordersCount
 */
export const decrementOrdersCount = async (
    restaurantId: string,
): Promise<number> => {
    const { eq, and } = await import("drizzle-orm");
    const period = getCurrentPeriod();

    // Find existing record
    const existing = await db
        .select()
        .from(usageTracking)
        .where(
            and(
                eq(usageTracking.restaurantId, restaurantId),
                eq(usageTracking.period, period),
            ),
        )
        .limit(1);

    if (!existing || !existing[0]) {
        // No record exists, nothing to decrement
        return 0;
    }

    // Decrement (but not below 0)
    const result = await db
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
        )
        .returning();

    return result[0]?.ordersCount ?? 0;
};

/**
 * Get current period usage for a restaurant
 *
 * @param restaurantId Restaurant UUID
 * @returns Usage tracking record or null if none exists
 */
export const getCurrentUsage = async (restaurantId: string) => {
    const { eq, and } = await import("drizzle-orm");
    const period = getCurrentPeriod();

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

    return result[0] || null;
};
