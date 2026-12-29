import {
  DissonanceClient,
  MarketPairSummary,
  PRICING_URL,
  TELEGRAM_URL,
} from "./client.js";
import { calculateArbEdge, KalshiOrderType } from "./arb.js";

export interface GetMarketPairsInput {
  slug?: string;
  query?: string;
  min_gap_pct?: number;
  exclude_dead?: boolean;
  sort_by?: "gap" | "volume" | "updated";
  limit?: number;
}

export function isDeadPair(p: Pick<MarketPairSummary, "kalshiPrice" | "polymarketPrice">): boolean {
  const bothHigh = p.kalshiPrice >= 0.98 && p.polymarketPrice >= 0.98;
  const bothLow = p.kalshiPrice <= 0.02 && p.polymarketPrice <= 0.02;
  return bothHigh || bothLow;
}

export async function runGetMarketPairs(client: DissonanceClient, input: GetMarketPairsInput = {}) {
  if (input.slug && input.slug.trim()) {
    const detail = await client.getMarketPairBySlug(input.slug.trim());
    return {
      slug: detail.slug,
      title: detail.title,
      kalshi_cents: Math.round(detail.kalshiPrice * 1000) / 10,
      polymarket_cents: Math.round(detail.polymarketPrice * 1000) / 10,
      kalshi_price: detail.kalshiPrice,
      polymarket_price: detail.polymarketPrice,
      gap_pct: detail.gapPct,
      kalshi_volume_usd: detail.kalshiVolume,
      polymarket_volume_usd: detail.polymarketVolume,
      updated_at: detail.updatedAt,
      url: `https://dissonance.fi/markets/${detail.slug}`,
      resolution_rules: detail.resolutionRules ?? null,
    };
  }

  const data = await client.getMarketPairs();
  const excludeDead = input.exclude_dead ?? true;
  const minGap = input.min_gap_pct ?? 0;
  const query = input.query?.trim().toLowerCase();
  const sortBy = input.sort_by ?? "gap";
  const limit = Math.min(Math.max(input.limit ?? 20, 1), 100);

  let pairs = data.pairs.slice();
  if (excludeDead) {
    pairs = pairs.filter((p) => !isDeadPair(p));
  }
  if (minGap > 0) {
    pairs = pairs.filter((p) => (p.gapPct ?? 0) >= minGap);
  }
  if (query) {
    pairs = pairs.filter(
      (p) => p.title.toLowerCase().includes(query) || p.slug.toLowerCase().includes(query)
    );
  }

  if (sortBy === "volume") {
    pairs.sort((a, b) => (b.kalshiVolume + b.polymarketVolume) - (a.kalshiVolume + a.polymarketVolume));
  } else if (sortBy === "updated") {
    pairs.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } else {
    pairs.sort((a, b) => (b.gapPct ?? 0) - (a.gapPct ?? 0));
  }

  const sliced = pairs.slice(0, limit).map((p) => ({
    slug: p.slug,
    title: p.title,
    kalshi_cents: Math.round(p.kalshiPrice * 1000) / 10,
    polymarket_cents: Math.round(p.polymarketPrice * 1000) / 10,
    gap_pct: p.gapPct,
    kalshi_volume_usd: Math.round(p.kalshiVolume),
    polymarket_volume_usd: Math.round(p.polymarketVolume),
    updated_at: p.updatedAt,
    url: `https://dissonance.fi/markets/${p.slug}`,
  }));

  return {
    updated_at: data.updatedAt,
    total_pairs_fetched: data.pairs.length,
    matched_pairs: pairs.length,
    returned: sliced.length,
    filters: { exclude_dead: excludeDead, min_gap_pct: minGap, query: query ?? null, sort_by: sortBy },
    pairs: sliced,
  };
}

export async function runGetLiveSignals(client: DissonanceClient, input: { limit?: number } = {}) {
  const limit = Math.min(Math.max(input.limit ?? 3, 1), 3);
  const res = await client.getLatestSignals(limit);
  return {
    as_of: res.as_of,
    delay_minutes: res.delay_minutes,
    min_edge: res.min_edge,
    active_count: res.items.length,
    items: res.items,
    last_qualifying: res.last_qualifying ?? null,
    last_qualifying_status: res.last_qualifying_status ?? null,
    note:
      res.items.length === 0
        ? `No public pair signal currently clears the net-edge band. Free alerts stream on ${TELEGRAM_URL}; Pro unlocks all 5 signal kinds in real time (${PRICING_URL}).`
        : undefined,
  };
}

