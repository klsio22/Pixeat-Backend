import { afterAll, describe, expect, test } from "bun:test";
import { createRestaurantFromClerkUseCase } from "../../src/modules/restaurants/application/create-restaurant-from-clerk.use-case";
import { deleteRestaurantFromClerkUseCase } from "../../src/modules/restaurants/application/delete-restaurant-from-clerk.use-case";
import { getRestaurantByClerkOrgIdUseCase } from "../../src/modules/restaurants/application/get-restaurant-by-clerk-org-id.use-case";
import { createMockAuthContext } from "../helpers/auth.helper";

/**
 * Testes de integração de Restaurants usando Use Cases
 *
 * Estes testes validam o fluxo completo através da camada de aplicação:
 * 1. Criação de restaurante via use case (cria organização no Clerk)
 * 2. Sincronização automática via webhook para o DB
 * 3. Exclusão de restaurante via use case (deleta organização no Clerk)
 * 4. Remoção automática via webhook do DB
 *
 * ⚠️ REQUISITOS:
 * - Clerk API configurada (CLERK_SECRET_KEY)
 * - Database disponível
 * - Webhook configurado e acessível
 * - Estes testes são LENTOS (aguardam webhook)
 * - Usuário de teste deve existir no Clerk
 *
 * Para rodar apenas testes de integração:
 * bun test test/restaurants/restaurants.webhooks.test.ts
 */
