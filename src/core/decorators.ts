import {ZodRawShape} from "zod";
import _ from "lodash";
import {ResourceTemplate} from "@modelcontextprotocol/sdk/server/mcp.js";

interface Constructor {
    new(...args: unknown[]): unknown
}

export interface ToolDefinitionMeta {
    name: string;
    config: {
        title: string;
        description: string;
        inputSchema?: ZodRawShape;
        outputSchema?: ZodRawShape;
    }
    methodName: string;
}

export const TOOL_KEY = '_tool_definitions'
export const RESOURCE_KEY = '_resource_definitions';

export interface ResourceDefinitionMeta {
    name: string;
    uriOrTemplate: ResourceTemplate | string;
    config: {
        title: string;
        description: string;
        mimeType?: string;
    },
    methodName: string;
}

interface This {
    __tools?: Map<string, ToolDefinitionMeta>
    __resources?: Map<string, ResourceDefinitionMeta>
}

export function Tool(title: string, description: string, inputSchema?: ZodRawShape, outputSchema?: ZodRawShape) {
    return function (value: any, context: ClassMethodDecoratorContext) {
        if (context.kind !== "method") return;

        context.addInitializer(function () {
            // 把定义挂到类的原型上
            const tools: Map<string, ToolDefinitionMeta> = (this as This).__tools ??= new Map();
            tools.set(context.name as string, {
                name: _.snakeCase(String(context.name)),
                config: {
                    title,
                    description,
                    inputSchema,
                    outputSchema,
                },
                methodName: String(context.name),
            });
            (this as This).__tools = tools;
        });
    };
}

export function Resource(
    uriOrTemplate: ResourceTemplate | string,
    title: string,
    description: string,
    mimeType?: string
) {
    return function (target: any, context: ClassMethodDecoratorContext) {
        if (context.kind !== "method") return;

        context.addInitializer(function () {
            // 把定义挂到类的原型上
            const resources: Map<string, ResourceDefinitionMeta> = (this as This).__resources ??= new Map();

            resources.set(context.name as string, {
                name: _.snakeCase(context.name as string),
                uriOrTemplate,
                config: {
                    title,
                    description,
                    mimeType,
                },
                methodName: context.name as string,
            });
            (this as This).__resources = resources;
        });
    };
}

export function Mcp(name?: string) {
    return function (constructor: any, context: ClassDecoratorContext) {
        context.addInitializer(function () {
            // 在类实例化时，把收集好的信息整理出来
            Object.defineProperty(constructor.prototype, "mcpDefinitions", {
                configurable: false,
                get() {
                    const tools = this.__tools ?? new Map();

                    const resources = this.__resources ?? new Map();

                    return {
                        tools,
                        resources,
                    };
                },
            });
        });
    };
}