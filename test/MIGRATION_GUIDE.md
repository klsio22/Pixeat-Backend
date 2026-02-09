# Test Helpers - Migration Guide (DEPRECATED)

This document is archived and kept for reference only. The codebase now uses the correct pattern.

## Current Approach

All tests now use `runInTestTransaction()` for automatic database isolation:

- ✅ Each test runs in isolated transaction
- ✅ Transaction NEVER commits (always rolls back)
- ✅ Zero data persists after test finishes
- ✅ Guaranteed cleanup even if test crashes
- ✅ No manual cleanup code needed
- ✅ Simple and reliable

See [test/integration/README.md](./integration/README.md) for detailed documentation.

## Removed Patterns

The following patterns have been completely removed from the codebase:

- ❌ `TestDataTracker` class (was in db-transaction.ts)
- ❌ `TestFactory` helper (was in test-factory.ts)
- ❌ Manual cleanup with SQL DELETE operations
- ❌ `afterEach` cleanup hooks (not needed)
- ❌ `getTestDb()` and `closeTestConnection()` helpers

## Migration Complete

All deprecated code has been removed. New tests must use only `runInTestTransaction()`.
