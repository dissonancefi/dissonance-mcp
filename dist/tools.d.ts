import { DissonanceClient, MarketPairSummary } from "./client.js";
import { KalshiOrderType } from "./arb.js";
export interface GetMarketPairsInput {
    slug?: string;
    query?: string;
    min_gap_pct?: number;
    exclude_dead?: boolean;
    sort_by?: "gap" | "volume" | "updated";
    limit?: number;
}
export declare function isDeadPair(p: Pick<MarketPairSummary, "kalshiPrice" | "polymarketPrice">): boolean;
export declare function runGetMarketPairs(client: DissonanceClient, input?: GetMarketPairsInput): Promise<{
    slug: string;
    title: string;
    kalshi_cents: number;
    polymarket_cents: number;
    kalshi_price: number;
    polymarket_price: number;
    gap_pct: number;
    kalshi_volume_usd: number;
    polymarket_volume_usd: number;
    updated_at: string;
    url: string;
    resolution_rules: {
        kalshi?: string;
        polymarket?: string;
    } | null;
    total_pairs_fetched?: undefined;
    matched_pairs?: undefined;
    returned?: undefined;
    filters?: undefined;
    pairs?: undefined;
} | {
    slug?: undefined;
    title?: undefined;
    kalshi_cents?: undefined;
    polymarket_cents?: undefined;
    kalshi_price?: undefined;
    polymarket_price?: undefined;
    gap_pct?: undefined;
    kalshi_volume_usd?: undefined;
    polymarket_volume_usd?: undefined;
    url?: undefined;
    resolution_rules?: undefined;
    updated_at: string;
    total_pairs_fetched: number;
    matched_pairs: number;
    returned: number;
    filters: {
        exclude_dead: boolean;
        min_gap_pct: number;
        query: string | null;
        sort_by: "gap" | "updated" | "volume";
    };
    pairs: {
        slug: string;
        title: string;
        kalshi_cents: number;
        polymarket_cents: number;
        gap_pct: number;
        kalshi_volume_usd: number;
        polymarket_volume_usd: number;
        updated_at: string;
        url: string;
    }[];
}>;
export declare function runGetLiveSignals(client: DissonanceClient, input?: {
    limit?: number;
}): Promise<{
    as_of: string;
    delay_minutes: number;
    min_edge: number;
    active_count: number;
    items: Record<string, unknown>[];
    last_qualifying: {
        net_edge: number;
        published_at: string;
    } | null;
    last_qualifying_status: string | null;
    note: string | undefined;
}>;
export declare function runGetVenueCoverage(client: DissonanceClient, input?: {
    platform?: string;
}): Promise<{
    as_of: string;
    health: {
        status: string;
        database: string;
        feed_status: string | null;
        opportunity_job_status: string | null;
        opportunity_job_age_seconds: number | null;
        degraded_reasons: string[];
    };
    totals: {
        total_markets_indexed: number;
        active_markets: number;
        total_embeddings: number;
        total_matches: number;
        venues_count: number;
    };
    venues: {
        platform: string;
        active_markets: number;
        mapped_markets: number;
        mapped_quoted_last_hour: number;
        mapped_quoted_last_24h: number;
        freshness: string;
        newest_data_at: string | null;
        known_gaps: string[];
    }[];
    map_accuracy: {
        as_of: string;
        overall: Record<string, unknown>;
        by_venue_pair: Record<string, unknown>[];
        note: string;
    };
}>;
export declare function runCalculateArbEdge(input: {
    kalshi_yes_price: number;
    polymarket_yes_price: number;
    contracts?: number;
    kalshi_order_type?: KalshiOrderType;
    polymarket_fee_bps?: number;
    slippage_bps?: number;
}): import("./arb.js").ArbEdgeResult;
export declare function runGetPlans(client: DissonanceClient): Promise<{
    plans: {
        id: string;
        name: string;
        price_usd: number;
        duration_days: number;
        effective_daily_usd: number;
        description: string;
    }[];
    payment_methods: string[];
    billing_model: string;
    pricing_url: string;
    free_telegram_feed: string;
}>;
export declare function runGetProOpportunities(client: DissonanceClient, input?: {
    min_edge?: number;
    min_liquidity?: number;
    hours_until_close?: number;
    platform?: string;
    strategy_type?: string;
    market_category?: string;
    limit?: number;
    cursor?: string;
}): Promise<unknown>;
export declare function runGetProSignals(client: DissonanceClient, input?: {
    kind?: "market_signals" | "bundles" | "spread_anomalies" | "ev_opportunities";
    min_edge?: number;
    min_z_score?: number;
    min_score?: number;
    platform?: string;
    status?: string;
    limit?: number;
    cursor?: string;
}): Promise<unknown>;
