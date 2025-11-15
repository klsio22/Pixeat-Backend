import Elysia from 'elysia';
import { UserController } from './modules/users/infra/user.controller';
const routes = new Elysia({ prefix: 'api/v1' })
    .use(UserController);

export { routes as AppRoutes };