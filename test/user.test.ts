import { describe, expect, it } from "bun:test";
import { treaty } from "@elysiajs/eden";
import Elysia from "elysia";
import { UserController } from "@/modules/users/infra/user.controller";

const app = new Elysia().use(UserController);
const api = treaty(app);

describe("User Routes", () => {
	it("should get current user profile", async () => {
		const { data } = await api.users.me.get();
		expect(data).toBeDefined();
	});

	it("should update current user profile", async () => {
		const { data } = await api.users.me.patch({
			clerkFields: {
				firstName: "UpdatedFirstName",
				lastName: "UpdatedLastName",
			},
			appFields: {
				phone: "123-456-7890",
				metadata: {
					preferences: { theme: "dark" },
				},
			},
		});
		expect(data).toBeDefined();
		expect(data?.firstName).toBe("UpdatedFirstName");
		expect(data?.lastName).toBe("UpdatedLastName");
		expect(data?.phone).toBe("123-456-7890");
	});

	it("should get user by ID", async () => {
		const { data } = await api
			.users({ id: "04c5d46b-cdfd-4a37-a16b-145c8d6e6a9b" })
			.get();
		expect(data).toBeDefined();
	});

	it("should get user by Clerk ID", async () => {
		const { data } = await api.users
			.clerk({ clerkUserId: "user_35AVFan06rbkC9GsB4iggeCfQBj" })
			.get();
		expect(data).toBeDefined();
	});

	it("should list all users", async () => {
		const data = await api.users.get();
		expect(data.data).toBeDefined();
	});
});