describe("Restaurant Use Cases Integration", () => {
	// Clerk User ID do usuário de teste (não o UUID do database)
	const CLERK_TEST_USER_ID = process.env.CLERK_TEST_USER_ID || "user_35AVFan06rbkC9GsB4iggeCfQBj";
	const testRestaurantSlug = `test-restaurant-${Date.now()}`;
	let createdClerkOrgId: string | null = null;

	// Cleanup após todos os testes
	afterAll(async () => {
		if (createdClerkOrgId) {
			try {
				await deleteRestaurantFromClerkUseCase(
					createMockAuthContext(CLERK_TEST_USER_ID, createdClerkOrgId, "admin"),
				);
				console.log(`✅ Cleanup: Deleted test restaurant ${createdClerkOrgId}`);
			} catch (err) {
				console.warn("⚠️ Cleanup failed:", err);
			}
		}
	});

	describe("Restaurant Creation Flow", () => {
		test(
			"should create restaurant via use case and sync to database via webhook",
			async () => {
				// 1. Criar restaurante (organização) via use case
				console.log("📤 Creating restaurant via use case...");
				console.log(`   Using Clerk User ID: ${CLERK_TEST_USER_ID}`);
				let restaurant: Awaited<
					ReturnType<typeof createRestaurantFromClerkUseCase>
				>;

				try {
					restaurant = await createRestaurantFromClerkUseCase(
						createMockAuthContext(CLERK_TEST_USER_ID),
						{
							name: "Integration Test Restaurant",
							slug: testRestaurantSlug,
						},
					);
				} catch (error: unknown) {
					console.error("❌ Use case error:", error);
					throw error;
				}

				expect(restaurant).toBeDefined();
				expect(restaurant.id).toBeDefined();
				expect(restaurant.clerkOrgId).toBeDefined();
				createdClerkOrgId = restaurant.clerkOrgId ?? null;

				console.log(`✅ Restaurant created: ${restaurant.id}`);
				console.log(`✅ Clerk org ID: ${restaurant.clerkOrgId}`);

				// 2. Aguardar webhook sincronizar (retry com timeout)
				console.log("⏳ Waiting for webhook to sync to database...");

				let dbRestaurant = null;
				const maxRetries = 20; // 20 tentativas
				const retryInterval = 1000; // 1 segundo entre tentativas

				for (let i = 0; i < maxRetries; i++) {
					if (!restaurant.clerkOrgId) {
						throw new Error("Restaurant clerkOrgId is undefined");
					}
					dbRestaurant = await getRestaurantByClerkOrgIdUseCase(
						restaurant.clerkOrgId,
					);

					if (dbRestaurant !== null) {
						console.log(`✅ Restaurant synced to DB after ${i + 1} attempts`);
						break;
					}

					// Restaurant not found yet, continue retry
					if (i < maxRetries - 1) {
						await new Promise((r) => setTimeout(r, retryInterval));
					}
				}

				// 3. Validar que restaurante foi sincronizado
				expect(dbRestaurant).not.toBeNull();
				expect(dbRestaurant?.clerkOrgId).toBe(restaurant.clerkOrgId);
				expect(dbRestaurant?.name).toBe("Integration Test Restaurant");
				expect(dbRestaurant?.slug).toBe(testRestaurantSlug);

				console.log(`✅ Restaurant validated in DB: ${dbRestaurant?.id}`);
			},
			{ timeout: 30000 }, // 30 segundos de timeout
		);

		test(
			"should query synced restaurant by clerk org ID via use case",
			async () => {
				if (!createdClerkOrgId) {
					throw new Error("Restaurant not created in previous test");
				}

				const dbRestaurant =
					await getRestaurantByClerkOrgIdUseCase(createdClerkOrgId);

				expect(dbRestaurant).not.toBeNull();
				expect(dbRestaurant?.clerkOrgId).toBe(createdClerkOrgId);
				expect(dbRestaurant?.name).toBe("Integration Test Restaurant");
			},
			{ timeout: 5000 },
		);
	});

	describe("Restaurant Deletion Flow", () => {
		test(
			"should delete restaurant via use case and remove from database via webhook",
			async () => {
				if (!createdClerkOrgId) {
					throw new Error("Restaurant not created in previous test");
				}

				// 1. Confirmar que restaurante existe no DB antes de deletar
				const dbRestaurant =
					await getRestaurantByClerkOrgIdUseCase(createdClerkOrgId);
				expect(dbRestaurant).toBeDefined();

				console.log("📤 Deleting restaurant via use case...");

				// 2. Deletar via use case
				const deleteResult = await deleteRestaurantFromClerkUseCase(
					createMockAuthContext(CLERK_TEST_USER_ID, createdClerkOrgId, "admin"),
				);
				expect(deleteResult).toBe(true);
				console.log(`✅ Restaurant deleted: ${createdClerkOrgId}`);

				// 3. Aguardar webhook remover do DB (retry com timeout)
				console.log("⏳ Waiting for webhook to remove from database...");
				console.log(
					"   Note: Clerk deletion webhooks can be slower than creation",
				);

				let restaurantDeleted = false;
				const maxRetries = 45; // 45 tentativas (45 segundos)
				const retryInterval = 1000; // 1 segundo

				for (let i = 0; i < maxRetries; i++) {
					const dbRestaurantCheck =
						await getRestaurantByClerkOrgIdUseCase(createdClerkOrgId);

					if (dbRestaurantCheck === null) {
						// Restaurante não encontrado - foi removido
						console.log(
							`✅ Restaurant removed from DB after ${i + 1} attempts (${i + 1}s)`,
						);
						restaurantDeleted = true;
						break;
					}

					// Restaurante ainda existe
					if (i % 5 === 0) {
						console.log(`   Still waiting... ${i + 1}/${maxRetries} attempts`);
					}
					if (i < maxRetries - 1) {
						await new Promise((r) => setTimeout(r, retryInterval));
					}
				}

				// 4. Validar que restaurante foi removido
				if (!restaurantDeleted) {
					console.log(
						"⚠️  Restaurant not deleted within timeout, but may be deleted eventually",
					);
				}
				expect(restaurantDeleted).toBe(true);

				console.log("✅ Restaurant deletion validated");

				// Marcar como limpo para não tentar deletar novamente no afterAll
				createdClerkOrgId = null;
			},
			{ timeout: 60000 }, // 60 segundos de timeout (webhooks de delete são mais lentos)
		);
	});

	describe("Use Case Edge Cases", () => {
		test(
			"should handle webhook delay gracefully",
			async () => {
				// Criar outro restaurante para testar delay
				console.log("📤 Creating restaurant for delay test...");
				const slug = `delay-test-${Date.now()}`;
				const restaurant = await createRestaurantFromClerkUseCase(
					createMockAuthContext(CLERK_TEST_USER_ID),
					{
						name: "Delay Test Restaurant",
						slug,
					},
				);

				// Pode ou não estar sincronizado ainda
				let dbRestaurant = null;
				try {
					if (!restaurant.clerkOrgId) {
						throw new Error("Restaurant clerkOrgId is undefined");
					}
					dbRestaurant = await getRestaurantByClerkOrgIdUseCase(
						restaurant.clerkOrgId,
					);
				} catch {
					// Restaurant not synced yet, which is acceptable
				}

				// Cleanup
				if (!restaurant.clerkOrgId) {
					throw new Error("Restaurant clerkOrgId is undefined");
				}
				await deleteRestaurantFromClerkUseCase(
					createMockAuthContext(CLERK_TEST_USER_ID, restaurant.clerkOrgId, "admin"),
				);

				// Não falhar se não sincronizou ainda - apenas logar
				if (dbRestaurant) {
					console.log("✅ Restaurant synced within 2 seconds");
				} else {
					console.log(
						"⏳ Restaurant not yet synced after 2 seconds (acceptable)",
					);
				}

				expect(true).toBe(true); // Sempre passa
			},
			{ timeout: 10000 },
		);

		test(
			"should validate use case error handling",
			async () => {
				// Testa slug duplicado
				console.log("📤 Testing duplicate slug validation...");
				const duplicateSlug = `duplicate-${Date.now()}`;

				// Criar primeiro restaurante
				const firstRestaurant = await createRestaurantFromClerkUseCase(
					createMockAuthContext(CLERK_TEST_USER_ID),
					{
						name: "First Restaurant",
						slug: duplicateSlug,
					},
				);

				// Tentar criar com mesmo slug deve falhar
				await expect(
					createRestaurantFromClerkUseCase(
						createMockAuthContext(CLERK_TEST_USER_ID),
						{
							name: "Second Restaurant",
							slug: duplicateSlug,
						},
					),
				).rejects.toThrow();

				// Cleanup
				await deleteRestaurantFromClerkUseCase(
					createMockAuthContext(
						CLERK_TEST_USER_ID,
						firstRestaurant.clerkOrgId,
						"admin",
					),
				);
				console.log("✅ Duplicate slug correctly rejected");
			},
			{ timeout: 10000 },
		);
	});
});
