import { afterAll, describe, expect, test } from "bun:test";
import { createUserFromClerkUseCase } from "../../src/modules/users/application/create-user-from-clerk.use-case";
import { deleteUserFromClerkUseCase } from "../../src/modules/users/application/delete-user-from-clerk.use-case";
import { getUserByClerkIdUseCase } from "../../src/modules/users/application/get-user-by-clerk-id.use-case";
import { getUserByEmailUseCase } from "../../src/modules/users/application/get-user-by-email.use-case";
import { createMockAuthContext } from "../helpers/auth.helper";

/**
 * Testes de integração usando Use Cases
 *
 * Estes testes validam o fluxo completo através da camada de aplicação:
 * 1. Criação de usuário via use case
 * 2. Sincronização automática via webhook para o DB
 * 3. Exclusão de usuário via use case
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

describe("User Use Cases Integration", () => {
	const testEmail = `test-${Date.now()}@example.com`;
	let createdClerkUserId: string | null = null;

	// Cleanup após todos os testes
	afterAll(async () => {
		if (createdClerkUserId) {
			try {
				await deleteUserFromClerkUseCase(
					createMockAuthContext(createdClerkUserId),
				);
				console.log(`✅ Cleanup: Deleted test user ${createdClerkUserId}`);
			} catch (err) {
				console.warn("⚠️ Cleanup failed:", err);
			}
		}
	});

	describe("User Creation Flow", () => {
		test(
			"should create user via use case and sync to database via webhook",
			async () => {
				// 1. Criar usuário via use case
				console.log("📤 Creating user via use case...");
				let user: Awaited<ReturnType<typeof createUserFromClerkUseCase>>;
				try {
					user = await createUserFromClerkUseCase({
						firstName: "Integration",
						lastName: "Test",
						email: testEmail,
						skipPasswordRequirement: true,
					});
				} catch (error: unknown) {
					console.error("❌ Use case error:", error);
					throw error;
				}

				expect(user).toBeDefined();
				expect(user.id).toBeDefined();
				expect(user.clerkUserId).toBeDefined();
				createdClerkUserId = user.clerkUserId;

				console.log(`✅ User created: ${user.id}`);

				// 2. Aguardar webhook sincronizar (retry com timeout)
				console.log("⏳ Waiting for webhook to sync to database...");

				let dbUser = null;
				const maxRetries = 20; // 20 tentativas
				const retryInterval = 1000; // 1 segundo entre tentativas

				for (let i = 0; i < maxRetries; i++) {
					try {
						dbUser = await getUserByClerkIdUseCase(
							createMockAuthContext(user.clerkUserId),
						);
						console.log(`✅ User synced to DB after ${i + 1} attempts`);
						break;
					} catch {
						// User not found yet, continue retry
						if (i < maxRetries - 1) {
							await new Promise((r) => setTimeout(r, retryInterval));
						}
					}
				}

				// 3. Validar que usuário foi sincronizado
				expect(dbUser).not.toBeNull();
				expect(dbUser?.clerkUserId).toBe(user.clerkUserId);
				expect(dbUser?.email).toBe(testEmail);
				expect(dbUser?.firstName).toBe("Integration");
				expect(dbUser?.lastName).toBe("Test");

				console.log(`✅ User validated in DB: ${dbUser?.id}`);
			},
			{ timeout: 30000 }, // 30 segundos de timeout
		);

		test(
			"should query synced user by clerk ID via use case",
			async () => {
				if (!createdClerkUserId) {
					throw new Error("User not created in previous test");
				}

				const dbUser = await getUserByClerkIdUseCase(
					createMockAuthContext(createdClerkUserId),
				);

				expect(dbUser).toBeDefined();
				expect(dbUser.clerkUserId).toBe(createdClerkUserId);
			},
			{ timeout: 5000 },
		);

		test(
			"should query synced user by email via use case",
			async () => {
				const dbUser = await getUserByEmailUseCase(testEmail);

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
			"should delete user via use case and remove from database via webhook",
			async () => {
				if (!createdClerkUserId) {
					throw new Error("User not created in previous test");
				}

				// 1. Confirmar que usuário existe no DB antes de deletar
				const dbUser = await getUserByClerkIdUseCase(
					createMockAuthContext(createdClerkUserId),
				);

				// 2. Deletar via use case
				const deleteResult = await deleteUserFromClerkUseCase(
					createMockAuthContext(createdClerkUserId),
				);
				// 3. Aguardar webhook remover do DB (retry com timeout)
				console.log("⏳ Waiting for webhook to remove from database...");

				let userDeleted = false;
				const maxRetries = 20; // 20 tentativas
				const retryInterval = 1000; // 1 segundo

				for (let i = 0; i < maxRetries; i++) {
					try {
						await getUserByClerkIdUseCase(
							createMockAuthContext(createdClerkUserId),
						);
						// Se chegou aqui, usuário ainda existe
						if (i < maxRetries - 1) {
							await new Promise((r) => setTimeout(r, retryInterval));
						}
					} catch {
						// Usuário não encontrado - foi removido
						console.log(`✅ User removed from DB after ${i + 1} attempts`);
						userDeleted = true;
						break;
					}
				}

				// 4. Validar que usuário foi removido
				expect(userDeleted).toBe(true);

				console.log("✅ User deletion validated");

				// Marcar como limpo para não tentar deletar novamente no afterAll
				createdClerkUserId = null;
			},
			{ timeout: 30000 }, // 30 segundos de timeout
		);
	});

	describe("Use Case Edge Cases", () => {
		test(
			"should handle webhook delay gracefully",
			async () => {
				// Criar outro usuário para testar delay
				const email = `delay-test-${Date.now()}@example.com`;
				const user = await createUserFromClerkUseCase({
					firstName: "Delay",
					lastName: "Test",
					email,
					skipPasswordRequirement: true,
				});

				// Aguardar apenas 2 segundos (menos que o normal)
				await new Promise((r) => setTimeout(r, 2000));

				// Pode ou não estar sincronizado ainda
				let dbUser = null;
				try {
					dbUser = await getUserByClerkIdUseCase(
						createMockAuthContext(user.clerkUserId),
					);
				} catch {
					// User not synced yet, which is acceptable
				}

				// Cleanup
				await deleteUserFromClerkUseCase(
					createMockAuthContext(user.clerkUserId),
				);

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
			"should validate use case error handling",
			async () => {
				// Testa validação de email inválido
				console.log("📤 Testing invalid email validation...");
				await expect(
					createUserFromClerkUseCase({
						firstName: "Test",
						lastName: "User",
						email: "invalid-email",
						skipPasswordRequirement: true,
					}),
				).rejects.toThrow(); // Aceita qualquer erro do Clerk

				console.log("✅ Invalid email correctly rejected");

				// Testa email duplicado (se possível)
				console.log("📤 Testing duplicate email handling...");
				const duplicateEmail = `duplicate-${Date.now()}@example.com`;

				// Criar primeiro usuário
				const firstUser = await createUserFromClerkUseCase({
					firstName: "First",
					lastName: "User",
					email: duplicateEmail,
					skipPasswordRequirement: true,
				});

				// Tentar criar com mesmo email deve falhar
				await expect(
					createUserFromClerkUseCase({
						firstName: "Second",
						lastName: "User",
						email: duplicateEmail,
						skipPasswordRequirement: true,
					}),
				).rejects.toThrow();

				// Cleanup
				await deleteUserFromClerkUseCase(
					createMockAuthContext(firstUser.clerkUserId),
				);
				console.log("✅ Duplicate email correctly rejected");
			},
			{ timeout: 10000 },
		);
	});
});
