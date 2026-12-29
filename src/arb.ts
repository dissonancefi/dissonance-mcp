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
  kalshiLeg: { side: "YES" | "NO"; price: number; feePerContract: number; totalFeeUsd: number };
  polymarketLeg: { side: "YES" | "NO"; price: number; feePerContract: number; totalFeeUsd: number };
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

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Standard Kalshi fee schedule:
 *   taker = ceil(0.07 * contracts * P * (1 - P) * 100) / 100
 *   maker = ceil(0.0175 * contracts * P * (1 - P) * 100) / 100
 */
export function computeKalshiTotalFeeUsd(
  price: number,
  contracts: number,
  orderType: KalshiOrderType
): number {
  const rate = orderType === "maker" ? 0.0175 : 0.07;
  const rawUsd = rate * contracts * price * (1 - price);
  return Math.ceil(rawUsd * 100 - 1e-12) / 100;
}

function evaluateDirection(
  direction: ArbDirectionBreakdown["direction"],
  kalshiSide: "YES" | "NO",
  kalshiPrice: number,
  pmSide: "YES" | "NO",
  pmPrice: number,
  contracts: number,
  kalshiOrderType: KalshiOrderType,
  polymarketFeeBps: number,
  slippageBps: number
): ArbDirectionBreakdown {
  const grossCostPerContract = kalshiPrice + pmPrice;
  const grossSpreadPerContract = 1 - grossCostPerContract;

  const kalshiTotalFeeUsd = computeKalshiTotalFeeUsd(kalshiPrice, contracts, kalshiOrderType);
  const kalshiFeePerContract = kalshiTotalFeeUsd / contracts;

  const pmFeePerContract = pmPrice * (polymarketFeeBps / 10_000);
  const pmTotalFeeUsd = pmFeePerContract * contracts;

  const slippagePerContract = (kalshiPrice + pmPrice) * (slippageBps / 10_000);
  const totalFeesPerContract = kalshiFeePerContract + pmFeePerContract;

  const allInCostPerContract = grossCostPerContract + totalFeesPerContract + slippagePerContract;
  const netProfitPerContract = 1 - allInCostPerContract;
  const netEdgePct = allInCostPerContract > 0 ? (netProfitPerContract / allInCostPerContract) * 100 : 0;
  const breakevenGrossSpreadCents = (totalFeesPerContract + slippagePerContract) * 100;

  const totalOutlayUsd = allInCostPerContract * contracts;
  const guaranteedPayoutUsd = contracts;
  const totalNetProfitUsd = guaranteedPayoutUsd - totalOutlayUsd;

  return {
    direction,
    kalshiLeg: {
      side: kalshiSide,
      price: round4(kalshiPrice),
      feePerContract: round4(kalshiFeePerContract),
      totalFeeUsd: round2(kalshiTotalFeeUsd),
    },
    polymarketLeg: {
      side: pmSide,
      price: round4(pmPrice),
      feePerContract: round4(pmFeePerContract),
      totalFeeUsd: round2(pmTotalFeeUsd),
    },
    grossCostPerContract: round4(grossCostPerContract),
    grossSpreadCents: round2(grossSpreadPerContract * 100),
    totalFeesPerContract: round4(totalFeesPerContract),
    slippagePerContract: round4(slippagePerContract),
    allInCostPerContract: round4(allInCostPerContract),
    netProfitPerContract: round4(netProfitPerContract),
    netEdgePct: round2(netEdgePct),
    roiPct: round2(netEdgePct),
    breakevenGrossSpreadCents: round2(breakevenGrossSpreadCents),
    contracts,
    totalOutlayUsd: round2(totalOutlayUsd),
    guaranteedPayoutUsd: round2(guaranteedPayoutUsd),
    totalNetProfitUsd: round2(totalNetProfitUsd),
    profitable: totalNetProfitUsd > 0,
  };
}

export function calculateArbEdge(input: ArbEdgeInput): ArbEdgeResult {
  const {
    kalshiYesPrice,
    polymarketYesPrice,
    contracts = 100,
    kalshiOrderType = "taker",
    polymarketFeeBps = 0,
    slippageBps = 0,
  } = input;

  if (!(kalshiYesPrice > 0 && kalshiYesPrice < 1)) {
    throw new Error("kalshiYesPrice must be between 0 and 1 (exclusive), e.g. 0.47 for 47 cents");
  }
  if (!(polymarketYesPrice > 0 && polymarketYesPrice < 1)) {
    throw new Error("polymarketYesPrice must be between 0 and 1 (exclusive), e.g. 0.54 for 54 cents");
  }
  if (!Number.isInteger(contracts) || contracts <= 0) {
    throw new Error("contracts must be a positive integer");
  }
  if (polymarketFeeBps < 0 || polymarketFeeBps > 1000) {
    throw new Error("polymarketFeeBps must be between 0 and 1000");
  }
  if (slippageBps < 0 || slippageBps > 1000) {
    throw new Error("slippageBps must be between 0 and 1000");
  }

  const dirA = evaluateDirection(
    "buy_kalshi_yes_and_polymarket_no",
    "YES",
    kalshiYesPrice,
    "NO",
    1 - polymarketYesPrice,
    contracts,
    kalshiOrderType,
    polymarketFeeBps,
    slippageBps
  );

  const dirB = evaluateDirection(
    "buy_polymarket_yes_and_kalshi_no",
    "NO",
    1 - kalshiYesPrice,
    "YES",
    polymarketYesPrice,
    contracts,
    kalshiOrderType,
    polymarketFeeBps,
    slippageBps
  );

  const [bestDirection, alternateDirection] =
    dirA.netProfitPerContract >= dirB.netProfitPerContract ? [dirA, dirB] : [dirB, dirA];

  return {
    inputs: {
      kalshiYesPrice: round4(kalshiYesPrice),
      polymarketYesPrice: round4(polymarketYesPrice),
      contracts,
      kalshiOrderType,
      polymarketFeeBps,
      slippageBps,
    },
    priceGapCents: round2(Math.abs(kalshiYesPrice - polymarketYesPrice) * 100),
    bestDirection,
    alternateDirection,
    feeModel: {
      kalshi:
        kalshiOrderType === "maker"
          ? "ceil(0.0175 * contracts * P * (1 - P) * 100) / 100"
          : "ceil(0.07 * contracts * P * (1 - P) * 100) / 100",
      polymarket: `${polymarketFeeBps} bps on notional`,
      slippage: `${slippageBps} bps per leg on notional`,
    },
  };
}
