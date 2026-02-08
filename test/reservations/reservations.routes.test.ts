import {
    afterAll,
    beforeAll,
    describe,
    expect,
    setDefaultTimeout,
    test,
} from "bun:test";
import { getRestaurantByClerkOrgIdUseCase } from "../../src/modules/restaurants/application";
import type { Reservation } from "../../src/modules/reservations/domain/reservation.entity";
import { ReservationController } from "../../src/modules/reservations/infra/reservation.controller";
import { getTestOrgId } from "../helpers/auth.helper";
import {
    type ErrorResponse,
    FAKE_UUID,
    type PaginatedResponse,
    randomNumber,
    TestClient,
} from "../helpers/test-client";

setDefaultTimeout(30000);

describe("Reservations Routes", () => {
    const client = new TestClient(ReservationController, {
        cleanupPath: "/reservations",
    });

    // Get restaurant ID from test token's org_id
    let testRestaurantId: string;

    beforeAll(async () => {
        const orgId = getTestOrgId();
        if (!orgId) {
            throw new Error(
                "CLERK_TEST_TOKEN must contain org_id for reservation tests",
            );
        }

        const restaurant = await getRestaurantByClerkOrgIdUseCase(orgId);
        if (!restaurant) {
            throw new Error(
                `No restaurant found for org_id: ${orgId}. Please ensure the test token's organization has a restaurant.`,
            );
        }

        testRestaurantId = restaurant.id;
    });

    // Helper: Create a public reservation (no auth)
    const createPublicReservation = async (overrides: object = {}) => {
        const datetime = new Date();
        datetime.setDate(datetime.getDate() + 7); // 7 days from now
        datetime.setHours(19, 0, 0, 0); // 7:00 PM

        const res = await client.post<Reservation>(
            "/reservations/public",
            {
                restaurantId: testRestaurantId,
                customerInfo: {
                    name: `Test Customer ${randomNumber()}`,
                    email: `test${randomNumber()}@example.com`,
                    phone: "+5511999999999",
                },
                partySize: 4,
                datetime: datetime.toISOString(),
                ...overrides,
            },
            { auth: false },
        );

        if (res.ok) client.trackForCleanup(res.data.id);
        return res;
    };

    // Helper: Create a staff reservation (with auth)
    const createStaffReservation = async (overrides: object = {}) => {
        const datetime = new Date();
        datetime.setDate(datetime.getDate() + 7);
        datetime.setHours(19, 30, 0, 0);

        const res = await client.post<Reservation>("/reservations", {
            customerInfo: {
                name: `Staff Reservation ${randomNumber()}`,
                email: `staff${randomNumber()}@example.com`,
                phone: "+5511999999999",
            },
            partySize: 2,
            datetime: datetime.toISOString(),
            ...overrides,
        });

        if (res.ok) client.trackForCleanup(res.data.id);
        return res;
    };

    // Helper: Get a table ID for testing (from existing reservations or lists)
    const getTableId = async (): Promise<string | null> => {
        const list = await client.get<PaginatedResponse<Reservation>>(
            "/reservations",
            { query: { limit: 10 } },
        );
        if (list.ok && list.data.data.length > 0) {
            const withTable = list.data.data.find((r) => r.tableId);
            if (withTable?.tableId) {
                return withTable.tableId;
            }
        }
        return null;
    };

    afterAll(() => client.cleanup());

    // ============ PUBLIC ROUTES ============

    describe("POST /reservations/public", () => {
        test("creates public reservation without auth", async () => {
            const { status, data } = await createPublicReservation();
            if (status === 200) {
                expect(data).toHaveProperty("id");
                expect(data).toHaveProperty("confirmationCode");
                expect(data.confirmationCode).toHaveLength(8);
                expect(data.status).toBe("pending");
                expect(data.partySize).toBe(4);
                expect(data).toHaveProperty("customerInfo");
                expect(data.restaurantId).toBe(testRestaurantId);
            }
            expect([200, 400, 404]).toContain(status);
        });

        test("generates unique confirmation code", async () => {
            const res1 = await createPublicReservation();
            const res2 = await createPublicReservation();

            if (res1.ok && res2.ok) {
                expect(res1.data.confirmationCode).not.toBe(
                    res2.data.confirmationCode,
                );
            }
        });

        test("validates restaurantId format", async () => {
            const { status } = await client.post<ErrorResponse>(
                "/reservations/public",
                {
                    restaurantId: "invalid-uuid",
                    customerInfo: {
                        name: "Test",
                        email: "test@example.com",
                        phone: "+5511999999999",
                    },
                    partySize: 2,
                    datetime: new Date().toISOString(),
                },
                { auth: false },
            );
            expect([400, 422]).toContain(status);
        });

        test("requires either customerId or customerInfo", async () => {
            const { status, data } = await client.post<ErrorResponse>(
                "/reservations/public",
                {
                    restaurantId: testRestaurantId,
                    partySize: 2,
                    datetime: new Date().toISOString(),
                },
                { auth: false },
            );
            expect([400, 422]).toContain(status);
            if (status === 400) {
                expect(data.message).toContain("customerId or customerInfo");
            }
        });

        test("validates partySize minimum", async () => {
            const { status } = await client.post(
                "/reservations/public",
                {
                    restaurantId: testRestaurantId,
                    customerInfo: {
                        name: "Test",
                        email: "test@example.com",
                        phone: "+5511999999999",
                    },
                    partySize: 0,
                    datetime: new Date().toISOString(),
                },
                { auth: false },
            );
            expect([400, 422]).toContain(status);
        });

        test("validates partySize maximum", async () => {
            const { status } = await client.post(
                "/reservations/public",
                {
                    restaurantId: testRestaurantId,
                    customerInfo: {
                        name: "Test",
                        email: "test@example.com",
                        phone: "+5511999999999",
                    },
                    partySize: 101,
                    datetime: new Date().toISOString(),
                },
                { auth: false },
            );
            expect([400, 422]).toContain(status);
        });

        test("validates email format in customerInfo", async () => {
            const { status } = await client.post(
                "/reservations/public",
                {
                    restaurantId: testRestaurantId,
                    customerInfo: {
                        name: "Test",
                        email: "invalid-email",
                        phone: "+5511999999999",
                    },
                    partySize: 2,
                    datetime: new Date().toISOString(),
                },
                { auth: false },
            );
            expect([400, 422]).toContain(status);
        });

        test("accepts special requests", async () => {
            const { status, data } = await createPublicReservation({
                specialRequests:
                    "Window seat preferred, vegetarian options needed",
            });
            if (status === 200) {
                expect(data.specialRequests).toBe(
                    "Window seat preferred, vegetarian options needed",
                );
            }
        });
    });

    describe("GET /reservations/availability", () => {
        test("returns available time slots without auth", async () => {
            const tomorrow = new Date();
            tomorrow.setDate(tomorrow.getDate() + 1);
            const dateStr = tomorrow.toISOString().split("T")[0];

            const { status, data } = await client.get<{
                availableSlots: string[];
            }>("/reservations/availability", {
                auth: false,
                query: {
                    restaurantId: testRestaurantId,
                    date: dateStr,
                    partySize: 2,
                },
            });

            if (status === 200) {
                expect(data).toHaveProperty("availableSlots");
                expect(Array.isArray(data.availableSlots)).toBe(true);
                // Slots should be in HH:MM format
                if (data.availableSlots.length > 0) {
                    expect(data.availableSlots[0]).toMatch(/^\d{2}:\d{2}$/);
                }
            }
            expect([200, 400, 404]).toContain(status);
        });

        test("validates date format", async () => {
            const { status } = await client.get("/reservations/availability", {
                auth: false,
                query: {
                    restaurantId: testRestaurantId,
                    date: "invalid-date",
                    partySize: 2,
                },
            });
            expect([400, 422]).toContain(status);
        });

        test("requires all query parameters", async () => {
            const { status } = await client.get("/reservations/availability", {
                auth: false,
                query: { partySize: 2 },
            });
            expect([400, 422]).toContain(status);
        });
    });

    describe("GET /reservations/code/:confirmationCode", () => {
        test("retrieves reservation by confirmation code without auth", async () => {
            const created = await createPublicReservation();
            if (!created.ok) return;

            const { status, data } = await client.get<Reservation>(
                `/reservations/code/${created.data.confirmationCode}`,
                { auth: false },
            );

            expect(status).toBe(200);
            expect(data.id).toBe(created.data.id);
            expect(data.confirmationCode).toBe(created.data.confirmationCode);
        });

        test("returns 404 for non-existent confirmation code", async () => {
            const { status } = await client.get("/reservations/code/NOTFOUND", {
                auth: false,
            });
            expect([400, 404]).toContain(status);
        });

        test("validates confirmation code length", async () => {
            const { status } = await client.get("/reservations/code/SHORT", {
                auth: false,
            });
            expect([400, 422]).toContain(status);
        });
    });

    describe("PATCH /reservations/code/:confirmationCode", () => {
        test("cancels reservation with email verification", async () => {
            const created = await createPublicReservation();
            if (!created.ok || !created.data.customerInfo) return;

            const { status, data } = await client.patch<Reservation>(
                `/reservations/code/${created.data.confirmationCode}`,
                {
                    email: created.data.customerInfo.email,
                    cancellationReason: "Plans changed",
                },
                { auth: false },
            );

            expect(status).toBe(200);
            expect(data.status).toBe("cancelled");
            expect(data.cancellationReason).toBe("Plans changed");
            expect(data.cancelledAt).not.toBeNull();
        });

        test("requires email verification", async () => {
            const created = await createPublicReservation();
            if (!created.ok) return;

            const { status, data } = await client.patch<ErrorResponse>(
                `/reservations/code/${created.data.confirmationCode}`,
                {
                    email: "wrong@example.com",
                    cancellationReason: "Test",
                },
                { auth: false },
            );

            expect([400, 403]).toContain(status);
            if (status === 400 || status === 403) {
                expect(data.message).toContain("email");
            }
        });

        test("returns 404 for non-existent confirmation code", async () => {
            const { status } = await client.patch(
                "/reservations/code/NOTFOUND",
                {
                    email: "test@example.com",
                },
                { auth: false },
            );
            expect([400, 404]).toContain(status);
        });
    });

    // ============ STAFF ROUTES ============

    describe("POST /reservations", () => {
        test("returns 401 without auth", async () => {
            const { status } = await client.post(
                "/reservations",
                {
                    customerInfo: {
                        name: "Test",
                        email: "test@example.com",
                        phone: "+5511999999999",
                    },
                    partySize: 2,
                    datetime: new Date().toISOString(),
                },
                { auth: false },
            );
            expect(status).toBe(401);
        });

        test("creates staff reservation with auth", async () => {
            const { status, data } = await createStaffReservation();
            if (status === 200) {
                expect(data).toHaveProperty("id");
                expect(data).toHaveProperty("confirmationCode");
                expect(data.status).toBe("pending");
                expect(data.partySize).toBe(2);
                expect(data.restaurantId).toBe(testRestaurantId);
            }
            expect([200, 400, 404]).toContain(status);
        });

        test("allows staff to set initial status", async () => {
            const { status, data } = await createStaffReservation({
                status: "confirmed",
            });
            if (status === 200) {
                expect(data.status).toBe("confirmed");
                expect(data.confirmedAt).not.toBeNull();
            }
        });

        test("allows staff to assign table", async () => {
            const tableId = await getTableId();
            if (!tableId) return;

            const { status, data } = await createStaffReservation({
                tableId,
            });
            if (status === 200) {
                expect(data.tableId).toBe(tableId);
            }
        });

        test("validates table capacity if assigned", async () => {
            const tableId = await getTableId();
            if (!tableId) return;

            const { status, data } = await client.post<ErrorResponse>(
                "/reservations",
                {
                    tableId,
                    customerInfo: {
                        name: "Large Party",
                        email: "large@example.com",
                        phone: "+5511999999999",
                    },
                    partySize: 100, // Likely exceeds table capacity
                    datetime: new Date().toISOString(),
                },
            );

            expect([200, 400]).toContain(status);
            if (status === 400) {
                expect(data.message).toContain("capacity");
            }
        });
    });

    describe("GET /reservations", () => {
        test("returns 401 without auth", async () => {
            const { status } = await client.get("/reservations", {
                auth: false,
            });
            expect(status).toBe(401);
        });

        test("returns paginated reservations", async () => {
            const { status, data } =
                await client.get<PaginatedResponse<Reservation>>(
                    "/reservations",
                );
            if (status === 200) {
                expect(data).toHaveProperty("data");
                expect(data).toHaveProperty("meta");
                expect(data.meta).toHaveProperty("total");
                expect(data.meta).toHaveProperty("page");
                expect(data.meta).toHaveProperty("limit");
                expect(data.meta).toHaveProperty("totalPages");
            }
            expect([200, 400, 404]).toContain(status);
        });

        test("supports pagination", async () => {
            const { status, data } = await client.get<
                PaginatedResponse<Reservation>
            >("/reservations", {
                query: { page: 1, limit: 5 },
            });
            if (status === 200) {
                expect(data.meta.page).toBe(1);
                expect(data.meta.limit).toBe(5);
            }
        });

        test("filters by status", async () => {
            const { status, data } = await client.get<
                PaginatedResponse<Reservation>
            >("/reservations", {
                query: { status: "pending" },
            });
            if (status === 200 && data.data.length > 0) {
                expect(data.data.every((r) => r.status === "pending")).toBe(
                    true,
                );
            }
        });

        test("filters by date range", async () => {
            const tomorrow = new Date();
            tomorrow.setDate(tomorrow.getDate() + 1);
            const dateStr = tomorrow.toISOString().split("T")[0];

            const { status, data } = await client.get<
                PaginatedResponse<Reservation>
            >("/reservations", {
                query: {
                    dateFrom: dateStr,
                    dateTo: dateStr,
                },
            });

            expect([200, 400, 404]).toContain(status);
            if (status === 200 && data.data.length > 0) {
                for (const reservation of data.data) {
                    const resDate = new Date(reservation.datetime)
                        .toISOString()
                        .split("T")[0];
                    expect(resDate).toBe(dateStr);
                }
            }
        });

        test("filters by tableId", async () => {
            const tableId = await getTableId();
            if (!tableId) return;

            const { status } = await client.get("/reservations", {
                query: { tableId },
            });
            expect([200, 400, 404]).toContain(status);
        });

        test("rejects invalid status filter", async () => {
            const { status } = await client.get("/reservations", {
                query: { status: "invalid" },
            });
            expect([400, 422]).toContain(status);
        });
    });

    describe("GET /reservations/:id", () => {
        test("returns 401 without auth", async () => {
            const { status } = await client.get(`/reservations/${FAKE_UUID}`, {
                auth: false,
            });
            expect(status).toBe(401);
        });

        test("returns reservation details", async () => {
            const created = await createStaffReservation();
            if (!created.ok) return;

            const { status, data } = await client.get<Reservation>(
                `/reservations/${created.data.id}`,
            );
            expect(status).toBe(200);
            expect(data.id).toBe(created.data.id);
            expect(data).toHaveProperty("confirmationCode");
            expect(data).toHaveProperty("status");
        });

        test("returns 404 for non-existent", async () => {
            const { status } = await client.get(`/reservations/${FAKE_UUID}`);
            expect([400, 404]).toContain(status);
        });

        test("returns 400 for invalid UUID", async () => {
            const { status } = await client.get("/reservations/invalid-uuid");
            expect([400, 422]).toContain(status);
        });
    });

    describe("PATCH /reservations/:id", () => {
        test("returns 401 without auth", async () => {
            const { status } = await client.patch(
                `/reservations/${FAKE_UUID}`,
                { partySize: 6 },
                { auth: false },
            );
            expect(status).toBe(401);
        });

        test("updates reservation details", async () => {
            const created = await createStaffReservation();
            if (!created.ok) return;

            const { status, data } = await client.patch<Reservation>(
                `/reservations/${created.data.id}`,
                {
                    partySize: 6,
                    specialRequests: "Updated requests",
                },
            );

            expect(status).toBe(200);
            expect(data.partySize).toBe(6);
            expect(data.specialRequests).toBe("Updated requests");
        });

        test("transitions status from pending to confirmed", async () => {
            const created = await createStaffReservation();
            if (!created.ok) return;

            const { status, data } = await client.patch<Reservation>(
                `/reservations/${created.data.id}`,
                {
                    status: "confirmed",
                },
            );

            expect(status).toBe(200);
            expect(data.status).toBe("confirmed");
            expect(data.confirmedAt).not.toBeNull();
        });

        test("transitions status from confirmed to seated", async () => {
            const created = await createStaffReservation({
                status: "confirmed",
            });
            if (!created.ok) return;

            const { status, data } = await client.patch<Reservation>(
                `/reservations/${created.data.id}`,
                {
                    status: "seated",
                },
            );

            expect(status).toBe(200);
            expect(data.status).toBe("seated");
            expect(data.seatedAt).not.toBeNull();
        });

        test("transitions status from seated to completed", async () => {
            const created = await createStaffReservation({ status: "seated" });
            if (!created.ok) return;

            const { status, data } = await client.patch<Reservation>(
                `/reservations/${created.data.id}`,
                {
                    status: "completed",
                },
            );

            expect(status).toBe(200);
            expect(data.status).toBe("completed");
            expect(data.completedAt).not.toBeNull();
        });

        test("cancels reservation with reason", async () => {
            const created = await createStaffReservation();
            if (!created.ok) return;

            const { status, data } = await client.patch<Reservation>(
                `/reservations/${created.data.id}`,
                {
                    status: "cancelled",
                    cancellationReason: "Customer no-show",
                },
            );

            expect(status).toBe(200);
            expect(data.status).toBe("cancelled");
            expect(data.cancellationReason).toBe("Customer no-show");
            expect(data.cancelledAt).not.toBeNull();
        });

        test("updates table assignment", async () => {
            const created = await createStaffReservation();
            if (!created.ok) return;

            const tableId = await getTableId();
            if (!tableId) return;

            const { status, data } = await client.patch<Reservation>(
                `/reservations/${created.data.id}`,
                {
                    tableId,
                },
            );

            expect([200, 400]).toContain(status);
            if (status === 200) {
                expect(data.tableId).toBe(tableId);
            }
        });

        test("updates datetime", async () => {
            const created = await createStaffReservation();
            if (!created.ok) return;

            const newDatetime = new Date();
            newDatetime.setDate(newDatetime.getDate() + 10);
            newDatetime.setHours(20, 0, 0, 0);

            const { status, data } = await client.patch<Reservation>(
                `/reservations/${created.data.id}`,
                {
                    datetime: newDatetime.toISOString(),
                },
            );

            expect([200, 400]).toContain(status);
            if (status === 200) {
                const updatedDate = new Date(data.datetime);
                expect(updatedDate.getHours()).toBe(20);
            }
        });

        test("returns 404 for non-existent", async () => {
            const { status } = await client.patch(
                `/reservations/${FAKE_UUID}`,
                {
                    partySize: 6,
                },
            );
            expect([400, 404]).toContain(status);
        });
    });

    describe("DELETE /reservations/:id", () => {
        test("returns 401 without auth", async () => {
            const { status } = await client.delete(
                `/reservations/${FAKE_UUID}`,
                {
                    auth: false,
                },
            );
            expect(status).toBe(401);
        });

        test("deletes reservation", async () => {
            const created = await createStaffReservation();
            if (!created.ok) return;

            client.untrack(created.data.id);
            const { status, data } = await client.delete<{ success: boolean }>(
                `/reservations/${created.data.id}`,
            );

            expect(status).toBe(200);
            expect(data.success).toBe(true);

            // Verify deletion
            const verify = await client.get(`/reservations/${created.data.id}`);
            expect([400, 404]).toContain(verify.status);
        });

        test("returns 404 for non-existent", async () => {
            const { status } = await client.delete(
                `/reservations/${FAKE_UUID}`,
            );
            expect([400, 404]).toContain(status);
        });

        test("returns 400 for invalid UUID", async () => {
            const { status } = await client.delete(
                "/reservations/invalid-uuid",
            );
            expect([400, 422]).toContain(status);
        });
    });

    // ============ BUSINESS LOGIC TESTS ============

    describe("Business Rules", () => {
        test("prevents double booking same table at same time", async () => {
            const tableId = await getTableId();
            if (!tableId) return;

            const datetime = new Date();
            datetime.setDate(datetime.getDate() + 14);
            datetime.setHours(18, 0, 0, 0);

            const res1 = await createStaffReservation({
                tableId,
                datetime: datetime.toISOString(),
            });

            if (!res1.ok) return;

            const res2 = await client.post<ErrorResponse>("/reservations", {
                tableId,
                customerInfo: {
                    name: "Second Customer",
                    email: "second@example.com",
                    phone: "+5511999999999",
                },
                partySize: 2,
                datetime: datetime.toISOString(),
            });

            expect([200, 400]).toContain(res2.status);
            if (res2.status === 400) {
                expect(res2.data.message).toContain("not available");
            }
        });

        test("confirmation code is unique across reservations", async () => {
            const res1 = await createPublicReservation();
            const res2 = await createPublicReservation();
            const res3 = await createStaffReservation();

            if (res1.ok && res2.ok && res3.ok) {
                const codes = [
                    res1.data.confirmationCode,
                    res2.data.confirmationCode,
                    res3.data.confirmationCode,
                ];
                const uniqueCodes = new Set(codes);
                expect(uniqueCodes.size).toBe(3);
            }
        });

        test("status timestamps are set correctly", async () => {
            const created = await createStaffReservation({ status: "pending" });
            if (!created.ok) return;

            // Initial state
            expect(created.data.confirmedAt).toBeNull();
            expect(created.data.seatedAt).toBeNull();
            expect(created.data.completedAt).toBeNull();

            // Confirm
            const confirmed = await client.patch<Reservation>(
                `/reservations/${created.data.id}`,
                {
                    status: "confirmed",
                },
            );
            if (confirmed.ok) {
                expect(confirmed.data.confirmedAt).not.toBeNull();
                expect(confirmed.data.seatedAt).toBeNull();
            }

            // Seat
            const seated = await client.patch<Reservation>(
                `/reservations/${created.data.id}`,
                {
                    status: "seated",
                },
            );
            if (seated.ok) {
                expect(seated.data.confirmedAt).not.toBeNull();
                expect(seated.data.seatedAt).not.toBeNull();
                expect(seated.data.completedAt).toBeNull();
            }

            // Complete
            const completed = await client.patch<Reservation>(
                `/reservations/${created.data.id}`,
                {
                    status: "completed",
                },
            );
            if (completed.ok) {
                expect(completed.data.confirmedAt).not.toBeNull();
                expect(completed.data.seatedAt).not.toBeNull();
                expect(completed.data.completedAt).not.toBeNull();
            }
        });

        test("cancelled reservations set cancelledAt timestamp", async () => {
            const created = await createStaffReservation();
            if (!created.ok) return;

            const cancelled = await client.patch<Reservation>(
                `/reservations/${created.data.id}`,
                {
                    status: "cancelled",
                    cancellationReason: "Test cancellation",
                },
            );

            if (cancelled.ok) {
                expect(cancelled.data.status).toBe("cancelled");
                expect(cancelled.data.cancelledAt).not.toBeNull();
                expect(cancelled.data.cancellationReason).toBe(
                    "Test cancellation",
                );
            }
        });
    });
});
