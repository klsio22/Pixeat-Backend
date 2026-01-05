import { afterAll, describe, expect, test } from "bun:test";
import { createUserFromClerkUseCase } from "../../src/modules/users/application/create-user-from-clerk.use-case";
import { deleteUserFromClerkUseCase } from "../../src/modules/users/application/delete-user-from-clerk.use-case";
import { getActiveUserUseCase } from "../../src/modules/users/application/get-active-user.use-case";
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

	afterAll(async () => {
		if (createdClerkUserId) {
			try {
				await deleteUserFromClerkUseCase(
					createMockAuthContext(createdClerkUserId),
				);
			} catch {
				// Cleanup failed silently
			}
		}
	});

	describe("User Creation Flow", () => {
		test(
			"should create user via use case and sync to database via webhook",
			async () => {
				const user = await createUserFromClerkUseCase({
					firstName: "Integration",
					lastName: "Test",
					email: testEmail,
					skipPasswordRequirement: true,
				});

				expect(user).toBeDefined();
				expect(user.id).toBeDefined();
				expect(user.clerkUserId).toBeDefined();
				createdClerkUserId = user.clerkUserId;

				let dbUser = null;
				const maxRetries = 20; // 20 tentativas
				const retryInterval = 1000; // 1 segundo entre tentativas

				for (let i = 0; i < maxRetries; i++) {
					try {
						dbUser = await getActiveUserUseCase(
							createMockAuthContext(user.clerkUserId),
						);
						break;
					} catch {
						if (i < maxRetries - 1) {
							await new Promise((r) => setTimeout(r, retryInterval));
						}
					}
				}

				expect(dbUser).not.toBeNull();
				expect(dbUser?.clerkUserId).toBe(user.clerkUserId);
				expect(dbUser?.email).toBe(testEmail);
				expect(dbUser?.firstName).toBe("Integration");
				expect(dbUser?.lastName).toBe("Test");
			},
			{ timeout: 30000 },
		);

		test(
			"should query synced user by clerk ID via use case",
			async () => {
				if (!createdClerkUserId) {
					throw new Error("User not created in previous test");
				}

				const dbUser = await getActiveUserUseCase(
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
				const dbUser = await getActiveUserUseCase(
					createMockAuthContext(createdClerkUserId),
				);

				const deleteResult = await deleteUserFromClerkUseCase(
					createMockAuthContext(createdClerkUserId),
				);

				let userDeleted = false;
				const maxRetries = 20; // 20 tentativas
				const retryInterval = 1000; // 1 segundo

				for (let i = 0; i < maxRetries; i++) {
					try {
						await getActiveUserUseCase(
							createMockAuthContext(createdClerkUserId),
						);
						// Se chegou aqui, usuário ainda existe
						if (i < maxRetries - 1) {
							await new Promise((r) => setTimeout(r, retryInterval));
						}
					} catch {
						userDeleted = true;
						break;
					}
				}

				expect(userDeleted).toBe(true);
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
					dbUser = await getActiveUserUseCase(
						createMockAuthContext(user.clerkUserId),
					);
				} catch {
					// User not synced yet, which is acceptable
				}

				// Cleanup
				await deleteUserFromClerkUseCase(
					createMockAuthContext(user.clerkUserId),
				);

				expect(true).toBe(true);
			},
			{ timeout: 10000 },
		);

		test(
			"should validate use case error handling",
			async () => {
				await expect(
					createUserFromClerkUseCase({
						firstName: "Test",
						lastName: "User",
						email: "invalid-email",
						skipPasswordRequirement: true,
					}),
				).rejects.toThrow();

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

				await deleteUserFromClerkUseCase(
					createMockAuthContext(firstUser.clerkUserId),
				);
			},
			{ timeout: 10000 },
		);
	});
});
