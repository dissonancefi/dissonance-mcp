# dissonance-mcp

Open-source MCP server, CLI, and agent skill for [Dissonance.fi](https://dissonance.fi) — live Kalshi vs Polymarket matched spreads, 11-venue prediction-market map coverage, public signals, and deterministic fee-adjusted arbitrage math.

The entire [Dissonance.fi](https://dissonance.fi) website (`/markets`, every market page, and `/signals`) is **free with no login**, and five MCP tools work out of the box with **zero auth**. Pro ($2.10/7d, $9/30d, $24/90d in crypto) is for speed & automation: real-time REST API keys (600 req/min), WebSocket feeds, custom real-time alerts, and the two Pro MCP tools (`get_pro_opportunities`, `get_pro_signals`) when `DISSONANCE_API_KEY` is set.

## Quick Start (1-line install)

### Claude Code
```bash
claude mcp add dissonance -- npx -y github:dissonancefi/dissonance-mcp
```

### Cursor (`.cursor/mcp.json`) & Claude Desktop (`claude_desktop_config.json`)
```json
{
  "mcpServers": {
    "dissonance": {
      "command": "npx",
      "args": ["-y", "github:dissonancefi/dissonance-mcp"]
    }
  }
}
```

To enable Pro tools, add your `dfi_...` token from [dissonance.fi/pricing](https://dissonance.fi/pricing):
```json
{
  "mcpServers": {
    "dissonance": {
      "command": "npx",
      "args": ["-y", "github:dissonancefi/dissonance-mcp"],
      "env": {
        "DISSONANCE_API_KEY": "dfi_your_token_here"
      }
    }
  }
}
```

### Agent Skill (`SKILL.md`)
Drop `SKILL.md` into your Claude Code, Cursor, or OpenClaw skills directory:
```bash
mkdir -p ~/.claude/skills/dissonance && curl -sSL https://raw.githubusercontent.com/dissonancefi/dissonance-mcp/main/SKILL.md -o ~/.claude/skills/dissonance/SKILL.md
```

## Tools

### Free (no API key required)

| Tool | Endpoint | What it does |
| --- | --- | --- |
| `get_market_pairs` | `GET /api/v1/public/markets/pairs` & `/pairs/{slug}` | Search/filter live Kalshi vs Polymarket matched pairs, sorted by spread, dead `>=98c`/`<=2c` pairs filtered out by default. Pass `slug` for full venue resolution rules. |
| `get_live_signals` | `GET /api/v1/public/signals/latest` | Latest public pair signals plus `last_qualifying` timestamp and modeled net edge. |
| `get_venue_coverage` | `GET /api/v1/map/coverage`, `/map/accuracy`, `/public/health`, `/public/stats` | Live 11-venue coverage, freshness, settlement match accuracy, and pipeline health. |
| `calculate_arb_edge` | Local deterministic math | Evaluates both Kalshi/Polymarket YES+NO directions, applies Kalshi's taker (`7%`) or maker (`1.75%`) fee formula, optional Polymarket fee & slippage bps, and outputs net edge %, breakeven spread, and USD P&L. |
| `get_plans` | `GET /api/v1/subscriptions/plans` | Live Pro subscription pricing ($2.10/7d, $9/30d, $24/90d). |

### Pro (optional — requires `DISSONANCE_API_KEY`)

| Tool | Endpoint | What it does |
| --- | --- | --- |
| `get_pro_opportunities` | `GET /api/v1/opportunities` | Active cross-platform arbitrage opportunities filtered by `min_edge`, `min_liquidity`, `hours_until_close`, `platform`, `strategy_type`, or `market_category`. |
| `get_pro_signals` | `GET /api/v1/market-signals`, `/bundles`, `/spread-anomalies`, `/ev-opportunities` | Query all Pro signal feeds via `kind`. |

## CLI Usage

The same package doubles as a lightweight CLI:

```bash
# Top live Kalshi vs Polymarket spreads (dead >=98c/<=2c pairs excluded by default)
npx -y github:dissonancefi/dissonance-mcp pairs --limit 5

# Inspect both venues' resolution rules for a specific pair
npx -y github:dissonancefi/dissonance-mcp pairs --slug will-nicolas-maduro-be-the-head-of-state-319837

# Fee-adjusted arbitrage math (Kalshi taker 47c YES vs Polymarket 54c YES, 100 contracts)
npx -y github:dissonancefi/dissonance-mcp calc --kalshi 0.47 --polymarket 0.54 --contracts 100

# Live 11-venue coverage & health
npx -y github:dissonancefi/dissonance-mcp coverage

# Live plans
npx -y github:dissonancefi/dissonance-mcp plans
```

Pass `--json` to any CLI command for machine-readable output.

## Sample Output (live from dissonance.fi)

```text
$ dissonance-mcp coverage
Dissonance.fi coverage: 11 venues, 182,010 active markets, 3,769,833 matches (status: degraded)
  polymarket      active= 64040 mapped= 3491 freshness=fresh
  kalshi          active= 61906 mapped=  592 freshness=fresh
  polymarket_us   active= 21604 mapped=  296 freshness=fresh
  prophetx        active= 10950 mapped=   41 freshness=fresh
  predict_fun     active= 10077 mapped= 1634 freshness=fresh
  pascal          active=  6421 mapped= 1296 freshness=fresh
  sx_network      active=  2970 mapped=   91 freshness=fresh
  opinion         active=  1813 mapped=  345 freshness=fresh
  limitless       active=   961 mapped=  271 freshness=fresh
  predictit       active=   728 mapped=   40 freshness=fresh
  hyperliquid     active=   540 mapped=    3 freshness=fresh

$ dissonance-mcp calc --kalshi 0.47 --polymarket 0.54 --contracts 100
Best direction: buy_kalshi_yes_and_polymarket_no
  Kalshi YES @ 47.0c (fee 1.75c) + Polymarket NO @ 46.0c
  Gross spread: 7c | Breakeven: 1.75c | Net edge: 5.54% | 100 contracts P&L: $5.25

$ dissonance-mcp plans
  Pro          $9.00 / 30d ($0.3/day)
  Pro 90-Day   $24.00 / 90d ($0.27/day)
  Pro Weekly   $2.10 / 7d ($0.3/day)
  -> https://dissonance.fi/pricing
```

## Development & Testing

```bash
npm install
npm run build
npm test
```

## Links

- Web & live pairs: [https://dissonance.fi/markets](https://dissonance.fi/markets)
- Pro API & plans ($2.10/wk, $9/30d, $24/90d — USDC/USDT or BTC Lightning): [https://dissonance.fi/pricing](https://dissonance.fi/pricing)
- Free Telegram signal feed: [https://t.me/dissonance_fi](https://t.me/dissonance_fi)
- OpenAPI 3 spec: [https://dissonance.fi/openapi.json](https://dissonance.fi/openapi.json)

## License

MIT
