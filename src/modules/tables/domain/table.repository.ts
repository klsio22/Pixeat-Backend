import type { Table } from "./table.entity";

/**
 * Table Repository Interface following Domain-Driven Design
 * Defines the contract for table persistence
 *
 * Essential operations for MVP:
 * - List restaurant tables (with filters)
 * - Find specific table by ID
 * - Create new table
 * - Update existing table
 * - Delete table (hard delete)
 * - Find table by number (unique per restaurant)
 * - Update table status
 */
export interface TableRepository {
	/**
	 * List restaurant tables with pagination (only active)
	 * @param restaurantId Restaurant ID
	 * @param limit Records per page
	 * @param offset Offset (page * limit)
	 * @param filters Optional filters (status, zone)
	 * @returns Promise<Table[]>
	 */
	findByRestaurantIdPaginated(
		restaurantId: string,
		limit: number,
		offset: number,
		filters?: {
			status?: Table["status"];
			zone?: string;
		},
	): Promise<Table[]>;

	/**
	 * Find table by ID (only if active)
	 * @param id Table ID
	 * @returns Promise<Table | null>
	 */
	findById(id: string): Promise<Table | null>;

	/**
	 * Find table by ID and restaurantId (ownership validation)
	 * @param id Table ID
	 * @param restaurantId Restaurant ID
	 * @returns Promise<Table | null>
	 */
	findByIdAndRestaurantId(
		id: string,
		restaurantId: string,
	): Promise<Table | null>;

	/**
	 * Find table by number within a restaurant
	 * @param restaurantId Restaurant ID
	 * @param number Table number
	 * @returns Promise<Table | null>
	 */
	findByRestaurantAndNumber(
		restaurantId: string,
		number: number,
	): Promise<Table | null>;

	/**
	 * Create new table
	 * @param data Table data
	 * @returns Promise<Table>
	 */
	create(data: Omit<Table, "id" | "createdAt" | "updatedAt">): Promise<Table>;

	/**
	 * Update existing table
	 * @param id Table ID
	 * @param data Data for update (partial)
	 * @returns Promise<Table>
	 */
	update(
		id: string,
		data: Partial<Omit<Table, "id" | "restaurantId" | "createdAt">>,
	): Promise<Table>;

	/**
	 * Delete table permanently from database
	 * HARD DELETE - uses real SQL DELETE
	 *
	 * @param id Table ID
	 * @returns Promise<boolean>
	 */
	delete(id: string): Promise<boolean>;

	/**
	 * Update only table status
	 * @param id Table ID
	 * @param status New status
	 * @returns Promise<Table>
	 */
	updateStatus(id: string, status: Table["status"]): Promise<Table>;

	/**
	 * Count total active restaurant tables
	 * @param restaurantId Restaurant ID
	 * @param filters Optional filters
	 * @returns Promise<number>
	 */
	countByRestaurantId(
		restaurantId: string,
		filters?: {
			status?: Table["status"];
		},
	): Promise<number>;
}
