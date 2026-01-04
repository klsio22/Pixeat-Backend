import type { SessionAuthObject } from "elysia-clerk";

/**
 * Extrai o userId do token JWT de teste
 * O token é um JWT que pode ser decodificado para obter o claim 'sub' (userId)
 */
export function getTestUserId(): string {
    const token = process.env.CLERK_TEST_TOKEN;
    if (!token) {
        throw new Error("CLERK_TEST_TOKEN não está configurado");
    }

    try {
        // Decodificar o payload do JWT (segunda parte)
        const parts = token.split(".");
        if (parts.length !== 3) {
            throw new Error("Token JWT inválido");
        }

        const payload = JSON.parse(
            Buffer.from(parts[1], "base64").toString("utf-8"),
        );

        if (!payload.sub) {
            throw new Error("Token JWT não contém claim 'sub' (userId)");
        }

        return payload.sub;
    } catch (error) {
        throw new Error(`Erro ao decodificar CLERK_TEST_TOKEN: ${error}`);
    }
}

/**
 * Extrai o orgId do token JWT de teste
 * O token é um JWT que pode ser decodificado para obter o claim 'org_id'
 */
export function getTestOrgId(): string | undefined {
    const token = process.env.CLERK_TEST_TOKEN;
    if (!token) {
        return undefined;
    }

    try {
        const parts = token.split(".");
        if (parts.length !== 3) {
            return undefined;
        }

        const payload = JSON.parse(
            Buffer.from(parts[1], "base64").toString("utf-8"),
        );

        return payload.org_id;
    } catch {
        return undefined;
    }
}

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
