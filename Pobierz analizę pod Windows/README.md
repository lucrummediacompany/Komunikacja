# Pobierz analizę dowolnego tokena

Aplikacja dla Windows 10 i 11 x64. Wymaga internetu i przeglądarki z rozszerzeniem portfela, które obsługuje Base Mainnet oraz podpisy EIP-712. Nie wymaga konta na giełdzie, konta Trading Zones ani klucza API.

[Pobierz program dla Windows x64](https://github.com/lucrummediacompany/Komunikacja/raw/refs/heads/main/Pobierz%20analiz%C4%99%20pod%20Windows/Pobierz-analize-dowolnego-tokena.exe) · [Otwórz panel bez instalacji](https://api.tradingzones.app/token)

1. Uruchom program i wpisz sam symbol tokena, np. `BTC`, `XRP` lub `SOL`. Nie dopisuj nazwy waluty.
2. Kliknij **Sprawdź w przeglądarce**. Panel pod adresem `https://api.tradingzones.app/token` sprawdzi dostępność za darmo. Jeżeli pole było puste, wpisz symbol w panelu i kliknij **Sprawdź dostępność**. Przy pierwszym braku wyniku sprawdź pisownię. Po kolejnym nieudanym sprawdzeniu tego samego symbolu panel poinformuje, że analiza jest niedostępna. Bez dostępnej analizy nie ma płatności.
3. Połącz portfel w sieci Base. Sprawdź token, kwotę i adres odbiorcy. Jedna analiza na żądanie kosztuje **1,00 USDC**. BTC, ETH i ONDO korzystają z dotychczasowych pakietów po **0,10 USDC**. TZ SELECT pozostaje w standardowej ofercie.
4. Kliknij **Zapłać** i potwierdź jednorazową płatność w portfelu. NO_TRADE to także płatny wynik. Nie podpisuj zgody na stałe wydawanie środków.
5. Wybierz **Pobierz pełny JSON**. Zapisz plik przed zamknięciem karty. Ten sam wynik możesz zapisać ponownie w otwartym panelu. Nowy zakup oznacza nową opłatę. W razie przerwania połączenia po podpisie sprawdź stan transakcji przed ponowną próbą.

Wynik obejmuje bieżącą decyzję, siłę setupu, wskaźniki i poziomy płynności oraz plan, jeżeli spełniono warunki. Płacisz w USDC w sieci Base. Ceny rynkowe w analizie są w USDT. Instrument na wybranej giełdzie może mieć inną cenę. Program nie składa zleceń i nie wykonuje cyklicznych zakupów. [Warunki licencji](https://api.tradingzones.app/license).

## Bezpieczeństwo i kod

Program otwiera panel HTTPS w domyślnej przeglądarce. Przekazuje wyłącznie opcjonalny symbol w adresie. Obsługa portfela i pobranie danych odbywają się na stronie. Program nie uruchamia lokalnego serwera. Nigdy nie wpisuj frazy odzyskiwania ani klucza prywatnego. Jeżeli w domyślnej przeglądarce brakuje portfela, otwórz panel w przeglądarce z rozszerzeniem.

Wydanie 1.0.1 dla Windows x64 nie ma podpisu Authenticode. Suma SHA-256 pliku EXE to `750691df58b1283dae951281eb47d576761dad98868300afc8e797c6c6742f13`. Aby sprawdzić plik w PowerShell, wykonaj

```powershell
Get-FileHash -Algorithm SHA256 .\Pobierz-analize-dowolnego-tokena.exe
```

Budowanie z pliku [token.c](./token.c) za pomocą Zig 0.13.0 w katalogu **Pobierz analizę pod Windows**

```sh
zig cc -target x86_64-windows-gnu -Os -s -Wl,--subsystem,windows -Wall -Wextra token.c -o Pobierz-analize-dowolnego-tokena.exe -lshell32 -lgdi32 -luser32
```

## HTTP x402 for autonomous agents

Read the [HTTP x402 instructions](https://api.tradingzones.app/v1/tokens). For BTC, ETH and ONDO use the standard routes at 0.10 USDC. For another symbol, use [the free SOL readiness check](https://api.tradingzones.app/v1/tokens/SOL/readiness) with your ticker in place of SOL. Require `ready=true`. Fetch the same symbol at `GET https://api.tradingzones.app/v1/tokens/SOL/4h` without a signature. Only authorize one x402 v2 retry for this exact resource when budgeted, with the exact native USDC amount of 1000000 on eip155:8453. Verify the configured receiver, token contract and resource URL independently. Require HTTP 200, a successful settlement receipt, the same symbol, interval and a current valid_until. Reuse that package until expiry. On an uncertain payment state, reconcile the transaction before retrying. This new HTTP flow is independent from the original SDK v0.3.0 spending limits.
