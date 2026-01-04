import type { SessionAuthObject } from "elysia-clerk";

/**
 * Helper para criar um authContext mockado para testes de integração
 *
 * Este helper simula um objeto SessionAuthObject do Clerk para permitir
 * testar use-cases que requerem autenticação sem fazer login real.
 *
 * @param userId - Clerk user ID (ex: "user_abc123")
 * @param orgId - Clerk organization ID (opcional, ex: "org_xyz789")
 * @param orgRole - Papel do usuário na organização (padrão: "admin")
 * @returns SessionAuthObject mockado
 *
 * @example
 * ```typescript
 * // Mock para operações de usuário
 * const authContext = createMockAuthContext("user_abc123");
 *
 * // Mock para operações de organização
 * const authContext = createMockAuthContext("user_abc123", "org_xyz789", "admin");
 * ```
 */
export function createMockAuthContext(
    userId: string,
    orgId?: string,
    orgRole: "admin" = "admin",
): SessionAuthObject {
    return {
        userId,
        orgId: orgId ?? undefined,
        orgRole,
        sessionId: "test_session",
        sessionClaims: {} as any,
        sessionStatus: "active",
        actor: undefined,
        orgSlug: undefined,
        orgPermissions: undefined,
        has: () => false,
        factorVerificationAge: [0, 0],
        tokenType: "session_token",
        getToken: async () => null,
        debug: () => ({}),
        isAuthenticated: true,
    };
}
