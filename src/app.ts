import openapi from "@elysiajs/openapi";
import Elysia from "elysia";
import { AppRoutes } from "./app.routes";

const app = new Elysia().use(openapi()).use(AppRoutes);

app.listen({ port: 3001 });

console.log(
	`🦊 Elysia is running at ${app.server?.hostname}:${app.server?.port}`,
);
