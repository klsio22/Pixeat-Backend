import type { SessionAuthObject } from "elysia-clerk";
import { validateMenuItemsForOrderUseCase } from "@/modules/menu-items/application";
import { incrementOrdersCount } from "@/modules/shared/infra/usage-tracking.helper";
import { checkQuotaUseCase } from "@/modules/usage-tracking/application";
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
 * 6. Create order and order items in transaction
 * 7. Increment usage tracking (ordersCount for billing)
 *
 * Business rules:
 * - Authentication is OPTIONAL (customerId nullable for guest orders via QR code)
 * - Quota enforcement: Throws QuotaExceededError (402) if limit reached
 * - Menu items must exist, be active, and available
 * - Order number is globally unique and sequential per day
 * - All items must belong to the same restaurant
 * - Total is calculated as sum of (price * quantity) for all items
 * - Transaction ensures atomicity (all or nothing)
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
    // 1. Check quota before creating order
    await checkQuotaUseCase(data.restaurantId);

    // 2. Validate menu items and calculate total
    const { validatedItems, totalInCents } = await validateMenuItemsForOrderUseCase(
        data.restaurantId,
        data.items,
    );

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

    // 4. Generate unique order number
    const orderNumber = await OrderRepository.generateOrderNumber(
        data.restaurantId,
    );

    // 5. Extract customerId from auth context (if authenticated)
    const customerId = authContext?.userId ?? null;

    // 6. Create order with items in transaction (repository handles transaction)
    const order = await OrderRepository.createWithItems({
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
    }, orderItemsToCreate, OrderItemRepository);

    // 7. Increment usage tracking (orders count for billing)
    await incrementOrdersCount(data.restaurantId);

    return order;
};
