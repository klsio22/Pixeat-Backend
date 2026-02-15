import Elysia from "elysia";
import { httpExceptionPlugin } from "elysia-http-exception";
import { ValidationError } from "./errors";

/**
 * Global error handler using elysia-http-exception
 *
 * Automatically handles HTTP exceptions with proper status codes:
 * - ValidationError (custom) → 400
 * - UnauthorizedException → 401
 * - ForbiddenException → 403
 * - NotFoundException → 404
 * - ConflictException → 409
 * - Unhandled errors → 500
 *
 * Note: onError is registered BEFORE httpExceptionPlugin to ensure
 * our custom handlers (ValidationError, conflict detection) run first.
 */
export const errorHandler = new Elysia({ name: "error-handler" })
	.onError(({ error, set }) => {
		// HTTP exceptions from elysia-http-exception (check isHttpException property)
		if ("isHttpException" in error && error.isHttpException && "statusCode" in error) {
			set.status = error.statusCode as number;
			return {
				message: error instanceof Error ? error.message : "Internal server error"
			};
		}

		// Business rule validation errors (custom ValidationError class)
		// Check this BEFORE Elysia's built-in validation to ensure we handle our custom errors correctly
		if (error instanceof ValidationError) {
			set.status = 400;
			return { message: error.message };
		}

		// Validation errors (Elysia built-in)
		if ("code" in error && error.code === "VALIDATION") {
			set.status = 400;
			return {
				message: "Validation error",
				errors: "all" in error ? error.all : undefined,
			};
		}

		// Conflict detection by message pattern
		if (error instanceof Error && error.message.includes("already exists")) {
			set.status = 409;
			return { message: error.message };
		}

		// Log unhandled errors
		if (set.status === 500 || !set.status) {
			console.error("Unhandled error:", error);
		}

		// Generic error response (httpExceptionPlugin will handle HTTP exceptions)
		return {
			message: error instanceof Error ? error.message : "Internal server error",
			...(process.env.NODE_ENV === "development" &&
				set.status === 500 && {
				error: error instanceof Error ? error.message : String(error),
			}),
		};
	})
	.use(httpExceptionPlugin())
	.as("global");
