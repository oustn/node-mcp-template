import {z} from "zod";
import {Domain} from "../core/domain.js";
import {Mcp, Resource, Tool} from "../core/decorators.js";
import {ResourceTemplate} from "@modelcontextprotocol/sdk/server/mcp.js";

@Mcp()
export class ExampleDomain extends Domain {
    @Resource(
        "config://app",
        "Application Config",
        "Application configuration data",
        "text/plain"
    )
    config(uri: URL) {
        return {
            contents: [{
                uri: uri.href,
                text: "App configuration here"
            }]
        }
    }

    @Resource(
        new ResourceTemplate("users://{userId}/profile", {list: undefined}),
        "User Profile",
        "User profile information",
    )
    userProfile(uri: URL, {userId}: { userId: string }) {
        return {
            contents: [{
                uri: uri.href,
                text: `Profile data for user ${userId}`
            }]
        }
    }

    @Resource(
        new ResourceTemplate("github://repos/{owner}/{repo}", {
            list: undefined,
            complete: {
                // Provide intelligent completions based on previously resolved parameters
                repo: (value, context) => {
                    if (context?.arguments?.["owner"] === "org1") {
                        return ["project1", "project2", "project3"].filter(r => r.startsWith(value));
                    }
                    return ["default-repo"].filter(r => r.startsWith(value));
                }
            }
        }),
        "GitHub Repository",
        "Repository information"
    )
    repository(uri: URL, {owner, repo}: Record<string, string>) {
        return {
            contents: [{
                uri: uri.href,
                text: `Repository: ${owner}/${repo}`
            }]
        }
    }

    @Tool(
        "BMI Calculator",
        "Calculate Body Mass Index",
        {
            weightKg: z.number(),
            heightM: z.number()
        }
    )
    calculateBmi({weightKg, heightM}: { weightKg: number; heightM: number }) {
        return {
            content: [{
                type: "text",
                text: String(weightKg / (heightM * heightM))
            }]
        }
    }

    @Tool(
        "Weather Fetcher",
        "Get weather data for a city",
        {city: z.string()}
    )
    async fetchWeather({city}: { city: string }) {
        const response = await fetch(`https://api.weather.com/${city}`);
        const data = await response.text();
        return {
            content: [{type: "text", text: data}]
        };
    }

    @Tool(
        "List Files",
        "List project files",
        {pattern: z.string()}
    )
    async listFiles({pattern}: { pattern: string }) {
        return ({
            content: [
                {type: "text", text: `Found files matching "${pattern}":`},
                // ResourceLinks let tools return references without file content
                {
                    type: "resource_link",
                    uri: "file:///project/README.md",
                    name: "README.md",
                    mimeType: "text/markdown",
                    description: 'A README file'
                },
                {
                    type: "resource_link",
                    uri: "file:///project/src/index.ts",
                    name: "index.ts",
                    mimeType: "text/typescript",
                    description: 'An index file'
                }
            ]
        })
    }
}