/**
 * Configuração Global dos Testes
 *
 * Este arquivo contém configurações compartilhadas entre todos os testes:
 * - Variáveis de ambiente
 * - Timeouts
 * - Hooks globais
 */

// Configurar variáveis de ambiente para testes
process.env.NODE_ENV = "test";

// Token de teste do Clerk (pode ser sobrescrito por .env)
if (!process.env.CLERK_TEST_TOKEN && !process.env.CLER_TEST_TOKEN) {
	console.warn(
		"⚠️  CLERK_TEST_TOKEN não encontrado. Alguns testes podem falhar.",
	);
}

// Configurações globais de timeout para testes
export const TEST_TIMEOUTS = {
	unit: 5000, // 5 segundos
	integration: 30000, // 30 segundos
	e2e: 60000, // 60 segundos
};

// Log de início dos testes
console.log("🧪 Test environment initialized");
console.log(`📦 NODE_ENV: ${process.env.NODE_ENV}`);
console.log(
	`🔑 CLERK_TEST_TOKEN: ${process.env.CLERK_TEST_TOKEN || process.env.CLER_TEST_TOKEN ? "✅ Configured" : "❌ Missing"}`,
);
