/**
 * Table Controller - Integration Tests
 *
 * Testa todos os endpoints do TableController com dados reais.
 * Usa JWT token de usuário com restaurante ativo da env.
 * Todos os dados criados são deletados ao final de cada test.
 */

import { afterEach, describe, expect, test } from "bun:test";
import { Elysia } from "elysia";
import { errorHandler } from "@/modules/shared/infra/error-handler.middleware";
import { TableController } from "@/modules/tables/infra/table.controller";
import { TableRepository } from "@/modules/tables/infra/table.repository";
import {
	createAuthRequest,
	createCleanupTracker,
	generateTableNumber,
} from "../helpers";

const app = new Elysia().use(errorHandler).use(TableController);

const tables = createCleanupTracker(TableRepository);

afterEach(() => tables.cleanup());

describe("TableController - Integration Tests", () => {
	/**
	 * POST /tables - Criação de mesa
	 */
	describe("POST /tables - Create Table", () => {
		// Testes que criam recursos: sequenciais para evitar race conditions no cleanup
		test("deve criar uma mesa com sucesso", async () => {
			const randomNumber = generateTableNumber();
			const tableData = {
				number: randomNumber,
				capacity: 4,
				status: "available" as const,
				location: {
					zone: "main",
					section: "A",
					floor: 1,
				},
			};

			const response = await app.handle(
				createAuthRequest("/tables", "POST", tableData),
			);

			expect(response.status).toBe(200);

			const table = await response.json();

			// Validações
			expect(table).toHaveProperty("id");
			expect(table.number).toBe(tableData.number);
			expect(table.capacity).toBe(tableData.capacity);
			expect(table.status).toBe(tableData.status);
			expect(table.location).toEqual(tableData.location);
			expect(table).toHaveProperty("restaurantId");
			expect(table).toHaveProperty("createdAt");

			// Salva ID para cleanup
			tables.track(table.id);
		});

		test("deve criar mesa com campos mínimos (apenas number e capacity)", async () => {
			const randomNumber = generateTableNumber();
			const tableData = {
				number: randomNumber,
				capacity: 6,
			};

			const response = await app.handle(
				createAuthRequest("/tables", "POST", tableData),
			);

			expect(response.status).toBe(200);

			const table = await response.json();

			expect(table.number).toBe(tableData.number);
			expect(table.capacity).toBe(tableData.capacity);
			expect(table.status).toBe("available"); // Status padrão

			tables.track(table.id);
		});

		test("deve rejeitar criação de mesa com número duplicado", async () => {
			const randomNumber = generateTableNumber();
			const tableData = {
				number: randomNumber,
				capacity: 4,
			};

			// Cria primeira mesa
			const firstResponse = await app.handle(
				createAuthRequest("/tables", "POST", tableData),
			);
			expect(firstResponse.status).toBe(200);
			const firstTable = await firstResponse.json();
			tables.track(firstTable.id);

			// Tenta criar mesa com mesmo número
			const secondResponse = await app.handle(
				createAuthRequest("/tables", "POST", tableData),
			);

			expect(secondResponse.status).toBe(409);
			const error = await secondResponse.json();
			expect(error.message).toMatch(/already exists|já existe/i);
		});

		// ✅ Concurrent: apenas validação, não toca banco
		test.concurrent("deve rejeitar criação com número inválido (< 1)", async () => {
			const tableData = {
				number: 0,
				capacity: 4,
			};

			const response = await app.handle(
				createAuthRequest("/tables", "POST", tableData),
			);

			expect(response.status).toBe(400);
		});

		// ✅ Concurrent: apenas validação, não toca banco
		test.concurrent("deve rejeitar criação com capacidade inválida (< 1)", async () => {
			const tableData = {
				number: generateTableNumber(),
				capacity: 0,
			};

			const response = await app.handle(
				createAuthRequest("/tables", "POST", tableData),
			);

			expect(response.status).toBe(400);
		});

		// ✅ Concurrent: apenas validação, não toca banco
		test.concurrent("deve rejeitar criação sem autenticação", async () => {
			const tableData = {
				number: generateTableNumber(),
				capacity: 4,
			};

			const response = await app.handle(
				new Request("http://localhost/tables", {
					method: "POST",
					headers: {
						"Content-Type": "application/json",
					},
					body: JSON.stringify(tableData),
				}),
			);

			expect(response.status).toBe(401);
		});
	});

	/**
	 * GET /tables - Listagem de mesas (com paginação e filtros)
	 */
	describe("GET /tables - List Tables", () => {
		// ⚠️ Sequencial: cria múltiplas mesas e depois lista (pode conflitar com outros testes)
		test("deve listar mesas com paginação padrão", async () => {
			// Cria algumas mesas para testar
			const baseNumber = generateTableNumber();
			const testTables = [
				{ number: baseNumber, capacity: 2 },
				{ number: baseNumber + 1, capacity: 4 },
				{ number: baseNumber + 2, capacity: 6 },
			];

			for (const tableData of testTables) {
				const response = await app.handle(
					createAuthRequest("/tables", "POST", tableData),
				);
				const table = await response.json();
				tables.track(table.id);
			}

			// Lista mesas
			const response = await app.handle(createAuthRequest("/tables", "GET"));

			expect(response.status).toBe(200);

			const result = await response.json();

			expect(result).toHaveProperty("data");
			expect(result).toHaveProperty("meta");
			expect(Array.isArray(result.data)).toBe(true);
			expect(result.data.length).toBeGreaterThanOrEqual(3);
			expect(result.meta).toHaveProperty("total");
			expect(result.meta).toHaveProperty("page");
			expect(result.meta).toHaveProperty("limit");
			expect(result.meta).toHaveProperty("totalPages");
		});

		// ⚠️ Sequencial: cria múltiplas mesas e depois lista (pode conflitar)
		test("deve respeitar paginação (limit e page)", async () => {
			// Cria 5 mesas
			const baseNumber = generateTableNumber();
			for (let i = 0; i < 5; i++) {
				const response = await app.handle(
					createAuthRequest("/tables", "POST", { number: baseNumber + i, capacity: 4 }),
				);
				const table = await response.json();
				tables.track(table.id);
			}

			// Busca primeira página (limit=2)
			const response = await app.handle(
				createAuthRequest("/tables?page=1&limit=2", "GET"),
			);

			expect(response.status).toBe(200);

			const result = await response.json();

			expect(result.data.length).toBeLessThanOrEqual(2);
			expect(result.meta.page).toBe(1);
			expect(result.meta.limit).toBe(2);
		});

		// ⚠️ Sequencial: cria mesas e depois filtra (pode ver mesas de outros testes)
		test("deve filtrar mesas por status", async () => {
			// Cria mesas com diferentes status
			const baseNumber = generateTableNumber();
			const response1 = await app.handle(
				createAuthRequest("/tables", "POST", {
					number: baseNumber,
					capacity: 4,
					status: "available",
				}),
			);
			const table1 = await response1.json();
			tables.track(table1.id);

			const response2 = await app.handle(
				createAuthRequest("/tables", "POST", {
					number: baseNumber + 1,
					capacity: 4,
					status: "occupied",
				}),
			);
			const table2 = await response2.json();
			tables.track(table2.id);

			// Filtra por status "occupied"
			const response = await app.handle(
				createAuthRequest("/tables?status=occupied", "GET"),
			);

			expect(response.status).toBe(200);

			const result = await response.json();

			// Todas as mesas retornadas devem ter status "occupied"
			expect(result.data.length).toBeGreaterThanOrEqual(1);
			for (const table of result.data) {
				expect(table.status).toBe("occupied");
			}
		});

		// ⚠️ Sequencial: cria mesas e depois filtra (pode ver mesas de outros testes)
		test("deve filtrar mesas por zona", async () => {
			// Cria mesas em diferentes zonas
			const baseNumber = generateTableNumber();
			const response1 = await app.handle(
				createAuthRequest("/tables", "POST", {
					number: baseNumber,
					capacity: 4,
					location: { zone: "terrace" },
				}),
			);
			const table1 = await response1.json();
			tables.track(table1.id);

			const response2 = await app.handle(
				createAuthRequest("/tables", "POST", {
					number: baseNumber + 1,
					capacity: 4,
					location: { zone: "indoor" },
				}),
			);
			const table2 = await response2.json();
			tables.track(table2.id);

			// Filtra por zona "terrace"
			const response = await app.handle(
				createAuthRequest("/tables?zone=terrace", "GET"),
			);

			expect(response.status).toBe(200);

			const result = await response.json();

			// Todas as mesas retornadas devem ter zona "terrace"
			expect(result.data.length).toBeGreaterThanOrEqual(1);
			for (const table of result.data) {
				expect(table.location?.zone).toBe("terrace");
			}
		});

		// ✅ Concurrent: apenas validação, não toca banco
		test.concurrent("deve rejeitar listagem sem autenticação", async () => {
			const response = await app.handle(
				new Request("http://localhost/tables", {
					method: "GET",
				}),
			);

			expect(response.status).toBe(401);
		});
	});

	/**
	 * GET /tables/:id - Buscar mesa por ID
	 */
	describe("GET /tables/:id - Get Table By ID", () => {
		test("deve retornar mesa existente por ID", async () => {
			// Cria uma mesa
			const tableNumber = generateTableNumber();
			const createResponse = await app.handle(
				createAuthRequest("/tables", "POST", {
					number: tableNumber,
					capacity: 4,
				}),
			);
			const createdTable = await createResponse.json();
			tables.track(createdTable.id);

			// Busca mesa por ID
			const response = await app.handle(
				createAuthRequest(`/tables/${createdTable.id}`, "GET"),
			);

			expect(response.status).toBe(200);

			const table = await response.json();

			expect(table.id).toBe(createdTable.id);
			expect(table.number).toBe(tableNumber);
			expect(table.capacity).toBe(4);
		});

		// ✅ Concurrent: apenas consulta com UUID fake, não toca banco
		test.concurrent("deve retornar 404 para mesa inexistente", async () => {
			const fakeId = "00000000-0000-0000-0000-000000000000";

			const response = await app.handle(
				createAuthRequest(`/tables/${fakeId}`, "GET"),
			);

			expect(response.status).toBe(404);
		});

		// ✅ Concurrent: apenas validação, não toca banco
		test.concurrent("deve rejeitar busca com ID inválido (não-UUID)", async () => {
			const response = await app.handle(
				createAuthRequest("/tables/invalid-id", "GET"),
			);

			expect(response.status).toBe(400);
		});

		// ✅ Concurrent: apenas validação, não toca banco
		test.concurrent("deve rejeitar busca sem autenticação", async () => {
			// Precisa ser um UUID válido para passar a validação do formato
			const validUuid = "00000000-0000-0000-0000-000000000000";
			const response = await app.handle(
				new Request(`http://localhost/tables/${validUuid}`, {
					method: "GET",
				}),
			);

			expect(response.status).toBe(401);
		});
	});

	/**
	 * PATCH /tables/:id - Atualização de mesa
	 */
	describe("PATCH /tables/:id - Update Table", () => {
		test("deve atualizar número da mesa", async () => {
			// Cria uma mesa
			const initialNumber = generateTableNumber();
			const createResponse = await app.handle(
				createAuthRequest("/tables", "POST", {
					number: initialNumber,
					capacity: 4,
				}),
			);
			const createdTable = await createResponse.json();
			tables.track(createdTable.id);

			// Atualiza número
			const newNumber = generateTableNumber();
			const updateResponse = await app.handle(
				createAuthRequest(`/tables/${createdTable.id}`, "PATCH", {
					number: newNumber,
				}),
			);

			expect(updateResponse.status).toBe(200);

			const updatedTable = await updateResponse.json();

			expect(updatedTable.number).toBe(newNumber);
			expect(updatedTable.capacity).toBe(4); // Não mudou
		});

		test("deve atualizar capacidade da mesa", async () => {
			// Cria uma mesa
			const createResponse = await app.handle(
				createAuthRequest("/tables", "POST", {
					number: generateTableNumber(),
					capacity: 4,
				}),
			);

			expect(createResponse.status).toBe(200);
			const createdTable = await createResponse.json();

			if (createdTable.id) {
				tables.track(createdTable.id);
			}

			// Atualiza capacidade
			const updateResponse = await app.handle(
				createAuthRequest(`/tables/${createdTable.id}`, "PATCH", {
					capacity: 8,
				}),
			);

			expect(updateResponse.status).toBe(200);

			const updatedTable = await updateResponse.json();

			expect(updatedTable.capacity).toBe(8);
		});

		test("deve atualizar status da mesa", async () => {
			// Cria uma mesa
			const createResponse = await app.handle(
				createAuthRequest("/tables", "POST", {
					number: generateTableNumber(),
					capacity: 4,
					status: "available",
				}),
			);
			const createdTable = await createResponse.json();
			tables.track(createdTable.id);

			// Atualiza status para ocupada
			const updateResponse = await app.handle(
				createAuthRequest(`/tables/${createdTable.id}`, "PATCH", {
					status: "occupied",
				}),
			);

			expect(updateResponse.status).toBe(200);

			const updatedTable = await updateResponse.json();

			expect(updatedTable.status).toBe("occupied");
		});

		test("deve atualizar localização da mesa", async () => {
			// Cria uma mesa
			const createResponse = await app.handle(
				createAuthRequest("/tables", "POST", {
					number: generateTableNumber(),
					capacity: 4,
					location: {
						zone: "main",
					},
				}),
			);
			const createdTable = await createResponse.json();
			tables.track(createdTable.id);

			// Atualiza localização
			const updateResponse = await app.handle(
				createAuthRequest(`/tables/${createdTable.id}`, "PATCH", {
					location: {
						zone: "terrace",
						section: "B",
						floor: 2,
					},
				}),
			);

			expect(updateResponse.status).toBe(200);

			const updatedTable = await updateResponse.json();

			expect(updatedTable.location.zone).toBe("terrace");
			expect(updatedTable.location.section).toBe("B");
			expect(updatedTable.location.floor).toBe(2);
		});

		test("deve atualizar múltiplos campos simultaneamente", async () => {
			// Cria uma mesa
			const initialNumber = generateTableNumber();
			const createResponse = await app.handle(
				createAuthRequest("/tables", "POST", {
					number: initialNumber,
					capacity: 4,
					status: "available",
				}),
			);
			const createdTable = await createResponse.json();
			tables.track(createdTable.id);

			// Atualiza múltiplos campos
			const newNumber = generateTableNumber();
			const updateResponse = await app.handle(
				createAuthRequest(`/tables/${createdTable.id}`, "PATCH", {
					number: newNumber,
					capacity: 6,
					status: "maintenance",
					location: {
						zone: "outdoor",
						notes: "Próxima à janela",
					},
				}),
			);

			expect(updateResponse.status).toBe(200);

			const updatedTable = await updateResponse.json();

			expect(updatedTable.number).toBe(newNumber);
			expect(updatedTable.capacity).toBe(6);
			expect(updatedTable.status).toBe("maintenance");
			expect(updatedTable.location.zone).toBe("outdoor");
			expect(updatedTable.location.notes).toBe("Próxima à janela");
		});

		test("deve rejeitar atualização com número duplicado", async () => {
			// Cria duas mesas
			const number1 = generateTableNumber();
			const number2 = generateTableNumber();
			
			const response1 = await app.handle(
				createAuthRequest("/tables", "POST", {
					number: number1,
					capacity: 4,
				}),
			);
			const table1 = await response1.json();
			tables.track(table1.id);

			const response2 = await app.handle(
				createAuthRequest("/tables", "POST", {
					number: number2,
					capacity: 4,
				}),
			);
			const table2 = await response2.json();
			tables.track(table2.id);

			// Tenta atualizar table2 com número da table1
			const updateResponse = await app.handle(
				createAuthRequest(`/tables/${table2.id}`, "PATCH", {
					number: number1,
				}),
			);

			expect(updateResponse.status).toBe(409);
			const error = await updateResponse.json();
			expect(error.message).toMatch(/already exists|já existe/i);
		});

		// ✅ Concurrent: apenas consulta com UUID fake, não toca banco
		test.concurrent("deve retornar 404 para atualização de mesa inexistente", async () => {
			const fakeId = "00000000-0000-0000-0000-000000000000";

			const response = await app.handle(
				createAuthRequest(`/tables/${fakeId}`, "PATCH", {
					capacity: 10,
				}),
			);

			expect(response.status).toBe(404);
		});

		// ✅ Concurrent: apenas validação, não toca banco
		test.concurrent("deve rejeitar atualização sem autenticação", async () => {
			// Precisa ser um UUID válido para passar a validação do formato
			const validUuid = "00000000-0000-0000-0000-000000000000";
			const response = await app.handle(
				new Request(`http://localhost/tables/${validUuid}`, {
					method: "PATCH",
					headers: {
						"Content-Type": "application/json",
					},
					body: JSON.stringify({ capacity: 10 }),
				}),
			);

			expect(response.status).toBe(401);
		});
	});

	/**
	 * DELETE /tables/:id - Exclusão de mesa
	 */
	describe("DELETE /tables/:id - Delete Table", () => {
		test("deve deletar mesa com sucesso", async () => {
			// Cria uma mesa
			const createResponse = await app.handle(
				createAuthRequest("/tables", "POST", {
					number: generateTableNumber(),
					capacity: 4,
				}),
			);
			const createdTable = await createResponse.json();

			// Deleta mesa
			const deleteResponse = await app.handle(
				createAuthRequest(`/tables/${createdTable.id}`, "DELETE"),
			);

			expect(deleteResponse.status).toBe(200);

			const result = await deleteResponse.json();
			expect(result.message).toMatch(/deleted|excluída/i);

			// Verifica que mesa não existe mais
			const getResponse = await app.handle(
				createAuthRequest(`/tables/${createdTable.id}`, "GET"),
			);

			expect(getResponse.status).toBe(404);

			// Remove do array de cleanup (já foi deletada)
			tables.untrack(createdTable.id);
		});

		// ✅ Concurrent: apenas consulta com UUID fake, não toca banco
		test.concurrent("deve retornar 404 ao tentar deletar mesa inexistente", async () => {
			const fakeId = "00000000-0000-0000-0000-000000000000";

			const response = await app.handle(
				createAuthRequest(`/tables/${fakeId}`, "DELETE"),
			);

			expect(response.status).toBe(404);
		});

		// ✅ Concurrent: apenas validação, não toca banco
		test.concurrent("deve rejeitar deleção com ID inválido", async () => {
			const response = await app.handle(
				createAuthRequest("/tables/invalid-id", "DELETE"),
			);

			expect(response.status).toBe(400);
		});

		// ✅ Concurrent: apenas validação, não toca banco
		test.concurrent("deve rejeitar deleção sem autenticação", async () => {
			// Precisa ser um UUID válido para passar a validação do formato
			const validUuid = "00000000-0000-0000-0000-000000000000";
			const response = await app.handle(
				new Request(`http://localhost/tables/${validUuid}`, {
					method: "DELETE",
				}),
			);

			expect(response.status).toBe(401);
		});
	});
});
