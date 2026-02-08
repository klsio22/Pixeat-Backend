/**
 * QR Code Repository Integration Tests
 *
 * Tests the QRCodeRepository implementation using the ACTUAL infra layer.
 * Uses TestFactory for creating test data with proper cleanup.
 *
 * Uses test.concurrent for parallel execution within the file.
 * Each test creates its own context for isolation while sharing the db connection.
 */

import { describe, expect, test } from "bun:test";
import { QRCodeRepository } from "../../../src/modules/qr-codes/infra/qr-code.repository";
import { createTestContext, TestFactory } from "../helpers/test-factory";

describe("QRCodeRepository Integration Tests", () => {
	// ============ create ============

	describe("create", () => {
		test.concurrent("creates QR code with all required fields", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);
				const table = await TestFactory.createTable(
					ctx.tracker,
					restaurant.id,
					{ number: 1 },
				);

				const qrCode = await TestFactory.createQRCode(
					ctx.tracker,
					restaurant.id,
					{
						tableId: table.id,
						type: "table",
						url: "https://example.com/menu/qr-001",
						isActive: true,
					},
				);

				expect(qrCode.id).toBeDefined();
				expect(qrCode.restaurantId).toBe(restaurant.id);
				expect(qrCode.tableId).toBe(table.id);
				expect(qrCode.type).toBe("table");
				expect(qrCode.code).toBeDefined();
				expect(qrCode.scanCount).toBe(0);
				expect(qrCode.isActive).toBe(true);
				expect(qrCode.createdAt).toBeInstanceOf(Date);
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent("creates QR code with type comanda", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);

				const qrCode = await TestFactory.createQRCode(
					ctx.tracker,
					restaurant.id,
					{
						tableId: null,
						type: "comanda",
					},
				);

				expect(qrCode.type).toBe("comanda");
				expect(qrCode.tableId).toBeNull();
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent("creates QR code with type takeout", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);

				const qrCode = await TestFactory.createQRCode(
					ctx.tracker,
					restaurant.id,
					{
						tableId: null,
						type: "takeout",
					},
				);

				expect(qrCode.type).toBe("takeout");
				expect(qrCode.tableId).toBeNull();
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent("creates QR code with null optional fields", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);

				const qrCode = await TestFactory.createQRCode(
					ctx.tracker,
					restaurant.id,
					{
						tableId: null,
						imageUrl: null,
						metadata: null,
						expiresAt: null,
					},
				);

				expect(qrCode.tableId).toBeNull();
				expect(qrCode.imageUrl).toBeNull();
				expect(qrCode.metadata).toBeNull();
				expect(qrCode.expiresAt).toBeNull();
			} finally {
				await ctx.cleanup();
			}
		});
	});

	// ============ findById ============

	describe("findById", () => {
		test.concurrent("returns QR code when found", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);
				const qrCode = await TestFactory.createQRCode(
					ctx.tracker,
					restaurant.id,
				);

				const result = await QRCodeRepository.findById(qrCode.id);

				expect(result).not.toBeNull();
				expect(result?.id).toBe(qrCode.id);
				expect(result?.code).toBe(qrCode.code);
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent("returns null when QR code not found", async () => {
			const result = await QRCodeRepository.findById(
				"00000000-0000-0000-0000-000000000000",
			);

			expect(result).toBeNull();
		});
	});

	// ============ findByCode ============

	describe("findByCode", () => {
		test.concurrent("returns QR code when found by code", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);
				const qrCode = await TestFactory.createQRCode(
					ctx.tracker,
					restaurant.id,
				);

				const result = await QRCodeRepository.findByCode(qrCode.code);

				expect(result).not.toBeNull();
				expect(result?.code).toBe(qrCode.code);
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent("returns null when code not found", async () => {
			const result = await QRCodeRepository.findByCode("NON-EXISTENT-CODE");

			expect(result).toBeNull();
		});
	});

	// ============ findByCodeWithRestaurant ============

	describe("findByCodeWithRestaurant", () => {
		test.concurrent(
			"returns QR code with restaurant and table data",
			async () => {
				const ctx = createTestContext();
				try {
					const { restaurant } = await TestFactory.createRestaurantWithOwner(
						ctx.tracker,
					);
					const table = await TestFactory.createTable(
						ctx.tracker,
						restaurant.id,
						{ number: 5 },
					);
					const qrCode = await TestFactory.createQRCode(
						ctx.tracker,
						restaurant.id,
						{
							tableId: table.id,
						},
					);

					const result = await QRCodeRepository.findByCodeWithRestaurant(
						qrCode.code,
					);

					expect(result).not.toBeNull();
					expect(result?.code).toBe(qrCode.code);
					expect(result?.restaurant.slug).toBe(restaurant.slug);
					expect(result?.restaurant.name).toBe(restaurant.name);
					expect(result?.table?.number).toBe("5");
				} finally {
					await ctx.cleanup();
				}
			},
		);

		test.concurrent(
			"returns QR code without table when tableId is null",
			async () => {
				const ctx = createTestContext();
				try {
					const { restaurant } = await TestFactory.createRestaurantWithOwner(
						ctx.tracker,
					);
					const qrCode = await TestFactory.createQRCode(
						ctx.tracker,
						restaurant.id,
						{
							tableId: null,
							type: "comanda",
						},
					);

					const result = await QRCodeRepository.findByCodeWithRestaurant(
						qrCode.code,
					);

					expect(result).not.toBeNull();
					expect(result?.table).toBeNull();
					expect(result?.restaurant.slug).toBe(restaurant.slug);
				} finally {
					await ctx.cleanup();
				}
			},
		);

		test.concurrent("returns null when code not found", async () => {
			const result =
				await QRCodeRepository.findByCodeWithRestaurant("NON-EXISTENT");

			expect(result).toBeNull();
		});
	});

	// ============ findByRestaurantId ============

	describe("findByRestaurantId", () => {
		test.concurrent(
			"returns paginated QR codes for restaurant",
			async () => {
				const ctx = createTestContext();
				try {
					const { restaurant } = await TestFactory.createRestaurantWithOwner(
						ctx.tracker,
					);

					for (let i = 0; i < 15; i++) {
						await TestFactory.createQRCode(ctx.tracker, restaurant.id);
					}

					const page1 = await QRCodeRepository.findByRestaurantId(
						restaurant.id,
						1,
						10,
					);
					const page2 = await QRCodeRepository.findByRestaurantId(
						restaurant.id,
						2,
						10,
					);

					expect(page1).toHaveLength(10);
					expect(page2).toHaveLength(5);
				} finally {
					await ctx.cleanup();
				}
			},
			{ timeout: 15000 },
		);

		test.concurrent(
			"filters by type",
			async () => {
				const ctx = createTestContext();
				try {
					const { restaurant } = await TestFactory.createRestaurantWithOwner(
						ctx.tracker,
					);

					await TestFactory.createQRCode(ctx.tracker, restaurant.id, {
						type: "table",
					});
					await TestFactory.createQRCode(ctx.tracker, restaurant.id, {
						type: "comanda",
					});
					await TestFactory.createQRCode(ctx.tracker, restaurant.id, {
						type: "takeout",
					});

					const tableQRs = await QRCodeRepository.findByRestaurantId(
						restaurant.id,
						1,
						10,
						{ type: "table" },
					);
					const comandaQRs = await QRCodeRepository.findByRestaurantId(
						restaurant.id,
						1,
						10,
						{ type: "comanda" },
					);

					expect(tableQRs).toHaveLength(1);
					expect(tableQRs[0].type).toBe("table");
					expect(comandaQRs).toHaveLength(1);
					expect(comandaQRs[0].type).toBe("comanda");
				} finally {
					await ctx.cleanup();
				}
			},
			{ timeout: 10000 },
		);

		test.concurrent(
			"filters by tableId",
			async () => {
				const ctx = createTestContext();
				try {
					const { restaurant } = await TestFactory.createRestaurantWithOwner(
						ctx.tracker,
					);
					const table1 = await TestFactory.createTable(
						ctx.tracker,
						restaurant.id,
						{ number: 1 },
					);
					const table2 = await TestFactory.createTable(
						ctx.tracker,
						restaurant.id,
						{ number: 2 },
					);

					await TestFactory.createQRCode(ctx.tracker, restaurant.id, {
						tableId: table1.id,
					});
					await TestFactory.createQRCode(ctx.tracker, restaurant.id, {
						tableId: table2.id,
					});

					const table1QRs = await QRCodeRepository.findByRestaurantId(
						restaurant.id,
						1,
						10,
						{ tableId: table1.id },
					);

					expect(table1QRs).toHaveLength(1);
					expect(table1QRs[0].tableId).toBe(table1.id);
				} finally {
					await ctx.cleanup();
				}
			},
			{ timeout: 10000 },
		);

		test.concurrent(
			"filters by isActive",
			async () => {
				const ctx = createTestContext();
				try {
					const { restaurant } = await TestFactory.createRestaurantWithOwner(
						ctx.tracker,
					);

					await TestFactory.createQRCode(ctx.tracker, restaurant.id, {
						isActive: true,
					});
					await TestFactory.createQRCode(ctx.tracker, restaurant.id, {
						isActive: false,
					});

					const activeQRs = await QRCodeRepository.findByRestaurantId(
						restaurant.id,
						1,
						10,
						{ isActive: true },
					);
					const inactiveQRs = await QRCodeRepository.findByRestaurantId(
						restaurant.id,
						1,
						10,
						{ isActive: false },
					);

					expect(activeQRs).toHaveLength(1);
					expect(activeQRs[0].isActive).toBe(true);
					expect(inactiveQRs).toHaveLength(1);
					expect(inactiveQRs[0].isActive).toBe(false);
				} finally {
					await ctx.cleanup();
				}
			},
			{ timeout: 10000 },
		);
	});

	// ============ count ============

	describe("count", () => {
		test.concurrent(
			"returns correct count",
			async () => {
				const ctx = createTestContext();
				try {
					const { restaurant } = await TestFactory.createRestaurantWithOwner(
						ctx.tracker,
					);

					for (let i = 0; i < 7; i++) {
						await TestFactory.createQRCode(ctx.tracker, restaurant.id);
					}

					const count = await QRCodeRepository.count(restaurant.id);

					expect(count).toBe(7);
				} finally {
					await ctx.cleanup();
				}
			},
			{ timeout: 10000 },
		);

		test.concurrent(
			"filters count by type",
			async () => {
				const ctx = createTestContext();
				try {
					const { restaurant } = await TestFactory.createRestaurantWithOwner(
						ctx.tracker,
					);

					await TestFactory.createQRCode(ctx.tracker, restaurant.id, {
						type: "table",
					});
					await TestFactory.createQRCode(ctx.tracker, restaurant.id, {
						type: "table",
					});
					await TestFactory.createQRCode(ctx.tracker, restaurant.id, {
						type: "comanda",
					});

					const tableCount = await QRCodeRepository.count(restaurant.id, {
						type: "table",
					});
					const comandaCount = await QRCodeRepository.count(restaurant.id, {
						type: "comanda",
					});

					expect(tableCount).toBe(2);
					expect(comandaCount).toBe(1);
				} finally {
					await ctx.cleanup();
				}
			},
			{ timeout: 10000 },
		);

		test.concurrent(
			"filters count by isActive",
			async () => {
				const ctx = createTestContext();
				try {
					const { restaurant } = await TestFactory.createRestaurantWithOwner(
						ctx.tracker,
					);

					await TestFactory.createQRCode(ctx.tracker, restaurant.id, {
						isActive: true,
					});
					await TestFactory.createQRCode(ctx.tracker, restaurant.id, {
						isActive: true,
					});
					await TestFactory.createQRCode(ctx.tracker, restaurant.id, {
						isActive: false,
					});

					const activeCount = await QRCodeRepository.count(restaurant.id, {
						isActive: true,
					});
					const inactiveCount = await QRCodeRepository.count(restaurant.id, {
						isActive: false,
					});

					expect(activeCount).toBe(2);
					expect(inactiveCount).toBe(1);
				} finally {
					await ctx.cleanup();
				}
			},
			{ timeout: 10000 },
		);
	});

	// ============ findByTableId ============

	describe("findByTableId", () => {
		test.concurrent("returns active QR code for table", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);
				const table = await TestFactory.createTable(
					ctx.tracker,
					restaurant.id,
					{ number: 10 },
				);

				await TestFactory.createQRCode(ctx.tracker, restaurant.id, {
					tableId: table.id,
					isActive: true,
				});

				const result = await QRCodeRepository.findByTableId(table.id);

				expect(result).not.toBeNull();
				expect(result?.tableId).toBe(table.id);
				expect(result?.code).toBeDefined();
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent("returns null for inactive QR code", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);
				const table = await TestFactory.createTable(
					ctx.tracker,
					restaurant.id,
					{ number: 11 },
				);

				await TestFactory.createQRCode(ctx.tracker, restaurant.id, {
					tableId: table.id,
					isActive: false,
				});

				const result = await QRCodeRepository.findByTableId(table.id);

				expect(result).toBeNull();
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent("returns null when no QR code for table", async () => {
			const result = await QRCodeRepository.findByTableId(
				"00000000-0000-0000-0000-000000000000",
			);

			expect(result).toBeNull();
		});
	});

	// ============ update ============

	describe("update", () => {
		test.concurrent("updates QR code fields correctly", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);
				const qrCode = await TestFactory.createQRCode(
					ctx.tracker,
					restaurant.id,
					{
						url: "https://old-url.com",
						isActive: true,
					},
				);

				const updated = await QRCodeRepository.update(qrCode.id, {
					url: "https://new-url.com",
					imageUrl: "https://cdn.example.com/qr.png",
					isActive: false,
				});

				expect(updated.url).toBe("https://new-url.com");
				expect(updated.imageUrl).toBe("https://cdn.example.com/qr.png");
				expect(updated.isActive).toBe(false);
				expect(updated.updatedAt).toBeInstanceOf(Date);
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent("updates metadata", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);
				const qrCode = await TestFactory.createQRCode(
					ctx.tracker,
					restaurant.id,
					{ metadata: null },
				);

				const updated = await QRCodeRepository.update(qrCode.id, {
					metadata: { version: "2.0", customField: "value" },
				});

				expect(updated.metadata).toEqual({
					version: "2.0",
					customField: "value",
				});
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent("throws error when QR code not found", async () => {
			expect(async () => {
				await QRCodeRepository.update("00000000-0000-0000-0000-000000000000", {
					url: "https://test.com",
				});
			}).toThrow();
		});
	});

	// ============ incrementScanCount ============

	describe("incrementScanCount", () => {
		test.concurrent("increments scan count and updates timestamp", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);
				const qrCode = await TestFactory.createQRCode(
					ctx.tracker,
					restaurant.id,
					{
						scanCount: 0,
						lastScannedAt: null,
					},
				);

				const updated = await QRCodeRepository.incrementScanCount(qrCode.id);

				expect(updated.scanCount).toBe(1);
				expect(updated.lastScannedAt).toBeInstanceOf(Date);
				expect(updated.updatedAt).toBeInstanceOf(Date);
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent("increments existing scan count", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);
				const qrCode = await TestFactory.createQRCode(
					ctx.tracker,
					restaurant.id,
					{
						scanCount: 5,
					},
				);

				const updated = await QRCodeRepository.incrementScanCount(qrCode.id);

				expect(updated.scanCount).toBe(6);
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent("throws error when QR code not found", async () => {
			expect(async () => {
				await QRCodeRepository.incrementScanCount(
					"00000000-0000-0000-0000-000000000000",
				);
			}).toThrow();
		});
	});

	// ============ delete ============

	describe("delete", () => {
		test.concurrent("deletes QR code and returns true", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);
				const qrCode = await TestFactory.createQRCode(
					ctx.tracker,
					restaurant.id,
				);

				const result = await QRCodeRepository.delete(qrCode.id);

				expect(result).toBe(true);

				const found = await QRCodeRepository.findById(qrCode.id);
				expect(found).toBeNull();
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent("returns false when QR code doesn't exist", async () => {
			const result = await QRCodeRepository.delete(
				"00000000-0000-0000-0000-000000000000",
			);

			expect(result).toBe(false);
		});
	});
});
