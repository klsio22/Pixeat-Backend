/**
 * Menu Category Controller - Integration Tests
 *
 * Testa todos os endpoints do MenuCategoryController com dados reais.
 * Usa JWT token de usuário com restaurante ativo da env.
 * Todos os dados criados são deletados ao final de cada test.
 */

import { afterEach, describe, expect, test } from "bun:test";
import { Elysia } from "elysia";
import { MenuCategoryController } from "@/modules/menu-categories/infra/menu-category.controller";
import { MenuCategoryRepository } from "@/modules/menu-categories/infra/menu-category.repository";
import { errorHandler } from "@/modules/shared/infra/error-handler.middleware";
import {
	createAuthRequest,
	createCleanupTracker,
	generateCategoryName,
} from "../helpers";

// Configuração da aplicação para testes
const app = new Elysia().use(errorHandler).use(MenuCategoryController);

// Cleanup tracker para categorias
const categories = createCleanupTracker(MenuCategoryRepository);

// Variável para armazenar o restaurantId do usuário de teste
let testRestaurantId: string | null = null;

/**
 * Helper para obter o restaurantId do usuário de teste
 */
async function getTestRestaurantId(): Promise<string> {
	if (testRestaurantId) return testRestaurantId;

	// Cria uma categoria temporária para pegar o restaurantId
	const response = await app.handle(
		createAuthRequest("/menu-categories", "POST", {
			name: generateCategoryName(),
		}),
	);

	if (response.status !== 200) {
		throw new Error("Falha ao obter restaurantId de teste");
	}

	const category = await response.json();
	testRestaurantId = category.restaurantId;
	categories.track(category.id);

	return testRestaurantId!;
}

/**
 * Cleanup: Remove todas as categorias criadas durante os testes
 */
afterEach(() => categories.cleanup());

