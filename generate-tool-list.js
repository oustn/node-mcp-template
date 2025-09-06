import {Client} from "@modelcontextprotocol/sdk/client/index.js";
import {StdioClientTransport} from "@modelcontextprotocol/sdk/client/stdio.js";
import fs from 'fs'
/**
 * 把 schema 转成 Markdown 表格
 */
function schemaToMarkdown(schema) {
    if (!schema || !schema.properties) return "_无_";

    let md = `| 字段 | 类型 | 必需 | 描述 |\n|------|------|------|------|\n`;

    for (const [key, prop] of Object.entries(schema.properties)) {
        md += `| ${key} | ${prop.type || "-"} | ${schema.required?.includes(key) ? "是" : "否"} | ${prop.description || "-"} |\n`;
    }

    return md;
}

/**
 * 生成 Markdown 文档
 */
function generateMarkdown(tools) {
    let md = "## MCP 工具列表\n\n";

    tools.forEach((tool) => {
        md += `### ${tool.name} ${tool.title}\n\n`;
        md += `${tool.description || "_无描述_"}\n\n`;

        md += "#### 输入参数\n";
        md += schemaToMarkdown(tool.inputSchema);
        md += "\n\n";
        //
        // md += "#### 输出参数\n";
        // md += schemaToMarkdown(tool.outputSchema);
        // md += "\n\n---\n\n";
    });

    return md;
}

const transport = new StdioClientTransport({
    "command": "npx",
    "args": ["tsx", "./src/index.ts"],
});

const client = new Client(
    {
        name: "md-generate-client",
        version: "1.0.0"
    }
);

await client.connect(transport);

// List tools
const { tools } = await client.listTools();

fs.writeFileSync("MCP-Tools.md", generateMarkdown(tools), "utf-8");

process.exit(0)
