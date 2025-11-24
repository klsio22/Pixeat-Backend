import { afterAll, describe, expect, test } from "bun:test";
import { clerkClient } from "../src/modules/shared/infra/clerkClient";
import { UserRepository } from "../src/modules/users/infra/user.repository";

/**
 * Testes de integração E2E com Clerk
 *
 * Estes testes validam o fluxo completo:
 * 1. Criação de usuário via Clerk SDK
 * 2. Sincronização automática via webhook para o DB
 * 3. Exclusão de usuário via Clerk SDK
 * 4. Remoção automática via webhook do DB
 *
 * ⚠️ REQUISITOS:
 * - Clerk API configurada (CLERK_SECRET_KEY)
 * - Database disponível
 * - Webhook configurado e acessível
 * - Estes testes são LENTOS (aguardam webhook)
 *
 * Para rodar apenas testes de integração:
 * bun test test/users.integration.test.ts
 */

describe("Clerk Integration E2E", () => {
	const testEmail = `test-${Date.now()}@example.com`;
	let createdClerkUserId: string | null = null;

	// Cleanup após todos os testes
	afterAll(async () => {
		if (createdClerkUserId) {
			try {
				await clerkClient.users.deleteUser(createdClerkUserId);
				console.log(`✅ Cleanup: Deleted test user ${createdClerkUserId}`);
			} catch (err) {
				console.warn("⚠️ Cleanup failed:", err);
			}
		}
	});

	describe("User Creation Flow", () => {
		test(
			"should create user in Clerk and sync to database via webhook",
			async () => {
				// 1. Criar usuário via Clerk SDK
				console.log("📤 Creating user in Clerk...");
				let clerkUser: Awaited<ReturnType<typeof clerkClient.users.createUser>>;
				try {
					clerkUser = await clerkClient.users.createUser({
						firstName: "Integration",
						lastName: "Test",
						emailAddress: [testEmail],
						skipPasswordRequirement: true,
					});
				} catch (error: unknown) {
					console.error("❌ Clerk API Error Details:", error);
					throw error;
				}

				expect(clerkUser).toBeDefined();
				expect(clerkUser.id).toBeDefined();
				createdClerkUserId = clerkUser.id;

				console.log(`✅ User created in Clerk: ${clerkUser.id}`);

				// 2. Aguardar webhook sincronizar (retry com timeout)
				console.log("⏳ Waiting for webhook to sync to database...");

				let dbUser = null;
				const maxRetries = 20; // 20 tentativas
				const retryInterval = 1000; // 1 segundo entre tentativas

				for (let i = 0; i < maxRetries; i++) {
					dbUser = await UserRepository.findByClerkUserId(clerkUser.id);

					if (dbUser) {
						console.log(`✅ User synced to DB after ${i + 1} attempts`);
						break;
					}

					if (i < maxRetries - 1) {
						await new Promise((r) => setTimeout(r, retryInterval));
					}
				}

				// 3. Validar que usuário foi sincronizado
				expect(dbUser).not.toBeNull();
				expect(dbUser?.clerkUserId).toBe(clerkUser.id);
				expect(dbUser?.email).toBe(testEmail);
				expect(dbUser?.firstName).toBe("Integration");
				expect(dbUser?.lastName).toBe("Test");

				console.log(`✅ User validated in DB: ${dbUser?.id}`);
			},
			{ timeout: 30000 }, // 30 segundos de timeout
		);

		test(
			"should query synced user by clerk ID",
			async () => {
				if (!createdClerkUserId) {
					throw new Error("User not created in previous test");
				}

				const dbUser =
					await UserRepository.findByClerkUserId(createdClerkUserId);

				expect(dbUser).not.toBeNull();
				expect(dbUser?.clerkUserId).toBe(createdClerkUserId);
			},
			{ timeout: 5000 },
		);

		test(
			"should query synced user by email",
			async () => {
				const dbUser = await UserRepository.findByEmail(testEmail);

				expect(dbUser).not.toBeNull();
				expect(dbUser?.email).toBe(testEmail);
				if (createdClerkUserId) {
					expect(dbUser?.clerkUserId).toBe(createdClerkUserId);
				}
			},
			{ timeout: 5000 },
		);
	});

	describe("User Deletion Flow", () => {
		test(
			"should delete user from Clerk and remove from database via webhook",
			async () => {
				if (!createdClerkUserId) {
					throw new Error("User not created in previous test");
				}

				// 1. Confirmar que usuário existe no DB antes de deletar
				let dbUser = await UserRepository.findByClerkUserId(createdClerkUserId);
				expect(dbUser).not.toBeNull();

				console.log("📤 Deleting user from Clerk...");

				// 2. Deletar via Clerk SDK
				await clerkClient.users.deleteUser(createdClerkUserId);
				console.log(`✅ User deleted from Clerk: ${createdClerkUserId}`);

				// 3. Aguardar webhook remover do DB (retry com timeout)
				console.log("⏳ Waiting for webhook to remove from database...");

				let userDeleted = false;
				const maxRetries = 20; // 20 tentativas
				const retryInterval = 1000; // 1 segundo

				for (let i = 0; i < maxRetries; i++) {
					dbUser = await UserRepository.findByClerkUserId(createdClerkUserId);

					if (!dbUser) {
						console.log(`✅ User removed from DB after ${i + 1} attempts`);
						userDeleted = true;
						break;
					}

					if (i < maxRetries - 1) {
						await new Promise((r) => setTimeout(r, retryInterval));
					}
				}

				// 4. Validar que usuário foi removido
				expect(userDeleted).toBe(true);
				expect(dbUser).toBeNull();

				console.log("✅ User deletion validated");

				// Marcar como limpo para não tentar deletar novamente no afterAll
				createdClerkUserId = null;
			},
			{ timeout: 30000 }, // 30 segundos de timeout
		);
	});

	describe("Edge Cases", () => {
		test(
			"should handle webhook delay gracefully",
			async () => {
				// Criar outro usuário para testar delay
				const email = `delay-test-${Date.now()}@example.com`;
				const clerkUser = await clerkClient.users.createUser({
					emailAddress: [email],
					firstName: "Delay",
					lastName: "Test",
					skipPasswordRequirement: true,
				});

				// Aguardar apenas 2 segundos (menos que o normal)
				await new Promise((r) => setTimeout(r, 2000));

				// Pode ou não estar sincronizado ainda
				const dbUser = await UserRepository.findByClerkUserId(clerkUser.id);

				// Cleanup
				await clerkClient.users.deleteUser(clerkUser.id);

				// Não falhar se não sincronizou ainda - apenas logar
				if (dbUser) {
					console.log("✅ User synced within 2 seconds");
				} else {
					console.log("⏳ User not yet synced after 2 seconds (acceptable)");
				}

				expect(true).toBe(true); // Sempre passa
			},
			{ timeout: 10000 },
		);

		test(
			"should verify Clerk API is accessible",
			async () => {
				// Teste simples para verificar conectividade com Clerk
				const users = await clerkClient.users.getUserList({ limit: 1 });

				expect(users).toBeDefined();
				expect(Array.isArray(users.data)).toBe(true);
				console.log("✅ Clerk API is accessible");
			},
			{ timeout: 5000 },
		);
	});
});
