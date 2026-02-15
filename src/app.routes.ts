import Elysia from "elysia";
import { AuditLogController } from "./modules/audit-logs/infra/audit-log.controller";
import { MenuCategoryController } from "./modules/menu-categories/infra/menu-category.controller";
import { MenuItemController } from "./modules/menu-items/infra/menu-item.controller";
import { OrderController } from "./modules/orders/infra/order.controller";
import { QRCodeController } from "./modules/qr-codes/infra/qr-code.controller";
import { ReservationController } from "./modules/reservations/infra/reservation.controller";
import { RestaurantMemberController } from "./modules/restaurant-members/infra/restaurant-member.controller";
import { RestaurantController } from "./modules/restaurants/infra/restaurant.controller";
import { TableController } from "./modules/tables/infra/table.controller";
import { UsageTrackingController } from "./modules/usage-tracking/infra/usage-tracking.controller";
import { UserController } from "./modules/users/infra/user.controller";

const routes = new Elysia({ prefix: "api/v1" })
	.use(UserController)
	.use(RestaurantController)
	.use(RestaurantMemberController)
	.use(TableController)
	.use(MenuCategoryController)
	.use(MenuItemController)
	.use(OrderController)
	.use(QRCodeController)
	.use(ReservationController)
	.use(UsageTrackingController)
	.use(AuditLogController);

export { routes as AppRoutes };
