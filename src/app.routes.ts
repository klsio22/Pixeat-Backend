import Elysia from "elysia";
import { RestaurantMemberController } from "./modules/restaurant-members/infra/restaurant-member.controller";
import { RestaurantController } from "./modules/restaurants/infra/restaurant.controller";
import { UserController } from "./modules/users/infra/user.controller";

const routes = new Elysia({ prefix: "api/v1" })
	.use(UserController)
	.use(RestaurantController)
	.use(RestaurantMemberController);

export { routes as AppRoutes };
