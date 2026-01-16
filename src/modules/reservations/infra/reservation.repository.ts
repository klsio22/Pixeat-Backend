import { and, between, eq, gte, lte, sql } from "drizzle-orm";
import { db } from "@/db/connection";
import { reservations } from "@/db/schemas/reservations";
import type { Reservation, ReservationStatus } from "../domain/reservation.entity";
import type { IReservationRepository } from "../domain/reservation.repository";

class ReservationRepositoryImpl implements IReservationRepository {
    async findById(id: string): Promise<Reservation | null> {
        const result = await db
            .select()
            .from(reservations)
            .where(eq(reservations.id, id))
            .limit(1);

        return (result[0] as Reservation) || null;
    }

    async findByConfirmationCode(code: string): Promise<Reservation | null> {
        const result = await db
            .select()
            .from(reservations)
            .where(eq(reservations.confirmationCode, code))
            .limit(1);

        return (result[0] as Reservation) || null;
    }

    async findByIdAndRestaurantId(
        id: string,
        restaurantId: string,
    ): Promise<Reservation | null> {
        const result = await db
            .select()
            .from(reservations)
            .where(
                and(
                    eq(reservations.id, id),
                    eq(reservations.restaurantId, restaurantId),
                ),
            )
            .limit(1);

        return (result[0] as Reservation) || null;
    }

    async listByRestaurant(
        restaurantId: string,
        pagination: { page: number; limit: number },
        filters?: {
            status?: ReservationStatus;
            dateFrom?: Date;
            dateTo?: Date;
            tableId?: string;
            customerId?: string;
        },
    ): Promise<Reservation[]> {
        const { page, limit } = pagination;
        const offset = (page - 1) * limit;

        const conditions = [eq(reservations.restaurantId, restaurantId)];

        if (filters?.status) {
            conditions.push(eq(reservations.status, filters.status));
        }

        if (filters?.dateFrom && filters?.dateTo) {
            conditions.push(
                between(reservations.datetime, filters.dateFrom, filters.dateTo),
            );
        } else if (filters?.dateFrom) {
            conditions.push(gte(reservations.datetime, filters.dateFrom));
        } else if (filters?.dateTo) {
            conditions.push(lte(reservations.datetime, filters.dateTo));
        }

        if (filters?.tableId) {
            conditions.push(eq(reservations.tableId, filters.tableId));
        }

        if (filters?.customerId) {
            conditions.push(eq(reservations.customerId, filters.customerId));
        }

        const result = await db
            .select()
            .from(reservations)
            .where(and(...conditions))
            .orderBy(sql`${reservations.datetime} DESC`)
            .limit(limit)
            .offset(offset);

        return result as Reservation[];
    }

    async countByRestaurant(
        restaurantId: string,
        filters?: {
            status?: ReservationStatus;
            dateFrom?: Date;
            dateTo?: Date;
            tableId?: string;
            customerId?: string;
        },
    ): Promise<number> {
        const conditions = [eq(reservations.restaurantId, restaurantId)];

        if (filters?.status) {
            conditions.push(eq(reservations.status, filters.status));
        }

        if (filters?.dateFrom && filters?.dateTo) {
            conditions.push(
                between(reservations.datetime, filters.dateFrom, filters.dateTo),
            );
        } else if (filters?.dateFrom) {
            conditions.push(gte(reservations.datetime, filters.dateFrom));
        } else if (filters?.dateTo) {
            conditions.push(lte(reservations.datetime, filters.dateTo));
        }

        if (filters?.tableId) {
            conditions.push(eq(reservations.tableId, filters.tableId));
        }

        if (filters?.customerId) {
            conditions.push(eq(reservations.customerId, filters.customerId));
        }

        const result = await db
            .select({ count: sql<number>`count(*)::int` })
            .from(reservations)
            .where(and(...conditions));

        return result[0]?.count ?? 0;
    }

    async checkAvailability(
        restaurantId: string,
        datetime: Date,
        _partySize: number,
        tableId?: string,
        excludeReservationId?: string,
    ): Promise<boolean> {
        // Check for time conflicts in a 2-hour window
        const startWindow = new Date(datetime);
        startWindow.setHours(startWindow.getHours() - 2);
        const endWindow = new Date(datetime);
        endWindow.setHours(endWindow.getHours() + 2);

        const conditions = [
            eq(reservations.restaurantId, restaurantId),
            between(reservations.datetime, startWindow, endWindow),
            sql`${reservations.status} IN ('pending', 'confirmed', 'seated')`,
        ];

        if (tableId) {
            conditions.push(eq(reservations.tableId, tableId));
        }

        if (excludeReservationId) {
            conditions.push(sql`${reservations.id} != ${excludeReservationId}`);
        }

        const conflicts = await db
            .select({ count: sql<number>`count(*)::int` })
            .from(reservations)
            .where(and(...conditions));

        return (conflicts[0]?.count ?? 0) === 0;
    }

    async create(
        data: Omit<Reservation, "id" | "createdAt" | "updatedAt">,
    ): Promise<Reservation> {
        const result = await db
            .insert(reservations)
            .values(data)
            .returning();

        if (!result || !result[0]) {
            throw new Error("Failed to create reservation");
        }

        return result[0] as Reservation;
    }

    async update(id: string, data: Partial<Reservation>): Promise<Reservation> {
        const result = await db
            .update(reservations)
            .set(data)
            .where(eq(reservations.id, id))
            .returning();

        if (!result || !result[0]) {
            throw new Error("Reservation not found");
        }

        return result[0] as Reservation;
    }

    async delete(id: string): Promise<boolean> {
        const result = await db
            .delete(reservations)
            .where(eq(reservations.id, id))
            .returning();

        return result.length > 0;
    }
}

export const ReservationRepository = new ReservationRepositoryImpl();
