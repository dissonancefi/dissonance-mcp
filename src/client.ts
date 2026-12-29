export const DEFAULT_BASE_URL = "https://dissonance.fi";
export const PRICING_URL = "https://dissonance.fi/pricing";
export const TELEGRAM_URL = "https://t.me/dissonance_fi";

export interface ClientConfig {
  baseUrl?: string;
  apiKey?: string;
  timeoutMs?: number;
}

export class DissonanceApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly requestId?: string;

  constructor(message: string, status: number, code?: string, requestId?: string) {
    super(message);
    this.name = "DissonanceApiError";
    this.status = status;
    this.code = code;
    this.requestId = requestId;
  }
}

export class MissingApiKeyError extends Error {
  constructor(toolName: string) {
    super(
      `${toolName} requires a Dissonance Pro API key. Set the DISSONANCE_API_KEY environment variable (token format: dfi_...). ` +
        `Get a Pro key starting at $2.10/week ($9/30d) at ${PRICING_URL}`
    );
    this.name = "MissingApiKeyError";
  }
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

export class DissonanceClient {
  readonly baseUrl: string;
  readonly apiKey?: string;
  readonly timeoutMs: number;

  constructor(config: ClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? process.env.DISSONANCE_API_URL ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.apiKey = config.apiKey ?? process.env.DISSONANCE_API_KEY;
    this.timeoutMs = config.timeoutMs ?? 15_000;
  }

  hasApiKey(): boolean {
    return Boolean(this.apiKey && this.apiKey.trim().length > 0);
  }

  async get<T>(
    path: string,
    query?: Record<string, string | number | boolean | undefined>,
    options: { requireAuth?: boolean; toolName?: string } = {}
  ): Promise<T> {
    if (options.requireAuth && !this.hasApiKey()) {
      throw new MissingApiKeyError(options.toolName ?? path);
    }

    const url = new URL(path, this.baseUrl + "/");
    if (query) {
      for (const [k, v] of Object.entries(query)) {
        if (v !== undefined && v !== "") {
          url.searchParams.set(k, String(v));
        }
      }
    }

    const headers: Record<string, string> = {
      Accept: "application/json",
      "User-Agent": "dissonance-mcp/0.1.0",
    };
    if (options.requireAuth && this.apiKey) {
      headers["X-API-Token"] = this.apiKey.trim();
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const res = await fetch(url.toString(), {
        method: "GET",
        headers,
        signal: controller.signal,
      });

      const text = await res.text();
      let parsed: any = null;
      try {
        parsed = text ? JSON.parse(text) : null;
      } catch {
        // non-JSON response
      }

      if (!res.ok) {
        const errObj = parsed?.error;
        const msg =
          errObj?.message ??
          (typeof parsed?.detail === "string" ? parsed.detail : null) ??
          `HTTP ${res.status} from ${path}`;
        throw new DissonanceApiError(msg, res.status, errObj?.code, errObj?.request_id);
      }

      return parsed as T;
    } catch (err) {
      if (err instanceof DissonanceApiError || err instanceof MissingApiKeyError) {
        throw err;
      }
      if ((err as Error)?.name === "AbortError") {
        throw new DissonanceApiError(`Request to ${path} timed out after ${this.timeoutMs}ms`, 504, "TIMEOUT");
      }
      throw new DissonanceApiError(`Network error calling ${path}: ${String(err)}`, 0, "NETWORK_ERROR");
    } finally {
      clearTimeout(timer);
    }
  }

  getMarketPairs(): Promise<PublicMarketPairsResponse> {
    return this.get<PublicMarketPairsResponse>("/api/v1/public/markets/pairs");
  }

  getMarketPairBySlug(slug: string): Promise<MarketPairDetail> {
    return this.get<MarketPairDetail>(`/api/v1/public/markets/pairs/${encodeURIComponent(slug)}`);
  }

  getLatestSignals(limit = 3): Promise<PublicSignalsLatestResponse> {
    return this.get<PublicSignalsLatestResponse>("/api/v1/public/signals/latest", { limit });
  }

  getHealth(): Promise<PublicHealthResponse> {
    return this.get<PublicHealthResponse>("/api/v1/public/health");
  }

  getStats(): Promise<PublicStatsResponse> {
    return this.get<PublicStatsResponse>("/api/v1/public/stats");
  }

  getMapCoverage(): Promise<MapCoverageResponse> {
    return this.get<MapCoverageResponse>("/api/v1/map/coverage");
  }

  getMapAccuracy(): Promise<MapAccuracyResponse> {
    return this.get<MapAccuracyResponse>("/api/v1/map/accuracy");
  }

  getPlans(): Promise<SubscriptionPlan[]> {
    return this.get<SubscriptionPlan[]>("/api/v1/subscriptions/plans");
  }

  getProOpportunities(params: {
    min_edge?: number;
    min_liquidity?: number;
    hours_until_close?: number;
    platform?: string;
    strategy_type?: string;
    market_category?: string;
    limit?: number;
    cursor?: string;
  }): Promise<unknown> {
    return this.get("/api/v1/opportunities", params, {
      requireAuth: true,
      toolName: "get_pro_opportunities",
    });
  }

  getProSignals(
    kind: "market_signals" | "bundles" | "spread_anomalies" | "ev_opportunities",
    params: Record<string, string | number | boolean | undefined>
  ): Promise<unknown> {
    const endpointMap: Record<typeof kind, string> = {
      market_signals: "/api/v1/market-signals",
      bundles: "/api/v1/bundles",
      spread_anomalies: "/api/v1/spread-anomalies",
      ev_opportunities: "/api/v1/ev-opportunities",
    };
    return this.get(endpointMap[kind], params, {
      requireAuth: true,
      toolName: "get_pro_signals",
    });
  }
}
