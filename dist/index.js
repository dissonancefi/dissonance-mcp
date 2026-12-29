#!/usr/bin/env node
import { startStdioServer } from "./server.js";
import { runCli } from "./cli.js";
const args = process.argv.slice(2);
if (args.length === 0 || args[0] === "serve") {
    startStdioServer().catch((err) => {
        console.error("Fatal error starting dissonance-mcp:", err);
        process.exit(1);
    });
}
else {
    runCli(args).catch((err) => {
        console.error(err instanceof Error ? err.message : String(err));
        process.exit(1);
    });
}
