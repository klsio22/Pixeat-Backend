/**
 * Bun Test Preload Script
 *
 * This file is loaded before any test file runs.
 * Use it to set up global test configuration, environment variables,
 * and any global mocks or utilities.
 *
 * Usage:
 *   bun test --preload ./test/setup/bun-preload.ts
 *
 * Or add to bunfig.toml:
 *   [test]
 *   preload = ["./test/setup/bun-preload.ts"]
 */

import { beforeAll, afterAll } from "bun:test";

// ============ Environment Setup ============

// Ensure test environment
if (!process.env.NODE_ENV) {
	process.env.NODE_ENV = "test";
}

// Validate required environment variables
const requiredEnvVars = [
	"DATABASE_URL",
	"CLERK_SECRET_KEY",
];

const missingEnvVars = requiredEnvVars.filter((key) => !process.env[key]);

if (missingEnvVars.length > 0) {
	console.warn(
		`⚠️  Missing environment variables: ${missingEnvVars.join(", ")}\n` +
		"   Some tests may fail. Please check your .env file."
	);
}

// ============ Global Test Configuration ============

// Suppress noisy console output during tests (optional)
const originalConsoleError = console.error;
const originalConsoleWarn = console.warn;

if (process.env.SUPPRESS_TEST_LOGS === "true") {
	console.error = (...args: unknown[]) => {
		// Filter out expected test errors
		const message = args[0]?.toString() ?? "";
		if (
			message.includes("Expected test error") ||
			message.includes("[TEST]")
		) {
			return;
		}
		originalConsoleError(...args);
	};

	console.warn = (...args: unknown[]) => {
		const message = args[0]?.toString() ?? "";
		if (message.includes("[TEST]")) {
			return;
		}
		originalConsoleWarn(...args);
	};
}

// ============ Global Test Utilities ============

/**
 * Global test timeout configuration
 * Can be overridden per test file with setDefaultTimeout()
 */
declare global {
	var TEST_DEFAULT_TIMEOUT: number;
	var TEST_SLOW_TIMEOUT: number;
	var TEST_WEBHOOK_TIMEOUT: number;
}

globalThis.TEST_DEFAULT_TIMEOUT = 10_000; // 10 seconds
globalThis.TEST_SLOW_TIMEOUT = 30_000; // 30 seconds
globalThis.TEST_WEBHOOK_TIMEOUT = 60_000; // 60 seconds for webhook tests

// ============ Test Isolation Helpers ============

/**
 * Track all resources created during tests for cleanup
 */
interface CleanupRegistry {
	resources: Map<string, Set<string>>;
	register(type: string, id: string): void;
	unregister(type: string, id: string): void;
	getAll(type: string): string[];
	clear(): void;
}

const cleanupRegistry: CleanupRegistry = {
	resources: new Map(),

	register(type: string, id: string) {
		if (!this.resources.has(type)) {
			this.resources.set(type, new Set());
		}
		this.resources.get(type)!.add(id);
	},

	unregister(type: string, id: string) {
		this.resources.get(type)?.delete(id);
	},

	getAll(type: string): string[] {
		return Array.from(this.resources.get(type) ?? []);
	},

	clear() {
		this.resources.clear();
	},
};

declare global {
	var testCleanupRegistry: CleanupRegistry;
}

globalThis.testCleanupRegistry = cleanupRegistry;

// ============ Performance Tracking ============

interface TestPerformanceTracker {
	startTime: number;
	testCount: number;
	slowTests: Array<{ name: string; duration: number }>;
	start(): void;
	recordSlowTest(name: string, duration: number): void;
	printSummary(): void;
}

const performanceTracker: TestPerformanceTracker = {
	startTime: 0,
	testCount: 0,
	slowTests: [],

	start() {
		this.startTime = Date.now();
		this.testCount = 0;
		this.slowTests = [];
	},

	recordSlowTest(name: string, duration: number) {
		if (duration > 5000) {
			// Tests taking more than 5 seconds
			this.slowTests.push({ name, duration });
		}
		this.testCount++;
	},

	printSummary() {
		const totalTime = Date.now() - this.startTime;
		console.log("\n" + "=".repeat(60));
		console.log("📊 TEST PERFORMANCE SUMMARY");
		console.log("=".repeat(60));
		console.log(`Total tests: ${this.testCount}`);
		console.log(`Total time: ${(totalTime / 1000).toFixed(2)}s`);

		if (this.slowTests.length > 0) {
			console.log("\n🐢 Slow tests (>5s):");
			this.slowTests
				.sort((a, b) => b.duration - a.duration)
				.slice(0, 10)
				.forEach(({ name, duration }) => {
					console.log(`  • ${name}: ${(duration / 1000).toFixed(2)}s`);
				});
		}
		console.log("=".repeat(60) + "\n");
	},
};

declare global {
	var testPerformanceTracker: TestPerformanceTracker;
}

globalThis.testPerformanceTracker = performanceTracker;

// Start tracking on test suite start
beforeAll(() => {
	performanceTracker.start();
});

// Print summary after all tests (note: this runs per file, not globally)
afterAll(() => {
	// Only print if this is the last file (heuristic: check if we have slow tests)
	if (performanceTracker.slowTests.length > 0) {
		// Don't print here - it would print for each test file
		// The summary is printed by the test runner
	}
});

// ============ Exports for Test Files ============

export { cleanupRegistry, performanceTracker };

// Log preload completion
console.log("🧪 Test environment initialized");
