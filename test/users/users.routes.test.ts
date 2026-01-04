import { beforeEach, describe, expect, test } from "bun:test";
import { Elysia } from "elysia";
import { errorHandler } from "../../src/modules/shared/infra/error-handler.middleware";
import { UserController } from "../../src/modules/users/infra/user.controller";

describe("User Routes", () => {
	// biome-ignore lint/suspicious/noExplicitAny: typescript error
	let testApp: any;
	const CLERK_TEST_TOKEN = process.env.CLERK_TEST_TOKEN;

	beforeEach(() => {
		// Cria app de teste com UserController e errorHandler global
		testApp = new Elysia().use(errorHandler).use(UserController);
	});

	describe("GET /users/me", () => {
		test("should return current user profile with valid token", async () => {
			console.log("📤 Testing GET /users/me with valid token...");

			const response = await testApp.handle(
				new Request("http://localhost/users/me", {
					method: "GET",
					headers: {
						"Content-Type": "application/json",
						Authorization: `Bearer ${CLERK_TEST_TOKEN}`,
					},
				}),
			);

			console.log(`✅ Response status: ${response.status}`);
			console.log(response);

			expect(response.status).toBe(200);

			const data = await response.json();
			console.log(`📦 Response data: ${JSON.stringify(data, null, 2)}`);
			console.log(`✅ User profile retrieved: ${data.email}`);

			expect(data).toHaveProperty("id");
			expect(data).toHaveProperty("email");
			expect(data).toHaveProperty("clerkUserId");
		});

		test("should return error if user not authenticated", async () => {
			console.log("📤 Testing GET /users/me without authentication...");

			const response = await testApp.handle(
				new Request("http://localhost/users/me", {
					method: "GET",
					headers: {
						"Content-Type": "application/json",
					},
				}),
			);

			const data = await response.text();
			console.log(`📦 Response data: ${JSON.stringify(data, null, 2)}`);
			console.log(`✅ Correctly rejected with status: ${response.status}`);
			expect(response.status).toBe(401);
		});

		test("should return error with invalid token", async () => {
			console.log("📤 Testing GET /users/me with invalid token...");

			const response = await testApp.handle(
				new Request("http://localhost/users/me", {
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

	describe("PATCH /users/me", () => {
		test("should update user profile with appFields", async () => {
			// 1. Obter estado original
			console.log("📤 Getting original profile state...");
			const getOriginalResponse = await testApp.handle(
				new Request("http://localhost/users/me", {
					method: "GET",
					headers: {
						"Content-Type": "application/json",
						Authorization: `Bearer ${CLERK_TEST_TOKEN}`,
					},
				}),
			);
			const originalData = await getOriginalResponse.json();
			console.log(`📋 Original state saved`);

			// 2. Atualizar perfil
			const updateData = {
				appFields: {
					phone: "+5511987654321",
					metadata: { role: "manager" },
				},
			};

			console.log("📤 Testing PATCH /users/me with appFields...");
			console.log(`📝 Update data: ${JSON.stringify(updateData)}`);

			const response = await testApp.handle(
				new Request("http://localhost/users/me", {
					method: "PATCH",
					headers: {
						"Content-Type": "application/json",
						Authorization: `Bearer ${CLERK_TEST_TOKEN}`,
					},
					body: JSON.stringify(updateData),
				}),
			);

			console.log(`✅ Profile updated with status: ${response.status}`);
			expect(response.status).toBe(200);

			const data = await response.json();
			console.log(`📦 Response data: ${JSON.stringify(data, null, 2)}`);
			console.log(`✅ Updated user ID: ${data.id}`);
			expect(data).toHaveProperty("id");

			// 3. Restaurar estado original
			console.log("🔄 Restoring original profile state...");
			const restoreData = {
				appFields: {
					phone: originalData.phone,
					metadata: originalData.metadata,
				},
			};

			const restoreResponse = await testApp.handle(
				new Request("http://localhost/users/me", {
					method: "PATCH",
					headers: {
						"Content-Type": "application/json",
						Authorization: `Bearer ${CLERK_TEST_TOKEN}`,
					},
					body: JSON.stringify(restoreData),
				}),
			);

			console.log(
				`✅ Profile restored to original state (status: ${restoreResponse.status})`,
			);
		});

		test("should update user profile with clerkFields", async () => {
			// 1. Obter estado original
			console.log("📤 Getting original profile state...");
			const getOriginalResponse = await testApp.handle(
				new Request("http://localhost/users/me", {
					method: "GET",
					headers: {
						"Content-Type": "application/json",
						Authorization: `Bearer ${CLERK_TEST_TOKEN}`,
					},
				}),
			);
			const originalData = await getOriginalResponse.json();
			console.log(
				`📋 Original state saved: ${originalData.firstName} ${originalData.lastName}`,
			);

			// 2. Atualizar perfil
			const updateData = {
				clerkFields: {
					firstName: "Johnny",
					lastName: "Doe Jr",
				},
			};

			console.log("📤 Testing PATCH /users/me with clerkFields...");
			console.log(`📝 Update data: ${JSON.stringify(updateData)}`);

			const response = await testApp.handle(
				new Request("http://localhost/users/me", {
					method: "PATCH",
					headers: {
						"Content-Type": "application/json",
						Authorization: `Bearer ${CLERK_TEST_TOKEN}`,
					},
					body: JSON.stringify(updateData),
				}),
			);

			console.log(`✅ Clerk profile updated with status: ${response.status}`);
			expect(response.status).toBe(200);

			const data = await response.json();
			console.log(`📦 Response data: ${JSON.stringify(data, null, 2)}`);
			console.log(`✅ Updated user ID: ${data.id}`);
			expect(data).toHaveProperty("id");

			// 3. Restaurar estado original
			console.log("🔄 Restoring original Clerk profile state...");
			const restoreData = {
				clerkFields: {
					firstName: originalData.firstName,
					lastName: originalData.lastName,
				},
			};

			const restoreResponse = await testApp.handle(
				new Request("http://localhost/users/me", {
					method: "PATCH",
					headers: {
						"Content-Type": "application/json",
						Authorization: `Bearer ${CLERK_TEST_TOKEN}`,
					},
					body: JSON.stringify(restoreData),
				}),
			);

			console.log(
				`✅ Clerk profile restored to original state (status: ${restoreResponse.status})`,
			);
		});

		test("should return error if not authenticated", async () => {
			const updateData = {
				appFields: {
					phone: "+5511987654321",
				},
			};

			console.log("📤 Testing PATCH /users/me without authentication...");

			const response = await testApp.handle(
				new Request("http://localhost/users/me", {
					method: "PATCH",
					headers: {
						"Content-Type": "application/json",
					},
					body: JSON.stringify(updateData),
				}),
			);

			const data = await response.json();
			console.log(`📦 Response data: ${JSON.stringify(data, null, 2)}`);
			console.log(
				`✅ Correctly rejected update without auth: ${response.status}`,
			);
			expect(response.status).toBe(401);
		});
	});
});
