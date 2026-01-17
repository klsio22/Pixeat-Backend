import type { SessionAuthObject } from "elysia-clerk";
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";
import { UsageTrackingRepository } from "../infra/usage-tracking.repository";
import type {
	GetHistoricalUsageInput,
	HistoricalUsageResult,
} from "./usage-tracking.dto";

/**
 * Use Case: Get Historical Usage
 *
 * Responsibilities:
 * 1. Validate authentication and active restaurant
 * 2. Fetch historical usage records with pagination
 * 3. Calculate pagination metadata
 * 4. Return paginated usage history
 *
 * Business rules:
 * - Returns records ordered by period (most recent first)
 * - Default pagination: 12 records per page (1 year)
 * - Maximum 100 records per page
 *
 * @param authContext Authentication context
 * @param input Pagination parameters (page, limit)
 * @returns Promise<HistoricalUsageResult> Paginated usage history
 * @throws AuthenticationError if not authenticated
 * @throws OrganizationError if no active restaurant
 */
export const getHistoricalUsageUseCase = async (
	authContext: SessionAuthObject,
	input: GetHistoricalUsageInput,
): Promise<HistoricalUsageResult> => {
	const restaurant = await getActiveRestaurant(authContext);

	const page = input.page ?? 1;
	const limit = input.limit ?? 12;
	const offset = (page - 1) * limit;

	const [records, total] = await Promise.all([
		UsageTrackingRepository.getHistoricalUsage(restaurant.id, limit, offset),
		UsageTrackingRepository.countHistoricalRecords(restaurant.id),
	]);

	const totalPages = Math.ceil(total / limit);

	return {
		data: records,
		meta: {
			total,
			page,
			limit,
			totalPages,
		},
	};
};
