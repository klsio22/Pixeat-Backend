import { nanoid } from "nanoid";
import {
	getInternalUserId,
	logAuditEvent,
} from "@/modules/shared/infra/audit-logger";
import { ValidationError } from "@/modules/shared/infra/errors";
import {
	checkTableCapacityUseCase,
	validateTableOwnershipUseCase,
} from "@/modules/tables/application";
import { RestaurantRepository } from "@/modules/restaurants/infra/restaurant.repository";
import { UserRepository } from "@/modules/users/infra/user.repository";
import type { Reservation } from "../domain/reservation.entity";
import { ReservationRepository } from "../infra/reservation.repository";
import type { CreateReservationPublicInput } from "./reservation.dto";

/**
 * Use Case: Create Reservation (Public)
 *
 * Responsibilities:
 * 1. Validate that either customerId OR customerInfo is provided
 * 2. Validate table ownership if tableId provided
 * 3. Check table availability (no conflicts)
 * 4. Generate unique confirmation code
 * 5. Create reservation with status "pending"
 * 6. Log audit event
 *
 * Business rules:
 * - Public endpoint - no authentication required
 * - Either customerId (for registered users) OR customerInfo (for guests) required
 * - tableId is optional (can be assigned later by staff)
 * - If tableId provided, must belong to restaurant and be available
 * - Default status is "pending"
 * - Confirmation code is unique 8-character alphanumeric
 *
 * @param data Reservation data
 * @returns Promise<Reservation> Created reservation
 * @throws Error if validation fails or table unavailable
 */
export const createReservationPublicUseCase = async (
	data: CreateReservationPublicInput,
): Promise<Reservation> => {
	// 1. Validate restaurant exists
	let restaurant;
	try {
		restaurant = await RestaurantRepository.findById(data.restaurantId);
	} catch (error) {
		// Handle invalid UUID format or DB errors
		throw new ValidationError("Invalid restaurant ID format");
	}

	if (!restaurant) {
		throw new ValidationError("Restaurant not found");
	}

	// 2. Validate customer information
	if (!data.customerId && !data.customerInfo) {
		throw new ValidationError("Either customerId or customerInfo must be provided");
	}

	// 3. Validate table ownership if tableId provided
	if (data.tableId) {
		await validateTableOwnershipUseCase(data.tableId, data.restaurantId);

		// 3.1 Check table capacity
		const hasCapacity = await checkTableCapacityUseCase(
			data.tableId,
			data.restaurantId,
			data.partySize,
		);

		if (!hasCapacity) {
			throw new ValidationError("Table capacity is insufficient for the party size");
		}
	}

	// 4. Check time availability (no conflicts)
	const datetime = new Date(data.datetime);
	const isAvailable = await ReservationRepository.checkAvailability(
		data.restaurantId,
		datetime,
		data.partySize,
		data.tableId,
	);

	if (!isAvailable) {
		throw new ValidationError("Table is not available for the selected date and time");
	}

	// 5. Generate unique confirmation code
	const confirmationCode = nanoid(8).toUpperCase();

	// 6. Create reservation
	const reservation = await ReservationRepository.create({
		restaurantId: data.restaurantId,
		tableId: data.tableId ?? null,
		customerId: data.customerId ?? null,
		customerInfo: data.customerInfo ?? null,
		partySize: data.partySize,
		datetime,
		status: "pending",
		specialRequests: data.specialRequests ?? null,
		confirmedAt: null,
		seatedAt: null,
		completedAt: null,
		cancelledAt: null,
		cancellationReason: null,
		reminderSent: false,
		confirmationCode,
	});

	// 7. Register audit log
	// Note: For public reservations, userId will be null if customerId is not provided
	// or we need to convert customerId to internal UUID if it's a registered user
	const internalUserId = data.customerId
		? ((await UserRepository.findById(data.customerId))?.id ?? null)
		: null;
	await logAuditEvent({
		restaurantId: data.restaurantId,
		userId: internalUserId,
		action: "create",
		entityType: "reservations",
		entityId: reservation.id,
		changes: {
			partySize: reservation.partySize,
			datetime: reservation.datetime,
			status: reservation.status,
			confirmationCode: reservation.confirmationCode,
		},
	});

	return reservation;
};
