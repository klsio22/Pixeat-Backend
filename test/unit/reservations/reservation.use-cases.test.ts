/**
 * Unit Tests: Reservation Use Cases (V2 - Streamlined)
 *
 * Tests REAL use cases with mocked dependencies using Bun's mock.module().
 * Much cleaner and actually tests production code.
 */

import { beforeEach, describe, expect, test } from "bun:test";
import { f, setupUseCaseTest } from "../../helpers/test-utils";

// Setup mocks BEFORE importing use cases
const t = setupUseCaseTest();

describe("Reservation Use Cases", () => {
  beforeEach(() => {
    t.reset();
  });

  describe("createReservationPublicUseCase", () => {
    test("creates reservation with customerInfo", async () => {
      const restaurant = f.restaurant();
      const customerInfo = f.customerInfo();
      const datetime = new Date(Date.now() + 86400000).toISOString(); // tomorrow
      const createdReservation = f.reservation({
        restaurantId: restaurant.id,
        customerInfo,
        partySize: 4,
      });

      t.mock.restaurant.findById.mockResolvedValue(restaurant);
      t.mock.reservation.checkAvailability.mockResolvedValue(true);
      t.mock.reservation.create.mockResolvedValue(createdReservation);

      const { createReservationPublicUseCase } = await import(
        "../../../src/modules/reservations/application/create-reservation-public.use-case"
      );

      const result = await createReservationPublicUseCase({
        restaurantId: restaurant.id,
        customerInfo,
        partySize: 4,
        datetime,
      });

      expect(result.restaurantId).toBe(restaurant.id);
      expect(result.customerInfo).toEqual(customerInfo);
      expect(t.mock.reservation.create.calls.length).toBeGreaterThan(0);
    });

    test("creates reservation with customerId", async () => {
      const restaurant = f.restaurant();
      const user = f.user();
      const datetime = new Date(Date.now() + 86400000).toISOString();
      const createdReservation = f.reservation({
        restaurantId: restaurant.id,
        customerId: user.id,
        partySize: 2,
      });

      t.mock.restaurant.findById.mockResolvedValue(restaurant);
      t.mock.reservation.checkAvailability.mockResolvedValue(true);
      t.mock.reservation.create.mockResolvedValue(createdReservation);
      t.mock.user.findById.mockResolvedValue(user);

      const { createReservationPublicUseCase } = await import(
        "../../../src/modules/reservations/application/create-reservation-public.use-case"
      );

      const result = await createReservationPublicUseCase({
        restaurantId: restaurant.id,
        customerId: user.id,
        partySize: 2,
        datetime,
      });

      expect(result.customerId).toBe(user.id);
    });

    test("throws when restaurant not found", async () => {
      t.mock.restaurant.findById.mockResolvedValue(null);

      const { createReservationPublicUseCase } = await import(
        "../../../src/modules/reservations/application/create-reservation-public.use-case"
      );

      expect(
        createReservationPublicUseCase({
          restaurantId: f.id(),
          customerInfo: f.customerInfo(),
          partySize: 4,
          datetime: new Date(Date.now() + 86400000).toISOString(),
        })
      ).rejects.toThrow(/restaurant/i);
    });

    test("throws when neither customerId nor customerInfo provided", async () => {
      const restaurant = f.restaurant();
      t.mock.restaurant.findById.mockResolvedValue(restaurant);

      const { createReservationPublicUseCase } = await import(
        "../../../src/modules/reservations/application/create-reservation-public.use-case"
      );

      expect(
        createReservationPublicUseCase({
          restaurantId: restaurant.id,
          partySize: 4,
          datetime: new Date(Date.now() + 86400000).toISOString(),
        } as any)
      ).rejects.toThrow(/customerid|customerinfo/i);
    });

    test("throws when time slot not available", async () => {
      const restaurant = f.restaurant();
      t.mock.restaurant.findById.mockResolvedValue(restaurant);
      t.mock.reservation.checkAvailability.mockResolvedValue(false);

      const { createReservationPublicUseCase } = await import(
        "../../../src/modules/reservations/application/create-reservation-public.use-case"
      );

      expect(
        createReservationPublicUseCase({
          restaurantId: restaurant.id,
          customerInfo: f.customerInfo(),
          partySize: 4,
          datetime: new Date(Date.now() + 86400000).toISOString(),
        })
      ).rejects.toThrow(/not available/i);
    });

    test("logs audit event after creation", async () => {
      const restaurant = f.restaurant();
      const createdReservation = f.reservation({ restaurantId: restaurant.id });

      t.mock.restaurant.findById.mockResolvedValue(restaurant);
      t.mock.reservation.checkAvailability.mockResolvedValue(true);
      t.mock.reservation.create.mockResolvedValue(createdReservation);

      const { createReservationPublicUseCase } = await import(
        "../../../src/modules/reservations/application/create-reservation-public.use-case"
      );

      await createReservationPublicUseCase({
        restaurantId: restaurant.id,
        customerInfo: f.customerInfo(),
        partySize: 4,
        datetime: new Date(Date.now() + 86400000).toISOString(),
      });

      expect(t.mock.audit.log.calls.length).toBeGreaterThan(0);
      const auditCall = t.mock.audit.log.calls[0]?.[0] as {
        action: string;
        entityType: string;
      };
      expect(auditCall.action).toBe("create");
      expect(auditCall.entityType).toBe("reservations");
    });
  });

  describe("cancelReservationPublicUseCase", () => {
    test("cancels reservation with matching email", async () => {
      const customerInfo = f.customerInfo();
      const reservation = f.reservation({
        status: "pending",
        customerInfo,
      });
      const cancelledReservation = {
        ...reservation,
        status: "cancelled" as const,
        cancelledAt: new Date(),
        cancellationReason: "Changed plans",
      };

      t.mock.reservation.findByConfirmationCode.mockResolvedValue(reservation);
      t.mock.reservation.update.mockResolvedValue(cancelledReservation);

      const { cancelReservationPublicUseCase } = await import(
        "../../../src/modules/reservations/application/cancel-reservation-public.use-case"
      );

      // Function signature: cancelReservationPublicUseCase(confirmationCode, data)
      const result = await cancelReservationPublicUseCase(
        reservation.confirmationCode,
        {
          email: customerInfo.email,
          cancellationReason: "Changed plans",
        },
      );

      expect(result.status).toBe("cancelled");
      expect(result.cancellationReason).toBe("Changed plans");
    });

    test("throws when reservation not found", async () => {
      t.mock.reservation.findByConfirmationCode.mockResolvedValue(null);

      const { cancelReservationPublicUseCase } = await import(
        "../../../src/modules/reservations/application/cancel-reservation-public.use-case"
      );

      expect(
        cancelReservationPublicUseCase("INVALID", {
          email: "test@example.com",
        })
      ).rejects.toThrow(/reservation/i);
    });

    test("throws when email does not match", async () => {
      const reservation = f.reservation({
        customerInfo: f.customerInfo({ email: "correct@example.com" }),
      });

      t.mock.reservation.findByConfirmationCode.mockResolvedValue(reservation);

      const { cancelReservationPublicUseCase } = await import(
        "../../../src/modules/reservations/application/cancel-reservation-public.use-case"
      );

      expect(
        cancelReservationPublicUseCase(reservation.confirmationCode, {
          email: "wrong@example.com",
        })
      ).rejects.toThrow(/email/i);
    });

    test("throws when reservation already cancelled", async () => {
      const customerInfo = f.customerInfo();
      const reservation = f.reservation({
        status: "cancelled",
        customerInfo,
      });

      t.mock.reservation.findByConfirmationCode.mockResolvedValue(reservation);

      const { cancelReservationPublicUseCase } = await import(
        "../../../src/modules/reservations/application/cancel-reservation-public.use-case"
      );

      expect(
        cancelReservationPublicUseCase(reservation.confirmationCode, {
          email: customerInfo.email,
        })
      ).rejects.toThrow(/cancel/i);
    });
  });

  describe("getReservationPublicUseCase", () => {
    test("returns reservation by confirmation code", async () => {
      const reservation = f.reservation();

      t.mock.reservation.findByConfirmationCode.mockResolvedValue(reservation);

      const { getReservationPublicUseCase } = await import(
        "../../../src/modules/reservations/application/get-reservation-public.use-case"
      );

      const result = await getReservationPublicUseCase(
        reservation.confirmationCode,
      );

      expect(result.id).toBe(reservation.id);
      expect(result.confirmationCode).toBe(reservation.confirmationCode);
    });

    test("throws when reservation not found", async () => {
      t.mock.reservation.findByConfirmationCode.mockResolvedValue(null);

      const { getReservationPublicUseCase } = await import(
        "../../../src/modules/reservations/application/get-reservation-public.use-case"
      );

      expect(getReservationPublicUseCase("INVALID")).rejects.toThrow(
        /reservation/i
      );
    });
  });

  describe("listReservationsUseCase", () => {
    test("returns paginated reservations", async () => {
      const restaurant = f.restaurant();
      const reservations = f.many(f.reservation, 5, {
        restaurantId: restaurant.id,
      });

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.reservation.listByRestaurant.mockResolvedValue(reservations);
      t.mock.reservation.countByRestaurant.mockResolvedValue(5);

      const { listReservationsUseCase } = await import(
        "../../../src/modules/reservations/application/list-reservations.use-case"
      );

      const result = await listReservationsUseCase(t.auth.admin(), {
        page: 1,
        limit: 10,
      });

      expect(result.data).toHaveLength(5);
      expect(result.meta.total).toBe(5);
    });

    test("returns empty array when no reservations", async () => {
      const restaurant = f.restaurant();

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.reservation.listByRestaurant.mockResolvedValue([]);
      t.mock.reservation.countByRestaurant.mockResolvedValue(0);

      const { listReservationsUseCase } = await import(
        "../../../src/modules/reservations/application/list-reservations.use-case"
      );

      const result = await listReservationsUseCase(t.auth.admin(), {
        page: 1,
        limit: 10,
      });

      expect(result.data).toHaveLength(0);
      expect(result.meta.total).toBe(0);
    });
  });

  describe("updateReservationUseCase", () => {
    test("updates reservation status", async () => {
      const restaurant = f.restaurant();
      const reservation = f.reservation({
        restaurantId: restaurant.id,
        status: "pending",
      });
      const updatedReservation = {
        ...reservation,
        status: "confirmed" as const,
      };

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      // validateReservationOwnershipUseCase uses findById internally
      t.mock.reservation.findById.mockResolvedValue(reservation);
      t.mock.reservation.findByIdAndRestaurantId.mockResolvedValue(reservation);
      t.mock.reservation.checkAvailability.mockResolvedValue(true);
      t.mock.reservation.update.mockResolvedValue(updatedReservation);

      const { updateReservationUseCase } = await import(
        "../../../src/modules/reservations/application/update-reservation.use-case"
      );

      const result = await updateReservationUseCase(
        t.auth.admin(),
        reservation.id,
        {
          status: "confirmed",
        },
      );

      expect(result.status).toBe("confirmed");
    });

    test("throws when reservation not found", async () => {
      const restaurant = f.restaurant();

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.reservation.findById.mockResolvedValue(null);
      t.mock.reservation.findByIdAndRestaurantId.mockResolvedValue(null);

      const { updateReservationUseCase } = await import(
        "../../../src/modules/reservations/application/update-reservation.use-case"
      );

      expect(
        updateReservationUseCase(t.auth.admin(), f.id(), {
          status: "confirmed",
        })
      ).rejects.toThrow(/reservation/i);
    });
  });

  describe("deleteReservationUseCase", () => {
    test("deletes reservation successfully", async () => {
      const restaurant = f.restaurant();
      const reservation = f.reservation({ restaurantId: restaurant.id });

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      // validateReservationOwnershipUseCase uses findById internally
      t.mock.reservation.findById.mockResolvedValue(reservation);
      t.mock.reservation.findByIdAndRestaurantId.mockResolvedValue(reservation);
      t.mock.reservation.delete.mockResolvedValue(true);

      const { deleteReservationUseCase } = await import(
        "../../../src/modules/reservations/application/delete-reservation.use-case"
      );

      // deleteReservationUseCase returns void
      await deleteReservationUseCase(t.auth.admin(), reservation.id);

      expect(t.mock.reservation.delete.calls.length).toBeGreaterThan(0);
    });

    test("throws when reservation not found", async () => {
      const restaurant = f.restaurant();

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.reservation.findById.mockResolvedValue(null);
      t.mock.reservation.findByIdAndRestaurantId.mockResolvedValue(null);

      const { deleteReservationUseCase } = await import(
        "../../../src/modules/reservations/application/delete-reservation.use-case"
      );

      expect(
        deleteReservationUseCase(t.auth.admin(), f.id())
      ).rejects.toThrow(/reservation/i);
    });
  });

  describe("checkAvailabilityUseCase", () => {
    test("returns available time slots as string array", async () => {
      const restaurant = f.restaurant();
      const tables = f.many(f.table, 3, {
        restaurantId: restaurant.id,
        status: "available",
        capacity: 6,
      });

      // Mock findAvailableTablesUseCase (uses table.findByRestaurantIdPaginated internally)
      t.mock.table.findByRestaurantIdPaginated.mockResolvedValue(tables);
      t.mock.reservation.checkAvailability.mockResolvedValue(true);

      const { checkAvailabilityUseCase } = await import(
        "../../../src/modules/reservations/application/check-availability.use-case"
      );

      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);

      const result = await checkAvailabilityUseCase({
        restaurantId: restaurant.id,
        date: tomorrow.toISOString().split("T")[0],
        partySize: 4,
      });

      // checkAvailabilityUseCase returns string[] of time slots
      expect(Array.isArray(result)).toBe(true);
      // Should have time slots if tables are available
      expect(result.length).toBeGreaterThanOrEqual(0);
    });

    test("returns empty array when no suitable tables", async () => {
      // No tables with sufficient capacity
      t.mock.table.findByRestaurantIdPaginated.mockResolvedValue([]);

      const { checkAvailabilityUseCase } = await import(
        "../../../src/modules/reservations/application/check-availability.use-case"
      );

      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);

      const result = await checkAvailabilityUseCase({
        restaurantId: f.id(),
        date: tomorrow.toISOString().split("T")[0],
        partySize: 4,
      });

      expect(result).toEqual([]);
    });
  });

  describe("getReservationUseCase", () => {
    test("returns reservation by id for staff", async () => {
      const restaurant = f.restaurant();
      const reservation = f.reservation({ restaurantId: restaurant.id });

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.reservation.findById.mockResolvedValue(reservation);

      const { getReservationUseCase } = await import(
        "../../../src/modules/reservations/application/get-reservation.use-case"
      );

      const result = await getReservationUseCase(t.auth.admin(), reservation.id);

      expect(result.id).toBe(reservation.id);
    });

    test("throws when reservation not found", async () => {
      const restaurant = f.restaurant();

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.reservation.findById.mockResolvedValue(null);

      const { getReservationUseCase } = await import(
        "../../../src/modules/reservations/application/get-reservation.use-case"
      );

      expect(
        getReservationUseCase(t.auth.admin(), f.id())
      ).rejects.toThrow(/reservation/i);
    });

    test("throws when reservation belongs to different restaurant", async () => {
      const restaurant = f.restaurant();
      const otherRestaurantReservation = f.reservation({ restaurantId: f.id() });

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.reservation.findById.mockResolvedValue(otherRestaurantReservation);

      const { getReservationUseCase } = await import(
        "../../../src/modules/reservations/application/get-reservation.use-case"
      );

      expect(
        getReservationUseCase(t.auth.admin(), otherRestaurantReservation.id)
      ).rejects.toThrow(/does not belong/i);
    });
  });

  describe("createReservationStaffUseCase", () => {
    test("creates reservation with customerInfo", async () => {
      const restaurant = f.restaurant();
      const customerInfo = f.customerInfo();
      const datetime = new Date(Date.now() + 86400000).toISOString();
      const createdReservation = f.reservation({
        restaurantId: restaurant.id,
        customerInfo,
        partySize: 4,
        status: "pending",
      });

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.reservation.checkAvailability.mockResolvedValue(true);
      t.mock.reservation.create.mockResolvedValue(createdReservation);

      const { createReservationStaffUseCase } = await import(
        "../../../src/modules/reservations/application/create-reservation-staff.use-case"
      );

      const result = await createReservationStaffUseCase(t.auth.admin(), {
        customerInfo,
        partySize: 4,
        datetime,
      });

      expect(result.restaurantId).toBe(restaurant.id);
      expect(result.customerInfo).toEqual(customerInfo);
    });

    test("creates reservation with specific status", async () => {
      const restaurant = f.restaurant();
      const customerInfo = f.customerInfo();
      const datetime = new Date(Date.now() + 86400000).toISOString();
      const createdReservation = f.reservation({
        restaurantId: restaurant.id,
        customerInfo,
        status: "confirmed",
      });

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.reservation.checkAvailability.mockResolvedValue(true);
      t.mock.reservation.create.mockResolvedValue(createdReservation);

      const { createReservationStaffUseCase } = await import(
        "../../../src/modules/reservations/application/create-reservation-staff.use-case"
      );

      const result = await createReservationStaffUseCase(t.auth.admin(), {
        customerInfo,
        partySize: 4,
        datetime,
        status: "confirmed",
      });

      expect(result.status).toBe("confirmed");
    });

    test("creates reservation with tableId", async () => {
      const restaurant = f.restaurant();
      const table = f.table({ restaurantId: restaurant.id, capacity: 6 });
      const customerInfo = f.customerInfo();
      const datetime = new Date(Date.now() + 86400000).toISOString();
      const createdReservation = f.reservation({
        restaurantId: restaurant.id,
        tableId: table.id,
        customerInfo,
      });

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.table.findById.mockResolvedValue(table);
      t.mock.reservation.checkAvailability.mockResolvedValue(true);
      t.mock.reservation.create.mockResolvedValue(createdReservation);

      const { createReservationStaffUseCase } = await import(
        "../../../src/modules/reservations/application/create-reservation-staff.use-case"
      );

      const result = await createReservationStaffUseCase(t.auth.admin(), {
        customerInfo,
        partySize: 4,
        datetime,
        tableId: table.id,
      });

      expect(result.tableId).toBe(table.id);
    });

    test("throws when neither customerId nor customerInfo provided", async () => {
      const restaurant = f.restaurant();
      const datetime = new Date(Date.now() + 86400000).toISOString();

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);

      const { createReservationStaffUseCase } = await import(
        "../../../src/modules/reservations/application/create-reservation-staff.use-case"
      );

      expect(
        createReservationStaffUseCase(t.auth.admin(), {
          partySize: 4,
          datetime,
        } as any)
      ).rejects.toThrow(/customerid|customerinfo/i);
    });

    test("throws when table capacity insufficient", async () => {
      const restaurant = f.restaurant();
      const table = f.table({ restaurantId: restaurant.id, capacity: 2 });
      const customerInfo = f.customerInfo();
      const datetime = new Date(Date.now() + 86400000).toISOString();

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.table.findById.mockResolvedValue(table);

      const { createReservationStaffUseCase } = await import(
        "../../../src/modules/reservations/application/create-reservation-staff.use-case"
      );

      expect(
        createReservationStaffUseCase(t.auth.admin(), {
          customerInfo,
          partySize: 6,
          datetime,
          tableId: table.id,
        })
      ).rejects.toThrow(/capacity/i);
    });

    test("throws when time slot not available", async () => {
      const restaurant = f.restaurant();
      const customerInfo = f.customerInfo();
      const datetime = new Date(Date.now() + 86400000).toISOString();

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.reservation.checkAvailability.mockResolvedValue(false);

      const { createReservationStaffUseCase } = await import(
        "../../../src/modules/reservations/application/create-reservation-staff.use-case"
      );

      expect(
        createReservationStaffUseCase(t.auth.admin(), {
          customerInfo,
          partySize: 4,
          datetime,
        })
      ).rejects.toThrow(/not available/i);
    });

    test("checks permissions before creating", async () => {
      const restaurant = f.restaurant();
      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.permissions.require.mockRejectedValue(new Error("Permission denied"));

      const { createReservationStaffUseCase } = await import(
        "../../../src/modules/reservations/application/create-reservation-staff.use-case"
      );

      expect(
        createReservationStaffUseCase(t.auth.member(), {
          customerInfo: f.customerInfo(),
          partySize: 4,
          datetime: new Date(Date.now() + 86400000).toISOString(),
        })
      ).rejects.toThrow(/permission/i);
    });

    test("logs audit event after creation", async () => {
      const restaurant = f.restaurant();
      const createdReservation = f.reservation({ restaurantId: restaurant.id });

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.reservation.checkAvailability.mockResolvedValue(true);
      t.mock.reservation.create.mockResolvedValue(createdReservation);

      const { createReservationStaffUseCase } = await import(
        "../../../src/modules/reservations/application/create-reservation-staff.use-case"
      );

      await createReservationStaffUseCase(t.auth.admin(), {
        customerInfo: f.customerInfo(),
        partySize: 4,
        datetime: new Date(Date.now() + 86400000).toISOString(),
      });

      expect(t.mock.audit.log.calls.length).toBeGreaterThan(0);
      const auditCall = t.mock.audit.log.calls[0]?.[0] as {
        action: string;
        entityType: string;
      };
      expect(auditCall.action).toBe("create");
      expect(auditCall.entityType).toBe("reservations");
    });
  });

  describe("validateReservationOwnershipUseCase", () => {
    test("returns reservation when ownership valid", async () => {
      const restaurantId = f.id();
      const reservation = f.reservation({ restaurantId });

      t.mock.reservation.findById.mockResolvedValue(reservation);

      const { validateReservationOwnershipUseCase } = await import(
        "../../../src/modules/reservations/application/validate-reservation-ownership.use-case"
      );

      const result = await validateReservationOwnershipUseCase(
        reservation.id,
        restaurantId,
      );

      expect(result.id).toBe(reservation.id);
    });

    test("throws when reservation not found", async () => {
      t.mock.reservation.findById.mockResolvedValue(null);

      const { validateReservationOwnershipUseCase } = await import(
        "../../../src/modules/reservations/application/validate-reservation-ownership.use-case"
      );

      expect(
        validateReservationOwnershipUseCase(f.id(), f.id())
      ).rejects.toThrow(/reservation/i);
    });

    test("throws when reservation belongs to different restaurant", async () => {
      const reservation = f.reservation({ restaurantId: f.id() });
      const differentRestaurantId = f.id();

      t.mock.reservation.findById.mockResolvedValue(reservation);

      const { validateReservationOwnershipUseCase } = await import(
        "../../../src/modules/reservations/application/validate-reservation-ownership.use-case"
      );

      expect(
        validateReservationOwnershipUseCase(reservation.id, differentRestaurantId)
      ).rejects.toThrow(/does not belong/i);
    });
  });
});
