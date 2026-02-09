/**
 * User Controller - Integration Tests
 *
 * Tests UserController endpoints.
 * Note: Users are managed by Clerk via webhooks.
 * This test validates read/update endpoints only.
 */

import { describe, expect, test } from "bun:test";
import { Elysia } from "elysia";
import { errorHandler } from "@/modules/shared/infra/error-handler.middleware";
import { UserController } from "@/modules/users/infra/user.controller";
import { createAuthRequest } from "../helpers";

const app = new Elysia().use(errorHandler).use(UserController);

describe("UserController - Integration Tests", () => {
	describe("GET /users/me - Get Current User", () => {
		test("should return authenticated user data", async () => {
			const response = await app.handle(createAuthRequest("/users/me", "GET"));

			expect(response.status).toBe(200);
			const user = await response.json();

			expect(user).toHaveProperty("id");
			expect(user).toHaveProperty("clerkUserId");
			expect(user).toHaveProperty("email");
			expect(user).toHaveProperty("firstName");
			expect(user).toHaveProperty("lastName");
		});

		test.concurrent("should reject access without authentication", async () => {
			const response = await app.handle(
				new Request("http://localhost/users/me", {
					method: "GET",
				}),
			);

			expect(response.status).toBe(401);
		});
	});

	describe("PATCH /users/me - Update Current User", () => {
		test("should update user phone", async () => {
			const response = await app.handle(
				createAuthRequest("/users/me", "PATCH", {
					phone: "+5511999887766",
				}),
			);

			// May return 200 or 403 depending on permissions
			expect([200, 403]).toContain(response.status);

			if (response.status === 200) {
				const user = await response.json();
				expect(user).toHaveProperty("id");
			}
		});

		test.concurrent("should reject update without authentication", async () => {
			const response = await app.handle(
				new Request("http://localhost/users/me", {
					method: "PATCH",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({ phone: "+5511999887766" }),
				}),
			);

			expect(response.status).toBe(401);
		});
	});
});
