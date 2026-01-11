import Elysia, { t } from "elysia";
import { authPlugin } from "@/modules/shared/infra/auth.middleware";
import { getAuditLogUseCase, listAuditLogsUseCase } from "../application";
import { AuditLogEntity } from "../domain/audit-log.entity";

/**
 * Audit Log Controller
 *
 * Rotas SOMENTE LEITURA para gerenciamento de logs de auditoria:
 * - GET /audit-logs - Listar logs do restaurante ativo (com paginação e filtros)
 * - GET /audit-logs/:id - Obter detalhes de um log específico
 *
 * IMPORTANTE: Não há rotas POST, PATCH ou DELETE.
 * Logs são criados automaticamente via helper logAuditEvent() em outras operações.
 */
export const AuditLogController = new Elysia({ prefix: "/audit-logs" })
    .use(authPlugin)
    // Listar logs do restaurante ativo (com paginação e filtros)
    .get(
        "/",
        async ({ auth, query }) => {
            const page = query.page ?? 1;
            const limit = query.limit ?? 10;

            // Extrair filtros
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

            // Listar logs com paginação e filtros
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
                tags: ["Audit Logs"],
                summary: "Listar logs de auditoria (paginado com filtros)",
                description:
                    "Retorna logs de auditoria do restaurante ativo. Parâmetros: 'page' (padrão: 1), 'limit' (padrão: 10, máx: 100). Filtros opcionais: 'entityType', 'entityId', 'userId', 'action', 'startDate', 'endDate'. Ordenação: sempre por createdAt DESC (mais recentes primeiro).",
                security: [{ bearerAuth: [] }],
            },
        },
    )
    // Obter detalhes de um log específico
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
                tags: ["Audit Logs"],
                summary: "Obter log de auditoria",
                description:
                    "Retorna detalhes de um log de auditoria específico do restaurante.",
                security: [{ bearerAuth: [] }],
            },
        },
    );
