import { Elysia } from "elysia";
import 'dotenv/config'
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from "postgres";

const connectionString: any = process.env.DATABASE_URL

// Disable prefetch as it is not supported for "Transaction" pool mode
const client = postgres(connectionString, { prepare: false })
const db = drizzle(client);

const allUsers = await db.select().from(users);


const app = new Elysia().get("/", () => "Hello Elysia").listen(3000);

console.log(
  `🦊 Elysia is running at ${app.server?.hostname}:${app.server?.port}`
);
