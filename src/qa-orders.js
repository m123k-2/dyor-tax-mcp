// Standalone private QA binding. No demo dependencies or public service calls.
import {McpServer} from '@modelcontextprotocol/sdk/server/mcp.js';
import {orderAdapter} from './order-adapter.js';

export default orderAdapter(()=>new McpServer({name:'dyor-qa-orders',version:'0.1.0'}));
