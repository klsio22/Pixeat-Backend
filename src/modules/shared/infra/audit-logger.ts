import type { SessionAuthObject } from "elysia-clerk";
import { AuditLogRepository } from "@/modules/audit-logs/infra/audit-log.repository";

/**
 * Dados para criação de log de auditoria
 */
export interface CreateAuditLogData {
    restaurantId: string;
    userId?: string | null;
    action: string;
    entityType: string;
    entityId: string;
    changes?: Record<string, unknown> | null;
    ipAddress?: string | null;
    userAgent?: string | null;
    metadata?: Record<string, unknown> | null;
}

/**
 * Helper: Registrar Evento de Auditoria
 *
 * Cria um registro imutável de auditoria para rastrear operações críticas.
 * Deve ser chamado APÓS operações bem-sucedidas (create, update, delete).
 *
 * Uso:
 * ```typescript
 * await logAuditEvent({
 *   restaurantId: restaurant.id,
 *   userId: authContext.userId,
 *   action: "create",
 *   entityType: "menuItems",
 *   entityId: menuItem.id,
 *   changes: { name: "Pizza Margherita", priceInCents: 2500 },
 *   ipAddress: request.ip,
 *   userAgent: request.headers["user-agent"],
 * });
 * ```
 *
 * @param data Dados do evento de auditoria
 */
export const logAuditEvent = async (
    data: CreateAuditLogData,
): Promise<void> => {
    try {
        await AuditLogRepository.create({
            restaurantId: data.restaurantId,
            userId: data.userId ?? null,
            action: data.action,
            entityType: data.entityType,
            entityId: data.entityId,
            changes: data.changes ?? null,
            ipAddress: data.ipAddress ?? null,
            userAgent: data.userAgent ?? null,
            metadata: data.metadata ?? null,
        });
    } catch (error) {
        // Log de auditoria falhou, mas não deve interromper a operação principal
        console.error("Failed to create audit log:", error);
    }
};

/**
 * Helper: Extrair Dados de Autenticação para Audit Log
 *
 * Extrai userId do contexto de autenticação.
 * Retorna null se não houver usuário autenticado (ex: operações de sistema).
 *
 * @param authContext Contexto de autenticação
 * @returns ID do usuário ou null
 */
export const extractAuditUserId = (
    authContext: SessionAuthObject | null,
): string | null => {
    return authContext?.userId ?? null;
};
