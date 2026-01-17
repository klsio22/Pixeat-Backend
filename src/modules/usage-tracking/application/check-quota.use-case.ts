import { QuotaExceededError } from "@/modules/shared/infra/errors";
import { getCurrentPeriod } from "@/modules/shared/infra/usage-tracking.helper";
import { UsageTrackingRepository } from "../infra/usage-tracking.repository";

/**
 * Use Case: Check Quota
 *
 * Responsibilities:
 * 1. Check current period usage for restaurant
 * 2. Validate against free tier limit (200 orders/month)
 * 3. Throw error if quota exceeded
 *
 * Business rules:
 * - Free tier allows 200 orders per month
 * - Throws QuotaExceededError (402) when limit reached
 * - Called before creating new orders to enforce quota
 *
 * @param restaurantId Restaurant ID
 * @throws QuotaExceededError if monthly quota exceeded
 */
export const checkQuotaUseCase = async (
    restaurantId: string,
): Promise<void> => {
    const period = getCurrentPeriod();
    const usage = await UsageTrackingRepository.findByRestaurantAndPeriod(
        restaurantId,
        period,
    );

    const ordersUsed = usage?.ordersCount ?? 0;
    const ordersLimit = 200; // Free tier limit

    if (ordersUsed >= ordersLimit) {
        throw new QuotaExceededError(
            `Monthly order quota exceeded (${ordersLimit} orders/month). Please upgrade your plan to continue.`,
        );
    }
};
