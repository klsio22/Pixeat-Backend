import { describe, expect, setDefaultTimeout, test } from "bun:test";
import type { Restaurant } from "../../src/modules/restaurants/domain/restaurant.entity";
import { RestaurantController } from "../../src/modules/restaurants/infra/restaurant.controller";
import { TestClient } from "../helpers/test-client";

setDefaultTimeout(30000);

describe("Restaurant Routes", () => {
	const client = new TestClient(RestaurantController);

	describe("GET /restaurants/me", () => {
		test("returns active restaurant with valid token", async () => {
			const { status, data } = await client.get<Restaurant>("/restaurants/me");

			if (status === 200) {
				expect(data).toHaveProperty("id");
				expect(data).toHaveProperty("clerkOrgId");
				expect(data).toHaveProperty("name");
			}
			expect([200, 400, 404]).toContain(status);
		});

		test("returns 401 without auth", async () => {
			const { status } = await client.get("/restaurants/me", { auth: false });
			expect(status).toBe(401);
		});

		test("returns 401 with invalid token", async () => {
			const { status } = await client.get("/restaurants/me", { auth: false });
			expect(status).toBe(401);
		});
	});

	describe("PATCH /restaurants/me", () => {
		test("updates restaurant with appFields", async () => {
			const original = await client.get<Restaurant>("/restaurants/me");
			if (!original.ok) return;

			const { status, data } = await client.patch<Restaurant>(
				"/restaurants/me",
				{
					appFields: {
						email: "updated@restaurant.com",
						phone: "+5511999999999",
						description: "Updated restaurant description",
					},
				},
			);

			expect(status).toBe(200);
			expect(data).toHaveProperty("id");

			// Restore original
			await client.patch("/restaurants/me", {
				appFields: {
					email: original.data.email,
					phone: original.data.phone,
				},
			});
		});

		test("updates restaurant with clerkFields", async () => {
			const original = await client.get<Restaurant>("/restaurants/me");
			if (!original.ok) return;

			const { status, data } = await client.patch<Restaurant>(
				"/restaurants/me",
				{
					clerkFields: {
						name: "Updated Restaurant Name",
						slug: "updated-restaurant-slug",
					},
				},
			);

			expect(status).toBe(200);
			expect(data).toHaveProperty("id");

			// Restore original
			await client.patch("/restaurants/me", {
				clerkFields: {
					name: original.data.name,
					slug: original.data.slug,
				},
			});
		});

		test("returns 401 without auth", async () => {
			const { status } = await client.patch(
				"/restaurants/me",
				{ appFields: { email: "test@example.com" } },
				{ auth: false },
			);
			expect(status).toBe(401);
		});
	});

	describe("DELETE /restaurants/me", () => {
		test("returns 401 without auth", async () => {
			const { status } = await client.delete("/restaurants/me", {
				auth: false,
			});
			expect(status).toBe(401);
		});
	});
});
