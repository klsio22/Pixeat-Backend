import Elysia, { t } from "elysia";
import { authPlugin } from "@/modules/shared/infra/auth.middleware";
import {
    CurrentUsageResultDTO,
    GetHistoricalUsageDTO,
    getCurrentUsageUseCase,
    getHistoricalUsageUseCase,
    HistoricalUsageResultDTO,
} from "../application";

const ErrorResponse = t.Object({ message: t.String() });

export const UsageTrackingController = new Elysia({
    prefix: "/usage-tracking",
})
    .use(authPlugin)

    /**
     * Get current usage
     * Returns current period usage with quota information
     */
    .get(
        "/me",
        async ({ auth }) => {
            return await getCurrentUsageUseCase(auth());
        },
        {
            response: {
                200: CurrentUsageResultDTO,
                401: ErrorResponse,
                403: ErrorResponse,
            },
            detail: {
                tags: ["Usage Tracking"],
                summary: "Get current usage",
                description:
                    "Returns current period usage with quota information. Shows orders used, remaining quota, and percentage used for the free tier (200 orders/month).",
                security: [{ bearerAuth: [] }],
            },
        },
    )

    /**
     * Get historical usage
     * Returns paginated usage history
     */
    .get(
        "/history",
        async ({ auth, query }) => {
            return await getHistoricalUsageUseCase(auth(), query);
        },
        {
            query: GetHistoricalUsageDTO,
            response: {
                200: HistoricalUsageResultDTO,
                401: ErrorResponse,
                403: ErrorResponse,
            },
            detail: {
                tags: ["Usage Tracking"],
                summary: "Get historical usage",
                description:
                    "Returns paginated usage history ordered by period (most recent first). Default: 12 records per page (1 year).",
                security: [{ bearerAuth: [] }],
            },
        },
    );
