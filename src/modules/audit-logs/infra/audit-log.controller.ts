import Elysia, { t } from "elysia";
import { authPlugin } from "@/modules/shared/infra/auth.middleware";
import { getAuditLogUseCase, listAuditLogsUseCase } from "../application";
import { AuditLogEntity } from "../domain/audit-log.entity";

/**
 * Audit Log Controller
 *
 * READ-ONLY routes for audit log management:
 * - GET /audit-logs - List logs for active restaurant (with pagination and filters)
 * - GET /audit-logs/:id - Get specific log details
 *
 * IMPORTANT: No POST, PATCH or DELETE routes.
 * Logs are created automatically via logAuditEvent() helper in other operations.
 */
export const AuditLogController = new Elysia({ prefix: "/audit-logs" })
    .use(authPlugin)
    // List logs for active restaurant (with pagination and filters)
    .get(
        "/",
        async ({ auth, query }) => {
            const page = query.page ?? 1;
            const limit = query.limit ?? 10;

            // Extract filters
            const filters: {
                entityType?: string;
                entityId?: string;
                userId?: string;
                action?: string;
                startDate?: Date;
                endDate?: Date;
            } = {};

            if (query.entityType) filters.entityType = query.entityType;
            if (query.entityId) filters.entityId = query.entityId;
            if (query.userId) filters.userId = query.userId;
            if (query.action) filters.action = query.action;
            if (query.startDate) filters.startDate = new Date(query.startDate);
            if (query.endDate) filters.endDate = new Date(query.endDate);

            // List logs with pagination and filters
            return await listAuditLogsUseCase(
                auth(),
                { page, limit },
                Object.keys(filters).length > 0 ? filters : undefined,
            );
        },
        {
            query: t.Object({
                page: t.Optional(t.Number({ minimum: 1, default: 1 })),
                limit: t.Optional(
                    t.Number({ minimum: 1, maximum: 100, default: 10 }),
                ),
                entityType: t.Optional(t.String()),
                entityId: t.Optional(t.String({ format: "uuid" })),
                userId: t.Optional(t.String({ format: "uuid" })),
                action: t.Optional(t.String()),
                startDate: t.Optional(t.String({ format: "date-time" })),
                endDate: t.Optional(t.String({ format: "date-time" })),
            }),
            response: {
                200: t.Object({
                    data: t.Array(AuditLogEntity),
                    meta: t.Object({
                        total: t.Number(),
                        page: t.Number(),
                        limit: t.Number(),
                        totalPages: t.Number(),
                    }),
                }),
                400: t.Object({ message: t.String() }),
                401: t.Object({ message: t.String() }),
                403: t.Object({ message: t.String() }),
                404: t.Object({ message: t.String() }),
            },
            detail: {
                tags: ["Audit Log"],
                summary: "List audit logs (paginated with filters)",
                description:
                    "Returns audit logs for the active restaurant. Parameters: 'page' (default: 1), 'limit' (default: 10, max: 100). Optional filters: 'entityType', 'entityId', 'userId', 'action', 'startDate', 'endDate'. Sorting: always by createdAt DESC (most recent first).",
                security: [{ bearerAuth: [] }],
            },
        },
    )
    // Get specific log details
    .get(
        "/:id",
        async ({ auth, params }) => {
            return await getAuditLogUseCase(auth(), params.id);
        },
        {
            params: t.Object({
                id: t.String({ format: "uuid" }),
            }),
            response: {
                200: AuditLogEntity,
                400: t.Object({ message: t.String() }),
                401: t.Object({ message: t.String() }),
                403: t.Object({ message: t.String() }),
                404: t.Object({ message: t.String() }),
            },
            detail: {
                tags: ["Audit Log"],
                summary: "Get audit log details",
                description:
                    "Returns details of a specific audit log from the restaurant.",
                security: [{ bearerAuth: [] }],
            },
        },
    );
