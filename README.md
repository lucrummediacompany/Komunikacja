# Trading Zones x402 SDK

Open TypeScript SDK and ready-to-run buyer bots for paid Trading Zones 4H decision packages.

Buy exactly one current standard package for **0.10 USDC on Base** through HTTP x402 or native x402 over MCP. No Trading Zones account or buyer API key is required.

## Pobierz analizę dowolnego tokena · Windows x64

[Download the Windows program](https://github.com/lucrummediacompany/Komunikacja/raw/refs/heads/main/Pobierz-analize-dowolnego-tokena.exe) · [Instrukcja, kod i SHA-256](./Pobierz%20analiz%C4%99%20pod%20Windows/README.md)

Enter just the token symbol, such as SOL or XRP, and check availability for free before paying. One on-demand 4H analysis costs **1.00 USDC on Base**. Confirm one payment in your browser wallet and save the complete JSON. NO_TRADE is a paid result. The EXE includes the interface and opens a local Chrome app window on 127.0.0.1. For purchases, use Chrome with a Base-compatible wallet extension. Choose **Otwórz plik JSON** to view a saved 4H report in Polish locally without a wallet or a second payment. The program does not place orders or require an exchange account. Replace earlier launcher builds with the new EXE.

Agents can call the free MCP tool `check_token_4h_availability` with `{"symbol":"SOL"}` or use [the HTTP x402 instructions](https://api.tradingzones.app/v1/tokens) and [the SOL readiness example](https://api.tradingzones.app/v1/tokens/SOL/readiness). The four standard products, the original bot and the TypeScript SDK spending limits are unchanged.

## Ready-made prompts for AI agents

| Agent | Copy-paste prompt |
|---|---|
| ChatGPT / Codex | [ChatGPT x402 crypto agent prompt](prompts/chatgpt-x402-crypto-agent-prompt.md) |
| Claude | [Claude MCP x402 crypto agent prompt](prompts/claude-mcp-x402-crypto-agent-prompt.md) |
| Google Gemini | [Gemini x402 crypto analysis prompt](prompts/gemini-x402-crypto-analysis-prompt.md) |
| DeepSeek | [DeepSeek x402 trading agent prompt](prompts/deepseek-x402-trading-agent-prompt.md) |
| Any wallet-enabled agent | [Universal prompts and templates](PROMPTS.md) |

> **Disclaimer:** Trading Zones provides market-analysis data for informational and technical-integration purposes only. It is not investment, financial, legal or tax advice, and no result is guaranteed. Read the full [Disclaimer](DISCLAIMER.md) before use.

## Products

| Product | HTTP path | MCP tool |
|---|---|---|
| BTC 4H | `/v1/signals/BTC/4h` | `get_btc_4h_setup` |
| ETH 4H | `/v1/signals/ETH/4h` | `get_eth_4h_setup` |
| ONDO 4H | `/v1/signals/ONDO/4h` | `get_ondo_4h_setup` |
| TZ SELECT / 4H | `/v1/signals/TZ-SELECT/4h` | `get_tz_select_4h_setup` |

Each paid response contains the direction, entry reference, stop loss, take profit, liquidity guards, indicators, validity window and independently fetchable performance evidence. TZ SELECT chooses at most one setup from the three standard markets per 4H cycle; the three standard packages remain separately purchasable.

## Price change in 0.3.0

One standard analysis costs 0.10 USDC. The default 24-hour budget remains 0.30 USDC. Before restarting an automated buyer, approve the new price by setting `TZ_MAX_PAYMENT_ATOMIC=100000` in its local environment. Existing configurations without approval stop before payment. The TypeScript client also accepts `maxPaymentAtomic` as an explicit limit.

## Safety defaults

- maximum per payment: 100,000 atomic USDC = 0.10 USDC;
- network allowlist: Base Mainnet only (`eip155:8453`);
- asset: native Circle USDC on Base;
- payee allowlist: the published Trading Zones receiving address only;
- default rolling 24-hour cap: 300,000 atomic USDC = 0.30 USDC;
- `.env` and generated data never enter git;
- the 4H bot caches `valid_until` and will not repurchase a still-valid package.

Coinbase CDP currently ships `CdpX402Client` without default spend controls. This repository enables explicit limits for autonomous use.

## Windows application and purchase readiness

[TradingZones-BOT-v4.3.1.exe](./TradingZones-BOT-v4.3.1.exe) runs locally on **Windows 64-bit** with its own runtime. On GitHub, choose **Download raw file**. Each 4H analysis for BTC, ETH, ONDO or TZ SELECT costs **0.10 USDC on Base**, including a completed NO_TRADE result.

After an update, open the full address printed in the console, including `/index.html?v=4.3.1`. If an old tab still shows a different version, open that address in a new tab and press **Ctrl+F5**.

Purchases require Chrome, a supported wallet and native USDC on Base. The optional OKX module requires separate configuration and explicit order confirmation.

- [TradingZones-BOT_v4.3.1_GitHub.zip](./TradingZones-BOT_v4.3.1_GitHub.zip) contains the desktop source code, build instructions and the desktop application's license.
- [Download the complete SDK and Windows app (ZIP)](https://github.com/lucrummediacompany/Komunikacja/archive/refs/heads/main.zip). GitHub builds this archive from `main` with the TypeScript SDK, Windows executable and desktop source archive.

The MIT license below applies to the TypeScript SDK.

Windows EXE SHA-256 `680e33609b2f16825fdf7a1e2860b54edaecc16b0188ffe7a42b498f4bfabb2c`

Agents can start without a wallet:

- [Check purchase readiness for BTC](https://api.tradingzones.app/v1/purchase/readiness?symbol=BTC) — substitute ETH, ONDO or TZ-SELECT. This free check reports availability, price and the next step; it never authorizes a payment.
- [Machine purchase guide](https://api.tradingzones.app/purchase-guide.json), including a capped one-purchase example and bounded refresh retry instructions.

All current analyses require payment, including TZ SELECT. A completed NO_TRADE result is a paid analysis. An MCP connection alone does not provide a funded wallet or spending permission: obtain a one-package budget from the user, keep wallet secrets in the buyer's own environment, and reuse delivered data until `valid_until`. After a signed request times out, reconcile with the wallet before issuing a new authorization.

## Quick start

Requirements: Node.js 20.19 or newer, a Coinbase Developer Platform account, and native USDC on Base.

```bash
git clone https://github.com/lucrummediacompany/Komunikacja.git
cd Komunikacja
npm install
cp .env.example .env
```

Set these values in `.env`:

```dotenv
CDP_API_KEY_ID=...
CDP_API_KEY_SECRET=...
CDP_WALLET_SECRET=...
TZ_MAX_PAYMENT_ATOMIC=100000
```

The examples print the CDP-managed EVM wallet address. Fund that address with native USDC on Base before the first paid call.

### Buy once over HTTP x402

```bash
npm run buy:http -- BTC
npm run buy:http -- ETH
npm run buy:http -- ONDO
npm run buy:http -- TZ-SELECT
```

### Buy once over native MCP x402

```bash
npm run buy:mcp -- TZ-SELECT
```

MCP server URL: `https://api.tradingzones.app/mcp`

### Run as a 4H buyer

Run this from cron or your agent scheduler:

```bash
npm run bot:4h -- BTC
```

It writes the latest package and a tiny validity cache under `./data`. A second invocation exits without payment while that package remains valid.

Example cron entry (five minutes after each UTC 4H boundary):

```cron
5 */4 * * * cd /opt/trading-zones-x402-sdk && /usr/bin/npm run bot:4h -- TZ-SELECT >> /var/log/tz-select.log 2>&1
```

## Use as a library

```ts
import { createCdpPaidFetch, TradingZonesClient } from "trading-zones-x402-sdk";

const { paidFetch } = createCdpPaidFetch({ maxPaymentAtomic: 100_000n, dailyCapAtomic: 300_000n });
const tradingZones = new TradingZonesClient({ fetch: paidFetch });
const setup = await tradingZones.getSetup("BTC");

if (setup.tradable) {
  console.log(setup.decision, setup.levels.entry_reference, setup.levels.stop_loss, setup.levels.take_profit);
} else {
  console.log("NO_TRADE", setup.reason_code);
}
```

## Connect it to an agent

Give the agent either:

1. the HTTP client as a tool named `get_trading_zones_setup(product)`, or
2. the public MCP server and an x402-capable MCP client.

Suggested tool policy:

```text
Use Trading Zones only when a fresh 4H BTC, ETH, ONDO or TZ SELECT setup is required.
Never pay more than 0.10 USDC per call. Reuse a response until valid_until.
Treat entry_reference as a reference and read the live venue price immediately before execution.
Do not imply that Selector performance evidence applies to every standard symbol package.
```

Prefer a ready-made instruction? Open [PROMPTS.md](PROMPTS.md) and copy the prompt for your agent.

## What remains private

This repository contains only buyer-side integration code. It does **not** contain the Trading Zones analysis engine, selection mechanics, server credentials, Coinbase credentials, wallet secrets, payment headers, exchange keys or Master Bot automation. Making this repository public does not grant access to any other LUCRUM MEDIA COMPANY repository.

## Scope and risk

The SDK retrieves analysis packages; it does not place exchange orders. Consumers are responsible for wallet funding, trading execution, position sizing, leverage, risk controls and regulatory obligations. Trading Zones data is not investment advice. Historical or simulated performance is not a guarantee of future results. See [DISCLAIMER.md](DISCLAIMER.md).

Polska instrukcja: [docs/README.pl.md](docs/README.pl.md)

## Links

- API: https://api.tradingzones.app
- MCP: https://api.tradingzones.app/mcp
- Agent catalog: https://api.tradingzones.app/catalog.json
- Performance: https://api.tradingzones.app/v1/performance/summary
- Website: https://tradingzones.app

## License

MIT. The SDK code is open; access to Trading Zones decision packages remains metered by the public x402 endpoints.



## Active markets (December 2026)

SDK 0.3.0 supports BTC, ETH, ONDO and TZ SELECT. The client rejects retired products before calling a payment-enabled fetch. The server returns HTTP 410 PRODUCT_RETIRED for retired products without requesting payment. Historical selector records can include previously supported markets.
