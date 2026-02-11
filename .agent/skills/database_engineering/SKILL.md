---
name: Database Engineering
description: Guidelines for schema design, Drizzle ORM relationships, naming conventions, and repository patterns.
---

# Database Engineering Standards

## 1. Schema Design

### Location
All database request schemas are located in `src/db/schemas/`.
Each table should have its own file (e.g., `src/db/schemas/users.ts`).

### Naming Conventions
- **Files**: kebab-case (e.g., `order-items.ts`)
- **Table Names**: snake_case, plural (e.g., `order_items`)
- **Columns (in DB)**: snake_case (e.g., `clerk_user_id`)
- **Columns (in Code)**: camelCase (e.g., `clerkUserId`)

> Drizzle ORM handles the automatic conversion between camelCase in code and snake_case in the database.

### Example Schema
```typescript
import { pgTable, text, timestamp, uuid, boolean } from "drizzle-orm/pg-core";
import { type Static, t } from "elysia";

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  clerkUserId: text("clerk_user_id").unique().notNull(), // External ID override
  email: text("email").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at"),
});
```

## 2. Database Relationships

Use Drizzle's `relations` API to define one-to-many and many-to-one relationships.

### Defining Relations
Location: Same file as the schema definition or a centralized relations file if circular dependencies arise.

```typescript
import { relations } from "drizzle-orm/relations";
import { restaurants } from "./restaurants";
import { menuItems } from "./menuItems";

export const menuItemsRelations = relations(menuItems, ({ one, many }) => ({
  // Many-to-One: A menu item belongs to one restaurant
  restaurant: one(restaurants, {
    fields: [menuItems.restaurantId],
    references: [restaurants.id],
  }),

  // One-to-Many: A menu item has many order items
  orderItems: many(orderItems),
}));
```

## 3. Repository Implementation

Repositories manage all data access. Use the Singleton pattern and strictly follow the Clean Architecture boundaries.

### Structure & Pattern
1.  **Interface**: Defined in `domain/{entity}.repository.ts`.
2.  **Implementation**: Defined in `infra/{entity}.repository.ts`.
3.  **Singleton Export**: Export a const instance of the implementation class.
4.  **Domain Mapping**: Always cast Drizzle results to Domain Entities.

### Implementation Example

```typescript
import { eq } from "drizzle-orm";
import { db } from "@/db/connection";
import { restaurants } from "@/db/schemas/restaurants";
import type { Restaurant } from "../domain/restaurant.entity";
import type { IRestaurantRepository } from "../domain/restaurant.repository";

class RestaurantRepositoryImpl implements IRestaurantRepository {
  async findById(id: string): Promise<Restaurant | null> {
    const result = await db
      .select()
      .from(restaurants)
      .where(eq(restaurants.id, id))
      .limit(1);

    return (result[0] as Restaurant) || null;
  }

  async update(id: string, data: Partial<Restaurant>): Promise<Restaurant> {
    const result = await db
      .update(restaurants)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(restaurants.id, id))
      .returning(); // CRITICAL: Always use returning()

    if (!result.length) {
      throw new Error("Restaurant not found");
    }

    return result[0] as Restaurant;
  }
}

// Export as Singleton
export const RestaurantRepository = new RestaurantRepositoryImpl();
```

### Deletion Policy
**HARD DELETES ONLY**. Do not use soft deletes (e.g., `is_deleted` flags) for data removal.
If "archiving" is a business requirement, use specific status fields (e.g., `status: 'archived'`), but `delete()` methods must permanently remove rows.

```typescript
// ✅ Correct: Hard delete
async delete(id: string): Promise<boolean> {
  const result = await db
    .delete(tables)
    .where(eq(tables.id, id))
    .returning();
  return result.length > 0;
}
```

## 4. Common Query Patterns

### Joins
Use `.innerJoin()` or `.leftJoin()` for efficient data retrieval.

```typescript
const items = await db
  .select()
  .from(menuItems)
  .innerJoin(categories, eq(menuItems.categoryId, categories.id))
  .where(eq(menuItems.restaurantId, restaurantId));
```

### Pagination
Always implement pagination for list endpoints.

```typescript
const pagedItems = await db
  .select()
  .from(menuItems)
  .limit(limit)
  .offset((page - 1) * limit);
```

### Counting
Use the `count()` helper.

```typescript
import { count } from "drizzle-orm";

const [result] = await db
  .select({ count: count() })
  .from(menuItems);
```

## 5. Critical Policies
1.  **No External IDs as Foreign Keys**: Always convert external IDs (e.g., Clerk IDs) to internal UUIDs before storing them as foreign keys.
2.  **Encryption**: Never store sensitive data (passwords, tokens) in plain text.
3.  **Cross-Domain Access**: Repositories should only be accessed by Use Cases within their own module. Cross-module data access must go through the respective module's Use Case.
