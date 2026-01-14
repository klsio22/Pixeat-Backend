import type { QRCode } from "./qr-code.entity";

/**
 * QRCode Repository Interface
 *
 * Defines the contract for QR code data access operations.
 * Implementation uses Drizzle ORM in infrastructure layer.
 */
export interface IQRCodeRepository {
    /**
     * Find QR code by ID
     */
    findById(id: string): Promise<QRCode | null>;

    /**
     * Find QR code by unique code with restaurant and table data
     * Used for scan operations to get full context
     */
    findByCodeWithRestaurant(
        code: string,
    ): Promise<
        | (QRCode & {
            restaurant: { slug: string; name: string };
            table: { number: string } | null;
        })
        | null
    >;

    /**
     * Find QR code by unique code (simple lookup)
     */
    findByCode(code: string): Promise<QRCode | null>;

    /**
     * Find all QR codes for a restaurant with pagination and filters
     */
    findByRestaurantId(
        restaurantId: string,
        page: number,
        limit: number,
        filters?: {
            type?: "table" | "comanda" | "takeout";
            tableId?: string;
            isActive?: boolean;
        },
    ): Promise<QRCode[]>;

    /**
     * Count QR codes for a restaurant with optional filters
     */
    count(
        restaurantId: string,
        filters?: {
            type?: "table" | "comanda" | "takeout";
            tableId?: string;
            isActive?: boolean;
        },
    ): Promise<number>;

    /**
     * Find QR code by table ID
     * A table should have at most one active QR code
     */
    findByTableId(tableId: string): Promise<QRCode | null>;

    /**
     * Create a new QR code
     */
    create(data: Omit<QRCode, "id" | "createdAt" | "updatedAt">): Promise<QRCode>;

    /**
     * Update an existing QR code
     */
    update(
        id: string,
        data: Partial<Omit<QRCode, "id" | "restaurantId" | "code" | "createdAt">>,
    ): Promise<QRCode>;

    /**
     * Delete a QR code (hard delete)
     */
    delete(id: string): Promise<boolean>;

    /**
     * Increment scan count and update last scanned timestamp
     * Used for tracking analytics
     */
    incrementScanCount(id: string): Promise<QRCode>;
}
