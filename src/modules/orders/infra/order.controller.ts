import Elysia, { t } from "elysia";
import { authPlugin } from "@/modules/shared/infra/auth.middleware";
import {
    CancelOrderDTO,
    type CancelOrderInput,
    CreateOrderDTO,
    type CreateOrderInput,
    cancelOrderUseCase,
    createOrderUseCase,
    getOrderUseCase,
    ListOrdersQueryDTO,
    listOrdersUseCase,
    UpdateOrderStatusDTO,
    type UpdateOrderStatusInput,
    updateOrderStatusUseCase,
} from "../application";
import { OrderEntity, OrderItemEntity } from "../domain/order.entity";
import { OrderRepository } from "./order.repository";
import { OrderItemRepository } from "./order-item.repository";

/**
 * Order Controller
 *
 * PUBLIC ROUTES (no authentication required):
 * - POST /orders - Create new order (QR code self-service)
 *
 * PROTECTED ROUTES (authentication + permissions required):
 * - GET /orders - List orders with filters and pagination
 * - GET /orders/:id - Get single order with items
 * - PATCH /orders/:id/status - Update order status
 * - PATCH /orders/:id/cancel - Cancel order
 */
export const OrderController = new Elysia({ prefix: "/orders" })
    // ============================================================================
    // PUBLIC ROUTES (No Authentication Required)
    // ============================================================================

    // Create Order (Public - QR code self-service)
    .post(
        "/",
        async ({ body }) => {
            // Authentication is optional for guest orders via QR code
            const authContext = null;
            // TODO: If needed, add manual token validation for authenticated orders

            return await createOrderUseCase(
                authContext,
                body as CreateOrderInput,
                OrderRepository,
                OrderItemRepository,
            );
        },
        {
            body: CreateOrderDTO,
            response: {
                200: t.Object({
                    ...OrderEntity.properties,
                    items: t.Array(OrderItemEntity),
                }),
                400: t.Object({ message: t.String() }),
                404: t.Object({ message: t.String() }),
            },
            detail: {
                tags: ["Orders (Public)"],
                summary: "Create new order",
                description:
                    "Create a new order via QR code self-service. Authentication is optional - guests can order without login.",
            },
        },
    )

    // ============================================================================
    // PROTECTED ROUTES (Authentication + Permissions Required)
    // ============================================================================
    .use(authPlugin)

    // List Orders (Staff only)
    .get(
        "/",
        async ({ auth, query }) => {
            return await listOrdersUseCase(auth(), query, OrderRepository);
        },
        {
            query: ListOrdersQueryDTO,
            response: {
                200: t.Object({
                    data: t.Array(OrderEntity),
                    meta: t.Object({
                        total: t.Number(),
                        page: t.Number(),
                        limit: t.Number(),
                        totalPages: t.Number(),
                    }),
                }),
                401: t.Object({ message: t.String() }),
                403: t.Object({ message: t.String() }),
            },
            detail: {
                tags: ["Orders (Staff)"],
                summary: "List orders",
                description:
                    "List all orders for the active restaurant with filters and pagination. Requires authentication.",
                security: [{ bearerAuth: [] }],
            },
        },
    )

    // Get Single Order (Staff only)
    .get(
        "/:id",
        async ({ auth, params }) => {
            return await getOrderUseCase(
                auth(),
                params.id,
                OrderRepository,
                OrderItemRepository,
            );
        },
        {
            params: t.Object({
                id: t.String({ format: "uuid" }),
            }),
            response: {
                200: t.Object({
                    ...OrderEntity.properties,
                    items: t.Array(OrderItemEntity),
                }),
                401: t.Object({ message: t.String() }),
                403: t.Object({ message: t.String() }),
                404: t.Object({ message: t.String() }),
            },
            detail: {
                tags: ["Orders (Staff)"],
                summary: "Get order details",
                description:
                    "Get a single order with all items. Requires authentication.",
                security: [{ bearerAuth: [] }],
            },
        },
    )

    // Update Order Status (Staff only)
    .patch(
        "/:id/status",
        async ({ auth, params, body }) => {
            return await updateOrderStatusUseCase(
                auth(),
                params.id,
                body as UpdateOrderStatusInput,
                OrderRepository,
            );
        },
        {
            params: t.Object({
                id: t.String({ format: "uuid" }),
            }),
            body: UpdateOrderStatusDTO,
            response: {
                200: OrderEntity,
                400: t.Object({ message: t.String() }),
                401: t.Object({ message: t.String() }),
                403: t.Object({ message: t.String() }),
                404: t.Object({ message: t.String() }),
            },
            detail: {
                tags: ["Orders (Staff)"],
                summary: "Update order status",
                description:
                    "Update order status following state machine: pending → confirmed → preparing → ready → completed. Requires authentication and permissions.",
                security: [{ bearerAuth: [] }],
            },
        },
    )

    // Cancel Order (Staff only)
    .patch(
        "/:id/cancel",
        async ({ auth, params, body }) => {
            return await cancelOrderUseCase(
                auth(),
                params.id,
                body as CancelOrderInput,
                OrderRepository,
            );
        },
        {
            params: t.Object({
                id: t.String({ format: "uuid" }),
            }),
            body: CancelOrderDTO,
            response: {
                200: OrderEntity,
                400: t.Object({ message: t.String() }),
                401: t.Object({ message: t.String() }),
                403: t.Object({ message: t.String() }),
                404: t.Object({ message: t.String() }),
            },
            detail: {
                tags: ["Orders (Staff)"],
                summary: "Cancel order",
                description:
                    "Cancel an order. Only pending or confirmed orders can be cancelled. Requires authentication and permissions.",
                security: [{ bearerAuth: [] }],
            },
        },
    );
