import {McpServer as Server, ResourceTemplate,ToolCallback, ReadResourceCallback } from "@modelcontextprotocol/sdk/server/mcp.js";
import {StdioServerTransport} from "@modelcontextprotocol/sdk/server/stdio.js";
import {z, ZodRawShape} from "zod";

import {DomainConstructor, Domain} from "./domain.js";

function bindMethod<V, T extends object, K extends keyof T>(obj: T, key: K): never {
    const fn = obj[key];
    if (typeof fn !== "function") {
        throw new Error(`${String(key)} is not a function`);
    }
    return fn.bind(obj) as never;
}

export class McpServer {
    private server: Server;
    private instances: Domain[] = [];

    constructor(private name: string, private version: string) {
        this.server = new Server({
            name,
            version,
        })
    }

    async start() {
        const transport = new StdioServerTransport();
        await this.server.connect(transport);
    }

    register(Client: DomainConstructor) {
        const client = new Client()

        const {tools, resources} = client.getMcpDefinitions()

        if (tools) {
            tools.forEach(tool => {
                const cb: ToolCallback<ZodRawShape> = bindMethod(client, tool.methodName as keyof typeof client)
                this.server.registerTool(tool.name, tool.config, cb)
            })
        }

        if (resources) {
            resources.forEach(resource => {
                const cb: ReadResourceCallback = bindMethod(client, resource.methodName as keyof typeof client)
                this.server.registerResource(resource.name, resource.uriOrTemplate as string, resource.config, cb)
            })
        }

        this.instances.push(client)
    }
}