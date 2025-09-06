import path from "path";
import {ensureDir} from "fs-extra/esm";
import pino from "pino";
import {ResourceDefinitionMeta, ToolDefinitionMeta} from "./decorators.js";
import {writeFile} from "node:fs/promises";
import {fileURLToPath} from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const logs = path.resolve(__dirname, '..', '..', '..', 'logs');

type HttpMethod = "GET" | "POST" | "PUT" | "DELETE";

interface FetchOptions {
    headers?: Record<string, string>;
    queryParams?: Record<string, string | number | boolean>;
    body?: any;
    signal?: AbortSignal;
}

interface FetchResponse<T = any> {
    success: boolean;
    data: T;
    message: string;
}

export type DomainConstructor = {
    new(...args: any[]): Domain
}

export abstract class Domain {
    private logger = pino(
        {
            level: "info",
            timestamp: pino.stdTimeFunctions.isoTime, // ISO 时间格式
        },
        pino.destination(path.join("fetch.log"))
    )

    get endpoint(): string {
        return ''
    }

    get tenantCode() {
        return process.env.TENANT_CODE ?? '';
    }

    get userCode() {
        return process.env.USER_CODE ?? '';
    }

    private get defaultHeaders(): Record<string, string> {
        return {
            'X-Tenant-Code': this.tenantCode,
            'X-User-Code': this.userCode
        }
    }

    getMcpDefinitions() {
        return (this as unknown as {
            mcpDefinitions: {
                tools: Map<string, ToolDefinitionMeta>,
                resources: Map<string, ResourceDefinitionMeta>,
            }
        }).mcpDefinitions ?? {
            tools: new Map(),
            resources: new Map(),
        }
    }

    private buildUrl(path: string, queryParams?: Record<string, string | number | boolean>) {
        if (path.startsWith('http')) {
            return path
        }

        if (!this.endpoint) {
            throw new Error('No endpoint specified');
        }

        const url = new URL(`${this.endpoint.replace(/\/$/, '')}/${path.replace(/^\//, '')}`)

        if (!queryParams) return url.href;

        Object.entries(queryParams).forEach(([key, value]) => {
            url.searchParams.set(key, String(value))
        })

        return url.href
    }

    private async request<T>(
        method: HttpMethod,
        url: string,
        options: FetchOptions = {}
    ): Promise<FetchResponse<T>> {
        const {headers = {}, queryParams, body, signal} = options;
        const startTime = Date.now();

        const fetchOptions: RequestInit = {
            method,
            headers: {
                "Content-Type": "application/json",
                ...this.defaultHeaders,
                ...headers,
            },
            signal,
        };

        if (body && method !== "GET") {
            fetchOptions.body = JSON.stringify(body);
        }

        const fullUrl = this.buildUrl(url, queryParams);

        try {
            const res = await fetch(fullUrl, fetchOptions);

            const duration = Date.now() - startTime;

            this.logger.info(
                {
                    method: fetchOptions.method || "GET",
                    url: fullUrl,
                    status: res.status,
                    statusText: res.statusText,
                    duration: `${duration}ms`,
                    query: JSON.stringify(queryParams),
                    body: JSON.stringify(body),
                    data: (await res.clone().text()),
                },
                "fetch request completed"
            );

            const contentType = res.headers.get("content-type") || "";

            if (!res.ok) {
                return {
                    success: false,
                    data: await res.text() as any,
                    message: res.statusText,
                }
            }

            if (!contentType.includes("application/json")) {
                return {
                    success: true,
                    message: '',
                    data: await res.text() as any,
                }
            }

            const data = await res.json()
            if ('success' in data && 'message' in data) {
                return data
            }

            if ('result' in data && 'msg' in data) {
                return {
                    success: data.result,
                    data: data.data,
                    message: data.msg
                }
            }

            return {
                success: true,
                data,
                message: res.statusText,
            }
        } catch (err: any) {
            return {
                success: false,
                message: err.message || "Network Error",
                data: null as T,
            };
        }
    }

    get<T>(url: string, options?: FetchOptions) {
        return this.request<T>("GET", url, options);
    }

    post<T>(url: string, body?: any, options?: Omit<FetchOptions, "body">) {
        return this.request<T>("POST", url, {...options, body});
    }

    put<T>(url: string, body?: any, options?: Omit<FetchOptions, "body">) {
        return this.request<T>("PUT", url, {...options, body});
    }

    delete<T>(url: string, body?: any, options?: Omit<FetchOptions, "body">) {
        return this.request<T>("DELETE", url, {...options, body});
    }

    protected handleError(error: string) {
        return {
            isError: true,
            content: [
                {
                    type: 'text',
                    text: `❌ ${error}`,
                }
            ],
        }
    }

    protected handleSuccess(message: string) {
        return {
            content: [
                {
                    type: 'text',
                    text: message,
                }
            ],
        }
    }

    protected async saveFile(filename: string, content: unknown, type: 'json' | 'txt' = 'json') {
        const dir = path.dirname(filename);
        await ensureDir(dir)
        return writeFile(filename, type === 'json' ? JSON.stringify(content, null, 2) : String(content), 'utf-8')
    }
}
