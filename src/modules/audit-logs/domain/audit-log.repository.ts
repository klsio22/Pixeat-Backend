import type { AuditLog } from "./audit-log.entity";

export interface ListAuditLogsFilters {
    entityType?: string;
    entityId?: string;
    userId?: string;
    action?: string;
    startDate?: Date;
    endDate?: Date;
}

export interface IAuditLogRepository {
    findById(id: string): Promise<AuditLog | null>;
    findByRestaurantId(
        restaurantId: string,
        pagination: { page: number; limit: number },
        filters?: ListAuditLogsFilters,
    ): Promise<{
        data: AuditLog[];
        meta: { total: number; page: number; limit: number; totalPages: number };
    }>;
    create(data: Partial<AuditLog>): Promise<AuditLog>;
}
