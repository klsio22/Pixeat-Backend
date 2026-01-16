import Elysia, { t } from "elysia";
import { authPlugin } from "@/modules/shared/infra/auth.middleware";
import {
    cancelReservationPublicUseCase,
    checkAvailabilityUseCase,
    createReservationPublicUseCase,
    createReservationStaffUseCase,
    deleteReservationUseCase,
    getReservationPublicUseCase,
    getReservationUseCase,
    listReservationsUseCase,
    updateReservationUseCase,
    CancelReservationPublicDTO,
    CheckAvailabilityDTO,
    CreateReservationPublicDTO,
    CreateReservationStaffDTO,
    ListReservationsFiltersDTO,
    UpdateReservationDTO,
} from "../application";
import { ReservationEntity } from "../domain/reservation.entity";

const ErrorResponse = t.Object({ message: t.String() });

export const ReservationController = new Elysia({ prefix: "/reservations" })
    // ============ PUBLIC ROUTES (No Auth) ============

    /**
     * Create reservation (public)
     * Allows customers to make reservations without authentication
     */
    .post(
        "/public",
        async ({ body }) => {
            return await createReservationPublicUseCase(body);
        },
        {
            body: CreateReservationPublicDTO,
            response: {
                200: ReservationEntity,
                400: ErrorResponse,
                404: ErrorResponse,
            },
            detail: {
                tags: ["Reservations - Public"],
                summary: "Create reservation (public)",
                description:
                    "Allows customers to create a reservation without authentication. Either customerId or customerInfo must be provided.",
            },
        },
    )

    /**
     * Check availability (public)
     * Returns available time slots for a given date and party size
     */
    .get(
        "/availability",
        async ({ query }) => {
            const slots = await checkAvailabilityUseCase(query);
            return { availableSlots: slots };
        },
        {
            query: CheckAvailabilityDTO,
            response: {
                200: t.Object({
                    availableSlots: t.Array(t.String()),
                }),
                400: ErrorResponse,
            },
            detail: {
                tags: ["Reservations - Public"],
                summary: "Check availability",
                description:
                    "Returns available time slots for a specific date and party size. Times are in HH:MM format (24-hour).",
            },
        },
    )

    /**
     * Get reservation by confirmation code (public)
     * Allows customers to view their reservation details
     */
    .get(
        "/code/:confirmationCode",
        async ({ params }) => {
            return await getReservationPublicUseCase(params.confirmationCode);
        },
        {
            params: t.Object({
                confirmationCode: t.String({ minLength: 8, maxLength: 8 }),
            }),
            response: {
                200: ReservationEntity,
                404: ErrorResponse,
            },
            detail: {
                tags: ["Reservations - Public"],
                summary: "Get reservation by confirmation code",
                description:
                    "Retrieves reservation details using the confirmation code provided when booking.",
            },
        },
    )

    /**
     * Update/Cancel reservation by confirmation code (public)
     * RESTful endpoint - customers can cancel by updating status to "cancelled"
     */
    .patch(
        "/code/:confirmationCode",
        async ({ params, body }) => {
            return await cancelReservationPublicUseCase(
                params.confirmationCode,
                body,
            );
        },
        {
            params: t.Object({
                confirmationCode: t.String({ minLength: 8, maxLength: 8 }),
            }),
            body: CancelReservationPublicDTO,
            response: {
                200: ReservationEntity,
                400: ErrorResponse,
                404: ErrorResponse,
            },
            detail: {
                tags: ["Reservations - Public"],
                summary: "Update/Cancel reservation by code",
                description:
                    "RESTful update endpoint. Customers can cancel by setting status to 'cancelled'. Requires email verification.",
            },
        },
    )

    // ============ STAFF ROUTES (Auth Required) ============

    .use(authPlugin)

    /**
     * Create reservation (staff)
     * Restaurant staff creates reservation with full control
     */
    .post(
        "/",
        async ({ auth, body }) => {
            return await createReservationStaffUseCase(auth(), body);
        },
        {
            body: CreateReservationStaffDTO,
            response: {
                200: ReservationEntity,
                400: ErrorResponse,
                401: ErrorResponse,
                403: ErrorResponse,
                404: ErrorResponse,
            },
            detail: {
                tags: ["Reservations - Staff"],
                summary: "Create reservation (staff)",
                description:
                    "Creates a reservation with staff privileges. Can set initial status and has full control over all fields.",
                security: [{ bearerAuth: [] }],
            },
        },
    )

    /**
     * List reservations (staff)
     * Paginated list with multiple filters
     */
    .get(
        "/",
        async ({ auth, query }) => {
            return await listReservationsUseCase(auth(), query);
        },
        {
            query: ListReservationsFiltersDTO,
            response: {
                200: t.Object({
                    data: t.Array(ReservationEntity),
                    meta: t.Object({
                        total: t.Number(),
                        page: t.Number(),
                        limit: t.Number(),
                        totalPages: t.Number(),
                    }),
                }),
                401: ErrorResponse,
                403: ErrorResponse,
            },
            detail: {
                tags: ["Reservations - Staff"],
                summary: "List reservations",
                description:
                    "Returns paginated list of reservations with optional filters (status, date range, table, customer).",
                security: [{ bearerAuth: [] }],
            },
        },
    )

    /**
     * Get reservation details (staff)
     * Full reservation information
     */
    .get(
        "/:id",
        async ({ auth, params }) => {
            return await getReservationUseCase(auth(), params.id);
        },
        {
            params: t.Object({
                id: t.String({ format: "uuid" }),
            }),
            response: {
                200: ReservationEntity,
                401: ErrorResponse,
                403: ErrorResponse,
                404: ErrorResponse,
            },
            detail: {
                tags: ["Reservations - Staff"],
                summary: "Get reservation details",
                description:
                    "Retrieves complete reservation information including all status transitions.",
                security: [{ bearerAuth: [] }],
            },
        },
    )

    /**
     * Update reservation (staff)
     * RESTful update supporting all fields including status transitions
     */
    .patch(
        "/:id",
        async ({ auth, params, body }) => {
            return await updateReservationUseCase(auth(), params.id, body);
        },
        {
            params: t.Object({
                id: t.String({ format: "uuid" }),
            }),
            body: UpdateReservationDTO,
            response: {
                200: ReservationEntity,
                400: ErrorResponse,
                401: ErrorResponse,
                403: ErrorResponse,
                404: ErrorResponse,
            },
            detail: {
                tags: ["Reservations - Staff"],
                summary: "Update reservation",
                description:
                    "Updates reservation details. Status transitions automatically set corresponding timestamps (confirmedAt, seatedAt, completedAt, cancelledAt).",
                security: [{ bearerAuth: [] }],
            },
        },
    )

    /**
     * Delete reservation (staff)
     * Permanent deletion for admin/authorized staff
     */
    .delete(
        "/:id",
        async ({ auth, params }) => {
            await deleteReservationUseCase(auth(), params.id);
            return { success: true };
        },
        {
            params: t.Object({
                id: t.String({ format: "uuid" }),
            }),
            response: {
                200: t.Object({ success: t.Boolean() }),
                401: ErrorResponse,
                403: ErrorResponse,
                404: ErrorResponse,
            },
            detail: {
                tags: ["Reservations - Staff"],
                summary: "Delete reservation",
                description:
                    "Permanently deletes a reservation. Requires reservations.delete permission.",
                security: [{ bearerAuth: [] }],
            },
        },
    );
