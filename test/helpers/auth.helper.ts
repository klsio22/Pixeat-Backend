/**
 * Auth Helpers for E2E Tests
 *
 * Minimal utilities for extracting data from test tokens.
 */

/**
 * Extract userId from test JWT token
 */
export function getTestUserId(): string {
    const token = process.env.CLERK_TEST_TOKEN;
    if (!token) {
        throw new Error("CLERK_TEST_TOKEN is not configured");
    }

    try {
        const parts = token.split(".");
        if (parts.length !== 3) {
            throw new Error("Invalid JWT token");
        }

        const payload = JSON.parse(
            Buffer.from(parts[1], "base64").toString("utf-8"),
        );

        if (!payload.sub) {
            throw new Error("JWT token does not contain 'sub' claim (userId)");
        }

        return payload.sub;
    } catch (error) {
        throw new Error(`Error decoding CLERK_TEST_TOKEN: ${error}`);
    }
}

/**
 * Extract orgId from test JWT token
 */
export function getTestOrgId(): string | undefined {
    const token = process.env.CLERK_TEST_TOKEN;
    if (!token) {
        return undefined;
    }

    try {
        const parts = token.split(".");
        if (parts.length !== 3) {
            return undefined;
        }

        const payload = JSON.parse(
            Buffer.from(parts[1], "base64").toString("utf-8"),
        );

        return payload.org_id;
    } catch {
        return undefined;
    }
}
