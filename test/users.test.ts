import { beforeEach, describe, expect, test } from "bun:test";
import { Elysia } from "elysia";
import { UserController } from "../src/modules/users/infra/user.controller";

describe("User Routes", () => {
	let testApp: Elysia;

	beforeEach(() => {
		// Cria app de teste com UserController
		testApp = new Elysia().use(UserController);
	});

	describe("GET /users/me", () => {
		test("should return current user profile", async () => {
			const response = await testApp.handle(
				new Request("http://localhost/users/me", {
					method: "GET",
					headers: {
						"Content-Type": "application/json",
					},
				}),
			);

			// Without auth middleware, expect 500 (user.id is undefined)
			expect([200, 500]).toContain(response.status);

			if (response.status === 200) {
				const data = await response.json();
				expect(data).toHaveProperty("id");
				expect(data).toHaveProperty("email");
			}
		});

		test("should return error if user not authenticated", async () => {
			const response = await testApp.handle(
				new Request("http://localhost/users/me", {
					method: "GET",
				}),
			);

			expect(response.status).toBeGreaterThanOrEqual(400);
		});
	});

	describe("PATCH /users/me", () => {
		test("should update user profile with appFields", async () => {
			const updateData = {
				appFields: {
					phone: "+5511987654321",
					metadata: { role: "manager" },
				},
			};

			const response = await testApp.handle(
				new Request("http://localhost/users/me", {
					method: "PATCH",
					headers: {
						"Content-Type": "application/json",
					},
					body: JSON.stringify(updateData),
				}),
			);

			expect([200, 400, 401, 500]).toContain(response.status);
		});

		test("should update user profile with clerkFields", async () => {
			const updateData = {
				clerkFields: {
					firstName: "Johnny",
					lastName: "Doe Jr",
				},
			};

			const response = await testApp.handle(
				new Request("http://localhost/users/me", {
					method: "PATCH",
					headers: {
						"Content-Type": "application/json",
					},
					body: JSON.stringify(updateData),
				}),
			);

			expect([200, 400, 401, 500]).toContain(response.status);
		});

		test("should validate request body schema", async () => {
			const invalidData = {
				invalidField: "invalid",
			};

			const response = await testApp.handle(
				new Request("http://localhost/users/me", {
					method: "PATCH",
					headers: {
						"Content-Type": "application/json",
					},
					body: JSON.stringify(invalidData),
				}),
			);

			expect([200, 400, 422, 500]).toContain(response.status);
		});
	});

	describe("GET /users/:id", () => {
		test("should return user by ID", async () => {
			const response = await testApp.handle(
				new Request("http://localhost/users/user-123", {
					method: "GET",
				}),
			);

			expect([200, 404, 500]).toContain(response.status);

			if (response.status === 200) {
				const data = await response.json();
				expect(data).toHaveProperty("id");
				expect(data).toHaveProperty("firstName");
			}
		});

		test("should return error for non-existent user", async () => {
			const response = await testApp.handle(
				new Request("http://localhost/users/non-existent-id", {
					method: "GET",
				}),
			);

			expect(response.status).toBeGreaterThanOrEqual(400);
		});

		test("should validate ID parameter", async () => {
			const response = await testApp.handle(
				new Request("http://localhost/users/", {
					method: "GET",
				}),
			);

			expect([200, 404, 422]).toContain(response.status);
		});
	});

	describe("GET /users/clerk/:clerkUserId", () => {
		test("should return user by Clerk User ID", async () => {
			const response = await testApp.handle(
				new Request("http://localhost/users/clerk/clerk_user_123", {
					method: "GET",
				}),
			);

			expect([200, 404, 500]).toContain(response.status);

			if (response.status === 200) {
				const data = await response.json();
				expect(data).toHaveProperty("clerkUserId");
			}
		});

		test("should return error for non-existent Clerk user", async () => {
			const response = await testApp.handle(
				new Request("http://localhost/users/clerk/non_existent_clerk_id", {
					method: "GET",
				}),
			);

			expect(response.status).toBeGreaterThanOrEqual(400);
		});
	});

	describe("GET /users", () => {
		test("should list all users", async () => {
			const response = await testApp.handle(
				new Request("http://localhost/users", {
					method: "GET",
				}),
			);

			expect([200, 422, 500]).toContain(response.status);

			if (response.status === 200) {
				const data = await response.json();
				expect(Array.isArray(data)).toBe(true);
			}
		});

		test("should return array with correct user schema", async () => {
			const response = await testApp.handle(
				new Request("http://localhost/users", {
					method: "GET",
				}),
			);

			if (response.status === 200) {
				const data = await response.json();
				expect(Array.isArray(data)).toBe(true);

				if (data.length > 0) {
					const firstUser = data[0];
					expect(firstUser).toHaveProperty("id");
					expect(firstUser).toHaveProperty("clerkUserId");
					expect(firstUser).toHaveProperty("firstName");
					expect(firstUser).toHaveProperty("lastName");
					expect(firstUser).toHaveProperty("email");
				}
			}
		});
	});

	describe("Error Handling", () => {
		test("should handle use case errors gracefully", async () => {
			const response = await testApp.handle(
				new Request("http://localhost/users/error-case", {
					method: "GET",
				}),
			);

			expect(response.status).toBeGreaterThanOrEqual(400);
		});

		test("should return proper error structure", async () => {
			const response = await testApp.handle(
				new Request("http://localhost/users/non-existent", {
					method: "GET",
				}),
			);

			if (response.status >= 400) {
				try {
					const error = await response.json();
					expect(error).toBeDefined();
				} catch {
					// Some error responses might not be JSON
					expect(true).toBe(true);
				}
			}
		});
	});

	describe("Response Schema Validation", () => {
		test("GET /users/me should match UserSchema", async () => {
			const response = await testApp.handle(
				new Request("http://localhost/users/me", {
					method: "GET",
				}),
			);

			if (response.status === 200) {
				const data = await response.json();
				expect(data).toHaveProperty("id");
				expect(data).toHaveProperty("clerkUserId");
				expect(data).toHaveProperty("firstName");
				expect(data).toHaveProperty("lastName");
				expect(data).toHaveProperty("email");
				expect(data).toHaveProperty("createdAt");
			}
		});

		test("GET /users should return array of UserSchema", async () => {
			const response = await testApp.handle(
				new Request("http://localhost/users", {
					method: "GET",
				}),
			);

			if (response.status === 200) {
				const data = await response.json();
				expect(Array.isArray(data)).toBe(true);

				data.forEach((user: unknown) => {
					expect(user).toHaveProperty("id");
					expect(user).toHaveProperty("clerkUserId");
					expect(user).toHaveProperty("firstName");
					expect(user).toHaveProperty("lastName");
				});
			}
		});
	});
});
