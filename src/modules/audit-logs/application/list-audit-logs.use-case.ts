import type { SessionAuthObject } from "elysia-clerk";
import { requirePermission } from "@/modules/shared/infra/permissions";
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";
import type { AuditLog } from "../domain/audit-log.entity";
import type { ListAuditLogsFilters } from "../domain/audit-log.repository";
import { AuditLogRepository } from "../infra/audit-log.repository";

/**
 * Use Case: List Audit Logs
 *
 * Responsibilities:
 * 1. Validate authentication and active restaurant
 * 2. Check "auditLogs.read" permission
 * 3. Find paginated logs with optional filters
 *
 * Business rules:
 * - Users can only list logs from their own restaurant
 * - Requires specific permission to view logs
 * - Supports pagination (default: page=1, limit=10)
 * - Supports filters: entityType, entityId, userId, action, startDate, endDate
 * - Ordering: always by createdAt DESC (most recent first)
 *
 * @param authContext Authentication context
 * @param pagination Pagination settings (page, limit)
 * @param filters Optional filters
 * @returns Paginated audit logs with metadata
 * @throws AuthenticationError if not authenticated
 * @throws OrganizationError if no active restaurant
 * @throws PermissionError if user doesn't have "auditLogs.read" permission
 */
export const listAuditLogsUseCase = async (
    authContext: SessionAuthObject,
    pagination: { page: number; limit: number },
    filters?: ListAuditLogsFilters,
): Promise<{
    data: AuditLog[];
    meta: { total: number; page: number; limit: number; totalPages: number };
}> => {
    // 1. Validar restaurante ativo
    const restaurant = await getActiveRestaurant(authContext);

    // 2. Verificar permissões
    await requirePermission(authContext, restaurant.id, "auditLogs", "read");

    // 3. Listar logs com paginação e filtros
    return await AuditLogRepository.findByRestaurantId(
        restaurant.id,
        pagination,
        filters,
    );
};
