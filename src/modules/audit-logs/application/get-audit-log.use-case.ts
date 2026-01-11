import type { SessionAuthObject } from "elysia-clerk";
import { NotFoundError } from "@/modules/shared/infra/errors";
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";
import type { AuditLog } from "../domain/audit-log.entity";
import { AuditLogRepository } from "../infra/audit-log.repository";

/**
 * Caso de Uso: Obter Log de Auditoria
 *
 * Responsabilidades:
 * 1. Validar autenticação e restaurante ativo
 * 2. Buscar log de auditoria por ID
 * 3. Verificar que log pertence ao restaurante
 *
 * Regras de negócio:
 * - Usuários só podem visualizar logs do próprio restaurante
 * - Logs são imutáveis (apenas leitura)
 *
 * @param authContext Contexto de autenticação
 * @param id ID do log de auditoria
 * @returns Detalhes do log de auditoria
 * @throws AuthenticationError se não autenticado
 * @throws OrganizationError se não há restaurante ativo
 * @throws NotFoundError se log não encontrado
 * @throws Error se log pertence a restaurante diferente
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
        throw new Error("Log de auditoria não pertence a este restaurante");
    }

    return auditLog;
};