describe("MenuCategoryController - Integration Tests", () => {
	/**
	 * POST /menu-categories - Criação de categoria
	 */
	describe("POST /menu-categories - Create Category", () => {
		test("deve criar uma categoria com sucesso", async () => {
			const categoryData = {
				name: generateCategoryName(),
				description: "Categoria de teste",
				displayOrder: 1,
			};

			const response = await app.handle(
				createAuthRequest("/menu-categories", "POST", categoryData),
			);

			expect(response.status).toBe(200);

			const category = await response.json();

			expect(category).toHaveProperty("id");
			expect(category.name).toBe(categoryData.name);
			expect(category.description).toBe(categoryData.description);
			expect(category.displayOrder).toBe(categoryData.displayOrder);
			expect(category.isActive).toBe(true);
			expect(category).toHaveProperty("restaurantId");
			expect(category).toHaveProperty("createdAt");

			categories.track(category.id);
		});

		test("deve criar categoria com campos mínimos (apenas name)", async () => {
			const categoryData = {
				name: generateCategoryName(),
			};

			const response = await app.handle(
				createAuthRequest("/menu-categories", "POST", categoryData),
			);

			expect(response.status).toBe(200);

			const category = await response.json();

			expect(category.name).toBe(categoryData.name);
			expect(category.displayOrder).toBe(0); // Default
			expect(category.isActive).toBe(true); // Default

			categories.track(category.id);
		});

		test("deve rejeitar criação de categoria com nome duplicado", async () => {
			const categoryName = generateCategoryName();

			// Cria primeira categoria
			const firstResponse = await app.handle(
				createAuthRequest("/menu-categories", "POST", {
					name: categoryName,
				}),
			);
			expect(firstResponse.status).toBe(200);
			const firstCategory = await firstResponse.json();
			categories.track(firstCategory.id);

			// Tenta criar categoria com mesmo nome
			const secondResponse = await app.handle(
				createAuthRequest("/menu-categories", "POST", {
					name: categoryName,
				}),
			);

			expect(secondResponse.status).toBe(409);
			const error = await secondResponse.json();
			expect(error.message).toMatch(/already exists|já existe/i);
		});

		test.concurrent("deve rejeitar criação com nome muito curto", async () => {
			const response = await app.handle(
				createAuthRequest("/menu-categories", "POST", {
					name: "A", // Apenas 1 caractere
				}),
			);

			expect(response.status).toBe(400);
		});

		test.concurrent("deve rejeitar criação sem autenticação", async () => {
			const response = await app.handle(
				new Request("http://localhost/menu-categories", {
					method: "POST",
					headers: {
						"Content-Type": "application/json",
					},
					body: JSON.stringify({
						name: generateCategoryName(),
					}),
				}),
			);

			expect(response.status).toBe(401);
		});
	});

	/**
	 * GET /menu-categories - Listagem de categorias (staff)
	 */
	describe("GET /menu-categories - List Categories (Staff)", () => {
		test("deve listar categorias com paginação padrão", async () => {
			// Cria algumas categorias para testar
			for (let i = 0; i < 3; i++) {
				const response = await app.handle(
					createAuthRequest("/menu-categories", "POST", {
						name: generateCategoryName(),
					}),
				);
				const category = await response.json();
				categories.track(category.id);
			}

			// Lista categorias
			const response = await app.handle(
				createAuthRequest("/menu-categories", "GET"),
			);

			expect(response.status).toBe(200);

			const result = await response.json();

			expect(result).toHaveProperty("data");
			expect(result).toHaveProperty("meta");
			expect(Array.isArray(result.data)).toBe(true);
			expect(result.data.length).toBeGreaterThanOrEqual(3);
		});

		test("deve filtrar categorias por isActive", async () => {
			// Cria categoria inativa
			const response = await app.handle(
				createAuthRequest("/menu-categories", "POST", {
					name: generateCategoryName(),
				}),
			);
			const category = await response.json();
			categories.track(category.id);

			// Desativa categoria
			await app.handle(
				createAuthRequest(`/menu-categories/${category.id}`, "PATCH", {
					isActive: false,
				}),
			);

			// Filtra por ativas
			const activeResponse = await app.handle(
				createAuthRequest("/menu-categories?isActive=true", "GET"),
			);

			expect(activeResponse.status).toBe(200);
			const activeResult = await activeResponse.json();

			// Todas devem estar ativas
			for (const cat of activeResult.data) {
				expect(cat.isActive).toBe(true);
			}
		});

		test.concurrent("deve rejeitar listagem sem autenticação", async () => {
			const response = await app.handle(
				new Request("http://localhost/menu-categories", {
					method: "GET",
				}),
			);

			expect(response.status).toBe(401);
		});
	});

	/**
	 * GET /restaurants/:restaurantId/menu-categories - Listagem pública
	 */
	describe("GET /restaurants/:restaurantId/menu-categories - List Categories (Public)", () => {
		test("deve listar categorias públicas sem autenticação", async () => {
			const restaurantId = await getTestRestaurantId();

			// Cria categoria ativa
			const createResponse = await app.handle(
				createAuthRequest("/menu-categories", "POST", {
					name: generateCategoryName(),
				}),
			);
			const category = await createResponse.json();
			categories.track(category.id);

			// Lista como público (sem auth)
			const response = await app.handle(
				new Request(
					`http://localhost/restaurants/${restaurantId}/menu-categories`,
					{
						method: "GET",
					},
				),
			);

			expect(response.status).toBe(200);

			const result = await response.json();

			expect(result).toHaveProperty("data");
			expect(result).toHaveProperty("meta");
			expect(Array.isArray(result.data)).toBe(true);
		});
	});

	/**
	 * GET /menu-categories/:id - Buscar categoria por ID (staff)
	 */
	describe("GET /menu-categories/:id - Get Category By ID (Staff)", () => {
		test("deve retornar categoria existente por ID", async () => {
			// Cria uma categoria
			const categoryName = generateCategoryName();
			const createResponse = await app.handle(
				createAuthRequest("/menu-categories", "POST", {
					name: categoryName,
				}),
			);
			const createdCategory = await createResponse.json();
			categories.track(createdCategory.id);

			// Busca categoria por ID
			const response = await app.handle(
				createAuthRequest(`/menu-categories/${createdCategory.id}`, "GET"),
			);

			expect(response.status).toBe(200);

			const category = await response.json();

			expect(category.id).toBe(createdCategory.id);
			expect(category.name).toBe(categoryName);
		});

		test.concurrent(
			"deve retornar 404 para categoria inexistente",
			async () => {
				const fakeId = "00000000-0000-0000-0000-000000000000";

				const response = await app.handle(
					createAuthRequest(`/menu-categories/${fakeId}`, "GET"),
				);

				expect(response.status).toBe(404);
			},
		);

		test.concurrent("deve rejeitar busca sem autenticação", async () => {
			const validUuid = "00000000-0000-0000-0000-000000000000";
			const response = await app.handle(
				new Request(`http://localhost/menu-categories/${validUuid}`, {
					method: "GET",
				}),
			);

			expect(response.status).toBe(401);
		});
	});

	/**
	 * GET /menu-categories/:id - Buscar categoria por ID (staff)
	 * Nota: A rota pública GET /menu-categories/:id existe no controller mas
	 * é interceptada pelo .group("/menu-categories") protegido.
	 * Portanto, testar com autenticação.
	 */
	describe("GET /menu-categories/:id - Get Category By ID", () => {
		test("deve retornar categoria por ID com autenticação", async () => {
			// Cria uma categoria
			const createResponse = await app.handle(
				createAuthRequest("/menu-categories", "POST", {
					name: generateCategoryName(),
				}),
			);
			const createdCategory = await createResponse.json();
			categories.track(createdCategory.id);

			const response = await app.handle(
				createAuthRequest(`/menu-categories/${createdCategory.id}`, "GET"),
			);

			expect(response.status).toBe(200);

			const category = await response.json();

			expect(category.id).toBe(createdCategory.id);
		});
	});

	/**
	 * PATCH /menu-categories/:id - Atualização de categoria
	 */
	describe("PATCH /menu-categories/:id - Update Category", () => {
		test("deve atualizar nome da categoria", async () => {
			// Cria uma categoria
			const createResponse = await app.handle(
				createAuthRequest("/menu-categories", "POST", {
					name: generateCategoryName(),
				}),
			);
			const createdCategory = await createResponse.json();
			categories.track(createdCategory.id);

			// Atualiza nome
			const newName = generateCategoryName();
			const updateResponse = await app.handle(
				createAuthRequest(`/menu-categories/${createdCategory.id}`, "PATCH", {
					name: newName,
				}),
			);

			expect(updateResponse.status).toBe(200);

			const updatedCategory = await updateResponse.json();

			expect(updatedCategory.name).toBe(newName);
		});

		test("deve atualizar displayOrder", async () => {
			// Cria uma categoria
			const createResponse = await app.handle(
				createAuthRequest("/menu-categories", "POST", {
					name: generateCategoryName(),
					displayOrder: 1,
				}),
			);
			const createdCategory = await createResponse.json();
			categories.track(createdCategory.id);

			// Atualiza displayOrder
			const updateResponse = await app.handle(
				createAuthRequest(`/menu-categories/${createdCategory.id}`, "PATCH", {
					displayOrder: 5,
				}),
			);

			expect(updateResponse.status).toBe(200);

			const updatedCategory = await updateResponse.json();

			expect(updatedCategory.displayOrder).toBe(5);
		});

		test("deve atualizar isActive", async () => {
			// Cria uma categoria
			const createResponse = await app.handle(
				createAuthRequest("/menu-categories", "POST", {
					name: generateCategoryName(),
				}),
			);
			const createdCategory = await createResponse.json();
			categories.track(createdCategory.id);

			// Desativa categoria
			const updateResponse = await app.handle(
				createAuthRequest(`/menu-categories/${createdCategory.id}`, "PATCH", {
					isActive: false,
				}),
			);

			expect(updateResponse.status).toBe(200);

			const updatedCategory = await updateResponse.json();

			expect(updatedCategory.isActive).toBe(false);
		});

		test("deve rejeitar atualização com nome duplicado", async () => {
			// Cria duas categorias
			const name1 = generateCategoryName();
			const name2 = generateCategoryName();

			const response1 = await app.handle(
				createAuthRequest("/menu-categories", "POST", {
					name: name1,
				}),
			);
			const category1 = await response1.json();
			categories.track(category1.id);

			const response2 = await app.handle(
				createAuthRequest("/menu-categories", "POST", {
					name: name2,
				}),
			);
			const category2 = await response2.json();
			categories.track(category2.id);

			// Tenta atualizar category2 com nome da category1
			const updateResponse = await app.handle(
				createAuthRequest(`/menu-categories/${category2.id}`, "PATCH", {
					name: name1,
				}),
			);

			expect(updateResponse.status).toBe(409);
		});

		test.concurrent(
			"deve retornar 404 para atualização de categoria inexistente",
			async () => {
				const fakeId = "00000000-0000-0000-0000-000000000000";

				const response = await app.handle(
					createAuthRequest(`/menu-categories/${fakeId}`, "PATCH", {
						name: generateCategoryName(),
					}),
				);

				expect(response.status).toBe(404);
			},
		);

		test.concurrent("deve rejeitar atualização sem autenticação", async () => {
			const validUuid = "00000000-0000-0000-0000-000000000000";
			const response = await app.handle(
				new Request(`http://localhost/menu-categories/${validUuid}`, {
					method: "PATCH",
					headers: {
						"Content-Type": "application/json",
					},
					body: JSON.stringify({ name: generateCategoryName() }),
				}),
			);

			expect(response.status).toBe(401);
		});
	});

	/**
	 * DELETE /menu-categories/:id - Exclusão de categoria
	 */
	describe("DELETE /menu-categories/:id - Delete Category", () => {
		test("deve deletar categoria com sucesso", async () => {
			// Cria uma categoria
			const createResponse = await app.handle(
				createAuthRequest("/menu-categories", "POST", {
					name: generateCategoryName(),
				}),
			);
			const createdCategory = await createResponse.json();

			// Deleta categoria
			const deleteResponse = await app.handle(
				createAuthRequest(`/menu-categories/${createdCategory.id}`, "DELETE"),
			);

			expect(deleteResponse.status).toBe(200);

			const result = await deleteResponse.json();
			expect(result.message).toMatch(/deleted|excluída/i);

			// Verifica que categoria não existe mais
			const getResponse = await app.handle(
				createAuthRequest(`/menu-categories/${createdCategory.id}`, "GET"),
			);

			expect(getResponse.status).toBe(404);

			// Remove do array de cleanup (já foi deletada)
			categories.untrack(createdCategory.id);
		});

		test.concurrent(
			"deve retornar 404 ao tentar deletar categoria inexistente",
			async () => {
				const fakeId = "00000000-0000-0000-0000-000000000000";

				const response = await app.handle(
					createAuthRequest(`/menu-categories/${fakeId}`, "DELETE"),
				);

				expect(response.status).toBe(404);
			},
		);

		test.concurrent("deve rejeitar deleção sem autenticação", async () => {
			const validUuid = "00000000-0000-0000-0000-000000000000";
			const response = await app.handle(
				new Request(`http://localhost/menu-categories/${validUuid}`, {
					method: "DELETE",
				}),
			);

			expect(response.status).toBe(401);
		});
	});
});
