import openapi from "@elysiajs/openapi";
import Elysia from "elysia";
import { AppRoutes } from "./app.routes";
import { errorHandler } from "./modules/shared/infra/error-handler.middleware";

const app = new Elysia()
	.use(errorHandler)
	.use(
		openapi({
			documentation: {
				components: {
					securitySchemes: {
						bearerAuth: {
							type: "http",
							scheme: "bearer",
							bearerFormat: "JWT",
						},
					},
				},
			},
		}),
	)
	.use(AppRoutes);

app.listen(process.env.PORT ?? 3000);

console.log(
	`🦊 Elysia is running at ${app.server?.hostname}:${app.server?.port}`,
);
