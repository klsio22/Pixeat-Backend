import type { UsageTracking } from "./usage-tracking.entity";

/**
 * Usage Tracking Repository Interface
 *
 * Defines contract for usage tracking data operations.
 */
export interface IUsageTrackingRepository {
    /**
     * Find usage record by restaurant and period
     * @param restaurantId Restaurant ID
     * @param period Period in YYYY-MM format
     */
    findByRestaurantAndPeriod(
        restaurantId: string,
        period: string,
    ): Promise<UsageTracking | null>;

    /**
     * Get current period usage for restaurant
     * @param restaurantId Restaurant ID
     */
    getCurrentUsage(restaurantId: string): Promise<UsageTracking | null>;

    /**
     * Get historical usage records with pagination
     * @param restaurantId Restaurant ID
     * @param limit Number of records to return
     * @param offset Number of records to skip
     */
    getHistoricalUsage(
        restaurantId: string,
        limit: number,
        offset: number,
    ): Promise<UsageTracking[]>;

    /**
     * Count total historical records
     * @param restaurantId Restaurant ID
     */
    countHistoricalRecords(restaurantId: string): Promise<number>;

    /**
     * Upsert usage record (create or update)
     * @param restaurantId Restaurant ID
     * @param period Period in YYYY-MM format
     * @param data Partial data to update
     */
    upsert(
        restaurantId: string,
        period: string,
        data: Partial<UsageTracking>,
    ): Promise<UsageTracking>;

    /**
     * Increment order count for period
     * @param restaurantId Restaurant ID
     * @param period Period in YYYY-MM format
     */
    incrementOrderCount(restaurantId: string, period: string): Promise<void>;

    /**
     * Decrement order count for period (won't go below 0)
     * @param restaurantId Restaurant ID
     * @param period Period in YYYY-MM format
     */
    decrementOrderCount(restaurantId: string, period: string): Promise<void>;
}
