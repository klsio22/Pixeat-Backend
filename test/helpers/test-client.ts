import { Elysia } from "elysia";
import { errorHandler } from "../../src/modules/shared/infra/error-handler.middleware";

type HttpMethod = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";

interface RequestOptions {
    body?: object;
    auth?: boolean;
    query?: Record<string, string | number | boolean>;
}

interface Response<T = unknown> {
    status: number;
    data: T;
    ok: boolean;
}

/** Metadados de paginação retornados pela API */
export interface PaginationMeta {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
}

/** Resposta paginada genérica */
export interface PaginatedResponse<T> {
    data: T[];
    meta: PaginationMeta;
}

/** Resposta de erro padrão */
export interface ErrorResponse {
    message: string;
}

/** Resposta de sucesso de deleção */
export interface DeleteResponse {
    message: string;
}

/**
 * Cliente de teste para Elysia - elimina boilerplate de testes
 *
 * @example
 * ```ts
 * const client = new TestClient(MyController);
 *
 * // GET com auth
 * const { status, data } = await client.get("/items");
 *
 * // POST sem auth
 * const res = await client.post("/items", { name: "test" }, { auth: false });
 *
 * // Com query params
 * const res = await client.get("/items", { query: { page: 1, limit: 10 } });
 * ```
 */
export class TestClient {
    private app: Elysia;
    private token: string;
    private createdIds: string[] = [];
    private cleanupPath?: string;

    constructor(
        // biome-ignore lint/suspicious/noExplicitAny: Elysia plugin type
        controller: any,
        options?: { cleanupPath?: string },
    ) {
        this.app = new Elysia().use(errorHandler).use(controller);
        this.token = process.env.CLERK_TEST_TOKEN || "";
        this.cleanupPath = options?.cleanupPath;
    }

    private buildUrl(path: string, query?: Record<string, string | number | boolean>): string {
        const url = new URL(`http://localhost${path}`);
        if (query) {
            for (const [key, value] of Object.entries(query)) {
                url.searchParams.set(key, String(value));
            }
        }
        return url.toString();
    }

    private async request<T = unknown>(
        method: HttpMethod,
        path: string,
        options: RequestOptions = {},
    ): Promise<Response<T>> {
        const { body, auth = true, query } = options;

        const headers: Record<string, string> = { "Content-Type": "application/json" };
        if (auth && this.token) {
            headers.Authorization = `Bearer ${this.token}`;
        }

        const res = await this.app.handle(
            new Request(this.buildUrl(path, query), {
                method,
                headers,
                body: body ? JSON.stringify(body) : undefined,
            }),
        );

        const data = (await res.json()) as T;
        return {
            status: res.status,
            data,
            ok: res.status >= 200 && res.status < 300,
        };
    }

    // HTTP methods
    get<T = unknown>(path: string, options?: Omit<RequestOptions, "body">) {
        return this.request<T>("GET", path, options);
    }

    post<T = unknown>(path: string, body?: object, options?: Omit<RequestOptions, "body">) {
        return this.request<T>("POST", path, { ...options, body });
    }

    patch<T = unknown>(path: string, body?: object, options?: Omit<RequestOptions, "body">) {
        return this.request<T>("PATCH", path, { ...options, body });
    }

    put<T = unknown>(path: string, body?: object, options?: Omit<RequestOptions, "body">) {
        return this.request<T>("PUT", path, { ...options, body });
    }

    delete<T = unknown>(path: string, options?: Omit<RequestOptions, "body">) {
        return this.request<T>("DELETE", path, options);
    }

    // Tracking for cleanup
    trackForCleanup(id: string) {
        this.createdIds.push(id);
    }

    untrack(id: string) {
        const idx = this.createdIds.indexOf(id);
        if (idx > -1) this.createdIds.splice(idx, 1);
    }

    // Cleanup all tracked resources
    async cleanup() {
        if (!this.cleanupPath || this.createdIds.length === 0) return;

        const total = this.createdIds.length;
        let success = 0;
        let failed = 0;

        for (const id of [...this.createdIds]) {
            try {
                const res = await this.delete(`${this.cleanupPath}/${id}`);
                if (res.ok) {
                    success++;
                } else {
                    failed++;
                }
            } catch {
                failed++;
            }
        }

        console.log(`🧹 Cleanup: ${success}/${total} deleted${failed > 0 ? `, ${failed} failed` : ""}`);
        this.createdIds = [];
    }
}

// Common UUID for testing non-existent resources
export const FAKE_UUID = "00000000-0000-0000-0000-000000000000";

// Random number generator for unique test data
export const randomNumber = (min = 1000, max = 9999) =>
    Math.floor(Math.random() * (max - min + 1)) + min;
