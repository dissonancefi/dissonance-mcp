import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { DissonanceClient, MissingApiKeyError } from "./client.js";
import { runCalculateArbEdge, runGetLiveSignals, runGetMarketPairs, runGetPlans, runGetProOpportunities, runGetProSignals, runGetVenueCoverage, } from "./tools.js";
function toToolResult(data) {
    return {
        content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
    };
}
function toToolError(err) {
    const message = err instanceof Error ? err.message : String(err);
    const code = err instanceof MissingApiKeyError
        ? "MISSING_API_KEY"
        : err?.code ?? "TOOL_ERROR";
    return {
        isError: true,
        content: [{ type: "text", text: JSON.stringify({ error: code, message }, null, 2) }],
    };
}
export function createDissonanceServer(client = new DissonanceClient()) {
    const server = new McpServer({
        name: "dissonance-mcp",
        version: "0.1.0",
    });
    server.registerTool("get_market_pairs", {
        description: "Fetch live matched Kalshi vs Polymarket prediction-market pairs from Dissonance.fi. " +
            "Sorted by biggest price spread by default, excluding near-settled dead pairs (>=98c or <=2c). " +
            "Pass slug to inspect a single pair with both venues' full resolution rules.",
        inputSchema: {
            slug: z.string().optional().describe("Exact pair slug to fetch full details and resolution rules"),
            query: z.string().optional().describe("Case-insensitive substring filter on title or slug"),
            min_gap_pct: z.number().min(0).max(100).optional().describe("Minimum price gap in percentage points (default 0)"),
            exclude_dead: z.boolean().optional().describe("Exclude pairs where both legs are >=98c or <=2c (default true)"),
            sort_by: z.enum(["gap", "volume", "updated"]).optional().describe("Sort order (default 'gap')"),
            limit: z.number().int().min(1).max(100).optional().describe("Max pairs to return (default 20)"),
        },
    }, async (args) => {
        try {
            return toToolResult(await runGetMarketPairs(client, args));
        }
        catch (err) {
            return toToolError(err);
        }
    });
    server.registerTool("get_live_signals", {
        description: "Fetch the latest public cross-venue pair signals from Dissonance.fi (/api/v1/public/signals/latest), " +
            "including the most recent qualifying signal timestamp and modeled net edge.",
        inputSchema: {
            limit: z.number().int().min(1).max(3).optional().describe("Max signals to return (1-3, default 3)"),
        },
    }, async (args) => {
        try {
            return toToolResult(await runGetLiveSignals(client, args));
        }
        catch (err) {
            return toToolError(err);
        }
    });
    server.registerTool("get_venue_coverage", {
        description: "Fetch live 11-venue prediction-market map coverage (Polymarket, Kalshi, Polymarket US, ProphetX, " +
            "Predict.fun, Pascal, SX Bet, Opinion, Limitless, PredictIt, Hyperliquid), map settlement accuracy, " +
            "and Dissonance.fi pipeline health.",
        inputSchema: {
            platform: z.string().optional().describe("Optional venue name filter (e.g. 'kalshi', 'polymarket', 'prophetx')"),
        },
    }, async (args) => {
        try {
            return toToolResult(await runGetVenueCoverage(client, args));
        }
        catch (err) {
            return toToolError(err);
        }
    });
    server.registerTool("calculate_arb_edge", {
        description: "Deterministic fee-adjusted Kalshi vs Polymarket arbitrage calculator. Evaluates both YES/NO cross-venue " +
            "directions, applies Kalshi's taker/maker fee formula, optional Polymarket fee and slippage in bps, and " +
            "returns net profit per contract, net edge %, breakeven gross spread in cents, and USD P&L.",
        inputSchema: {
            kalshi_yes_price: z.number().gt(0).lt(1).describe("Kalshi YES price in dollars (0 to 1 exclusive, e.g. 0.47 for 47c)"),
            polymarket_yes_price: z.number().gt(0).lt(1).describe("Polymarket YES price in dollars (0 to 1 exclusive, e.g. 0.54 for 54c)"),
            contracts: z.number().int().min(1).optional().describe("Number of paired $1-payout contracts (default 100)"),
            kalshi_order_type: z.enum(["taker", "maker"]).optional().describe("Kalshi fee tier: 'taker' (7% formula, default) or 'maker' (1.75%)"),
            polymarket_fee_bps: z.number().min(0).max(1000).optional().describe("Polymarket fee in basis points (default 0)"),
            slippage_bps: z.number().min(0).max(1000).optional().describe("Estimated slippage per leg in basis points (default 0)"),
        },
    }, async (args) => {
        try {
            return toToolResult(runCalculateArbEdge(args));
        }
        catch (err) {
            return toToolError(err);
        }
    });
    server.registerTool("get_plans", {
        description: "Fetch live Dissonance.fi Pro subscription plans and pricing (Pro Weekly $2.10/7d, Pro $9/30d, Pro 90-Day $24/90d).",
        inputSchema: {},
    }, async () => {
        try {
            return toToolResult(await runGetPlans(client));
        }
        catch (err) {
            return toToolError(err);
        }
    });
    server.registerTool("get_pro_opportunities", {
        description: "[Pro — requires DISSONANCE_API_KEY] Query active cross-platform arbitrage opportunities from /api/v1/opportunities " +
            "with filters for min_edge, min_liquidity, hours_until_close, platform, strategy_type, and market_category.",
        inputSchema: {
            min_edge: z.number().min(0).optional().describe("Minimum net edge as a decimal (e.g. 0.02 for 2%)"),
            min_liquidity: z.number().min(0).optional().describe("Minimum liquidity in USD"),
            hours_until_close: z.number().min(0).optional().describe("Maximum hours until market close"),
            platform: z.string().optional().describe("Filter by venue platform"),
            strategy_type: z.string().optional().describe("Filter by strategy type"),
            market_category: z.string().optional().describe("Filter by market category"),
            limit: z.number().int().min(1).max(100).optional().describe("Max rows (default 20)"),
            cursor: z.string().optional().describe("Pagination cursor"),
        },
    }, async (args) => {
        try {
            return toToolResult(await runGetProOpportunities(client, args));
        }
        catch (err) {
            return toToolError(err);
        }
    });
    server.registerTool("get_pro_signals", {
        description: "[Pro — requires DISSONANCE_API_KEY] Query Pro signal feeds: 'market_signals' (/api/v1/market-signals), " +
            "'bundles' (/api/v1/bundles), 'spread_anomalies' (/api/v1/spread-anomalies), or 'ev_opportunities' (/api/v1/ev-opportunities).",
        inputSchema: {
            kind: z
                .enum(["market_signals", "bundles", "spread_anomalies", "ev_opportunities"])
                .optional()
                .describe("Signal feed kind (default 'market_signals')"),
            min_edge: z.number().min(0).optional().describe("Minimum net edge (for bundles)"),
            min_z_score: z.number().min(0).optional().describe("Minimum z-score (for spread_anomalies)"),
            min_score: z.number().min(0).optional().describe("Minimum score (for ev_opportunities)"),
            platform: z.string().optional().describe("Venue filter (for bundles / ev_opportunities)"),
            status: z.string().optional().describe("Status filter (for spread_anomalies)"),
            limit: z.number().int().min(1).max(100).optional().describe("Max rows (default 20)"),
            cursor: z.string().optional().describe("Pagination cursor"),
        },
    }, async (args) => {
        try {
            return toToolResult(await runGetProSignals(client, args));
        }
        catch (err) {
            return toToolError(err);
        }
    });
    return server;
}
export async function startStdioServer() {
    const server = createDissonanceServer();
    const transport = new StdioServerTransport();
    await server.connect(transport);
}
