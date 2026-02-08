import type { SessionAuthObject } from "elysia-clerk";
import { validateMenuItemsForOrderUseCase } from "@/modules/menu-items/application";
import { executeInTransaction } from "@/modules/shared/infra/transaction.helper";
import { getCurrentPeriod } from "@/modules/shared/infra/usage-tracking.helper";
import { checkQuotaUseCase } from "@/modules/usage-tracking/application";
import { UsageTrackingRepository } from "@/modules/usage-tracking/infra/usage-tracking.repository";
import type { Order, OrderItem } from "../domain/order.entity";
import { OrderRepository } from "../infra/order.repository";
import { OrderItemRepository } from "../infra/order-item.repository";
import type { CreateOrderInput } from "./order.dto";

/**
 * Create Order Use Case
 *
 * Responsibilities:
 * 1. Check quota before creating order (200 orders/month free tier)
 * 2. Validate menu items exist and are available
 * 3. Snapshot item names and prices for historical integrity
 * 4. Calculate order total (sum of item subtotals)
 * 5. Generate unique order number (#ORD-YYYYMMDD-NNNN)
 * 6. Create order, order items, and update usage tracking IN ATOMIC TRANSACTION
 *
 * Business rules:
 * - Authentication is OPTIONAL (customerId nullable for guest orders via QR code)
 * - Quota enforcement: Throws QuotaExceededError (402) if limit reached
 * - Menu items must exist, be active, and available
 * - Order number is globally unique and sequential per day
 * - All items must belong to the same restaurant
 * - Total is calculated as sum of (price * quantity) for all items
 * - CRITICAL: Order creation and usage tracking increment are atomic
 *   - If usage tracking fails, entire order creation rolls back
 *   - This ensures billing accuracy
 *
 * @param authContext Optional authentication context (null for guest orders)
 * @param data Order creation data
 * @returns Created order with items
 * @throws QuotaExceededError if monthly quota exceeded (402)
 * @throws NotFoundError if menu items not found
 * @throws Error if menu items unavailable or from different restaurant
 */
export const createOrderUseCase = async (
	authContext: SessionAuthObject | null,
	data: CreateOrderInput,
): Promise<Order & { items: OrderItem[] }> => {
	// 1. Check quota BEFORE transaction (quota check is idempotent and read-only)
	await checkQuotaUseCase(data.restaurantId);

	// 2. Validate menu items and calculate total (before transaction)
	const { validatedItems, totalInCents } =
		await validateMenuItemsForOrderUseCase(data.restaurantId, data.items);

	// 3. Prepare order items with snapshots
	const orderItemsToCreate: Omit<
		OrderItem,
		"id" | "orderId" | "createdAt" | "updatedAt"
	>[] = validatedItems.map((item) => ({
		menuItemId: item.id,
		restaurantId: item.restaurantId,
		name: item.name,
		priceInCents: item.priceInCents,
		quantity: item.quantity,
		selectedOptions: item.selectedOptions,
		notes: item.notes,
		status: "pending",
	}));

	// 4. Generate unique order number (before transaction to ensure sequential)
	const orderNumber = await OrderRepository.generateOrderNumber(
		data.restaurantId,
	);

	// 5. Extract customerId from auth context (if authenticated)
	const customerId = authContext?.userId ?? null;

	// 6. CRITICAL: Execute order creation and usage tracking in atomic transaction
	// If any operation fails, entire transaction rolls back
	const order = await executeInTransaction(async (tx) => {
		// 6a. Create order and order items
		const createdOrder = await OrderRepository.createWithItems(
			{
				orderNumber,
				restaurantId: data.restaurantId,
				qrCodeId: data.qrCodeId ?? null,
				tableId: data.tableId ?? null,
				customerId,
				type: data.type ?? "dine_in",
				status: "pending",
				totalInCents,
				notes: null,
				specialRequests: data.specialRequests ?? null,
				confirmedAt: null,
				preparingAt: null,
				readyAt: null,
				completedAt: null,
				cancelledAt: null,
			},
			orderItemsToCreate,
			OrderItemRepository,
			tx, // Pass transaction client
		);

		// 6b. Increment usage tracking within same transaction
		// IMPORTANT: This ensures atomicity - if increment fails, order creation rolls back
		const currentPeriod = getCurrentPeriod();
		await UsageTrackingRepository.incrementOrderCount(
			data.restaurantId,
			currentPeriod,
			tx, // Use same transaction
		);

		return createdOrder;
	});

	return order;
};
