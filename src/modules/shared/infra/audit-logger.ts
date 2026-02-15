import type { SessionAuthObject } from "elysia-clerk";
import { AuditLogRepository } from "@/modules/audit-logs/infra/audit-log.repository";
import { UserRepository } from "@/modules/users/infra/user.repository";

/**
 * Dados para criação de log de auditoria
 *
 * IMPORTANT: userId must ALWAYS be the internal UUID (users.id), never Clerk IDs
 */
export interface CreateAuditLogData {
	restaurantId: string;
	userId?: string | null; // Internal user UUID (users.id), NOT Clerk ID
	action: string;
	entityType: string;
	entityId: string;
	changes?: Record<string, unknown> | null;
	metadata?: Record<string, unknown> | null;
}

/**
 * Helper: Registrar Evento de Auditoria
 *
 * Cria um registro imutável de auditoria para rastrear operações críticas.
 * Deve ser chamado APÓS operações bem-sucedidas (create, update, delete).
 *
 * CRITICAL: Only accepts internal user UUIDs. Use `getInternalUserId()` helper
 * to convert Clerk IDs from auth context before calling this function.
 *
 * Uso correto:
 * ```typescript
 * // ✅ CORRECT: Convert Clerk ID to internal UUID first
 * const internalUserId = await getInternalUserId(authContext);
 *
 * await logAuditEvent({
 *   restaurantId: restaurant.id,
 *   userId: internalUserId, // Internal UUID
 *   action: "create",
 *   entityType: "menuItems",
 *   entityId: menuItem.id,
 *   changes: { name: "Pizza Margherita", priceInCents: 2500 },
 * });
 *
 * // ❌ WRONG: Never pass Clerk IDs directly
 * await logAuditEvent({
 *   userId: authContext.userId, // This is a Clerk ID, not internal UUID!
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
			metadata: data.metadata ?? null,
		});
	} catch (error) {
		// Audit log failed, but should not interrupt main operation
		console.error("Failed to create audit log:", error);
	}
};

/**
 * Helper: Convert Clerk User ID to Internal UUID
 *
 * Converts external Clerk user ID (from SessionAuthObject) to internal user UUID.
 * This maintains decoupling from Clerk - internal database uses only UUIDs.
 *
 * @param authContext Authentication context containing Clerk user ID
 * @returns Internal user UUID (users.id) or null if not authenticated or user not found
 *
 * @example
 * ```typescript
 * const internalUserId = await getInternalUserId(authContext);
 * await logAuditEvent({
 *   restaurantId: restaurant.id,
 *   userId: internalUserId,
 *   action: "create",
 *   entityType: "menuItems",
 *   entityId: menuItem.id,
 * });
 * ```
 */
export const getInternalUserId = async (
	authContext: SessionAuthObject | null | undefined,
): Promise<string | null> => {
	if (!authContext || !authContext.userId) {
		return null;
	}

	try {
		const user = await UserRepository.findByClerkUserId(authContext.userId);
		return user?.id ?? null;
	} catch (error) {
		console.error(
			`Failed to get internal user ID for Clerk ID ${authContext.userId}:`,
			error,
		);
		return null;
	}
};
