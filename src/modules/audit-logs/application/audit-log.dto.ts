import { type Static, t } from "elysia";

/**
 * DTO de Filtros para Listagem de Logs de Auditoria
 *
 * Permite filtrar logs por tipo de entidade, ID da entidade, usuário, ação e intervalo de datas.
 */
export const ListAuditLogsFiltersDTO = t.Optional(
    t.Object({
        entityType: t.Optional(t.String()),
        entityId: t.Optional(t.String({ format: "uuid" })),
        userId: t.Optional(t.String({ format: "uuid" })),
        action: t.Optional(t.String()),
        startDate: t.Optional(t.String({ format: "date-time" })),
        endDate: t.Optional(t.String({ format: "date-time" })),
    }),
);

export type ListAuditLogsFiltersInput = Static<
    typeof ListAuditLogsFiltersDTO
>;
