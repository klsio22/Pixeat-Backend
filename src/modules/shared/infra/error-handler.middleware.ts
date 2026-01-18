import Elysia from "elysia";
import { httpExceptionPlugin } from "elysia-http-exception";

/**
 * Global error handler using elysia-http-exception
 *
 * Automatically handles HTTP exceptions with proper status codes:
 * - UnauthorizedException → 401
 * - PaymentRequiredException → 402
 * - ForbiddenException → 403
 * - NotFoundException → 404
 * - ConflictException → 409
 * - ValidationError → 400
 * - Unhandled errors → 500
 */
export const errorHandler = new Elysia({ name: "error-handler" })
	.use(httpExceptionPlugin())
	.onError(({ error, set }) => {
		// Validation errors (Elysia built-in)
		if ("code" in error && error.code === "VALIDATION") {
			set.status = 400;
			return {
				message: "Validation error",
				errors: "all" in error ? error.all : undefined,
			};
		}

		// Conflict detection (unicidade, etc)
		if (error instanceof Error && error.message.includes("already exists")) {
			set.status = 409;
			return { message: error.message };
		}

		// Log unhandled errors
		if (set.status === 500 || !set.status) {
			console.error("Unhandled error:", error);
		}

		// Generic error response (elysia-http-exception handles HTTP exceptions automatically)
		return {
			message:
				error instanceof Error ? error.message : "Internal server error",
			...(process.env.NODE_ENV === "development" &&
				set.status === 500 && {
				error: error instanceof Error ? error.message : String(error),
			}),
		};
	})
	.as("global");
