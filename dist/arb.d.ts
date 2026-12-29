export type KalshiOrderType = "taker" | "maker";
export interface ArbEdgeInput {
    kalshiYesPrice: number;
    polymarketYesPrice: number;
    contracts?: number;
    kalshiOrderType?: KalshiOrderType;
    polymarketFeeBps?: number;
    slippageBps?: number;
}
export interface ArbDirectionBreakdown {
    direction: "buy_kalshi_yes_and_polymarket_no" | "buy_polymarket_yes_and_kalshi_no";
    kalshiLeg: {
        side: "YES" | "NO";
        price: number;
        feePerContract: number;
        totalFeeUsd: number;
    };
    polymarketLeg: {
        side: "YES" | "NO";
        price: number;
        feePerContract: number;
        totalFeeUsd: number;
    };
    grossCostPerContract: number;
    grossSpreadCents: number;
    totalFeesPerContract: number;
    slippagePerContract: number;
    allInCostPerContract: number;
    netProfitPerContract: number;
    netEdgePct: number;
    roiPct: number;
    breakevenGrossSpreadCents: number;
    contracts: number;
    totalOutlayUsd: number;
    guaranteedPayoutUsd: number;
    totalNetProfitUsd: number;
    profitable: boolean;
}
export interface ArbEdgeResult {
    inputs: {
        kalshiYesPrice: number;
        polymarketYesPrice: number;
        contracts: number;
        kalshiOrderType: KalshiOrderType;
        polymarketFeeBps: number;
        slippageBps: number;
    };
    priceGapCents: number;
    bestDirection: ArbDirectionBreakdown;
    alternateDirection: ArbDirectionBreakdown;
    feeModel: {
        kalshi: string;
        polymarket: string;
        slippage: string;
    };
}
/**
 * Standard Kalshi fee schedule:
 *   taker = ceil(0.07 * contracts * P * (1 - P) * 100) / 100
 *   maker = ceil(0.0175 * contracts * P * (1 - P) * 100) / 100
 */
export declare function computeKalshiTotalFeeUsd(price: number, contracts: number, orderType: KalshiOrderType): number;
export declare function calculateArbEdge(input: ArbEdgeInput): ArbEdgeResult;
