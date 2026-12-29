import { DissonanceClient } from "./client.js";
import { runCalculateArbEdge, runGetLiveSignals, runGetMarketPairs, runGetPlans, runGetProOpportunities, runGetProSignals, runGetVenueCoverage, } from "./tools.js";
const HELP = `dissonance-mcp v0.1.0 — Dissonance.fi MCP server & CLI

Usage:
  dissonance-mcp                         Start stdio MCP server (default)
  dissonance-mcp serve                   Start stdio MCP server
  dissonance-mcp pairs [options]         List Kalshi vs Polymarket matched pairs
  dissonance-mcp signals [options]       Latest public pair signals
  dissonance-mcp coverage [options]      11-venue map coverage, accuracy & health
  dissonance-mcp calc [options]          Fee-adjusted Kalshi vs Polymarket arb calculator
  dissonance-mcp plans [--json]          Live Pro subscription plans
  dissonance-mcp pro-opportunities       [Pro] Active cross-venue opportunities
  dissonance-mcp pro-signals             [Pro] Pro signal feeds (bundles, anomalies, EV)

Examples:
  dissonance-mcp pairs --limit 10 --min-gap 2
  dissonance-mcp pairs --slug will-nicolas-maduro-be-the-head-of-state-319837
  dissonance-mcp calc --kalshi 0.47 --polymarket 0.54 --contracts 100
  dissonance-mcp coverage --platform kalshi

Environment:
  DISSONANCE_API_KEY   Optional Pro API token (dfi_...) for Pro tools
  DISSONANCE_API_URL   Override base URL (default: https://dissonance.fi)
`;
function parseFlags(args) {
    const out = {};
    for (let i = 0; i < args.length; i++) {
        const a = args[i];
        if (a.startsWith("--")) {
            const key = a.slice(2);
            const next = args[i + 1];
            if (next !== undefined && !next.startsWith("--")) {
                out[key] = next;
                i++;
            }
            else {
                out[key] = true;
            }
        }
    }
    return out;
}
function num(v) {
    if (typeof v !== "string")
        return undefined;
    const n = Number(v);
    if (Number.isNaN(n))
        throw new Error(`Invalid number: ${v}`);
    return n;
}
function str(v) {
    return typeof v === "string" ? v : undefined;
}
export async function runCli(argv) {
    const [cmd, ...rest] = argv;
    if (cmd === "--help" || cmd === "-h" || cmd === "help") {
        console.log(HELP);
        return;
    }
    if (cmd === "--version" || cmd === "-v") {
        console.log("0.1.0");
        return;
    }
    const flags = parseFlags(rest);
    const asJson = Boolean(flags.json);
    const client = new DissonanceClient();
    let result;
    switch (cmd) {
        case "pairs":
            result = await runGetMarketPairs(client, {
                slug: str(flags.slug),
                query: str(flags.query),
                min_gap_pct: num(flags["min-gap"]),
                exclude_dead: flags["include-dead"] ? false : true,
                sort_by: str(flags.sort) ?? "gap",
                limit: num(flags.limit) ?? 15,
            });
            if (!asJson && !flags.slug) {
                const r = result;
                console.log(`Matched pairs (${r.pairs.length}/${r.matched_pairs}, updated ${r.updated_at}):`);
                for (const p of r.pairs) {
                    console.log(`  ${String(p.gap_pct).padStart(5)}% gap | K=${p.kalshi_cents}c PM=${p.polymarket_cents}c | ${p.title}`);
                }
                return;
            }
            break;
        case "signals":
            result = await runGetLiveSignals(client, { limit: num(flags.limit) ?? 3 });
            break;
        case "coverage":
            result = await runGetVenueCoverage(client, { platform: str(flags.platform) });
            if (!asJson) {
                const r = result;
                console.log(`Dissonance.fi coverage: ${r.totals.venues_count} venues, ${r.totals.active_markets.toLocaleString()} active markets, ${r.totals.total_matches.toLocaleString()} matches (status: ${r.health.status})`);
                for (const v of r.venues) {
                    console.log(`  ${v.platform.padEnd(15)} active=${String(v.active_markets).padStart(6)} mapped=${String(v.mapped_markets).padStart(5)} freshness=${v.freshness}`);
                }
                return;
            }
            break;
        case "calc": {
            const k = num(flags.kalshi);
            const pm = num(flags.polymarket);
            if (k === undefined || pm === undefined) {
                throw new Error("calc requires --kalshi <0..1> and --polymarket <0..1>");
            }
            result = runCalculateArbEdge({
                kalshi_yes_price: k,
                polymarket_yes_price: pm,
                contracts: num(flags.contracts) ?? 100,
                kalshi_order_type: str(flags["kalshi-order"]) ?? "taker",
                polymarket_fee_bps: num(flags["pm-fee-bps"]) ?? 0,
                slippage_bps: num(flags["slippage-bps"]) ?? 0,
            });
            if (!asJson) {
                const r = result;
                const b = r.bestDirection;
                console.log(`Best direction: ${b.direction}`);
                console.log(`  Kalshi ${b.kalshiLeg.side} @ ${(b.kalshiLeg.price * 100).toFixed(1)}c (fee ${(b.kalshiLeg.feePerContract * 100).toFixed(2)}c) + Polymarket ${b.polymarketLeg.side} @ ${(b.polymarketLeg.price * 100).toFixed(1)}c`);
                console.log(`  Gross spread: ${b.grossSpreadCents}c | Breakeven: ${b.breakevenGrossSpreadCents}c | Net edge: ${b.netEdgePct}% | ${b.contracts} contracts P&L: $${b.totalNetProfitUsd}`);
                return;
            }
            break;
        }
        case "plans":
            result = await runGetPlans(client);
            if (!asJson) {
                const r = result;
                for (const p of r.plans) {
                    console.log(`  ${p.name.padEnd(12)} $${p.price_usd.toFixed(2)} / ${p.duration_days}d ($${p.effective_daily_usd}/day)`);
                }
                console.log(`  -> ${r.pricing_url}`);
                return;
            }
            break;
        case "pro-opportunities":
            result = await runGetProOpportunities(client, {
                min_edge: num(flags["min-edge"]),
                min_liquidity: num(flags["min-liquidity"]),
                hours_until_close: num(flags["hours-until-close"]),
                platform: str(flags.platform),
                strategy_type: str(flags["strategy-type"]),
                market_category: str(flags.category),
                limit: num(flags.limit) ?? 20,
                cursor: str(flags.cursor),
            });
            break;
        case "pro-signals":
            result = await runGetProSignals(client, {
                kind: str(flags.kind) ?? "market_signals",
                min_edge: num(flags["min-edge"]),
                min_z_score: num(flags["min-z-score"]),
                min_score: num(flags["min-score"]),
                platform: str(flags.platform),
                status: str(flags.status),
                limit: num(flags.limit) ?? 20,
                cursor: str(flags.cursor),
            });
            break;
        default:
            throw new Error(`Unknown command: ${cmd}. Run 'dissonance-mcp --help' for usage.`);
    }
    console.log(JSON.stringify(result, null, 2));
}
