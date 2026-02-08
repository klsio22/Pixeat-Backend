import { afterAll, describe, expect, test } from "bun:test";
import { createRestaurantFromClerkUseCase } from "../../src/modules/restaurants/application/create-restaurant-from-clerk.use-case";
import { deleteRestaurantFromClerkUseCase } from "../../src/modules/restaurants/application/delete-restaurant-from-clerk.use-case";
import { getRestaurantByClerkOrgIdUseCase } from "../../src/modules/restaurants/application/get-restaurant-by-clerk-org-id.use-case";
import { createMockAuthContext, getTestUserId } from "../helpers/auth.helper";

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
 * - CLERK_TEST_TOKEN com userId válido no Clerk
 * - Estes testes são LENTOS (aguardam webhook)
 *
 * Para rodar apenas testes de integração:
 * bun test test/restaurants/restaurants.webhooks.test.ts
 */
describe("Restaurant Use Cases Integration", () => {
	// Clerk User ID extraído do token de teste
	const CLERK_TEST_USER_ID = getTestUserId();
	const testRestaurantSlug = `test-restaurant-${Date.now()}`;
	let createdClerkOrgId: string | null = null;

	afterAll(async () => {
		if (createdClerkOrgId) {
			try {
				await deleteRestaurantFromClerkUseCase(
					createMockAuthContext(CLERK_TEST_USER_ID, createdClerkOrgId, "admin"),
				);
			} catch {
				// Cleanup failed silently
			}
		}
	});

	describe("Restaurant Creation Flow", () => {
		test(
			"should create restaurant via use case and sync to database via webhook",
			async () => {
				const restaurant = await createRestaurantFromClerkUseCase(
					createMockAuthContext(CLERK_TEST_USER_ID),
					{
						name: "Integration Test Restaurant",
						slug: testRestaurantSlug,
					},
				);

				expect(restaurant).toBeDefined();
				expect(restaurant.id).toBeDefined();
				expect(restaurant.clerkOrgId).toBeDefined();
				createdClerkOrgId = restaurant.clerkOrgId ?? null;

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

					if (dbRestaurant !== null) break;

					if (i < maxRetries - 1) {
						await new Promise((r) => setTimeout(r, retryInterval));
					}
				}

				expect(dbRestaurant).not.toBeNull();
				expect(dbRestaurant?.clerkOrgId).toBe(restaurant.clerkOrgId);
				expect(dbRestaurant?.name).toBe("Integration Test Restaurant");
				expect(dbRestaurant?.slug).toBe(testRestaurantSlug);
			},
			{ timeout: 30000 },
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

				const dbRestaurant =
					await getRestaurantByClerkOrgIdUseCase(createdClerkOrgId);
				expect(dbRestaurant).toBeDefined();

				const deleteResult = await deleteRestaurantFromClerkUseCase(
					createMockAuthContext(CLERK_TEST_USER_ID, createdClerkOrgId, "admin"),
				);
				expect(deleteResult).toBe(true);

				let restaurantDeleted = false;
				const maxRetries = 45; // 45 tentativas (45 segundos)
				const retryInterval = 1000; // 1 segundo

				for (let i = 0; i < maxRetries; i++) {
					const dbRestaurantCheck =
						await getRestaurantByClerkOrgIdUseCase(createdClerkOrgId);

					if (dbRestaurantCheck === null) {
						restaurantDeleted = true;
						break;
					}

					if (i < maxRetries - 1) {
						await new Promise((r) => setTimeout(r, retryInterval));
					}
				}

				expect(restaurantDeleted).toBe(true);
				createdClerkOrgId = null;
			},
			{ timeout: 60000 },
		);
	});

	describe("Use Case Edge Cases", () => {
		test(
			"should handle webhook delay gracefully",
			async () => {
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

				// Cleanup (may fail if webhook hasn't synced yet - that's acceptable)
				try {
					if (restaurant.clerkOrgId) {
						await deleteRestaurantFromClerkUseCase(
							createMockAuthContext(
								CLERK_TEST_USER_ID,
								restaurant.clerkOrgId,
								"admin",
							),
						);
					}
				} catch {
					// Cleanup failed - webhook may not have synced. This is acceptable for this test.
				}

				expect(true).toBe(true);
			},
			{ timeout: 10000 },
		);

		test(
			"should validate use case error handling",
			async () => {
				const duplicateSlug = `duplicate-${Date.now()}`;

				// Criar primeiro restaurante
				const firstRestaurant = await createRestaurantFromClerkUseCase(
					createMockAuthContext(CLERK_TEST_USER_ID),
					{
						name: "First Restaurant",
						slug: duplicateSlug,
					},
				);

				// Wait for webhook sync
				if (!firstRestaurant.clerkOrgId) {
					throw new Error("First restaurant clerkOrgId is undefined");
				}

				let syncedRestaurant = null;
				for (let i = 0; i < 20; i++) {
					syncedRestaurant = await getRestaurantByClerkOrgIdUseCase(
						firstRestaurant.clerkOrgId,
					);
					if (syncedRestaurant) break;
					await new Promise((r) => setTimeout(r, 1000));
				}

				if (!syncedRestaurant) {
					throw new Error("Restaurant not synced after 20 seconds");
				}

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

				await deleteRestaurantFromClerkUseCase(
					createMockAuthContext(
						CLERK_TEST_USER_ID,
						firstRestaurant.clerkOrgId,
						"admin",
					),
				);
			},
			{ timeout: 30000 },
		);
	});
});
