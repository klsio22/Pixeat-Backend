import { clerkPlugin } from "elysia-clerk";

/**
 * Plugin de autenticação Clerk para Elysia
 *
 * Configura o plugin elysia-clerk com as variáveis de ambiente
 * e adiciona contexto de auth, clerk e error às rotas
 *
 * Uso:
 * - auth(): retorna { userId, orgId, sessionId, etc }
 * - clerk: cliente Clerk para operações no backend
 * - error(code): retorna erro HTTP
 */
export const authPlugin = clerkPlugin();
