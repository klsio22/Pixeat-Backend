import type { SessionAuthObject } from "elysia-clerk";
import { requirePermission } from "@/modules/shared/infra/permissions";
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";
import type { AuditLog } from "../domain/audit-log.entity";
import type { ListAuditLogsFilters } from "../domain/audit-log.repository";
import { AuditLogRepository } from "../infra/audit-log.repository";

/**
 * Caso de Uso: Listar Logs de Auditoria
 *
 * Responsabilidades:
 * 1. Validar autenticação e restaurante ativo
 * 2. Verificar permissão "auditLogs.read"
 * 3. Buscar logs paginados com filtros opcionais
 *
 * Regras de negócio:
 * - Usuários só podem listar logs do próprio restaurante
 * - Requer permissão específica para visualizar logs
 * - Suporta paginação (padrão: page=1, limit=10)
 * - Suporta filtros: entityType, entityId, userId, action, startDate, endDate
 * - Ordenação: sempre por createdAt DESC (mais recentes primeiro)
 *
 * @param authContext Contexto de autenticação
 * @param pagination Configurações de paginação (page, limit)
 * @param filters Filtros opcionais
 * @returns Logs de auditoria paginados com metadados
 * @throws AuthenticationError se não autenticado
 * @throws OrganizationError se não há restaurante ativo
 * @throws PermissionError se usuário não tem permissão "auditLogs.read"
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
