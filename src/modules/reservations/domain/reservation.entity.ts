import { type Static, t } from "elysia";

/**
 * Reservation Entity
 *
 * Represents a table reservation at a restaurant.
 * Supports both registered users (customerId) and guests (customerInfo).
 *
 * Main fields:
 * - customerId: Link to registered user (nullable for guest reservations)
 * - customerInfo: Guest information when customerId is null (JSONB)
 * - confirmationCode: 8-character unique code for public access
 * - status: Reservation lifecycle (pending → confirmed → seated → completed/cancelled)
 * - partySize: Number of guests
 *
 * Business rules:
 * - Either customerId OR customerInfo must be provided
 * - confirmationCode must be unique (8 characters, uppercase)
 * - Status transitions automatically set corresponding timestamps
 * - Email verification required for public cancellations
 */
export const ReservationEntity = t.Object({
    id: t.String({
        format: "uuid",
        description: "Unique reservation ID",
    }),
    restaurantId: t.String({
        format: "uuid",
        description: "Owner restaurant ID",
    }),
    tableId: t.Nullable(
        t.String({
            format: "uuid",
            description: "Assigned table ID (nullable before assignment)",
        }),
    ),
    customerId: t.Nullable(
        t.String({
            format: "uuid",
            description: "Registered user ID (null for guest reservations)",
        }),
    ),
    customerInfo: t.Nullable(
        t.Object(
            {
                name: t.String({
                    description: "Guest full name",
                }),
                email: t.String({
                    format: "email",
                    description: "Guest email for notifications and verification",
                }),
                phone: t.String({
                    description: "Guest phone number",
                }),
                notes: t.Optional(
                    t.String({
                        description: "Additional guest notes",
                    }),
                ),
            },
            {
                description: "Guest information for non-registered reservations (JSONB)",
            },
        ),
    ),
    partySize: t.Number({
        minimum: 1,
        maximum: 100,
        description: "Number of guests in the party",
    }),
    datetime: t.Date({
        description: "Reservation date and time",
    }),
    status: t.Union(
        [
            t.Literal("pending"),
            t.Literal("confirmed"),
            t.Literal("seated"),
            t.Literal("completed"),
            t.Literal("cancelled"),
        ],
        {
            description:
                "Reservation status (pending → confirmed → seated → completed/cancelled)",
        },
    ),
    specialRequests: t.Nullable(
        t.String({
            description: "Special requests or dietary restrictions",
        }),
    ),
    confirmedAt: t.Nullable(
        t.Date({
            description: "Timestamp when reservation was confirmed",
        }),
    ),
    seatedAt: t.Nullable(
        t.Date({
            description: "Timestamp when guests were seated",
        }),
    ),
    completedAt: t.Nullable(
        t.Date({
            description: "Timestamp when reservation was completed",
        }),
    ),
    cancelledAt: t.Nullable(
        t.Date({
            description: "Timestamp when reservation was cancelled",
        }),
    ),
    cancellationReason: t.Nullable(
        t.String({
            description: "Reason for cancellation",
        }),
    ),
    reminderSent: t.Boolean({
        default: false,
        description: "Flag indicating if reminder notification was sent",
    }),
    confirmationCode: t.String({
        minLength: 8,
        maxLength: 8,
        description: "Unique 8-character code for public access (uppercase alphanumeric)",
    }),
    createdAt: t.Date({
        description: "Record creation timestamp",
    }),
    updatedAt: t.Nullable(
        t.Date({
            description: "Last update timestamp",
        }),
    ),
});

export type Reservation = Static<typeof ReservationEntity>;

/**
 * Reservation status type
 */
export type ReservationStatus = Reservation["status"];

/**
 * Customer info for guest reservations
 */
export type CustomerInfo = NonNullable<Reservation["customerInfo"]>;
