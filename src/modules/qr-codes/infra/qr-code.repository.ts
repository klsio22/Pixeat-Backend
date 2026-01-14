import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db/connection";
import { qrCodes } from "@/db/schemas/qrCodes";
import { restaurants } from "@/db/schemas/restaurants";
import { tables } from "@/db/schemas/tables";
import type { QRCode } from "../domain/qr-code.entity";
import type { IQRCodeRepository } from "../domain/qr-code.repository";

/**
 * QRCode Repository Implementation
 *
 * Implements the QR code repository interface using Drizzle ORM.
 * Direct casting approach following project patterns (no mappers).
 */
class QRCodeRepositoryImpl implements IQRCodeRepository {
    async findById(id: string): Promise<QRCode | null> {
        const result = await db
            .select()
            .from(qrCodes)
            .where(eq(qrCodes.id, id))
            .limit(1);

        return (result[0] as QRCode) || null;
    }

    async findByCodeWithRestaurant(
        code: string,
    ): Promise<
        | (QRCode & {
            restaurant: { slug: string; name: string };
            table: { number: string } | null;
        })
        | null
    > {
        const result = await db
            .select({
                // QR code fields
                id: qrCodes.id,
                restaurantId: qrCodes.restaurantId,
                tableId: qrCodes.tableId,
                code: qrCodes.code,
                type: qrCodes.type,
                url: qrCodes.url,
                imageUrl: qrCodes.imageUrl,
                metadata: qrCodes.metadata,
                scanCount: qrCodes.scanCount,
                lastScannedAt: qrCodes.lastScannedAt,
                isActive: qrCodes.isActive,
                expiresAt: qrCodes.expiresAt,
                createdAt: qrCodes.createdAt,
                updatedAt: qrCodes.updatedAt,
                // Restaurant fields
                restaurantSlug: restaurants.slug,
                restaurantName: restaurants.name,
                // Table fields
                tableNumber: tables.number,
            })
            .from(qrCodes)
            .innerJoin(restaurants, eq(qrCodes.restaurantId, restaurants.id))
            .leftJoin(tables, eq(qrCodes.tableId, tables.id))
            .where(eq(qrCodes.code, code))
            .limit(1);

        if (!result || result.length === 0) return null;

        const row = result[0];

        return {
            id: row.id,
            restaurantId: row.restaurantId,
            tableId: row.tableId,
            code: row.code,
            type: row.type as "table" | "comanda" | "takeout",
            url: row.url,
            imageUrl: row.imageUrl,
            metadata: row.metadata as Record<string, unknown> | null,
            scanCount: row.scanCount ?? 0,
            lastScannedAt: row.lastScannedAt ? new Date(row.lastScannedAt) : null,
            isActive: row.isActive,
            expiresAt: row.expiresAt ? new Date(row.expiresAt) : null,
            createdAt: row.createdAt,
            updatedAt: row.updatedAt,
            restaurant: {
                slug: row.restaurantSlug || "",
                name: row.restaurantName || "",
            },
            table: row.tableNumber ? { number: String(row.tableNumber) } : null,
        };
    }

    async findByCode(code: string): Promise<QRCode | null> {
        const result = await db
            .select()
            .from(qrCodes)
            .where(eq(qrCodes.code, code))
            .limit(1);

        return (result[0] as QRCode) || null;
    }

    async findByRestaurantId(
        restaurantId: string,
        page: number,
        limit: number,
        filters?: {
            type?: "table" | "comanda" | "takeout";
            tableId?: string;
            isActive?: boolean;
        },
    ): Promise<QRCode[]> {
        const offset = (page - 1) * limit;

        const conditions = [eq(qrCodes.restaurantId, restaurantId)];

        if (filters?.type) {
            conditions.push(eq(qrCodes.type, filters.type));
        }

        if (filters?.tableId) {
            conditions.push(eq(qrCodes.tableId, filters.tableId));
        }

        if (filters?.isActive !== undefined) {
            conditions.push(eq(qrCodes.isActive, filters.isActive));
        }

        const result = await db
            .select()
            .from(qrCodes)
            .where(and(...conditions))
            .limit(limit)
            .offset(offset)
            .orderBy(qrCodes.createdAt);

        return result as QRCode[];
    }

