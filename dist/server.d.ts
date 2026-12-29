import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { DissonanceClient } from "./client.js";
export declare function createDissonanceServer(client?: DissonanceClient): McpServer;
export declare function startStdioServer(): Promise<void>;
