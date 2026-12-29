export declare const DEFAULT_BASE_URL = "https://dissonance.fi";
export declare const PRICING_URL = "https://dissonance.fi/pricing";
export declare const TELEGRAM_URL = "https://t.me/dissonance_fi";
export interface ClientConfig {
    baseUrl?: string;
    apiKey?: string;
    timeoutMs?: number;
}
export declare class DissonanceApiError extends Error {
    readonly status: number;
    readonly code?: string;
    readonly requestId?: string;
    constructor(message: string, status: number, code?: string, requestId?: string);
}
export declare class MissingApiKeyError extends Error {
    constructor(toolName: string);
}
export interface MarketPairSummary {
    slug: string;
    title: string;
    kalshiPrice: number;
    polymarketPrice: number;
    gapPct: number;
    kalshiVolume: number;
    polymarketVolume: number;
    updatedAt: string;
}
export interface MarketPairDetail extends MarketPairSummary {
    resolutionRules?: {
        kalshi?: string;
        polymarket?: string;
    };
}
export interface PublicMarketPairsResponse {
    updatedAt: string;
    pairs: MarketPairSummary[];
}
export interface PublicSignalsLatestResponse {
    as_of: string;
    delay_minutes: number;
    min_edge: number;
    items: Array<Record<string, unknown>>;
    last_qualifying?: {
        net_edge: number;
        published_at: string;
    } | null;
    last_qualifying_status?: string;
}
export interface PublicHealthResponse {
    status: string;
    database: string;
    markets_count: number;
    embeddings_count: number;
    matches_count: number;
    timestamp: string;
    feed_status?: string;
    feed_newest_observed_at?: string | null;
    feed_age_seconds?: number | null;
    opportunity_job_status?: string;
    opportunity_job_last_success_at?: string | null;
    opportunity_job_age_seconds?: number | null;
    degraded_reasons?: string[];
}
export interface PublicStatsResponse {
    total_markets: number;
    active_markets: number;
    total_embeddings: number;
    total_matches: number;
    platform_counts: Record<string, number>;
    polymarket_markets: number;
    kalshi_markets: number;
}
export interface MapCoverageVenue {
    platform: string;
    active_markets: number;
    mapped_markets: number;
    mapped_quoted_last_hour: number;
    mapped_quoted_last_24h: number;
    newest_data_at: string | null;
    oldest_data_at: string | null;
    last_collected_at: string | null;
    freshness: string;
    known_gaps: string[];
}
export interface MapCoverageResponse {
    as_of: string;
    mapped_source: string;
    venues: MapCoverageVenue[];
}
export interface MapAccuracyResponse {
    as_of: string;
    overall: Record<string, unknown>;
    by_venue_pair: Array<Record<string, unknown>>;
    by_relation: Array<Record<string, unknown>>;
    later_revoked?: Record<string, unknown>;
    definitions?: Record<string, string>;
}
export interface SubscriptionPlan {
    id: string;
    display_name: string;
    description: string;
    price_usd: number;
    duration_days: number;
}
export declare class DissonanceClient {
    readonly baseUrl: string;
    readonly apiKey?: string;
    readonly timeoutMs: number;
    constructor(config?: ClientConfig);
    hasApiKey(): boolean;
    get<T>(path: string, query?: Record<string, string | number | boolean | undefined>, options?: {
        requireAuth?: boolean;
        toolName?: string;
    }): Promise<T>;
    getMarketPairs(): Promise<PublicMarketPairsResponse>;
    getMarketPairBySlug(slug: string): Promise<MarketPairDetail>;
    getLatestSignals(limit?: number): Promise<PublicSignalsLatestResponse>;
    getHealth(): Promise<PublicHealthResponse>;
    getStats(): Promise<PublicStatsResponse>;
    getMapCoverage(): Promise<MapCoverageResponse>;
    getMapAccuracy(): Promise<MapAccuracyResponse>;
    getPlans(): Promise<SubscriptionPlan[]>;
    getProOpportunities(params: {
        min_edge?: number;
        min_liquidity?: number;
        hours_until_close?: number;
        platform?: string;
        strategy_type?: string;
        market_category?: string;
        limit?: number;
        cursor?: string;
    }): Promise<unknown>;
    getProSignals(kind: "market_signals" | "bundles" | "spread_anomalies" | "ev_opportunities", params: Record<string, string | number | boolean | undefined>): Promise<unknown>;
}
