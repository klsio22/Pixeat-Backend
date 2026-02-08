/**
 * Unit Tests: Usage Tracking Use Cases
 *
 * Tests REAL use cases with mocked dependencies using Bun's mock.module().
 */

import { beforeEach, describe, expect, test } from "bun:test";
import { f, setupUseCaseTest } from "../../helpers/test-utils";

// Setup mocks BEFORE importing use cases
const t = setupUseCaseTest();

describe("Usage Tracking Use Cases", () => {
  beforeEach(() => {
    t.reset();
  });

  describe("checkQuotaUseCase", () => {
    test("does not throw when under quota", async () => {
      const usage = f.usageTracking({ ordersCount: 50 });

      t.mock.usageTrackingRepo.findByRestaurantAndPeriod.mockResolvedValue(
        usage,
      );

      const { checkQuotaUseCase } = await import(
        "../../../src/modules/usage-tracking/application/check-quota.use-case"
      );

      // Should not throw
      expect(
        checkQuotaUseCase(usage.restaurantId)
      ).resolves.toBeUndefined();
    });

    test("does not throw when no usage record exists", async () => {
      t.mock.usageTrackingRepo.findByRestaurantAndPeriod.mockResolvedValue(
        null,
      );

      const { checkQuotaUseCase } = await import(
        "../../../src/modules/usage-tracking/application/check-quota.use-case"
      );

      // Should not throw (0 orders used)
      expect(
        checkQuotaUseCase("some-restaurant-id")
      ).resolves.toBeUndefined();
    });

    test("throws when quota exceeded", async () => {
      const usage = f.usageTracking({ ordersCount: 200 });

      t.mock.usageTrackingRepo.findByRestaurantAndPeriod.mockResolvedValue(
        usage,
      );

      const { checkQuotaUseCase } = await import(
        "../../../src/modules/usage-tracking/application/check-quota.use-case"
      );

      expect(checkQuotaUseCase(usage.restaurantId)).rejects.toThrow(
        /quota/i
      );
    });

    test("throws when over quota", async () => {
      const usage = f.usageTracking({ ordersCount: 250 });

      t.mock.usageTrackingRepo.findByRestaurantAndPeriod.mockResolvedValue(
        usage,
      );

      const { checkQuotaUseCase } = await import(
        "../../../src/modules/usage-tracking/application/check-quota.use-case"
      );

      expect(checkQuotaUseCase(usage.restaurantId)).rejects.toThrow(
        /quota/i
      );
    });

    test("does not throw when at 199 orders (just under limit)", async () => {
      const usage = f.usageTracking({ ordersCount: 199 });

      t.mock.usageTrackingRepo.findByRestaurantAndPeriod.mockResolvedValue(
        usage,
      );

      const { checkQuotaUseCase } = await import(
        "../../../src/modules/usage-tracking/application/check-quota.use-case"
      );

      expect(
        checkQuotaUseCase(usage.restaurantId)
      ).resolves.toBeUndefined();
    });
  });

  describe("getCurrentUsageUseCase", () => {
    test("returns current usage with quota info", async () => {
      const restaurant = f.restaurant();
      const usage = f.usageTracking({
        restaurantId: restaurant.id,
        ordersCount: 75,
      });

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.usageTrackingRepo.getCurrentUsage.mockResolvedValue(usage);

      const { getCurrentUsageUseCase } = await import(
        "../../../src/modules/usage-tracking/application/get-current-usage.use-case"
      );

      const result = await getCurrentUsageUseCase(t.auth.admin());

      expect(result.usage.ordersCount).toBe(75);
      expect(result.quota.ordersUsed).toBe(75);
      expect(result.quota.ordersLimit).toBe(200);
      expect(result.quota.ordersRemaining).toBe(125);
      expect(result.quota.isQuotaExceeded).toBe(false);
    });

    test("returns default values when no usage record exists", async () => {
      const restaurant = f.restaurant();

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.usageTrackingRepo.getCurrentUsage.mockResolvedValue(null);

      const { getCurrentUsageUseCase } = await import(
        "../../../src/modules/usage-tracking/application/get-current-usage.use-case"
      );

      const result = await getCurrentUsageUseCase(t.auth.admin());

      expect(result.usage.ordersCount).toBe(0);
      expect(result.quota.ordersUsed).toBe(0);
      expect(result.quota.ordersRemaining).toBe(200);
      expect(result.quota.isQuotaExceeded).toBe(false);
      expect(result.quota.percentageUsed).toBe(0);
    });

    test("calculates percentage correctly", async () => {
      const restaurant = f.restaurant();
      const usage = f.usageTracking({
        restaurantId: restaurant.id,
        ordersCount: 100,
      });

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.usageTrackingRepo.getCurrentUsage.mockResolvedValue(usage);

      const { getCurrentUsageUseCase } = await import(
        "../../../src/modules/usage-tracking/application/get-current-usage.use-case"
      );

      const result = await getCurrentUsageUseCase(t.auth.admin());

      expect(result.quota.percentageUsed).toBe(50);
    });

    test("shows quota exceeded when at limit", async () => {
      const restaurant = f.restaurant();
      const usage = f.usageTracking({
        restaurantId: restaurant.id,
        ordersCount: 200,
      });

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.usageTrackingRepo.getCurrentUsage.mockResolvedValue(usage);

      const { getCurrentUsageUseCase } = await import(
        "../../../src/modules/usage-tracking/application/get-current-usage.use-case"
      );

      const result = await getCurrentUsageUseCase(t.auth.admin());

      expect(result.quota.isQuotaExceeded).toBe(true);
      expect(result.quota.ordersRemaining).toBe(0);
      expect(result.quota.percentageUsed).toBe(100);
    });

    test("caps percentage at 100 when over limit", async () => {
      const restaurant = f.restaurant();
      const usage = f.usageTracking({
        restaurantId: restaurant.id,
        ordersCount: 250,
      });

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.usageTrackingRepo.getCurrentUsage.mockResolvedValue(usage);

      const { getCurrentUsageUseCase } = await import(
        "../../../src/modules/usage-tracking/application/get-current-usage.use-case"
      );

      const result = await getCurrentUsageUseCase(t.auth.admin());

      expect(result.quota.percentageUsed).toBe(100);
      expect(result.quota.ordersRemaining).toBe(0);
    });

    test("throws when no active organization", async () => {
      t.mock.restaurant.getActive.mockImplementation(() => {
        throw new Error("No active organization");
      });

      const { getCurrentUsageUseCase } = await import(
        "../../../src/modules/usage-tracking/application/get-current-usage.use-case"
      );

      expect(getCurrentUsageUseCase(t.auth.noOrg())).rejects.toThrow(
        /organization/i
      );
    });

    test("includes all usage fields in response", async () => {
      const restaurant = f.restaurant();
      const usage = f.usageTracking({
        restaurantId: restaurant.id,
        ordersCount: 50,
        tablesCount: 10,
        menuItemsCount: 25,
        reservationsCount: 15,
        storageUsedBytes: 500000,
        apiCallsCount: 1000,
      });

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.usageTrackingRepo.getCurrentUsage.mockResolvedValue(usage);

      const { getCurrentUsageUseCase } = await import(
        "../../../src/modules/usage-tracking/application/get-current-usage.use-case"
      );

      const result = await getCurrentUsageUseCase(t.auth.admin());

      expect(result.usage.tablesCount).toBe(10);
      expect(result.usage.menuItemsCount).toBe(25);
      expect(result.usage.reservationsCount).toBe(15);
      expect(result.usage.storageUsedBytes).toBe(500000);
      expect(result.usage.apiCallsCount).toBe(1000);
    });
  });

  describe("getHistoricalUsageUseCase", () => {
    test("returns paginated historical usage", async () => {
      const restaurant = f.restaurant();
      const records = Array.from({ length: 6 }, (_, i) =>
        f.usageTracking({
          restaurantId: restaurant.id,
          period: `2024-${String(i + 1).padStart(2, "0")}`,
        }),
      );

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.usageTrackingRepo.getHistoricalUsage.mockResolvedValue(records);
      t.mock.usageTrackingRepo.countHistoricalRecords.mockResolvedValue(12);

      const { getHistoricalUsageUseCase } = await import(
        "../../../src/modules/usage-tracking/application/get-historical-usage.use-case"
      );

      const result = await getHistoricalUsageUseCase(t.auth.admin(), {
        page: 1,
        limit: 6,
      });

      expect(result.data.length).toBe(6);
      expect(result.meta.total).toBe(12);
      expect(result.meta.page).toBe(1);
      expect(result.meta.limit).toBe(6);
      expect(result.meta.totalPages).toBe(2);
    });

    test("returns empty list when no historical records", async () => {
      const restaurant = f.restaurant();

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.usageTrackingRepo.getHistoricalUsage.mockResolvedValue([]);
      t.mock.usageTrackingRepo.countHistoricalRecords.mockResolvedValue(0);

      const { getHistoricalUsageUseCase } = await import(
        "../../../src/modules/usage-tracking/application/get-historical-usage.use-case"
      );

      const result = await getHistoricalUsageUseCase(t.auth.admin(), {
        page: 1,
        limit: 12,
      });

      expect(result.data.length).toBe(0);
      expect(result.meta.total).toBe(0);
      expect(result.meta.totalPages).toBe(0);
    });

    test("uses default pagination values", async () => {
      const restaurant = f.restaurant();
      const records = Array.from({ length: 12 }, () =>
        f.usageTracking({ restaurantId: restaurant.id }),
      );

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.usageTrackingRepo.getHistoricalUsage.mockResolvedValue(records);
      t.mock.usageTrackingRepo.countHistoricalRecords.mockResolvedValue(12);

      const { getHistoricalUsageUseCase } = await import(
        "../../../src/modules/usage-tracking/application/get-historical-usage.use-case"
      );

      // Call without explicit pagination to test defaults
      const result = await getHistoricalUsageUseCase(t.auth.admin(), {});

      expect(result.meta.page).toBe(1);
      expect(result.meta.limit).toBe(12);
    });

    test("handles second page pagination", async () => {
      const restaurant = f.restaurant();
      const records = Array.from({ length: 6 }, () =>
        f.usageTracking({ restaurantId: restaurant.id }),
      );

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.usageTrackingRepo.getHistoricalUsage.mockResolvedValue(records);
      t.mock.usageTrackingRepo.countHistoricalRecords.mockResolvedValue(18);

      const { getHistoricalUsageUseCase } = await import(
        "../../../src/modules/usage-tracking/application/get-historical-usage.use-case"
      );

      const result = await getHistoricalUsageUseCase(t.auth.admin(), {
        page: 2,
        limit: 6,
      });

      expect(result.meta.page).toBe(2);
      expect(result.meta.totalPages).toBe(3);
    });

    test("throws when no active organization", async () => {
      t.mock.restaurant.getActive.mockImplementation(() => {
        throw new Error("No active organization");
      });

      const { getHistoricalUsageUseCase } = await import(
        "../../../src/modules/usage-tracking/application/get-historical-usage.use-case"
      );

      expect(
        getHistoricalUsageUseCase(t.auth.noOrg(), { page: 1, limit: 12 })
      ).rejects.toThrow(/organization/i);
    });

    test("member can view historical usage", async () => {
      const restaurant = f.restaurant();
      const records = [f.usageTracking({ restaurantId: restaurant.id })];

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.usageTrackingRepo.getHistoricalUsage.mockResolvedValue(records);
      t.mock.usageTrackingRepo.countHistoricalRecords.mockResolvedValue(1);

      const { getHistoricalUsageUseCase } = await import(
        "../../../src/modules/usage-tracking/application/get-historical-usage.use-case"
      );

      const result = await getHistoricalUsageUseCase(t.auth.member(), {
        page: 1,
        limit: 12,
      });

      expect(result.data.length).toBe(1);
    });

    test("calculates total pages correctly with partial last page", async () => {
      const restaurant = f.restaurant();
      const records = Array.from({ length: 5 }, () =>
        f.usageTracking({ restaurantId: restaurant.id }),
      );

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.usageTrackingRepo.getHistoricalUsage.mockResolvedValue(records);
      t.mock.usageTrackingRepo.countHistoricalRecords.mockResolvedValue(17);

      const { getHistoricalUsageUseCase } = await import(
        "../../../src/modules/usage-tracking/application/get-historical-usage.use-case"
      );

      const result = await getHistoricalUsageUseCase(t.auth.admin(), {
        page: 1,
        limit: 5,
      });

      // 17 records / 5 per page = 4 pages (3 full + 1 partial with 2 records)
      expect(result.meta.totalPages).toBe(4);
    });
  });
});
