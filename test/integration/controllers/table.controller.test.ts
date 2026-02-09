/**
 * Table Controller - Integration Tests
 *
 * Tests all TableController endpoints with real data.
 * Uses JWT token from a user with an active restaurant from env.
 * All created data is deleted after each test.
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
	 * POST /tables - Create table
	 */
	describe("POST /tables - Create Table", () => {
		// Tests that create resources: sequential to avoid race conditions during cleanup
		test("should create a table successfully", async () => {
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

			// Assertions
			expect(table).toHaveProperty("id");
			expect(table.number).toBe(tableData.number);
			expect(table.capacity).toBe(tableData.capacity);
			expect(table.status).toBe(tableData.status);
			expect(table.location).toEqual(tableData.location);
			expect(table).toHaveProperty("restaurantId");
			expect(table).toHaveProperty("createdAt");

			// Save ID for cleanup
			tables.track(table.id);
		});

		test("should create table with minimal fields (only number and capacity)", async () => {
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
			expect(table.status).toBe("available"); // Default status

			tables.track(table.id);
		});

		test("should reject table creation with duplicate number", async () => {
			const randomNumber = generateTableNumber();
			const tableData = {
				number: randomNumber,
				capacity: 4,
			};

			// Create first table
			const firstResponse = await app.handle(
				createAuthRequest("/tables", "POST", tableData),
			);
			expect(firstResponse.status).toBe(200);
			const firstTable = await firstResponse.json();
			tables.track(firstTable.id);

			// Try to create table with same number
			const secondResponse = await app.handle(
				createAuthRequest("/tables", "POST", tableData),
			);

			expect(secondResponse.status).toBe(409);
			const error = await secondResponse.json();
			expect(error.message).toMatch(/already exists|já existe/i);
		});

		// ✅ Concurrent: validation only, no database writes
		test.concurrent("should reject creation with invalid number (< 1)", async () => {
			const tableData = {
				number: 0,
				capacity: 4,
			};

			const response = await app.handle(
				createAuthRequest("/tables", "POST", tableData),
			);

			expect(response.status).toBe(400);
		});

		// ✅ Concurrent: validation only, no database writes
		test.concurrent("should reject creation with invalid capacity (< 1)", async () => {
			const tableData = {
				number: generateTableNumber(),
				capacity: 0,
			};

			const response = await app.handle(
				createAuthRequest("/tables", "POST", tableData),
			);

			expect(response.status).toBe(400);
		});

		// ✅ Concurrent: validation only, no database writes
		test.concurrent("should reject creation without authentication", async () => {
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
	 * GET /tables - List tables (with pagination and filters)
	 */
	describe("GET /tables - List Tables", () => {
		// ⚠️ Sequential: creates multiple tables then lists (may conflict with other tests)
		test("should list tables with default pagination", async () => {
			// Create some tables for testing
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

			// List tables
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

		// ⚠️ Sequential: creates multiple tables then lists (may conflict)
		test("should respect pagination (limit and page)", async () => {
			// Create 5 tables
			const baseNumber = generateTableNumber();
			for (let i = 0; i < 5; i++) {
				const response = await app.handle(
					createAuthRequest("/tables", "POST", { number: baseNumber + i, capacity: 4 }),
				);
				const table = await response.json();
				tables.track(table.id);
			}

			// Fetch first page (limit=2)
			const response = await app.handle(
				createAuthRequest("/tables?page=1&limit=2", "GET"),
			);

			expect(response.status).toBe(200);

			const result = await response.json();

			expect(result.data.length).toBeLessThanOrEqual(2);
			expect(result.meta.page).toBe(1);
			expect(result.meta.limit).toBe(2);
		});

		// ⚠️ Sequential: creates tables then filters (may see tables from other tests)
		test("should filter tables by status", async () => {
			// Create tables with different statuses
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

			// Filter by status "occupied"
			const response = await app.handle(
				createAuthRequest("/tables?status=occupied", "GET"),
			);

			expect(response.status).toBe(200);

			const result = await response.json();

			// All returned tables should have status "occupied"
			expect(result.data.length).toBeGreaterThanOrEqual(1);
			for (const table of result.data) {
				expect(table.status).toBe("occupied");
			}
		});

		// ⚠️ Sequential: creates tables then filters (may see tables from other tests)
		test("should filter tables by zone", async () => {
			// Create tables in different zones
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

			// Filter by zone "terrace"
			const response = await app.handle(
				createAuthRequest("/tables?zone=terrace", "GET"),
			);

			expect(response.status).toBe(200);

			const result = await response.json();

			// All returned tables should have zone "terrace"
			expect(result.data.length).toBeGreaterThanOrEqual(1);
			for (const table of result.data) {
				expect(table.location?.zone).toBe("terrace");
			}
		});

		// ✅ Concurrent: validation only, no database writes
		test.concurrent("should reject listing without authentication", async () => {
			const response = await app.handle(
				new Request("http://localhost/tables", {
					method: "GET",
				}),
			);

			expect(response.status).toBe(401);
		});
	});

	/**
	 * GET /tables/:id - Get table by ID
	 */
	describe("GET /tables/:id - Get Table By ID", () => {
		test("should return existing table by ID", async () => {
			// Create a table
			const tableNumber = generateTableNumber();
			const createResponse = await app.handle(
				createAuthRequest("/tables", "POST", {
					number: tableNumber,
					capacity: 4,
				}),
			);
			const createdTable = await createResponse.json();
			tables.track(createdTable.id);

			// Get table by ID
			const response = await app.handle(
				createAuthRequest(`/tables/${createdTable.id}`, "GET"),
			);

			expect(response.status).toBe(200);

			const table = await response.json();

			expect(table.id).toBe(createdTable.id);
			expect(table.number).toBe(tableNumber);
			expect(table.capacity).toBe(4);
		});

		// ✅ Concurrent: query with fake UUID, no database writes
		test.concurrent("should return 404 for non-existent table", async () => {
			const fakeId = "00000000-0000-0000-0000-000000000000";

			const response = await app.handle(
				createAuthRequest(`/tables/${fakeId}`, "GET"),
			);

			expect(response.status).toBe(404);
		});

		// ✅ Concurrent: validation only, no database writes
		test.concurrent("should reject search with invalid ID (non-UUID)", async () => {
			const response = await app.handle(
				createAuthRequest("/tables/invalid-id", "GET"),
			);

			expect(response.status).toBe(400);
		});

		// ✅ Concurrent: validation only, no database writes
		test.concurrent("should reject search without authentication", async () => {
			// Must be a valid UUID to pass format validation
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
	 * PATCH /tables/:id - Update table
	 */
	describe("PATCH /tables/:id - Update Table", () => {
		test("should update table number", async () => {
			// Create a table
			const initialNumber = generateTableNumber();
			const createResponse = await app.handle(
				createAuthRequest("/tables", "POST", {
					number: initialNumber,
					capacity: 4,
				}),
			);
			const createdTable = await createResponse.json();
			tables.track(createdTable.id);

			// Update number
			const newNumber = generateTableNumber();
			const updateResponse = await app.handle(
				createAuthRequest(`/tables/${createdTable.id}`, "PATCH", {
					number: newNumber,
				}),
			);

			expect(updateResponse.status).toBe(200);

			const updatedTable = await updateResponse.json();

			expect(updatedTable.number).toBe(newNumber);
			expect(updatedTable.capacity).toBe(4); // Unchanged
		});

		test("should update table capacity", async () => {
			// Create a table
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

			// Update capacity
			const updateResponse = await app.handle(
				createAuthRequest(`/tables/${createdTable.id}`, "PATCH", {
					capacity: 8,
				}),
			);

			expect(updateResponse.status).toBe(200);

			const updatedTable = await updateResponse.json();

			expect(updatedTable.capacity).toBe(8);
		});

		test("should update table status", async () => {
			// Create a table
			const createResponse = await app.handle(
				createAuthRequest("/tables", "POST", {
					number: generateTableNumber(),
					capacity: 4,
					status: "available",
				}),
			);
			const createdTable = await createResponse.json();
			tables.track(createdTable.id);

			// Update status to occupied
			const updateResponse = await app.handle(
				createAuthRequest(`/tables/${createdTable.id}`, "PATCH", {
					status: "occupied",
				}),
			);

			expect(updateResponse.status).toBe(200);

			const updatedTable = await updateResponse.json();

			expect(updatedTable.status).toBe("occupied");
		});

		test("should update table location", async () => {
			// Create a table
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

			// Update location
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

		test("should update multiple fields simultaneously", async () => {
			// Create a table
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

			// Update multiple fields
			const newNumber = generateTableNumber();
			const updateResponse = await app.handle(
				createAuthRequest(`/tables/${createdTable.id}`, "PATCH", {
					number: newNumber,
					capacity: 6,
					status: "maintenance",
					location: {
						zone: "outdoor",
						notes: "Near the window",
					},
				}),
			);

			expect(updateResponse.status).toBe(200);

			const updatedTable = await updateResponse.json();

			expect(updatedTable.number).toBe(newNumber);
			expect(updatedTable.capacity).toBe(6);
			expect(updatedTable.status).toBe("maintenance");
			expect(updatedTable.location.zone).toBe("outdoor");
			expect(updatedTable.location.notes).toBe("Near the window");
		});

		test("should reject update with duplicate number", async () => {
			// Create two tables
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

			// Try to update table2 with table1's number
			const updateResponse = await app.handle(
				createAuthRequest(`/tables/${table2.id}`, "PATCH", {
					number: number1,
				}),
			);

			expect(updateResponse.status).toBe(409);
			const error = await updateResponse.json();
			expect(error.message).toMatch(/already exists|já existe/i);
		});

		// ✅ Concurrent: query with fake UUID, no database writes
		test.concurrent("should return 404 for update of non-existent table", async () => {
			const fakeId = "00000000-0000-0000-0000-000000000000";

			const response = await app.handle(
				createAuthRequest(`/tables/${fakeId}`, "PATCH", {
					capacity: 10,
				}),
			);

			expect(response.status).toBe(404);
		});

		// ✅ Concurrent: validation only, no database writes
		test.concurrent("should reject update without authentication", async () => {
			// Must be a valid UUID to pass format validation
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
	 * DELETE /tables/:id - Delete table
	 */
	describe("DELETE /tables/:id - Delete Table", () => {
		test("should delete table successfully", async () => {
			// Create a table
			const createResponse = await app.handle(
				createAuthRequest("/tables", "POST", {
					number: generateTableNumber(),
					capacity: 4,
				}),
			);
			const createdTable = await createResponse.json();

			// Delete table
			const deleteResponse = await app.handle(
				createAuthRequest(`/tables/${createdTable.id}`, "DELETE"),
			);

			expect(deleteResponse.status).toBe(200);

			const result = await deleteResponse.json();
			expect(result.message).toMatch(/deleted|excluída/i);

			// Verify table no longer exists
			const getResponse = await app.handle(
				createAuthRequest(`/tables/${createdTable.id}`, "GET"),
			);

			expect(getResponse.status).toBe(404);

			// Remove from cleanup array (already deleted)
			tables.untrack(createdTable.id);
		});

		// ✅ Concurrent: query with fake UUID, no database writes
		test.concurrent("should return 404 when trying to delete non-existent table", async () => {
			const fakeId = "00000000-0000-0000-0000-000000000000";

			const response = await app.handle(
				createAuthRequest(`/tables/${fakeId}`, "DELETE"),
			);

			expect(response.status).toBe(404);
		});

		// ✅ Concurrent: validation only, no database writes
		test.concurrent("should reject deletion with invalid ID", async () => {
			const response = await app.handle(
				createAuthRequest("/tables/invalid-id", "DELETE"),
			);

			expect(response.status).toBe(400);
		});

		// ✅ Concurrent: validation only, no database writes
		test.concurrent("should reject deletion without authentication", async () => {
			// Must be a valid UUID to pass format validation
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
