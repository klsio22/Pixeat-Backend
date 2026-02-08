/**
 * Unit Tests: QR Code Use Cases
 *
 * Tests REAL use cases with mocked dependencies using Bun's mock.module().
 */

import { beforeEach, describe, expect, test } from "bun:test";
import { f, setupUseCaseTest } from "../../helpers/test-utils";

// Setup mocks BEFORE importing use cases
const t = setupUseCaseTest();

describe("QR Code Use Cases", () => {
  beforeEach(() => {
    t.reset();
  });

  describe("createQRCodeUseCase", () => {
    test("creates table QR code successfully", async () => {
      const restaurant = f.restaurant();
      const table = f.table({ restaurantId: restaurant.id });
      const qrCodeData = { type: "table" as const, tableId: table.id };
      const createdQRCode = f.qrCode({
        ...qrCodeData,
        restaurantId: restaurant.id,
      });

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.table.findById.mockResolvedValue(table);
      t.mock.qrCode.findByTableId.mockResolvedValue(null);
      t.mock.qrCode.create.mockResolvedValue(createdQRCode);

      const { createQRCodeUseCase } = await import(
        "../../../src/modules/qr-codes/application/create-qr-code.use-case"
      );

      const result = await createQRCodeUseCase(t.auth.admin(), qrCodeData);

      expect(result.type).toBe("table");
      expect(result.restaurantId).toBe(restaurant.id);
      expect(t.mock.qrCode.create.calls.length).toBeGreaterThan(0);
    });

    test("creates comanda QR code without tableId", async () => {
      const restaurant = f.restaurant();
      const qrCodeData = { type: "comanda" as const };
      const createdQRCode = f.qrCode({
        type: "comanda",
        restaurantId: restaurant.id,
      });

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.qrCode.create.mockResolvedValue(createdQRCode);

      const { createQRCodeUseCase } = await import(
        "../../../src/modules/qr-codes/application/create-qr-code.use-case"
      );

      const result = await createQRCodeUseCase(t.auth.admin(), qrCodeData);

      expect(result.type).toBe("comanda");
      expect(result.tableId).toBeNull();
    });

    test("throws when table type without tableId", async () => {
      const restaurant = f.restaurant();

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);

      const { createQRCodeUseCase } = await import(
        "../../../src/modules/qr-codes/application/create-qr-code.use-case"
      );

      expect(
        createQRCodeUseCase(t.auth.admin(), { type: "table" })
      ).rejects.toThrow(/tableid/i);
    });

    test("throws when table not found", async () => {
      const restaurant = f.restaurant();

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.table.findById.mockResolvedValue(null);

      const { createQRCodeUseCase } = await import(
        "../../../src/modules/qr-codes/application/create-qr-code.use-case"
      );

      expect(
        createQRCodeUseCase(t.auth.admin(), { type: "table", tableId: f.id() })
      ).rejects.toThrow(/table/i);
    });

    test("throws when table belongs to different restaurant", async () => {
      const restaurant = f.restaurant();
      const differentRestaurantTable = f.table({ restaurantId: f.id() });

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.table.findById.mockResolvedValue(differentRestaurantTable);

      const { createQRCodeUseCase } = await import(
        "../../../src/modules/qr-codes/application/create-qr-code.use-case"
      );

      expect(
        createQRCodeUseCase(t.auth.admin(), {
          type: "table",
          tableId: differentRestaurantTable.id,
        })
      ).rejects.toThrow(/does not belong/i);
    });

    test("throws when active QR code already exists for table", async () => {
      const restaurant = f.restaurant();
      const table = f.table({ restaurantId: restaurant.id });
      const existingQRCode = f.qrCode({
        tableId: table.id,
        restaurantId: restaurant.id,
        isActive: true,
      });

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.table.findById.mockResolvedValue(table);
      t.mock.qrCode.findByTableId.mockResolvedValue(existingQRCode);

      const { createQRCodeUseCase } = await import(
        "../../../src/modules/qr-codes/application/create-qr-code.use-case"
      );

      expect(
        createQRCodeUseCase(t.auth.admin(), {
          type: "table",
          tableId: table.id,
        })
      ).rejects.toThrow(/already exists/i);
    });

    test("checks permissions before creating", async () => {
      const restaurant = f.restaurant();
      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.permissions.require.mockRejectedValue(
        new Error("Permission denied"),
      );

      const { createQRCodeUseCase } = await import(
        "../../../src/modules/qr-codes/application/create-qr-code.use-case"
      );

      expect(
        createQRCodeUseCase(t.auth.member(), { type: "comanda" })
      ).rejects.toThrow(/permission/i);
    });

    test("logs audit event after creation", async () => {
      const restaurant = f.restaurant();
      const createdQRCode = f.qrCode({
        type: "comanda",
        restaurantId: restaurant.id,
      });

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.qrCode.create.mockResolvedValue(createdQRCode);

      const { createQRCodeUseCase } = await import(
        "../../../src/modules/qr-codes/application/create-qr-code.use-case"
      );

      await createQRCodeUseCase(t.auth.admin(), { type: "comanda" });

      expect(t.mock.audit.log.calls.length).toBeGreaterThan(0);
      const auditCall = t.mock.audit.log.calls[0]?.[0] as {
        action: string;
        entityType: string;
      };
      expect(auditCall.action).toBe("create");
      expect(auditCall.entityType).toBe("qrCodes");
    });
  });

  describe("getQRCodeUseCase", () => {
    test("returns QR code by id", async () => {
      const restaurant = f.restaurant();
      const qrCode = f.qrCode({ restaurantId: restaurant.id });

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.qrCode.findById.mockResolvedValue(qrCode);

      const { getQRCodeUseCase } = await import(
        "../../../src/modules/qr-codes/application/get-qr-code.use-case"
      );

      const result = await getQRCodeUseCase(t.auth.admin(), qrCode.id);

      expect(result.id).toBe(qrCode.id);
      expect(result.code).toBe(qrCode.code);
    });

    test("throws when QR code not found", async () => {
      const restaurant = f.restaurant();

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.qrCode.findById.mockResolvedValue(null);

      const { getQRCodeUseCase } = await import(
        "../../../src/modules/qr-codes/application/get-qr-code.use-case"
      );

      expect(getQRCodeUseCase(t.auth.admin(), f.id())).rejects.toThrow(
        /qr.*code/i
      );
    });
  });

  describe("listQRCodesUseCase", () => {
    test("returns paginated QR codes", async () => {
      const restaurant = f.restaurant();
      const qrCodes = f.many(f.qrCode, 5, { restaurantId: restaurant.id });

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.qrCode.findByRestaurantId.mockResolvedValue(qrCodes);
      t.mock.qrCode.count.mockResolvedValue(5);

      const { listQRCodesUseCase } = await import(
        "../../../src/modules/qr-codes/application/list-qr-codes.use-case"
      );

      const result = await listQRCodesUseCase(t.auth.admin(), {
        page: 1,
        limit: 10,
      });

      expect(result.data).toHaveLength(5);
      expect(result.meta.total).toBe(5);
    });

    test("returns empty array when no QR codes", async () => {
      const restaurant = f.restaurant();

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.qrCode.findByRestaurantId.mockResolvedValue([]);
      t.mock.qrCode.count.mockResolvedValue(0);

      const { listQRCodesUseCase } = await import(
        "../../../src/modules/qr-codes/application/list-qr-codes.use-case"
      );

      const result = await listQRCodesUseCase(t.auth.admin(), {
        page: 1,
        limit: 10,
      });

      expect(result.data).toHaveLength(0);
      expect(result.meta.total).toBe(0);
    });
  });

  describe("updateQRCodeUseCase", () => {
    test("updates QR code successfully", async () => {
      const restaurant = f.restaurant();
      const qrCode = f.qrCode({ restaurantId: restaurant.id, isActive: true });
      const updatedQRCode = { ...qrCode, isActive: false };

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.qrCode.findById.mockResolvedValue(qrCode);
      t.mock.qrCode.update.mockResolvedValue(updatedQRCode);

      const { updateQRCodeUseCase } = await import(
        "../../../src/modules/qr-codes/application/update-qr-code.use-case"
      );

      const result = await updateQRCodeUseCase(t.auth.admin(), qrCode.id, {
        isActive: false,
      });

      expect(result.isActive).toBe(false);
    });

    test("throws when QR code not found", async () => {
      const restaurant = f.restaurant();

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.qrCode.findById.mockResolvedValue(null);

      const { updateQRCodeUseCase } = await import(
        "../../../src/modules/qr-codes/application/update-qr-code.use-case"
      );

      expect(
        updateQRCodeUseCase(t.auth.admin(), f.id(), { isActive: false })
      ).rejects.toThrow(/qr.*code/i);
    });
  });

  describe("deleteQRCodeUseCase", () => {
    test("deletes QR code successfully", async () => {
      const restaurant = f.restaurant();
      const qrCode = f.qrCode({ restaurantId: restaurant.id });

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.qrCode.findById.mockResolvedValue(qrCode);
      t.mock.qrCode.delete.mockResolvedValue(true);

      const { deleteQRCodeUseCase } = await import(
        "../../../src/modules/qr-codes/application/delete-qr-code.use-case"
      );

      // deleteQRCodeUseCase returns void
      await deleteQRCodeUseCase(t.auth.admin(), qrCode.id);

      expect(t.mock.qrCode.delete.calls.length).toBeGreaterThan(0);
    });

    test("throws when QR code not found", async () => {
      const restaurant = f.restaurant();

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.qrCode.findById.mockResolvedValue(null);

      const { deleteQRCodeUseCase } = await import(
        "../../../src/modules/qr-codes/application/delete-qr-code.use-case"
      );

      expect(deleteQRCodeUseCase(t.auth.admin(), f.id())).rejects.toThrow(
        /qr.*code/i
      );
    });
  });

  describe("scanQRCodeUseCase", () => {
    test("returns scan result for valid QR code", async () => {
      const restaurant = f.restaurant({ slug: "test-restaurant" });
      const qrCode = f.qrCode({ restaurantId: restaurant.id, isActive: true });
      const qrCodeWithRestaurant = {
        ...qrCode,
        restaurant: { slug: restaurant.slug!, name: restaurant.name },
        table: null,
      };
      const updatedQRCode = {
        ...qrCode,
        scanCount: 1,
        lastScannedAt: new Date(),
      };

      t.mock.qrCode.findByCodeWithRestaurant.mockResolvedValue(
        qrCodeWithRestaurant,
      );
      t.mock.qrCode.incrementScanCount.mockResolvedValue(updatedQRCode);

      const { scanQRCodeUseCase } = await import(
        "../../../src/modules/qr-codes/application/scan-qr-code.use-case"
      );

      const result = await scanQRCodeUseCase(qrCode.code);

      // scanQRCodeUseCase returns ScanQRCodeResult, not QRCode
      expect(result).toBeDefined();
      expect(result.qrCodeId).toBe(qrCode.id);
      expect(result.restaurantSlug).toBe(restaurant.slug!);
      expect(result.menuUrl).toContain(restaurant.slug!);
    });

    test("throws when QR code not found", async () => {
      t.mock.qrCode.findByCodeWithRestaurant.mockResolvedValue(null);

      const { scanQRCodeUseCase } = await import(
        "../../../src/modules/qr-codes/application/scan-qr-code.use-case"
      );

      expect(scanQRCodeUseCase("invalid-code")).rejects.toThrow(
        /qr.*code/i
      );
    });

    test("throws when QR code is inactive", async () => {
      const restaurant = f.restaurant({ slug: "test-restaurant" });
      const qrCode = f.qrCode({ isActive: false, restaurantId: restaurant.id });
      const qrCodeWithRestaurant = {
        ...qrCode,
        restaurant: { slug: restaurant.slug!, name: restaurant.name },
        table: null,
      };

      t.mock.qrCode.findByCodeWithRestaurant.mockResolvedValue(
        qrCodeWithRestaurant,
      );

      const { scanQRCodeUseCase } = await import(
        "../../../src/modules/qr-codes/application/scan-qr-code.use-case"
      );

      expect(scanQRCodeUseCase(qrCode.code)).rejects.toThrow(
        /desativado/i
      );
    });

    test("throws when QR code is expired", async () => {
      const restaurant = f.restaurant({ slug: "test-restaurant" });
      const qrCode = f.qrCode({
        isActive: true,
        expiresAt: new Date(Date.now() - 86400000), // yesterday
        restaurantId: restaurant.id,
      });
      const qrCodeWithRestaurant = {
        ...qrCode,
        restaurant: { slug: restaurant.slug!, name: restaurant.name },
        table: null,
      };

      t.mock.qrCode.findByCodeWithRestaurant.mockResolvedValue(
        qrCodeWithRestaurant,
      );

      const { scanQRCodeUseCase } = await import(
        "../../../src/modules/qr-codes/application/scan-qr-code.use-case"
      );

      expect(scanQRCodeUseCase(qrCode.code)).rejects.toThrow(/expirou/i);
    });
  });
});
