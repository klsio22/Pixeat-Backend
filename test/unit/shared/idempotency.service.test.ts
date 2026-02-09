import { beforeEach, describe, expect, mock, test } from "bun:test";
import hash from "object-hash";
import type { IdempotencyKeyRecord } from "@/db/schemas/idempotencyKeys";

/**
 * Unit tests for IdempotencyService
 *
 * Tests business logic with mocked repository.
 * Uses Bun's mock.module() for dependency injection.
 */

// Mock repository with proper typing
const mockRepository = {
    findByKey: mock<() => Promise<IdempotencyKeyRecord | null>>(() =>
        Promise.resolve(null),
    ),
    upsert: mock<() => Promise<void>>(() => Promise.resolve()),
    delete: mock<() => Promise<void>>(() => Promise.resolve()),
    deleteExpired: mock<() => Promise<number>>(() => Promise.resolve(0)),
};

// Mock the repository module before importing service
mock.module("@/modules/shared/infra/idempotency.repository", () => ({
    IdempotencyRepository: mockRepository,
}));

// Import service AFTER mocking
const { IdempotencyService } = await import(
    "@/modules/shared/infra/idempotency.service"
);

describe("IdempotencyService", () => {
    let service: InstanceType<typeof IdempotencyService>;

    beforeEach(() => {
        // Reset all mocks
        mockRepository.findByKey.mockReset();
        mockRepository.upsert.mockReset();
        mockRepository.delete.mockReset();
        mockRepository.deleteExpired.mockReset();

        // Create fresh service instance
        service = new IdempotencyService(24);
    });

    describe("check()", () => {
        test("returns isNew:true for unknown key", async () => {
            mockRepository.findByKey.mockResolvedValue(null);

            const result = await service.check("new-key", { data: "test" });

            expect(result.isNew).toBe(true);
            expect(result.requestHash).toBeDefined();
            expect(result.cached).toBeUndefined();
        });

        test("returns isNew:true for expired record", async () => {
            const expiredDate = new Date();
            expiredDate.setHours(expiredDate.getHours() - 1); // 1 hour ago

            mockRepository.findByKey.mockResolvedValue({
                key: "expired-key",
                requestHash: hash({ data: "test" } as object, {
                    algorithm: "sha256",
                    encoding: "hex",
                }),
                responseStatus: "200",
                responseBody: { success: true },
                expiresAt: expiredDate,
            });

            const result = await service.check("expired-key", { data: "test" });

            expect(result.isNew).toBe(true);
        });

        test("returns cached response for exact duplicate", async () => {
            const futureDate = new Date();
            futureDate.setHours(futureDate.getHours() + 1); // 1 hour from now
            const body = { data: "test" };
            const requestHash = hash(body as object, {
                algorithm: "sha256",
                encoding: "hex",
            });

            mockRepository.findByKey.mockResolvedValue({
                key: "dup-key",
                requestHash,
                responseStatus: "200",
                responseBody: { success: true },
                expiresAt: futureDate,
            });

            const result = await service.check("dup-key", body);

            expect(result.isNew).toBe(false);
            expect(result.cached).toEqual({
                status: 200,
                body: { success: true },
            });
        });

        test("returns isNew:false for processing status (102)", async () => {
            const futureDate = new Date();
            futureDate.setHours(futureDate.getHours() + 1);
            const body = { data: "test" };
            const requestHash = hash(body as object, {
                algorithm: "sha256",
                encoding: "hex",
            });

            mockRepository.findByKey.mockResolvedValue({
                key: "processing-key",
                requestHash,
                responseStatus: "102",
                responseBody: null,
                expiresAt: futureDate,
            });

            const result = await service.check("processing-key", body);

            // isNew is false (record exists), but no cached response (still processing)
            expect(result.isNew).toBe(false);
            expect(result.cached).toBeUndefined();
        });

        test("throws ValidationError for body mismatch", async () => {
            const futureDate = new Date();
            futureDate.setHours(futureDate.getHours() + 1);
            const originalBody = { data: "original" };
            const requestHash = hash(originalBody as object, {
                algorithm: "sha256",
                encoding: "hex",
            });

            mockRepository.findByKey.mockResolvedValue({
                key: "mismatch-key",
                requestHash,
                responseStatus: "200",
                responseBody: { success: true },
                expiresAt: futureDate,
            });

            const differentBody = { data: "different" };

            await expect(
                service.check("mismatch-key", differentBody),
            ).rejects.toThrow(/different request body/i);
        });
    });

    describe("markProcessing()", () => {
        test("calls upsert with status 102", async () => {
            await service.markProcessing("key", "hash123");

            expect(mockRepository.upsert).toHaveBeenCalledTimes(1);
            const firstCall = mockRepository.upsert.mock.calls[0] as unknown[];
            expect(firstCall).toBeDefined();
            const param = firstCall[0] as Record<string, unknown>;
            expect(param.key).toBe("key");
            expect(param.requestHash).toBe("hash123");
            expect(param.responseStatus).toBe("102");
        });
    });

    describe("storeResponse()", () => {
        test("calls upsert with response data", async () => {
            const responseBody = { order: { id: "123" } };

            await service.storeResponse("key", "hash123", 200, responseBody);

            expect(mockRepository.upsert).toHaveBeenCalledTimes(1);
            const firstCall = mockRepository.upsert.mock.calls[0] as unknown[];
            expect(firstCall).toBeDefined();
            const param = firstCall[0] as Record<string, unknown>;
            expect(param.key).toBe("key");
            expect(param.requestHash).toBe("hash123");
            expect(param.responseStatus).toBe("200");
            expect(param.responseBody).toEqual(responseBody);
        });
    });

    describe("hash consistency", () => {
        test("produces same hash for equivalent objects", async () => {
            mockRepository.findByKey.mockResolvedValue(null);

            // Object with keys in different order
            const body1 = { b: 2, a: 1, nested: { z: 26, y: 25 } };
            const body2 = { a: 1, b: 2, nested: { y: 25, z: 26 } };

            const result1 = await service.check("key1", body1);
            const result2 = await service.check("key2", body2);

            expect(result1.requestHash).toBe(result2.requestHash);
        });

        test("produces different hash for different objects", async () => {
            mockRepository.findByKey.mockResolvedValue(null);

            const body1 = { items: [{ id: "a" }] };
            const body2 = { items: [{ id: "b" }] };

            const result1 = await service.check("key1", body1);
            const result2 = await service.check("key2", body2);

            expect(result1.requestHash).not.toBe(result2.requestHash);
        });
    });
});
