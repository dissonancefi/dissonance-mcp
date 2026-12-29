import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { calculateArbEdge } from "../dist/arb.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BIN = path.resolve(__dirname, "../dist/index.js");

function createMcpClient(env = {}) {
  const proc = spawn(process.execPath, [BIN], {
    stdio: ["pipe", "pipe", "pipe"],
    env: { ...process.env, ...env },
  });

  let buffer = "";
  const pending = new Map();

  proc.stdout.on("data", (chunk) => {
    buffer += chunk.toString("utf8");
    let idx;
    while ((idx = buffer.indexOf("\n")) !== -1) {
      const line = buffer.slice(0, idx).trim();
      buffer = buffer.slice(idx + 1);
      if (!line) continue;
      const msg = JSON.parse(line);
      if (msg.id !== undefined && pending.has(msg.id)) {
        const { resolve } = pending.get(msg.id);
        pending.delete(msg.id);
        resolve(msg);
      }
    }
  });

  let nextId = 1;
  function send(method, params = {}) {
    const id = nextId++;
    const payload = JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n";
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error(`Timeout waiting for ${method}`));
      }, 20_000);
      pending.set(id, {
        resolve: (msg) => {
          clearTimeout(timer);
          resolve(msg);
        },
      });
      proc.stdin.write(payload);
    });
  }

  function notify(method, params = {}) {
    proc.stdin.write(JSON.stringify({ jsonrpc: "2.0", method, params }) + "\n");
  }

  async function init() {
    const res = await send("initialize", {
      protocolVersion: "2024-11-05",
      capabilities: {},
      clientInfo: { name: "dissonance-mcp-test", version: "0.1.0" },
    });
    notify("notifications/initialized");
    return res;
  }

  function close() {
    proc.kill();
  }

  return { send, init, close };
}

test("unit: calculateArbEdge computes Kalshi taker fees and optimal direction", () => {
  const res = calculateArbEdge({
    kalshiYesPrice: 0.47,
    polymarketYesPrice: 0.54,
    contracts: 100,
    kalshiOrderType: "taker",
    polymarketFeeBps: 0,
    slippageBps: 0,
  });
  assert.equal(res.priceGapCents, 7);
  assert.equal(res.bestDirection.direction, "buy_kalshi_yes_and_polymarket_no");
  assert.equal(res.bestDirection.grossSpreadCents, 7);
  assert.equal(res.bestDirection.kalshiLeg.totalFeeUsd, 1.75);
  assert.equal(res.bestDirection.totalNetProfitUsd, 5.25);
  assert.equal(res.bestDirection.profitable, true);
});

test("integration: stdio MCP lists all 7 tools and executes live public + Pro-gated tools", async () => {
  const mcp = createMcpClient({ DISSONANCE_API_KEY: "" });
  try {
    const initRes = await mcp.init();
    assert.equal(initRes.result.serverInfo.name, "dissonance-mcp");

    const listRes = await mcp.send("tools/list");
    const names = listRes.result.tools.map((t) => t.name).sort();
    assert.deepEqual(names, [
      "calculate_arb_edge",
      "get_live_signals",
      "get_market_pairs",
      "get_plans",
      "get_pro_opportunities",
      "get_pro_signals",
      "get_venue_coverage",
    ]);

    const pairsRes = await mcp.send("tools/call", {
      name: "get_market_pairs",
      arguments: { limit: 5, exclude_dead: true },
    });
    assert.ok(!pairsRes.result.isError);
    const pairs = JSON.parse(pairsRes.result.content[0].text);
    assert.ok(pairs.total_pairs_fetched > 0);
    assert.ok(pairs.pairs.length > 0);
    assert.ok(pairs.pairs[0].url.startsWith("https://dissonance.fi/markets/"));

    const slug = pairs.pairs[0].slug;
    const pairDetailRes = await mcp.send("tools/call", {
      name: "get_market_pairs",
      arguments: { slug },
    });
    assert.ok(!pairDetailRes.result.isError);
    const pairDetail = JSON.parse(pairDetailRes.result.content[0].text);
    assert.equal(pairDetail.slug, slug);

    const sigRes = await mcp.send("tools/call", {
      name: "get_live_signals",
      arguments: { limit: 3 },
    });
    assert.ok(!sigRes.result.isError);
    const sig = JSON.parse(sigRes.result.content[0].text);
    assert.ok(typeof sig.as_of === "string");
    assert.ok(Array.isArray(sig.items));

    const covRes = await mcp.send("tools/call", {
      name: "get_venue_coverage",
      arguments: {},
    });
    assert.ok(!covRes.result.isError);
    const cov = JSON.parse(covRes.result.content[0].text);
    assert.ok(cov.venues.length >= 10);
    assert.ok(cov.totals.active_markets > 0);

    const arbRes = await mcp.send("tools/call", {
      name: "calculate_arb_edge",
      arguments: { kalshi_yes_price: 0.42, polymarket_yes_price: 0.51, contracts: 50 },
    });
    assert.ok(!arbRes.result.isError);
    const arb = JSON.parse(arbRes.result.content[0].text);
    assert.equal(arb.bestDirection.profitable, true);

    const plansRes = await mcp.send("tools/call", {
      name: "get_plans",
      arguments: {},
    });
    assert.ok(!plansRes.result.isError);
    const plans = JSON.parse(plansRes.result.content[0].text);
    assert.ok(plans.plans.length >= 3);
    assert.ok(plans.plans.some((p) => p.price_usd === 2.1));

    const proRes = await mcp.send("tools/call", {
      name: "get_pro_opportunities",
      arguments: { limit: 5 },
    });
    assert.equal(proRes.result.isError, true);
    const proErr = JSON.parse(proRes.result.content[0].text);
    assert.equal(proErr.error, "MISSING_API_KEY");
    assert.ok(proErr.message.includes("https://dissonance.fi/pricing"));
  } finally {
    mcp.close();
  }
});
