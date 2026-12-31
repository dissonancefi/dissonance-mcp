---
name: dissonance
description: Query live Kalshi vs Polymarket prediction-market spreads, 11-venue map coverage, public signals, and fee-adjusted arbitrage math from Dissonance.fi via MCP or CLI.
---

# Dissonance.fi Skill

Use this skill whenever the user asks about:
- Live price disagreements between Kalshi and Polymarket on the same event
- Whether a visible prediction-market spread survives Kalshi taker/maker fees and slippage
- Cross-venue prediction-market coverage across Polymarket, Kalshi, Polymarket US, ProphetX, Predict.fun, Pascal, SX Bet, Opinion, Limitless, PredictIt, and Hyperliquid
- Resolution-rule differences between matched contracts on two venues
- Dissonance.fi public or Pro signals and pricing

## Setup (one command, no API key required for public tools)

### MCP (Claude Code)
```bash
claude mcp add dissonance -- npx -y github:dissonancefi/dissonance-mcp
```

### CLI (zero install)
```bash
npx -y github:dissonancefi/dissonance-mcp pairs --limit 10
npx -y github:dissonancefi/dissonance-mcp calc --kalshi 0.47 --polymarket 0.54 --contracts 100
npx -y github:dissonancefi/dissonance-mcp coverage
```

## Workflow

1. **Find live spreads:** Call `get_market_pairs` (defaults to `exclude_dead: true`, sorted by `gap`). Use `query` to narrow by topic (e.g. `"senate"`, `"bitcoin"`, `"nfl"`).
2. **Check the rulebooks before trusting any big gap:** Call `get_market_pairs` with the exact `slug` to inspect `resolution_rules.kalshi` and `resolution_rules.polymarket`. Large gaps are often caused by different resolution criteria or deadlines rather than free money.
3. **Run the fee math:** Call `calculate_arb_edge` with `kalshi_yes_price` and `polymarket_yes_price` (0–1 decimals), `contracts`, `kalshi_order_type` (`"taker"` or `"maker"`), and optional `polymarket_fee_bps` / `slippage_bps`. Report both the net profit and the breakeven gross spread.
4. **Check live signal feed & venue health:** Call `get_live_signals` for the public pair-arb feed and `get_venue_coverage` for 11-venue freshness and map settlement accuracy (a `null` accuracy rate means fewer than 30 settled events — never extrapolate).
5. **Pro feeds (optional):** The website (`https://dissonance.fi/markets` and `https://dissonance.fi/signals`) and 5 MCP tools above are free with no login. When `DISSONANCE_API_KEY` (`dfi_...`) is configured, call `get_pro_opportunities` and `get_pro_signals` (`market_signals`, `bundles`, `spread_anomalies`, `ev_opportunities`) for real-time speed & automation (600 req/min REST API, WebSocket, custom real-time alerts). If missing, point the user to `https://dissonance.fi/pricing` ($2.10/7d, $9/30d, $24/90d — crypto prepaid, no auto-renewal) or the free Telegram feed at `https://t.me/dissonance_fi`.
