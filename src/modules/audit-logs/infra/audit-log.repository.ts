import { and, count, desc, eq, gte, lte } from "drizzle-orm";
import { db } from "@/db/connection";
import { auditLog } from "@/db/schemas/auditLog";
import type { AuditLog } from "../domain/audit-log.entity";
import type {
    IAuditLogRepository,
    ListAuditLogsFilters,
} from "../domain/audit-log.repository";

/**
 * Implementação do Repositório de Audit Logs usando Drizzle ORM
 */
class AuditLogRepositoryImpl implements IAuditLogRepository {
    async findById(id: string): Promise<AuditLog | null> {
        const result = await db
            .select()
            .from(auditLog)
            .where(eq(auditLog.id, id))
            .limit(1);

        if (!result || result.length === 0) return null;

        return result[0] as AuditLog;
    }

    async findByRestaurantId(
        restaurantId: string,
        pagination: { page: number; limit: number },
        filters?: ListAuditLogsFilters,
    ): Promise<{
        data: AuditLog[];
        meta: { total: number; page: number; limit: number; totalPages: number };
    }> {
        const { page, limit } = pagination;
        const offset = (page - 1) * limit;
        const conditions = [eq(auditLog.restaurantId, restaurantId)];

        // Aplicar filtros
        if (filters?.entityType) {
            conditions.push(eq(auditLog.entityType, filters.entityType));
        }
        if (filters?.entityId) {
            conditions.push(eq(auditLog.entityId, filters.entityId));
        }
        if (filters?.userId) {
            conditions.push(eq(auditLog.userId, filters.userId));
        }
        if (filters?.action) {
            conditions.push(eq(auditLog.action, filters.action));
        }
        if (filters?.startDate) {
            conditions.push(gte(auditLog.createdAt, filters.startDate));
        }
        if (filters?.endDate) {
            conditions.push(lte(auditLog.createdAt, filters.endDate));
        }

        // Obter total
        const totalResult = await db
            .select({ count: count() })
            .from(auditLog)
            .where(and(...conditions));

        const total = totalResult[0]?.count ?? 0;

        // Obter dados paginados
        const result = await db
            .select()
            .from(auditLog)
            .where(and(...conditions))
            .orderBy(desc(auditLog.createdAt))
            .limit(limit)
            .offset(offset);

        return {
            data: result as AuditLog[],
            meta: {
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit),
            },
        };
    }

    async create(data: Partial<AuditLog>): Promise<AuditLog> {
        if (!data.restaurantId) {
            throw new Error("restaurantId is required to create audit log");
        }

        const insertData = {
            restaurantId: data.restaurantId,
            userId: data.userId ?? null,
            action: data.action ?? null,
            entityType: data.entityType ?? null,
            entityId: data.entityId ?? null,
            changes: data.changes ?? null,
            ipAddress: data.ipAddress ?? null,
            userAgent: data.userAgent ?? null,
            metadata: data.metadata ?? null,
        };

        const result = await db.insert(auditLog).values(insertData).returning();

        if (!result || !result[0]) {
            throw new Error("Failed to create audit log");
        }

        return result[0] as AuditLog;
    }
}

export const AuditLogRepository = new AuditLogRepositoryImpl();
