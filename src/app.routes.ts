import Elysia from "elysia";
import { RestaurantController } from "./modules/restaurants/infra/restaurant.controller";
import { UserController } from "./modules/users/infra/user.controller";

const routes = new Elysia({ prefix: "api/v1" })
	.use(UserController)
	.use(RestaurantController);

export { routes as AppRoutes };
