/**
 * Webhook Poller Utility
 *
 * Provides exponential backoff polling for webhook synchronization tests.
 * Waits for Supabase Edge Function to process Clerk webhooks and sync to database.
 */

export interface PollOptions {
	/** Maximum time to wait in milliseconds (default: 30000ms = 30s) */
	maxWait?: number;
	/** Initial delay between checks in milliseconds (default: 500ms) */
	initialDelay?: number;
	/** Maximum delay between checks in milliseconds (default: 8000ms) */
	maxDelay?: number;
	/** Descriptive name for logging (optional) */
	operation?: string;
}

export class WebhookTimeoutError extends Error {
	constructor(operation: string, timeoutMs: number) {
		super(
			`Webhook sync timeout: ${operation} did not complete within ${timeoutMs}ms`,
		);
		this.name = "WebhookTimeoutError";
	}
}

/**
 * Poll for a condition with exponential backoff
 *
 * Strategy: 500ms → 1s → 2s → 4s → 8s → 8s... (max 8s per check)
 * Total max wait: 30s by default
 *
 * @param checkFn Function that returns true when condition is met
 * @param options Polling configuration
 * @returns Promise<void> Resolves when condition is met
 * @throws WebhookTimeoutError if timeout exceeded
 *
 * @example
 * await waitForWebhookSync(
 *   async () => {
 *     const user = await UserRepository.findByClerkUserId(clerkUserId);
 *     return user !== null;
 *   },
 *   { operation: "user.created webhook" }
 * );
 */
export const waitForWebhookSync = async (
	checkFn: () => Promise<boolean>,
	options: PollOptions = {},
): Promise<void> => {
	const {
		maxWait = 30000,
		initialDelay = 500,
		maxDelay = 8000,
		operation = "webhook sync",
	} = options;

	const startTime = Date.now();
	let currentDelay = initialDelay;
	let attempt = 0;

	while (true) {
		attempt++;
		const elapsed = Date.now() - startTime;

		// Check if condition is met
		try {
			const conditionMet = await checkFn();
			if (conditionMet) {
				if (elapsed > 5000) {
					// Log slow webhook syncs (>5s)
					console.warn(
						`⚠️  Slow webhook sync: ${operation} took ${elapsed}ms (attempt ${attempt})`,
					);
				}
				return;
			}
		} catch (error) {
			// Ignore errors during polling (DB might not have record yet)
			// Will eventually timeout if condition never becomes true
		}

		// Check timeout
		if (elapsed + currentDelay > maxWait) {
			throw new WebhookTimeoutError(operation, maxWait);
		}

		// Wait with exponential backoff
		await new Promise((resolve) => setTimeout(resolve, currentDelay));

		// Double delay for next iteration (capped at maxDelay)
		currentDelay = Math.min(currentDelay * 2, maxDelay);
	}
};

/**
 * Wait for a database record to exist
 *
 * Convenience wrapper for common pattern of waiting for a record to be created.
 *
 * @param findFn Repository find function
 * @param operation Descriptive name for logging
 * @returns Promise<void>
 *
 * @example
 * await waitForRecordCreation(
 *   () => UserRepository.findByClerkUserId(clerkUserId),
 *   "User creation"
 * );
 */
export const waitForRecordCreation = async <T>(
	findFn: () => Promise<T | null>,
	operation: string,
): Promise<void> => {
	await waitForWebhookSync(async () => {
		const record = await findFn();
		return record !== null;
	}, { operation });
};

/**
 * Wait for a database record to be deleted
 *
 * Convenience wrapper for waiting for a record deletion.
 *
 * @param findFn Repository find function
 * @param operation Descriptive name for logging
 * @returns Promise<void>
 *
 * @example
 * await waitForRecordDeletion(
 *   () => UserRepository.findByClerkUserId(clerkUserId),
 *   "User deletion"
 * );
 */
export const waitForRecordDeletion = async <T>(
	findFn: () => Promise<T | null>,
	operation: string,
): Promise<void> => {
	await waitForWebhookSync(async () => {
		const record = await findFn();
		return record === null;
	}, { operation });
};

/**
 * Wait for a record field to be updated
 *
 * Polls until a specific field matches the expected value.
 *
 * @param findFn Repository find function
 * @param fieldGetter Function to extract the field value
 * @param expectedValue Expected field value
 * @param operation Descriptive name for logging
 * @returns Promise<void>
 *
 * @example
 * await waitForRecordUpdate(
 *   () => UserRepository.findByClerkUserId(clerkUserId),
 *   (user) => user?.firstName,
 *   "UpdatedName",
 *   "User firstName update"
 * );
 */
export const waitForRecordUpdate = async <T, V>(
	findFn: () => Promise<T | null>,
	fieldGetter: (record: T | null) => V,
	expectedValue: V,
	operation: string,
): Promise<void> => {
	await waitForWebhookSync(async () => {
		const record = await findFn();
		const actualValue = fieldGetter(record);
		return actualValue === expectedValue;
	}, { operation });
};
