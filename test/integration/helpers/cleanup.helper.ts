/**
 * Cleanup Helper
 *
 * Generic tracker for test-created resource IDs.
 * Automatically deletes resources in afterEach hooks.
 */

interface Repository {
	delete(id: string): Promise<unknown>;
}

/**
 * Tracks created resource IDs and provides cleanup via a repository.
 *
 * Usage:
 * ```ts
 * const tables = createCleanupTracker(TableRepository);
 * tables.track(createdTable.id);
 * afterEach(() => tables.cleanup());
 * ```
 */
export function createCleanupTracker(repository: Repository) {
	const ids: string[] = [];

	return {
		/** Add an ID to be cleaned up */
		track(id: string) {
			ids.push(id);
		},

		/** Remove an ID from cleanup (e.g., already deleted in test) */
		untrack(id: string) {
			const index = ids.indexOf(id);
			if (index > -1) {
				ids.splice(index, 1);
			}
		},

		/** Delete all tracked resources and reset the list */
		async cleanup() {
			const idsToDelete = [...ids];
			ids.length = 0;

			for (const id of idsToDelete) {
				try {
					await repository.delete(id);
				} catch (error) {
					console.warn(`Cleanup: failed to delete ${id}`);
				}
			}
		},
	};
}
