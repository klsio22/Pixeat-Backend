import Elysia from 'elysia';
import { AppRoutes } from './app.routes';
import openapi from '@elysiajs/openapi';

const app = new Elysia()
  .use(
    openapi(),
  )
  .use(AppRoutes);

app.listen({ port: 3000 });

console.log(
  `🦊 Elysia is running at ${app.server?.hostname}:${app.server?.port}`,
);