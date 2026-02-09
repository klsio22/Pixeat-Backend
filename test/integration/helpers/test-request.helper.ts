/**
 * Test Request Helper
 *
 * Utilities for creating authenticated/unauthenticated HTTP requests
 * in integration tests.
 */

/**
 * Returns the Clerk test JWT token from environment
 */
export function getAuthToken(): string {
	const token = process.env.CLERK_TEST_TOKEN || "";

	if (!token) {
		throw new Error(
			"CLERK_TEST_TOKEN não encontrado nas variáveis de ambiente. Configure o token de teste.",
		);
	}

	return token;
}

/**
 * Creates an HTTP request with Bearer auth token
 */
export function createAuthRequest(
	path: string,
	method: string = "GET",
	body?: unknown,
): Request {
	const authToken = getAuthToken();
	const url = `http://localhost${path}`;
	const headers: Record<string, string> = {
		Authorization: `Bearer ${authToken}`,
	};

	if (body) {
		headers["Content-Type"] = "application/json";
	}

	return new Request(url, {
		method,
		headers,
		body: body ? JSON.stringify(body) : undefined,
	});
}

/**
 * Creates an unauthenticated HTTP request
 */
export function createPublicRequest(
	path: string,
	method: string = "GET",
	body?: unknown,
): Request {
	const url = `http://localhost${path}`;
	const headers: Record<string, string> = {};

	if (body) {
		headers["Content-Type"] = "application/json";
	}

	return new Request(url, {
		method,
		headers,
		body: body ? JSON.stringify(body) : undefined,
	});
}
