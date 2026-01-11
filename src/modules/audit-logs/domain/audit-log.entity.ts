import { type Static, t } from "elysia";

/**
 * Schema da Entidade Audit Log
 *
 * Representa um registro imutável de auditoria de ações realizadas no sistema.
 * Armazena informações sobre quem fez o que, quando, em qual entidade, e quais mudanças ocorreram.
 */
export const AuditLogEntity = t.Object({
    id: t.String({ format: "uuid" }),
    restaurantId: t.String({ format: "uuid" }),
    userId: t.Nullable(t.String({ format: "uuid" })),
    action: t.Nullable(t.String()),
    entityType: t.Nullable(t.String()),
    entityId: t.Nullable(t.String({ format: "uuid" })),
    changes: t.Nullable(t.Record(t.String(), t.Unknown())),
    ipAddress: t.Nullable(t.String()),
    userAgent: t.Nullable(t.String()),
    metadata: t.Nullable(t.Record(t.String(), t.Unknown())),
    createdAt: t.Date(),
});

export type AuditLog = Static<typeof AuditLogEntity>;
