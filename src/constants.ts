export const TRADING_ZONES_API = "https://api.tradingzones.app";
export const TRADING_ZONES_MCP = `${TRADING_ZONES_API}/mcp`;

export const BASE_MAINNET = "eip155:8453";
export const BASE_USDC = "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913";
export const TRADING_ZONES_PAYEE = "0x449352D4B7A7928dBE64eec73B2427B7b3C98e81";
export const PRICE_ATOMIC = 100_000n;
export const DEFAULT_DAILY_CAP_ATOMIC = 300_000n;

// A previous authorization at the old price cannot authorize a higher charge.
export function checkPurchaseLimits(dailyCapAtomic: bigint, maxPaymentAtomic?: bigint): void {
  const approved = maxPaymentAtomic ?? BigInt(process.env.TZ_MAX_PAYMENT_ATOMIC || "0");
  if (approved < PRICE_ATOMIC) {
    throw new RangeError(`One analysis costs 0.10 USDC. If approved, set TZ_MAX_PAYMENT_ATOMIC=${PRICE_ATOMIC} or pass maxPaymentAtomic.`);
  }
  if (dailyCapAtomic < PRICE_ATOMIC) {
    throw new RangeError(`dailyCapAtomic must be at least ${PRICE_ATOMIC}.`);
  }
}

export const PRODUCTS = ["BTC", "ETH", "ONDO", "TZ-SELECT"] as const;

export const MCP_TOOLS = {
  BTC: "get_btc_4h_setup",
  ETH: "get_eth_4h_setup",
  ONDO: "get_ondo_4h_setup",
  "TZ-SELECT": "get_tz_select_4h_setup",
} as const;

