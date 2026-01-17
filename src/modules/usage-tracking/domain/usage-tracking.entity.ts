import { type Static, t } from "elysia";

/**
 * Usage Tracking Entity
 *
 * Represents monthly resource usage and billing metrics for a restaurant.
 * Tracks orders, tables, menu items, reservations, storage, API calls, and revenue.
 *
 * Main fields:
 * - period: Month in "YYYY-MM" format (e.g., "2026-01")
 * - ordersCount: Self-service orders count for billing (free tier: 200/month)
 * - tablesCount: Number of active tables
 * - menuItemsCount: Number of menu items
 * - reservationsCount: Number of reservations made
 * - storageUsedBytes: Storage consumption in bytes
 * - apiCallsCount: API calls made in the period
 * - revenue: Revenue generated in the period
 *
 * Business rules:
 * - One record per restaurant per period (unique constraint)
 * - Period format must be "YYYY-MM"
 * - All counters default to 0
 * - Used for quota enforcement (200 orders/month free tier)
 * - Automatically updated when orders are created/cancelled
 */
export const UsageTrackingEntity = t.Object({
    id: t.String({
        format: "uuid",
        description: "Unique usage tracking record ID",
    }),
    restaurantId: t.String({
        format: "uuid",
        description: "Owner restaurant ID",
    }),
    period: t.String({
        pattern: "^\\d{4}-\\d{2}$",
        description: "Month period in YYYY-MM format (e.g., '2026-01')",
    }),
    ordersCount: t.Number({
        minimum: 0,
        default: 0,
        description: "Count of self-service orders (used for billing quota)",
    }),
    tablesCount: t.Number({
        minimum: 0,
        default: 0,
        description: "Count of active tables in the period",
    }),
    menuItemsCount: t.Number({
        minimum: 0,
        default: 0,
        description: "Count of menu items in the period",
    }),
    reservationsCount: t.Number({
        minimum: 0,
        default: 0,
        description: "Count of reservations made in the period",
    }),
    storageUsedBytes: t.Number({
        minimum: 0,
        default: 0,
        description: "Storage usage in bytes",
    }),
    apiCallsCount: t.Number({
        minimum: 0,
        default: 0,
        description: "API calls made in the period",
    }),
    revenue: t.String({
        pattern: "^\\d+(\\.\\d{1,2})?$",
        default: "0",
        description: "Revenue generated in the period (numeric string)",
    }),
    metadata: t.Nullable(
        t.Record(
            t.String(),
            t.Unknown(),
            {
                description: "Additional metadata (JSONB)",
            },
        ),
    ),
    createdAt: t.Date({
        description: "Record creation timestamp",
    }),
    updatedAt: t.Nullable(
        t.Date({
            description: "Last update timestamp",
        }),
    ),
});

export type UsageTracking = Static<typeof UsageTrackingEntity>;