    async count(
        restaurantId: string,
        filters?: {
            type?: "table" | "comanda" | "takeout";
            tableId?: string;
            isActive?: boolean;
        },
    ): Promise<number> {
        const conditions = [eq(qrCodes.restaurantId, restaurantId)];

        if (filters?.type) {
            conditions.push(eq(qrCodes.type, filters.type));
        }

        if (filters?.tableId) {
            conditions.push(eq(qrCodes.tableId, filters.tableId));
        }

        if (filters?.isActive !== undefined) {
            conditions.push(eq(qrCodes.isActive, filters.isActive));
        }

        const result = await db
            .select({ count: sql<number>`count(*)` })
            .from(qrCodes)
            .where(and(...conditions));

        return result[0]?.count ?? 0;
    }

    async findByTableId(tableId: string): Promise<QRCode | null> {
        const result = await db
            .select()
            .from(qrCodes)
            .where(and(eq(qrCodes.tableId, tableId), eq(qrCodes.isActive, true)))
            .limit(1);

        return (result[0] as QRCode) || null;
    }

    async create(
        data: Omit<QRCode, "id" | "createdAt" | "updatedAt">,
    ): Promise<QRCode> {
        const result = await db
            .insert(qrCodes)
            .values({
                restaurantId: data.restaurantId,
                tableId: data.tableId,
                code: data.code,
                type: data.type,
                url: data.url,
                imageUrl: data.imageUrl,
                metadata: data.metadata,
                scanCount: data.scanCount,
                lastScannedAt: data.lastScannedAt
                    ? data.lastScannedAt.toISOString()
                    : null,
                isActive: data.isActive,
                expiresAt: data.expiresAt ? data.expiresAt.toISOString() : null,
            })
            .returning();

        if (!result || !result[0]) {
            throw new Error("Failed to create QR code");
        }

        return result[0] as QRCode;
    }

    async update(
        id: string,
        data: Partial<Omit<QRCode, "id" | "restaurantId" | "code" | "createdAt">>,
    ): Promise<QRCode> {
        const updateValues: Record<string, unknown> = {
            updatedAt: new Date(),
        };

        if (data.tableId !== undefined) {
            updateValues.tableId = data.tableId;
        }

        if (data.type !== undefined) {
            updateValues.type = data.type;
        }

        if (data.url !== undefined) {
            updateValues.url = data.url;
        }

        if (data.imageUrl !== undefined) {
            updateValues.imageUrl = data.imageUrl;
        }

        if (data.metadata !== undefined) {
            updateValues.metadata = data.metadata;
        }

        if (data.scanCount !== undefined) {
            updateValues.scanCount = data.scanCount;
        }

        if (data.lastScannedAt !== undefined) {
            updateValues.lastScannedAt = data.lastScannedAt
                ? data.lastScannedAt.toISOString()
                : null;
        }

        if (data.isActive !== undefined) {
            updateValues.isActive = data.isActive;
        }

        if (data.expiresAt !== undefined) {
            updateValues.expiresAt = data.expiresAt
                ? data.expiresAt.toISOString()
                : null;
        }

        const result = await db
            .update(qrCodes)
            .set(updateValues)
            .where(eq(qrCodes.id, id))
            .returning();

        if (!result || !result[0]) {
            throw new Error("QR code not found");
        }

        return result[0] as QRCode;
    }

    async delete(id: string): Promise<boolean> {
        const result = await db
            .delete(qrCodes)
            .where(eq(qrCodes.id, id))
            .returning();

        return result.length > 0;
    }

    async incrementScanCount(id: string): Promise<QRCode> {
        const result = await db
            .update(qrCodes)
            .set({
                scanCount: sql`${qrCodes.scanCount} + 1`,
                lastScannedAt: new Date().toISOString(),
                updatedAt: new Date(),
            })
            .where(eq(qrCodes.id, id))
            .returning();

        if (!result || !result[0]) {
            throw new Error("QR code not found");
        }

        return result[0] as QRCode;
    }
}

export const QRCodeRepository = new QRCodeRepositoryImpl();
