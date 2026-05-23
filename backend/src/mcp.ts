import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { registerLeaseTools } from './mcp/lease.js'
import { registerBrowserTools } from './mcp/browser.js'
import { registerInputTools } from './mcp/input.js'
import { registerScreenTools } from './mcp/screen.js'
import { registerNativeTools } from './mcp/native.js'
import { registerDomTools } from './mcp/dom.js'

const server = new McpServer({ name: 'vncpool', version: '1.0.0' })

registerLeaseTools(server)
registerBrowserTools(server)
registerInputTools(server)
registerScreenTools(server)
registerNativeTools(server)
registerDomTools(server)

const transport = new StdioServerTransport()
await server.connect(transport)
