import { type Static, t } from "elysia";
import type { Reservation } from "../domain/reservation.entity";

/**
 * DTO: Create Reservation (Public)
 *
 * Used by customers to create reservations without authentication.
 * Either customerId OR customerInfo must be provided.
 */
export const CreateReservationPublicDTO = t.Object({
	restaurantId: t.String({ format: "uuid" }),
	tableId: t.Optional(t.String({ format: "uuid" })),
	customerId: t.Optional(t.String({ format: "uuid" })),
	customerInfo: t.Optional(
		t.Object({
			name: t.String({ minLength: 2, maxLength: 100 }),
			email: t.String({ format: "email" }),
			phone: t.String({ minLength: 10, maxLength: 20 }),
			notes: t.Optional(t.String({ maxLength: 500 })),
		}),
	),
	partySize: t.Number({ minimum: 1, maximum: 100 }),
	datetime: t.String({ format: "date-time" }),
	specialRequests: t.Optional(t.String({ maxLength: 1000 })),
});

export type CreateReservationPublicInput = Static<
	typeof CreateReservationPublicDTO
>;

/**
 * DTO: Create Reservation (Staff)
 *
 * Used by staff to create reservations with authentication.
 * Restaurant ID comes from auth context.
 */
export const CreateReservationStaffDTO = t.Object({
	tableId: t.Optional(t.String({ format: "uuid" })),
	customerId: t.Optional(t.String({ format: "uuid" })),
	customerInfo: t.Optional(
		t.Object({
			name: t.String({ minLength: 2, maxLength: 100 }),
			email: t.String({ format: "email" }),
			phone: t.String({ minLength: 10, maxLength: 20 }),
			notes: t.Optional(t.String({ maxLength: 500 })),
		}),
	),
	partySize: t.Number({ minimum: 1, maximum: 100 }),
	datetime: t.String({ format: "date-time" }),
	specialRequests: t.Optional(t.String({ maxLength: 1000 })),
	status: t.Optional(
		t.Union([
			t.Literal("pending"),
			t.Literal("confirmed"),
			t.Literal("seated"),
			t.Literal("completed"),
			t.Literal("cancelled"),
		]),
	),
});

export type CreateReservationStaffInput = Static<
	typeof CreateReservationStaffDTO
>;

/**
 * DTO: Update Reservation (Staff)
 *
 * All fields optional. Status transitions handled automatically.
 */
export const UpdateReservationDTO = t.Object({
	tableId: t.Optional(t.Nullable(t.String({ format: "uuid" }))),
	partySize: t.Optional(t.Number({ minimum: 1, maximum: 100 })),
	datetime: t.Optional(t.String({ format: "date-time" })),
	status: t.Optional(
		t.Union([
			t.Literal("pending"),
			t.Literal("confirmed"),
			t.Literal("seated"),
			t.Literal("completed"),
			t.Literal("cancelled"),
		]),
	),
	specialRequests: t.Optional(t.Nullable(t.String({ maxLength: 1000 }))),
	cancellationReason: t.Optional(t.String({ maxLength: 500 })),
});

export type UpdateReservationInput = Static<typeof UpdateReservationDTO>;

/**
 * DTO: Cancel Reservation (Public)
 *
 * Used by customers to cancel their own reservation.
 * Requires email verification for security.
 */
export const CancelReservationPublicDTO = t.Object({
	email: t.String({ format: "email" }),
	cancellationReason: t.Optional(t.String({ maxLength: 500 })),
});

export type CancelReservationPublicInput = Static<
	typeof CancelReservationPublicDTO
>;

/**
 * DTO: List Reservations Filters (Staff)
 * Used for authenticated staff list endpoint
 */
export const ListReservationsFiltersDTO = t.Object({
	status: t.Optional(
		t.Union([
			t.Literal("pending"),
			t.Literal("confirmed"),
			t.Literal("seated"),
			t.Literal("completed"),
			t.Literal("cancelled"),
		]),
	),
	dateFrom: t.Optional(t.String({ format: "date" })),
	dateTo: t.Optional(t.String({ format: "date" })),
	tableId: t.Optional(t.String({ format: "uuid" })),
	customerId: t.Optional(t.String({ format: "uuid" })),
	page: t.Optional(t.Number({ minimum: 1, default: 1 })),
	limit: t.Optional(t.Number({ minimum: 1, maximum: 100, default: 10 })),
});

export type ListReservationsFilters = Static<typeof ListReservationsFiltersDTO>;

/**
 * DTO: Get Reservations Query (Unified)
 * Supports both public access (via confirmationCode) and staff list (with filters)
 * IMPORTANT: Cannot use t.Intersect with additionalProperties:false - causes TypeBox compilation error
 */
export const GetReservationsQueryDTO = t.Object({
	// Public access field
	confirmationCode: t.Optional(t.String({ minLength: 8, maxLength: 8 })),
	// Staff list filters
	status: t.Optional(
		t.Union([
			t.Literal("pending"),
			t.Literal("confirmed"),
			t.Literal("seated"),
			t.Literal("completed"),
			t.Literal("cancelled"),
		]),
	),
	dateFrom: t.Optional(t.String({ format: "date" })),
	dateTo: t.Optional(t.String({ format: "date" })),
	tableId: t.Optional(t.String({ format: "uuid" })),
	customerId: t.Optional(t.String({ format: "uuid" })),
	page: t.Optional(t.Number({ minimum: 1, default: 1 })),
	limit: t.Optional(t.Number({ minimum: 1, maximum: 100, default: 10 })),
});

export type GetReservationsQuery = Static<typeof GetReservationsQueryDTO>;

/**
 * DTO: Check Availability Query
 */
export const CheckAvailabilityDTO = t.Object({
	restaurantId: t.String({ format: "uuid" }),
	date: t.String({ format: "date" }),
	partySize: t.Number({ minimum: 1, maximum: 100 }),
});

export type CheckAvailabilityInput = Static<typeof CheckAvailabilityDTO>;

/**
 * Paginated list result
 */
export interface ListReservationsResult {
	data: Reservation[];
	meta: {
		total: number;
		page: number;
		limit: number;
		totalPages: number;
	};
}
