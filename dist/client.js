export const DEFAULT_BASE_URL = "https://dissonance.fi";
export const PRICING_URL = "https://dissonance.fi/pricing";
export const TELEGRAM_URL = "https://t.me/dissonance_fi";
export class DissonanceApiError extends Error {
    status;
    code;
    requestId;
    constructor(message, status, code, requestId) {
        super(message);
        this.name = "DissonanceApiError";
        this.status = status;
        this.code = code;
        this.requestId = requestId;
    }
}
export class MissingApiKeyError extends Error {
    constructor(toolName) {
        super(`${toolName} requires a Dissonance Pro API key. Set the DISSONANCE_API_KEY environment variable (token format: dfi_...). ` +
            `Get a Pro key starting at $2.10/week ($9/30d) at ${PRICING_URL}`);
        this.name = "MissingApiKeyError";
    }
}
export class DissonanceClient {
    baseUrl;
    apiKey;
    timeoutMs;
    constructor(config = {}) {
        this.baseUrl = (config.baseUrl ?? process.env.DISSONANCE_API_URL ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
        this.apiKey = config.apiKey ?? process.env.DISSONANCE_API_KEY;
        this.timeoutMs = config.timeoutMs ?? 15_000;
    }
    hasApiKey() {
        return Boolean(this.apiKey && this.apiKey.trim().length > 0);
    }
    async get(path, query, options = {}) {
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
        const headers = {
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
            let parsed = null;
            try {
                parsed = text ? JSON.parse(text) : null;
            }
            catch {
                // non-JSON response
            }
            if (!res.ok) {
                const errObj = parsed?.error;
                const msg = errObj?.message ??
                    (typeof parsed?.detail === "string" ? parsed.detail : null) ??
                    `HTTP ${res.status} from ${path}`;
                throw new DissonanceApiError(msg, res.status, errObj?.code, errObj?.request_id);
            }
            return parsed;
        }
        catch (err) {
            if (err instanceof DissonanceApiError || err instanceof MissingApiKeyError) {
                throw err;
            }
            if (err?.name === "AbortError") {
                throw new DissonanceApiError(`Request to ${path} timed out after ${this.timeoutMs}ms`, 504, "TIMEOUT");
            }
            throw new DissonanceApiError(`Network error calling ${path}: ${String(err)}`, 0, "NETWORK_ERROR");
        }
        finally {
            clearTimeout(timer);
        }
    }
    getMarketPairs() {
        return this.get("/api/v1/public/markets/pairs");
    }
    getMarketPairBySlug(slug) {
        return this.get(`/api/v1/public/markets/pairs/${encodeURIComponent(slug)}`);
    }
    getLatestSignals(limit = 3) {
        return this.get("/api/v1/public/signals/latest", { limit });
    }
    getHealth() {
        return this.get("/api/v1/public/health");
    }
    getStats() {
        return this.get("/api/v1/public/stats");
    }
    getMapCoverage() {
        return this.get("/api/v1/map/coverage");
    }
    getMapAccuracy() {
        return this.get("/api/v1/map/accuracy");
    }
    getPlans() {
        return this.get("/api/v1/subscriptions/plans");
    }
    getProOpportunities(params) {
        return this.get("/api/v1/opportunities", params, {
            requireAuth: true,
            toolName: "get_pro_opportunities",
        });
    }
    getProSignals(kind, params) {
        const endpointMap = {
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
