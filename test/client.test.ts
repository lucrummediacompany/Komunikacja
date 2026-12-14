import assert from "node:assert/strict";
import test from "node:test";
import { TradingZonesClient, TradingZonesError, assertProduct } from "../src/client.js";
import { checkPurchaseLimits, DEFAULT_DAILY_CAP_ATOMIC, PRICE_ATOMIC } from "../src/constants.js";
import type { Product } from "../src/types.js";

const fixture = {
  schema_version: "1.2",
  package_id: "pkg-1",
  symbol: "BTC",
  decision: "LONG",
  valid_until: new Date(Date.now() + 600_000).toISOString(),
  action: "TRADE",
  tradable: true,
  levels: { stop_loss: 90, take_profit: 110 },
  indicators: {},
  entry: {},
};

test("retired XRP is rejected before the payment-enabled fetch runs", async () => {
  let requests = 0;
  const client = new TradingZonesClient({ fetch: async () => {
    requests++;
    throw new Error("must not authorize or send a payment");
  }});
  await assert.rejects(client.getSetup("XRP" as Product), /retired/);
  assert.equal(requests, 0);
  assert.throws(() => assertProduct("xrp"), /retired/);
});

test("only active markets and TZ SELECT are offered", () => {
  const client = new TradingZonesClient();
  for (const product of ["BTC", "ETH", "ONDO", "TZ-SELECT"] as const) {
    assert.equal(client.endpoint(product), `https://api.tradingzones.app/v1/signals/${product}/4h`);
  }
});

test("builds the canonical product URL and returns JSON", async () => {
  let requested = "";
  const client = new TradingZonesClient({
    fetch: async (input) => {
      requested = String(input);
      return new Response(JSON.stringify(fixture), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    },
  });

  const result = await client.getSetup("BTC");
  assert.equal(requested, "https://api.tradingzones.app/v1/signals/BTC/4h");
  assert.equal(result.package_id, "pkg-1");
});

test("accepts current and previous schemas after payment", async () => {
  for (const schema_version of ["1.3", "1.4"]) {
    const setup = { ...fixture, schema_version, setup_strength_score: 64.28 };
    const client = new TradingZonesClient({
      fetch: async () => new Response(JSON.stringify(setup), {status: 200}),
    });
    assert.equal((await client.getSetup("BTC")).schema_version, schema_version);
  }
});

test("accepts a paid completed selector NO_TRADE with null execution fields", async () => {
  const client = new TradingZonesClient({fetch: async () => new Response(JSON.stringify({
    ...fixture, symbol: "TZ-SELECT", decision: "NEUTRAL", direction: "NEUTRAL",
    action: "NO_TRADE", tradable: false, levels: null, indicators: null, entry: null,
  }), {status: 200})});
  const result = await client.getSetup("TZ-SELECT");
  assert.equal(result.action, "NO_TRADE");
  assert.equal(result.levels, null);
});

test("rejects expired and inconsistent responses after HTTP 200", async () => {
  for (const invalid of [
    {...fixture, valid_until: "2000-01-01T00:00:00Z"},
    {...fixture, valid_until: "invalid"},
    {...fixture, action: "NO_TRADE", tradable: true},
    {...fixture, levels: null},
    {...fixture, levels: {stop_loss: null, take_profit: 110}},
    {...fixture, schema_version: "1.1"},
  ]) {
    const client = new TradingZonesClient({fetch: async () => new Response(JSON.stringify(invalid), {status: 200})});
    await assert.rejects(() => client.getSetup("BTC"), TypeError);
  }
});

test("explains that a plain fetch cannot satisfy HTTP 402", async () => {
  const client = new TradingZonesClient({
    fetch: async () => new Response(JSON.stringify({ error: "payment_required" }), { status: 402 }),
  });

  await assert.rejects(
    () => client.getSetup("ETH"),
    (error: unknown) => error instanceof TradingZonesError
      && error.status === 402
      && error.message.includes("x402-enabled"),
  );
});



test("the new analysis price requires buyer authorization within the daily cap", () => {
  assert.equal(PRICE_ATOMIC, 100_000n);
  assert.equal(DEFAULT_DAILY_CAP_ATOMIC, 300_000n);
  assert.throws(() => checkPurchaseLimits(300_000n, 30_000n), /TZ_MAX_PAYMENT_ATOMIC/);
  assert.throws(() => checkPurchaseLimits(99_999n, 100_000n), /dailyCapAtomic/);
  assert.doesNotThrow(() => checkPurchaseLimits(100_000n, 100_000n));
  const previous = process.env.TZ_MAX_PAYMENT_ATOMIC;
  try {
    delete process.env.TZ_MAX_PAYMENT_ATOMIC;
    assert.throws(() => checkPurchaseLimits(300_000n), /TZ_MAX_PAYMENT_ATOMIC/);
    process.env.TZ_MAX_PAYMENT_ATOMIC = "100000";
    assert.doesNotThrow(() => checkPurchaseLimits(300_000n));
  } finally {
    if (previous === undefined) delete process.env.TZ_MAX_PAYMENT_ATOMIC;
    else process.env.TZ_MAX_PAYMENT_ATOMIC = previous;
  }
});
