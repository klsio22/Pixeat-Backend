import { type Static, t } from "elysia";
import { UsageTrackingEntity } from "../domain/usage-tracking.entity";

/**
 * Get Current Usage DTO
 * No query params needed - uses active restaurant from auth context
 */
export const GetCurrentUsageDTO = t.Object({});

export type GetCurrentUsageInput = Static<typeof GetCurrentUsageDTO>;

/**
 * Get Historical Usage DTO
 * Paginated query with optional filters
 */
export const GetHistoricalUsageDTO = t.Object({
    page: t.Optional(
        t.Number({
            minimum: 1,
            default: 1,
            description: "Page number for pagination",
        }),
    ),
    limit: t.Optional(
        t.Number({
            minimum: 1,
            maximum: 100,
            default: 12,
            description: "Number of records per page (max 100)",
        }),
    ),
});

export type GetHistoricalUsageInput = Static<typeof GetHistoricalUsageDTO>;

/**
 * Current Usage Result DTO
 * Returns current period usage with quota information
 */
export const CurrentUsageResultDTO = t.Object({
    usage: UsageTrackingEntity,
    quota: t.Object({
        ordersLimit: t.Number({
            description: "Monthly orders limit (200 for free tier)",
        }),
        ordersUsed: t.Number({
            description: "Orders used in current period",
        }),
        ordersRemaining: t.Number({
            description: "Orders remaining before quota limit",
        }),
        percentageUsed: t.Number({
            description: "Percentage of quota used (0-100)",
        }),
        isQuotaExceeded: t.Boolean({
            description: "Whether quota has been exceeded",
        }),
    }),
});

export type CurrentUsageResult = Static<typeof CurrentUsageResultDTO>;

/**
 * Historical Usage Result DTO
 * Paginated list of usage records
 */
export const HistoricalUsageResultDTO = t.Object({
    data: t.Array(UsageTrackingEntity),
    meta: t.Object({
        total: t.Number({
            description: "Total number of records",
        }),
        page: t.Number({
            description: "Current page number",
        }),
        limit: t.Number({
            description: "Records per page",
        }),
        totalPages: t.Number({
            description: "Total number of pages",
        }),
    }),
});

export type HistoricalUsageResult = Static<typeof HistoricalUsageResultDTO>;
