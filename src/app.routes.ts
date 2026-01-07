import Elysia from "elysia";
import { MenuCategoryController } from "./modules/menu-categories/infra/menu-category.controller";
import { RestaurantMemberController } from "./modules/restaurant-members/infra/restaurant-member.controller";
import { RestaurantController } from "./modules/restaurants/infra/restaurant.controller";
import { TableController } from "./modules/tables/infra/table.controller";
import { UserController } from "./modules/users/infra/user.controller";

const routes = new Elysia({ prefix: "api/v1" })
	.use(UserController)
	.use(RestaurantController)
	.use(RestaurantMemberController)
	.use(TableController)
	.use(MenuCategoryController);

export { routes as AppRoutes };
