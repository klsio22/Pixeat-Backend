import Elysia, { t } from "elysia";
import { authPlugin } from "@/modules/shared/infra/auth.middleware";
import {
	CancelReservationPublicDTO,
	CheckAvailabilityDTO,
	CreateReservationPublicDTO,
	CreateReservationStaffDTO,
	type CreateReservationPublicInput,
	type CreateReservationStaffInput,
	cancelReservationPublicUseCase,
	checkAvailabilityUseCase,
	createReservationPublicUseCase,
	createReservationStaffUseCase,
	deleteReservationUseCase,
	getReservationPublicUseCase,
	getReservationUseCase,
	ListReservationsFiltersDTO,
	listReservationsUseCase,
	UpdateReservationDTO,
	updateReservationUseCase,
} from "../application";
import { ReservationEntity } from "../domain/reservation.entity";

const ErrorResponse = t.Object({ message: t.String() });

export const ReservationController = new Elysia({ prefix: "/reservations" })
	/**
	 * Check availability (public)
	 * Returns available time slots for a given date and party size
	 * No auth required - public query endpoint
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
				tags: ["Reservations"],
				summary: "Check availability",
				description:
					"Returns available time slots for a specific date and party size. Times are in HH:MM format (24-hour). Public endpoint - no authentication required.",
			},
		},
	)

	// Apply auth plugin - supports optional authentication
	.use(authPlugin)

	/**
	 * Create reservation (unified endpoint)
	 * RESTful: Single endpoint for both public and staff creation
	 * - Without auth: Routes to public use case (requires restaurantId in body)
	 * - With auth: Routes to staff use case (uses restaurantId from context)
	 */
	.post(
		"/",
		async ({ auth, body }) => {
			// Try to get auth context (may throw if not authenticated)
			let authContext;
			try {
				authContext = auth();
			} catch {
				authContext = null;
			}

			// Route to appropriate use case based on authentication
			if (authContext?.userId) {
				// Staff: authenticated request
				return await createReservationStaffUseCase(authContext, body as CreateReservationStaffInput);
			} else {
				// Public: unauthenticated request
				return await createReservationPublicUseCase(body as CreateReservationPublicInput);
			}
		},
		{
			body: t.Union([CreateReservationPublicDTO, CreateReservationStaffDTO]),
			response: {
				200: ReservationEntity,
				400: ErrorResponse,
				401: ErrorResponse,
				403: ErrorResponse,
				404: ErrorResponse,
			},
			detail: {
				tags: ["Reservations"],
				summary: "Create reservation",
				description:
					"Creates a new reservation. Without authentication: public creation (requires restaurantId in body, limited fields). With authentication: staff creation (uses restaurant from context, full control over all fields including status and table assignment).",
			},
		},
	)

	/**
	 * List/Get reservations
	 * RESTful: Query parameter determines lookup method
	 * - With confirmationCode query: Routes to public access by confirmation code
	 * - Without confirmationCode: Routes to staff list (requires auth)
	 */
	.get(
		"/",
		async ({ auth, query }) => {
			// Route based on query parameters
			if (query.confirmationCode) {
				// Public: Get single reservation by confirmation code (no auth needed)
				return await getReservationPublicUseCase(query.confirmationCode);
			}

			// Staff: List reservations (requires auth)
			const authContext = auth();
			return await listReservationsUseCase(authContext, query);
		},
		{
			query: t.Intersect([
				ListReservationsFiltersDTO,
				t.Object({
					confirmationCode: t.Optional(
						t.String({ minLength: 8, maxLength: 8 }),
					),
				}),
			]),
			response: {
				200: t.Union([
					ReservationEntity, // Single reservation (confirmationCode query)
					t.Object({
						// List of reservations (staff)
						data: t.Array(ReservationEntity),
						meta: t.Object({
							total: t.Number(),
							page: t.Number(),
							limit: t.Number(),
							totalPages: t.Number(),
						}),
					}),
				]),
				401: ErrorResponse,
				403: ErrorResponse,
				404: ErrorResponse,
			},
			detail: {
				tags: ["Reservations"],
				summary: "List or get reservations",
				description:
					"RESTful endpoint supporting two modes: 1) Public access by confirmation code (?confirmationCode=ABC12345) - returns single reservation. 2) Staff list with filters (requires authentication) - returns paginated list.",
			},
		},
	)

	/**
	 * Get reservation details by ID (staff only)
	 * Requires authentication
	 */
	.get(
		"/:id",
		async ({ auth, params }) => {
			const authContext = auth();
			return await getReservationUseCase(authContext, params.id);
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
				tags: ["Reservations"],
				summary: "Get reservation by ID",
				description:
					"Retrieves complete reservation information by UUID. Requires authentication. Staff only.",
				security: [{ bearerAuth: [] }],
			},
		},
	)

	/**
	 * Update reservation (RESTful)
	 * Supports both public (with email verification) and staff updates
	 * - Public: Routes to cancel use case (requires confirmationCode query + email in body)
	 * - Staff: Routes to update use case (requires auth)
	 */
	.patch(
		"/:id",
		async ({ auth, params, body, query }) => {
			// Route based on query parameters and body content
			if (query.confirmationCode && "email" in body) {
				// Public: Cancellation via confirmation code (no auth needed)
				return await cancelReservationPublicUseCase(query.confirmationCode, {
					email: body.email,
					cancellationReason: body.cancellationReason,
				});
			}

			// Staff: Full update (requires auth)
			const authContext = auth();
			return await updateReservationUseCase(authContext, params.id, body);
		},
		{
			params: t.Object({
				id: t.String({ format: "uuid" }),
			}),
			query: t.Object({
				confirmationCode: t.Optional(
					t.String({ minLength: 8, maxLength: 8 }),
				),
			}),
			body: t.Union([UpdateReservationDTO, CancelReservationPublicDTO]),
			response: {
				200: ReservationEntity,
				400: ErrorResponse,
				401: ErrorResponse,
				403: ErrorResponse,
				404: ErrorResponse,
			},
			detail: {
				tags: ["Reservations"],
				summary: "Update reservation",
				description:
					"RESTful update endpoint supporting two modes: 1) Public cancellation (?confirmationCode=ABC12345 with email in body for verification) - routes to cancel use case. 2) Staff update (requires authentication) - routes to update use case with full field control including status transitions.",
			},
		},
	)

	/**
	 * Delete reservation (staff only)
	 * Permanent deletion - requires authentication and permission
	 */
	.delete(
		"/:id",
		async ({ auth, params }) => {
			const authContext = auth();
			await deleteReservationUseCase(authContext, params.id);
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
				tags: ["Reservations"],
				summary: "Delete reservation",
				description:
					"Permanently deletes a reservation. Requires authentication and reservations.delete permission. Staff only.",
				security: [{ bearerAuth: [] }],
			},
		},
	);
