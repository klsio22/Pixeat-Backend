import { describe, expect, test } from "bun:test";
import { IdempotencyRepository } from "@/modules/shared/infra/idempotency.repository";
import { runInTestTransaction } from "../../helpers/db-transaction";

/**
 * Integration tests for IdempotencyRepository
 *
 * Tests REAL database operations with automatic transaction rollback.
 * Uses runInTestTransaction() to ensure zero data persistence.
 */

describe("IdempotencyRepository - Integration Tests", () => {
    test("findByKey - returns null for non-existent key", async () => {
        await runInTestTransaction(async () => {
            const result = await IdempotencyRepository.findByKey("non-existent-key");
            expect(result).toBeNull();
        });
    });

    test("upsert - creates new record", async () => {
        await runInTestTransaction(async () => {
            const key = `test-key-${Date.now()}`;
            const expiresAt = new Date();
            expiresAt.setHours(expiresAt.getHours() + 24);

            await IdempotencyRepository.upsert({
                key,
                requestHash: "hash123",
                responseStatus: "200",
                responseBody: { success: true },
                expiresAt,
            });

            const record = await IdempotencyRepository.findByKey(key);
            expect(record).not.toBeNull();
            expect(record?.key).toBe(key);
            expect(record?.requestHash).toBe("hash123");
            expect(record?.responseStatus).toBe("200");
            expect(record?.responseBody).toEqual({ success: true });
        });
    });

    test("upsert - updates existing record", async () => {
        await runInTestTransaction(async () => {
            const key = `test-key-${Date.now()}`;
            const expiresAt = new Date();
            expiresAt.setHours(expiresAt.getHours() + 24);

            await IdempotencyRepository.upsert({
                key,
                requestHash: "hash123",
                responseStatus: "102",
                responseBody: null,
                expiresAt,
            });

            await IdempotencyRepository.upsert({
                key,
                requestHash: "hash123",
                responseStatus: "201",
                responseBody: { order: { id: "order123" } },
                expiresAt,
            });

            const record = await IdempotencyRepository.findByKey(key);
            expect(record).not.toBeNull();
            expect(record?.responseStatus).toBe("201");
            expect(record?.responseBody).toEqual({ order: { id: "order123" } });
        });
    });

    test("delete - removes specific key", async () => {
        await runInTestTransaction(async () => {
            const key = `test-key-${Date.now()}`;
            const expiresAt = new Date();
            expiresAt.setHours(expiresAt.getHours() + 24);

            await IdempotencyRepository.upsert({
                key,
                requestHash: "hash123",
                responseStatus: "200",
                responseBody: { data: "test" },
                expiresAt,
            });

            let record = await IdempotencyRepository.findByKey(key);
            expect(record).not.toBeNull();

            await IdempotencyRepository.delete(key);

            record = await IdempotencyRepository.findByKey(key);
            expect(record).toBeNull();
        });
    });

    test("deleteExpired - removes only expired records", async () => {
        await runInTestTransaction(async () => {
            const now = new Date();
            const expiredDate = new Date(now.getTime() - 1000 * 60 * 60);
            const futureDate = new Date(now.getTime() + 1000 * 60 * 60 * 24);

            const expiredKey = `expired-${Date.now()}`;
            await IdempotencyRepository.upsert({
                key: expiredKey,
                requestHash: "hash1",
                responseStatus: "200",
                responseBody: { old: true },
                expiresAt: expiredDate,
            });

            const validKey = `valid-${Date.now()}`;
            await IdempotencyRepository.upsert({
                key: validKey,
                requestHash: "hash2",
                responseStatus: "200",
                responseBody: { fresh: true },
                expiresAt: futureDate,
            });

            const deletedCount = await IdempotencyRepository.deleteExpired();
            expect(deletedCount).toBeGreaterThanOrEqual(1);

            const expiredRecord = await IdempotencyRepository.findByKey(expiredKey);
            expect(expiredRecord).toBeNull();

            const validRecord = await IdempotencyRepository.findByKey(validKey);
            expect(validRecord).not.toBeNull();
            expect(validRecord?.responseBody).toEqual({ fresh: true });
        });
    });

    test("upsert - handles complex nested response body", async () => {
        await runInTestTransaction(async () => {
            const key = `test-key-${Date.now()}`;
            const expiresAt = new Date();
            expiresAt.setHours(expiresAt.getHours() + 24);

            const complexBody = {
                order: {
                    id: "order123",
                    items: [
                        { menuItemId: "item1", quantity: 2, price: 15.99 },
                        { menuItemId: "item2", quantity: 1, price: 8.5 },
                    ],
                    totalAmount: 40.48,
                    customer: {
                        name: "John Doe",
                        contact: {
                            email: "john@example.com",
                            phone: "+5511999999999",
                        },
                    },
                },
                metadata: {
                    createdAt: new Date().toISOString(),
                    source: "web",
                },
            };

            await IdempotencyRepository.upsert({
                key,
                requestHash: "hash-complex",
                responseStatus: "201",
                responseBody: complexBody,
                expiresAt,
            });

            const record = await IdempotencyRepository.findByKey(key);
            expect(record).not.toBeNull();
            expect(record?.responseBody).toEqual(complexBody);
            const body = record?.responseBody as typeof complexBody;
            expect(body.order.items.length).toBe(2);
            expect(body.order.totalAmount).toBe(40.48);
        });
    });
});
