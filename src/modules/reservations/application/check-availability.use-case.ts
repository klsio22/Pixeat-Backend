import { findAvailableTablesUseCase } from "@/modules/tables/application";
import { ReservationRepository } from "../infra/reservation.repository";
import type { CheckAvailabilityInput } from "./reservation.dto";

/**
 * Use Case: Check Availability (Public)
 *
 * Responsibilities:
 * 1. Find tables with sufficient capacity
 * 2. Check time availability for each slot
 * 3. Return list of available time slots
 *
 * Business rules:
 * - No authentication required (public access)
 * - First checks if restaurant has tables with sufficient capacity
 * - Then checks time availability for entire day in 30-minute intervals
 * - Operating hours: 11:00 AM - 10:00 PM (configurable per restaurant)
 * - Returns only slots where at least one suitable table is free
 *
 * @param data Availability check parameters
 * @returns Promise<string[]> List of available time slots (HH:MM format)
 */
export const checkAvailabilityUseCase = async (
    data: CheckAvailabilityInput,
): Promise<string[]> => {
    // 1. Check if restaurant has tables with sufficient capacity
    const suitableTables = await findAvailableTablesUseCase(
        data.restaurantId,
        data.partySize,
    );

    if (suitableTables.length === 0) {
        return []; // No tables with sufficient capacity
    }

    const availableSlots: string[] = [];
    const date = new Date(data.date);

    // Define operating hours (could be fetched from restaurant settings)
    const startHour = 11; // 11:00 AM
    const endHour = 22; // 10:00 PM
    const intervalMinutes = 30;

    // 2. Generate time slots and check each one
    for (let hour = startHour; hour < endHour; hour++) {
        for (let minute = 0; minute < 60; minute += intervalMinutes) {
            const slot = new Date(date);
            slot.setHours(hour, minute, 0, 0);

            // Skip past times
            if (slot < new Date()) {
                continue;
            }

            // Check if at least one suitable table is available at this time
            let hasAvailableTable = false;
            for (const table of suitableTables) {
                const isAvailable = await ReservationRepository.checkAvailability(
                    data.restaurantId,
                    slot,
                    data.partySize,
                    table.id,
                );

                if (isAvailable) {
                    hasAvailableTable = true;
                    break; // Found one available table, slot is good
                }
            }

            if (hasAvailableTable) {
                const timeString = `${hour.toString().padStart(2, "0")}:${minute.toString().padStart(2, "0")}`;
                availableSlots.push(timeString);
            }
        }
    }

    return availableSlots;
};
