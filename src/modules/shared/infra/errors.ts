/**
 * HTTP Exception Classes using elysia-http-exception
 *
 * Standard HTTP exceptions with automatic status codes:
 * - UnauthorizedException → 401
 * - PaymentRequiredException → 402
 * - ForbiddenException → 403
 * - NotFoundException → 404
 * - ConflictException → 409
 */

import {
	ConflictException,
	ForbiddenException,
	NotFoundException,
	PaymentRequiredException,
	UnauthorizedException,
} from "elysia-http-exception";

// Re-export with semantic aliases
export { UnauthorizedException as AuthenticationError };
export { ForbiddenException as PermissionError };
export { NotFoundException as NotFoundError };
export { ConflictException };
export { PaymentRequiredException as QuotaExceededError };

// Organization error (401) - when there is no active organization
export class OrganizationError extends UnauthorizedException {
	constructor(
		message = "No active organization. Please select a restaurant first.",
	) {
		super(message);
	}
}
