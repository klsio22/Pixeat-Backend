import type { SessionAuthObject } from "elysia-clerk";
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";
import { getCurrentPeriod } from "@/modules/shared/infra/usage-tracking.helper";
import { UsageTrackingRepository } from "../infra/usage-tracking.repository";
import type { CurrentUsageResult } from "./usage-tracking.dto";

/**
 * Use Case: Get Current Usage
 *
 * Responsibilities:
 * 1. Validate authentication and active restaurant
 * 2. Fetch current period usage record
 * 3. Calculate quota information (200 orders/month free tier)
 * 4. Return usage data with remaining quota
 *
 * Business rules:
 * - Free tier allows 200 orders per month
 * - Returns 0 usage if no record exists for current period
 * - Calculates percentage used and remaining orders
 *
 * @param authContext Authentication context
 * @returns Promise<CurrentUsageResult> Current usage with quota info
 * @throws AuthenticationError if not authenticated
 * @throws OrganizationError if no active restaurant
 */
export const getCurrentUsageUseCase = async (
    authContext: SessionAuthObject,
): Promise<CurrentUsageResult> => {
    const restaurant = await getActiveRestaurant(authContext);
    const period = getCurrentPeriod();

    const usage = await UsageTrackingRepository.getCurrentUsage(restaurant.id);

    // If no usage record exists yet, return default values
    const ordersUsed = usage?.ordersCount ?? 0;
    const ordersLimit = 200; // Free tier limit
    const ordersRemaining = Math.max(0, ordersLimit - ordersUsed);
    const percentageUsed = Math.min(100, (ordersUsed / ordersLimit) * 100);
    const isQuotaExceeded = ordersUsed >= ordersLimit;

    // Create default usage record if none exists
    const usageData = usage ?? {
        id: "",
        restaurantId: restaurant.id,
        period,
        ordersCount: 0,
        tablesCount: 0,
        menuItemsCount: 0,
        reservationsCount: 0,
        storageUsedBytes: 0,
        apiCallsCount: 0,
        revenue: "0",
        metadata: null,
        createdAt: new Date(),
        updatedAt: null,
    };

    return {
        usage: usageData,
        quota: {
            ordersLimit,
            ordersUsed,
            ordersRemaining,
            percentageUsed: Math.round(percentageUsed * 100) / 100,
            isQuotaExceeded,
        },
    };
};
