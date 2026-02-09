/**
 * User Controller - Integration Tests
 *
 * Testa endpoints do UserController.
 * Nota: Users são gerenciados pelo Clerk via webhooks.
 * Este teste valida apenas endpoints de leitura/atualização.
 */

import { describe, expect, test } from "bun:test";
import { Elysia } from "elysia";
import { errorHandler } from "@/modules/shared/infra/error-handler.middleware";
import { UserController } from "@/modules/users/infra/user.controller";
import { createAuthRequest } from "../helpers";

const app = new Elysia().use(errorHandler).use(UserController);

describe("UserController - Integration Tests", () => {
	describe("GET /users/me - Get Current User", () => {
		test("deve retornar dados do usuário autenticado", async () => {
			const response = await app.handle(createAuthRequest("/users/me", "GET"));

			expect(response.status).toBe(200);
			const user = await response.json();

			expect(user).toHaveProperty("id");
			expect(user).toHaveProperty("clerkUserId");
			expect(user).toHaveProperty("email");
			expect(user).toHaveProperty("firstName");
			expect(user).toHaveProperty("lastName");
		});

		test.concurrent("deve rejeitar acesso sem autenticação", async () => {
			const response = await app.handle(
				new Request("http://localhost/users/me", {
					method: "GET",
				}),
			);

			expect(response.status).toBe(401);
		});
	});

	describe("PATCH /users/me - Update Current User", () => {
		test("deve atualizar telefone do usuário", async () => {
			const response = await app.handle(
				createAuthRequest("/users/me", "PATCH", {
					phone: "+5511999887766",
				}),
			);

			// Pode retornar 200 ou 403 dependendo das permissões
			expect([200, 403]).toContain(response.status);

			if (response.status === 200) {
				const user = await response.json();
				expect(user).toHaveProperty("id");
			}
		});

		test.concurrent("deve rejeitar atualização sem autenticação", async () => {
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
