/**
 * Custom Error Classes for consistent error handling
 */

/**
 * Permission error - when user doesn't have permission to perform action
 */
export class PermissionError extends Error {
	constructor(message: string) {
		super(message);
		this.name = "PermissionError";
	}
}

/**
 * Authentication error - when user is not authenticated
 */
export class AuthenticationError extends Error {
	constructor(message = "Authentication required") {
		super(message);
		this.name = "AuthenticationError";
	}
}

/**
 * Organization error - when there is no active organization
 */
export class OrganizationError extends Error {
	constructor(
		message = "No active organization. Please select a restaurant first.",
	) {
		super(message);
		this.name = "OrganizationError";
	}
}

/**
 * Resource not found error
 */
export class NotFoundError extends Error {
	constructor(resource: string) {
		super(`${resource} not found`);
		this.name = "NotFoundError";
	}
}

/**
 * Quota exceeded error - when monthly usage quota is reached
 */
export class QuotaExceededError extends Error {
	constructor(message = "Monthly quota exceeded. Please upgrade your plan.") {
		super(message);
		this.name = "QuotaExceededError";
	}
}
