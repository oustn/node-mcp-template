import 'dotenv/config'

import {McpServer} from './core/mcp.js'
import {ExampleDomain} from "./domains/index.js";

(async () => {
    const mcp = new McpServer(
        'mcp-server',
        '1.0.0',
    )

    mcp.register(ExampleDomain)

    try {
        await mcp.start()
        console.log(JSON.stringify({ message: 'Mcp server started...' }))
    } catch (e) {
        console.error("MCP server error", e)
        process.exit(1)
    }
})()
