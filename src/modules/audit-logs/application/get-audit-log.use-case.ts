import type { SessionAuthObject } from "elysia-clerk";
import { NotFoundError } from "@/modules/shared/infra/errors";
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";
import type { AuditLog } from "../domain/audit-log.entity";
import { AuditLogRepository } from "../infra/audit-log.repository";

/**
 * Use Case: Get Audit Log
 *
 * Responsibilities:
 * 1. Validate authentication and active restaurant
 * 2. Find audit log by ID
 * 3. Verify that log belongs to restaurant
 *
 * Business rules:
 * - Users can only view logs from their own restaurant
 * - Logs are immutable (read-only)
 *
 * @param authContext Authentication context
 * @param id Audit log ID
 * @returns Audit log details
 * @throws AuthenticationError if not authenticated
 * @throws OrganizationError if no active restaurant
 * @throws NotFoundError if log not found
 * @throws Error if log belongs to different restaurant
 */
export const getAuditLogUseCase = async (
    authContext: SessionAuthObject,
    id: string,
): Promise<AuditLog> => {
    // 1. Validar restaurante ativo
    const restaurant = await getActiveRestaurant(authContext);

    // 2. Buscar log de auditoria
    const auditLog = await AuditLogRepository.findById(id);
    if (!auditLog) {
        throw new NotFoundError("Audit log");
    }

    // 3. Verificar propriedade
    if (auditLog.restaurantId !== restaurant.id) {
        throw new Error("Audit log does not belong to this restaurant");
    }

    return auditLog;
};