export async function runGetVenueCoverage(client: DissonanceClient, input: { platform?: string } = {}) {
  const [coverage, accuracy, health, stats] = await Promise.all([
    client.getMapCoverage(),
    client.getMapAccuracy(),
    client.getHealth(),
    client.getStats(),
  ]);

  const platformFilter = input.platform?.trim().toLowerCase();
  const venues = platformFilter
    ? coverage.venues.filter((v) => v.platform.toLowerCase() === platformFilter)
    : coverage.venues;

  return {
    as_of: coverage.as_of,
    health: {
      status: health.status,
      database: health.database,
      feed_status: health.feed_status ?? null,
      opportunity_job_status: health.opportunity_job_status ?? null,
      opportunity_job_age_seconds: health.opportunity_job_age_seconds ?? null,
      degraded_reasons: health.degraded_reasons ?? [],
    },
    totals: {
      total_markets_indexed: stats.total_markets,
      active_markets: stats.active_markets,
      total_embeddings: stats.total_embeddings,
      total_matches: stats.total_matches,
      venues_count: coverage.venues.length,
    },
    venues: venues.map((v) => ({
      platform: v.platform,
      active_markets: v.active_markets,
      mapped_markets: v.mapped_markets,
      mapped_quoted_last_hour: v.mapped_quoted_last_hour,
      mapped_quoted_last_24h: v.mapped_quoted_last_24h,
      freshness: v.freshness,
      newest_data_at: v.newest_data_at,
      known_gaps: v.known_gaps,
    })),
    map_accuracy: {
      as_of: accuracy.as_of,
      overall: accuracy.overall,
      by_venue_pair: accuracy.by_venue_pair,
      note: "A null rate means fewer than 30 settled events for that slice; do not extrapolate.",
    },
  };
}

export function runCalculateArbEdge(input: {
  kalshi_yes_price: number;
  polymarket_yes_price: number;
  contracts?: number;
  kalshi_order_type?: KalshiOrderType;
  polymarket_fee_bps?: number;
  slippage_bps?: number;
}) {
  return calculateArbEdge({
    kalshiYesPrice: input.kalshi_yes_price,
    polymarketYesPrice: input.polymarket_yes_price,
    contracts: input.contracts,
    kalshiOrderType: input.kalshi_order_type,
    polymarketFeeBps: input.polymarket_fee_bps,
    slippageBps: input.slippage_bps,
  });
}

export async function runGetPlans(client: DissonanceClient) {
  const plans = await client.getPlans();
  return {
    plans: plans.map((p) => ({
      id: p.id,
      name: p.display_name,
      price_usd: p.price_usd,
      duration_days: p.duration_days,
      effective_daily_usd: Math.round((p.price_usd / p.duration_days) * 100) / 100,
      description: p.description,
    })),
    payment_methods: ["USDC", "USDT", "BTC Lightning"],
    billing_model: "Prepaid, no auto-renewal",
    pricing_url: PRICING_URL,
    free_telegram_feed: TELEGRAM_URL,
  };
}

export async function runGetProOpportunities(
  client: DissonanceClient,
  input: {
    min_edge?: number;
    min_liquidity?: number;
    hours_until_close?: number;
    platform?: string;
    strategy_type?: string;
    market_category?: string;
    limit?: number;
    cursor?: string;
  } = {}
) {
  return client.getProOpportunities(input);
}

export async function runGetProSignals(
  client: DissonanceClient,
  input: {
    kind?: "market_signals" | "bundles" | "spread_anomalies" | "ev_opportunities";
    min_edge?: number;
    min_z_score?: number;
    min_score?: number;
    platform?: string;
    status?: string;
    limit?: number;
    cursor?: string;
  } = {}
) {
  const kind = input.kind ?? "market_signals";
  const params: Record<string, string | number | boolean | undefined> = {
    limit: input.limit ?? 20,
    cursor: input.cursor,
  };
  if (kind === "bundles") {
    params.min_edge = input.min_edge;
    params.platform = input.platform;
  } else if (kind === "spread_anomalies") {
    params.min_z_score = input.min_z_score;
    params.status = input.status;
  } else if (kind === "ev_opportunities") {
    params.min_score = input.min_score;
    params.platform = input.platform;
  }
  return client.getProSignals(kind, params);
}
