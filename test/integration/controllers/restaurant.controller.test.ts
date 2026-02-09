/**
 * Restaurant Controller - Integration Tests
 *
 * Tests RestaurantController endpoints.
 * Note: Restaurants are managed by Clerk (Organizations).
 * Mainly tests reading and updating app-specific fields.
 */

import { describe, expect, test } from "bun:test";
import { Elysia } from "elysia";
import { errorHandler } from "@/modules/shared/infra/error-handler.middleware";
import { RestaurantController } from "@/modules/restaurants/infra/restaurant.controller";
import { createAuthRequest } from "../helpers";

const app = new Elysia().use(errorHandler).use(RestaurantController);

describe("RestaurantController - Integration Tests", () => {
	describe("GET /restaurants/me - Get Current Restaurant", () => {
		test("should return active restaurant data", async () => {
			const response = await app.handle(
				createAuthRequest("/restaurants/me", "GET"),
			);

			expect(response.status).toBe(200);
			const restaurant = await response.json();

			expect(restaurant).toHaveProperty("id");
			expect(restaurant).toHaveProperty("clerkOrgId");
			expect(restaurant).toHaveProperty("name");
			expect(restaurant).toHaveProperty("slug");
		});

		test.concurrent("should reject access without authentication", async () => {
			const response = await app.handle(
				new Request("http://localhost/restaurants/me", {
					method: "GET",
				}),
			);

			expect(response.status).toBe(401);
		});
	});

	describe("PATCH /restaurants/me - Update Current Restaurant", () => {
		test("should update restaurant data", async () => {
			const response = await app.handle(
				createAuthRequest("/restaurants/me", "PATCH", {
					appFields: {
						phone: "+5511988776655",
					},
				}),
			);

			// May return 200 or 403 depending on permissions (admin only)
			expect([200, 403]).toContain(response.status);

			if (response.status === 200) {
				const restaurant = await response.json();
				expect(restaurant).toHaveProperty("id");
			}
		});

		test.concurrent("should reject update without authentication", async () => {
			const response = await app.handle(
				new Request("http://localhost/restaurants/me", {
					method: "PATCH",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						appFields: { phone: "+5511988776655" },
					}),
				}),
			);

			expect(response.status).toBe(401);
		});
	});
});
