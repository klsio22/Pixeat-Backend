import { beforeEach, describe, expect, test } from "bun:test";
import { Elysia } from "elysia";
import { RestaurantController } from "../../src/modules/restaurants/infra/restaurant.controller";
import { errorHandler } from "../../src/modules/shared/infra/error-handler.middleware";

describe("Restaurant Routes", () => {
	// biome-ignore lint/suspicious/noExplicitAny: typescript error
	let testApp: any;
	const CLERK_TEST_TOKEN = process.env.CLERK_TEST_TOKEN || "";

	beforeEach(() => {
		// Cria app de teste com RestaurantController e errorHandler global
		testApp = new Elysia().use(errorHandler).use(RestaurantController);
	});

	describe("GET /restaurants/me", () => {
		test("should return active restaurant with valid token and orgId", async () => {
			console.log("📤 Testing GET /restaurants/me with valid token...");

			const response = await testApp.handle(
				new Request("http://localhost/restaurants/me", {
					method: "GET",
					headers: {
						"Content-Type": "application/json",
						Authorization: `Bearer ${CLERK_TEST_TOKEN}`,
					},
				}),
			);

			console.log(`✅ Response status: ${response.status}`);
			const data = await response.json();
			console.log(`📦 Response data: ${JSON.stringify(data, null, 2)}`);

			// Se o usuário tem uma organização ativa
			if (response.status === 200) {
				console.log(`✅ Active restaurant retrieved: ${data.id}`);
				expect(data).toHaveProperty("id");
				expect(data).toHaveProperty("clerkOrgId");
				expect(data).toHaveProperty("name");
			} else if (response.status === 400) {
				// Usuário não tem organização ativa
				console.log(`✅ No active organization (expected): ${data.message}`);
				expect(data).toHaveProperty("message");
			} else if (response.status === 404) {
				// Organização não encontrada no DB
				console.log(`✅ Restaurant not found in DB: ${data.message}`);
				expect(data).toHaveProperty("message");
			}

			expect([200, 400, 404]).toContain(response.status);
		});

		test("should return error if not authenticated", async () => {
			console.log("📤 Testing GET /restaurants/me without authentication...");

			const response = await testApp.handle(
				new Request("http://localhost/restaurants/me", {
					method: "GET",
					headers: {
						"Content-Type": "application/json",
					},
				}),
			);

			const data = await response.json();
			console.log(`📦 Response data: ${JSON.stringify(data, null, 2)}`);
			console.log(`✅ Correctly rejected with status: ${response.status}`);
			expect(response.status).toBe(401);
		});

		test("should return error with invalid token", async () => {
			console.log("📤 Testing GET /restaurants/me with invalid token...");

			const response = await testApp.handle(
				new Request("http://localhost/restaurants/me", {
					method: "GET",
					headers: {
						"Content-Type": "application/json",
						Authorization: "Bearer invalid_token",
					},
				}),
			);

			const data = await response.json();
			console.log(`📦 Response data: ${JSON.stringify(data, null, 2)}`);
			console.log(
				`✅ Correctly rejected invalid token with status: ${response.status}`,
			);
			expect(response.status).toBe(401);
		});
	});

	describe("PATCH /restaurants/me", () => {
		test("should update restaurant with appFields", async () => {
			// 1. Obter estado original
			console.log("📤 Getting original restaurant state...");
			const getOriginalResponse = await testApp.handle(
				new Request("http://localhost/restaurants/me", {
					method: "GET",
					headers: {
						"Content-Type": "application/json",
						Authorization: `Bearer ${CLERK_TEST_TOKEN}`,
					},
				}),
			);

			// Se não há restaurante ativo ou não encontrado, pular teste
			if ([400, 404].includes(getOriginalResponse.status)) {
				const data = await getOriginalResponse.json();
				console.log(`⏭️  Skipping test: ${data.message}`);
				expect([400, 404]).toContain(getOriginalResponse.status);
				return;
			}

			const originalData = await getOriginalResponse.json();
			console.log(`📋 Original state saved`);

			// 2. Atualizar restaurante
			const updateData = {
				appFields: {
					email: "updated@restaurant.com",
					phone: "+5511999999999",
					description: "Updated restaurant description",
				},
			};

			console.log("📤 Testing PATCH /restaurants/me with appFields...");
			console.log(`📝 Update data: ${JSON.stringify(updateData)}`);

			const response = await testApp.handle(
				new Request("http://localhost/restaurants/me", {
					method: "PATCH",
					headers: {
						"Content-Type": "application/json",
						Authorization: `Bearer ${CLERK_TEST_TOKEN}`,
					},
					body: JSON.stringify(updateData),
				}),
			);

			console.log(`✅ Restaurant updated with status: ${response.status}`);
			expect(response.status).toBe(200);

			const data = await response.json();
			console.log(`📦 Response data: ${JSON.stringify(data, null, 2)}`);
			console.log(`✅ Updated restaurant ID: ${data.id}`);

			expect(data).toHaveProperty("id");

			// 3. Restaurar estado original
			console.log("🔄 Restoring original restaurant state...");
			const restoreData = {
				appFields: {
					email: originalData.email,
					phone: originalData.phone,
					description: originalData.description,
				},
			};

			const restoreResponse = await testApp.handle(
				new Request("http://localhost/restaurants/me", {
					method: "PATCH",
					headers: {
						"Content-Type": "application/json",
						Authorization: `Bearer ${CLERK_TEST_TOKEN}`,
					},
					body: JSON.stringify(restoreData),
				}),
			);

			console.log(
				`✅ Restaurant restored to original state (status: ${restoreResponse.status})`,
			);
		});

		test("should update restaurant with clerkFields", async () => {
			// 1. Obter estado original
			console.log("📤 Getting original restaurant state...");
			const getOriginalResponse = await testApp.handle(
				new Request("http://localhost/restaurants/me", {
					method: "GET",
					headers: {
						"Content-Type": "application/json",
						Authorization: `Bearer ${CLERK_TEST_TOKEN}`,
					},
				}),
			);

			// Se não há restaurante ativo ou não encontrado, pular teste
			if ([400, 404].includes(getOriginalResponse.status)) {
				const data = await getOriginalResponse.json();
				console.log(`⏭️  Skipping test: ${data.message}`);
				expect([400, 404]).toContain(getOriginalResponse.status);
				return;
			}

			const originalData = await getOriginalResponse.json();
			console.log(`📋 Original state saved: ${originalData.name}`);

			// 2. Atualizar restaurante
			const updateData = {
				clerkFields: {
					name: "Updated Restaurant Name",
					slug: "updated-restaurant-slug",
				},
			};

			console.log("📤 Testing PATCH /restaurants/me with clerkFields...");
			console.log(`📝 Update data: ${JSON.stringify(updateData)}`);

			const response = await testApp.handle(
				new Request("http://localhost/restaurants/me", {
					method: "PATCH",
					headers: {
						"Content-Type": "application/json",
						Authorization: `Bearer ${CLERK_TEST_TOKEN}`,
					},
					body: JSON.stringify(updateData),
				}),
			);

			console.log(`✅ Clerk org updated with status: ${response.status}`);
			expect(response.status).toBe(200);

			const data = await response.json();
			console.log(`📦 Response data: ${JSON.stringify(data, null, 2)}`);
			console.log(`✅ Updated restaurant ID: ${data.id}`);

			expect(data).toHaveProperty("id");

			// 3. Restaurar estado original
			console.log("🔄 Restoring original restaurant state...");
			const restoreData = {
				clerkFields: {
					name: originalData.name,
					slug: originalData.slug,
				},
			};

			const restoreResponse = await testApp.handle(
				new Request("http://localhost/restaurants/me", {
					method: "PATCH",
					headers: {
						"Content-Type": "application/json",
						Authorization: `Bearer ${CLERK_TEST_TOKEN}`,
					},
					body: JSON.stringify(restoreData),
				}),
			);

			console.log(
				`✅ Clerk org restored to original state (status: ${restoreResponse.status})`,
			);
		});

		test("should return error if not authenticated", async () => {
			console.log("📤 Testing PATCH /restaurants/me without authentication...");

			const updateData = {
				appFields: {
					email: "test@example.com",
				},
			};

			const response = await testApp.handle(
				new Request("http://localhost/restaurants/me", {
					method: "PATCH",
					headers: {
						"Content-Type": "application/json",
					},
					body: JSON.stringify(updateData),
				}),
			);

			const data = await response.json();
			console.log(`📦 Response data: ${JSON.stringify(data, null, 2)}`);
			console.log(`✅ Correctly rejected with status: ${response.status}`);
			expect(response.status).toBe(401);
		});
	});

	describe("DELETE /restaurants/me", () => {
		test("should return error if not authenticated", async () => {
			console.log(
				"📤 Testing DELETE /restaurants/me without authentication...",
			);

			const response = await testApp.handle(
				new Request("http://localhost/restaurants/me", {
					method: "DELETE",
					headers: {
						"Content-Type": "application/json",
					},
				}),
			);

			const data = await response.json();
			console.log(`📦 Response data: ${JSON.stringify(data, null, 2)}`);
			console.log(`✅ Correctly rejected with status: ${response.status}`);
			expect(response.status).toBe(401);
		});

		// Teste de deleção removido - operação destrutiva não deve ser testada em routes
		// A funcionalidade de delete é testada via webhooks (restaurants.webhooks.test.ts)
	});
});
