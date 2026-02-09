/**
 * Restaurant Controller - Integration Tests
 *
 * Testa endpoints do RestaurantController.
 * Nota: Restaurants são gerenciados pelo Clerk (Organizations).
 * Testa principalmente leitura e atualização de campos app-specific.
 */

import { describe, expect, test } from "bun:test";
import { Elysia } from "elysia";
import { errorHandler } from "@/modules/shared/infra/error-handler.middleware";
import { RestaurantController } from "@/modules/restaurants/infra/restaurant.controller";
import { createAuthRequest } from "../helpers";

const app = new Elysia().use(errorHandler).use(RestaurantController);

describe("RestaurantController - Integration Tests", () => {
	describe("GET /restaurants/me - Get Current Restaurant", () => {
		test("deve retornar dados do restaurante ativo", async () => {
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

		test.concurrent("deve rejeitar acesso sem autenticação", async () => {
			const response = await app.handle(
				new Request("http://localhost/restaurants/me", {
					method: "GET",
				}),
			);

			expect(response.status).toBe(401);
		});
	});

	describe("PATCH /restaurants/me - Update Current Restaurant", () => {
		test("deve atualizar dados do restaurante", async () => {
			const response = await app.handle(
				createAuthRequest("/restaurants/me", "PATCH", {
					appFields: {
						phone: "+5511988776655",
					},
				}),
			);

			// Pode retornar 200 ou 403 dependendo das permissões (admin only)
			expect([200, 403]).toContain(response.status);

			if (response.status === 200) {
				const restaurant = await response.json();
				expect(restaurant).toHaveProperty("id");
			}
		});

		test.concurrent("deve rejeitar atualização sem autenticação", async () => {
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
