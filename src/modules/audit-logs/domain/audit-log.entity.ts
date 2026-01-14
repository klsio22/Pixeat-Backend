import { type Static, t } from "elysia";

/**
 * Audit Log Entity
 *
 * Represents an immutable audit record of actions performed in the system.
 * Stores information about who did what, when, on which entity, and what changes occurred.
 *
 * Note: Audit records are immutable and do not have updatedAt.
 */
export const AuditLogEntity = t.Object({
    id: t.String({
        format: "uuid",
        description: "Unique audit log record ID",
    }),
    restaurantId: t.String({
        format: "uuid",
        description: "Restaurant ID where action occurred",
    }),
    userId: t.Nullable(
        t.String({
            format: "uuid",
            description: "User ID who performed the action",
        }),
    ),
    action: t.Nullable(
        t.String({
            description: "Action performed (create, update, delete)",
        }),
    ),
    entityType: t.Nullable(
        t.String({
            description: "Type of entity affected (e.g., MenuItem, Order)",
        }),
    ),
    entityId: t.Nullable(
        t.String({
            format: "uuid",
            description: "Affected entity ID",
        }),
    ),
    changes: t.Nullable(
        t.Record(t.String(), t.Unknown(), {
            description: "Object with changes made (before/after)",
        }),
    ),
    metadata: t.Nullable(
        t.Record(t.String(), t.Unknown(), {
            description: "Additional action context metadata",
        }),
    ),
    createdAt: t.Date({
        description: "Action timestamp (immutable record)",
    }),
});

export type AuditLog = Static<typeof AuditLogEntity>;
