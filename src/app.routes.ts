import Elysia from "elysia";
import { RestaurantMemberController } from "./modules/restaurant-members/infra/restaurant-member.controller";
import { RestaurantController } from "./modules/restaurants/infra/restaurant.controller";
import { TableController } from "./modules/tables/infra/table.controller";
import { UserController } from "./modules/users/infra/user.controller";

const routes = new Elysia({ prefix: "api/v1" })
	.use(UserController)
	.use(RestaurantController)
	.use(RestaurantMemberController)
	.use(TableController);

export { routes as AppRoutes };
