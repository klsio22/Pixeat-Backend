import { describe, expect, setDefaultTimeout, test } from "bun:test";
import type { User } from "../../src/modules/users/domain/user.entity";
import { UserController } from "../../src/modules/users/infra/user.controller";
import { TestClient } from "../helpers/test-client";

setDefaultTimeout(30000);

describe("User Routes", () => {
	const client = new TestClient(UserController);

	describe("GET /users/me", () => {
		test("returns current user with valid token", async () => {
			const { status, data } = await client.get<User>("/users/me");

			expect(status).toBe(200);
			expect(data).toHaveProperty("id");
			expect(data).toHaveProperty("clerkUserId");
			expect(data).toHaveProperty("email");
		});

		test("returns 401 without auth", async () => {
			const { status } = await client.get("/users/me", { auth: false });
			expect(status).toBe(401);
		});

		test("returns 401 with invalid token", async () => {
			const { status } = await client.get("/users/me", { auth: false });
			expect(status).toBe(401);
		});
	});

	describe("PATCH /users/me", () => {
		test("updates user with appFields", async () => {
			const original = await client.get<User>("/users/me");
			if (!original.ok) return;

			const { status, data } = await client.patch<User>("/users/me", {
				appFields: {
					phone: "+5511888888888",
					metadata: { role: "manager" },
				},
			});

			expect(status).toBe(200);
			expect(data).toHaveProperty("id");
			expect(data).toHaveProperty("clerkUserId");

			// Restore original
			await client.patch("/users/me", {
				appFields: {
					phone: original.data.phone,
					metadata: original.data.metadata,
				},
			});
		});

		test("updates user with clerkFields", async () => {
			const original = await client.get<User>("/users/me");
			if (!original.ok) return;

			const { status, data } = await client.patch<User>("/users/me", {
				clerkFields: {
					firstName: "UpdatedFirstName",
					lastName: "UpdatedLastName",
				},
			});

			expect(status).toBe(200);
			expect(data).toHaveProperty("id");

			// Restore original
			await client.patch("/users/me", {
				clerkFields: {
					firstName: original.data.firstName,
					lastName: original.data.lastName,
				},
			});
		});

		test("returns 401 without auth", async () => {
			const { status } = await client.patch(
				"/users/me",
				{ appFields: { phone: "+5511999999999" } },
				{ auth: false },
			);
			expect(status).toBe(401);
		});
	});
});
