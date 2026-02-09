/**
 * Test Data Generators
 *
 * Unique name/number generators for integration tests.
 * Ensures test data doesn't conflict across parallel test runs.
 */

const uniqueSuffix = () =>
	`${Date.now()}-${Math.random().toString(36).substring(7)}`;

/**
 * Generates a unique table number (1-30000)
 * Avoids numbers that exceed PostgreSQL smallint
 */
export function generateTableNumber(): number {
	return Math.floor(Math.random() * 30000) + 1;
}

/**
 * Generates a unique category name
 */
export function generateCategoryName(): string {
	return `Test Category ${uniqueSuffix()}`;
}

/**
 * Generates a unique menu item name
 */
export function generateItemName(): string {
	return `Test Item ${uniqueSuffix()}`;
}

/**
 * Generates a unique generic name with a custom prefix
 */
export function generateUniqueName(prefix: string): string {
	return `${prefix} ${uniqueSuffix()}`;
}
