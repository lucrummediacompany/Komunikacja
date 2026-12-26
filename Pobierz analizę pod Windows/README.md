# Pobierz analizę dowolnego tokena

Aplikacja dla Windows 10 i 11 x64 otwiera raport w lokalnym oknie Google Chrome. Do zakupu potrzebujesz internetu i rozszerzenia portfela obsługującego Base Mainnet oraz podpisy EIP-712. Nie wymaga konta na giełdzie, konta Trading Zones ani klucza API.

[Pobierz program dla Windows x64](https://github.com/lucrummediacompany/Komunikacja/raw/refs/heads/main/Pobierz%20analiz%C4%99%20pod%20Windows/Pobierz-analize-dowolnego-tokena.exe)

Wystarczy pobrać jeden plik EXE. Jeśli masz wcześniejszą wersję, zastąp ją nową.

## Otwórz zapisany raport 4H

Uruchom aplikację, kliknij **Otwórz plik JSON** i wybierz zapisany raport Trading Zones 4H (do 2 MB). Plik otwiera się lokalnie, bez przesyłania treści do serwera, łączenia portfela i ponownej opłaty. Program oznaczy wygasły raport jako archiwalny. Opcjonalny link do potwierdzenia wydania otwiera stronę online z identyfikatorem wydania. Sam podgląd pliku nie potwierdza jego autentyczności.

Na górze znajdziesz decyzję, kierunek rynku, siłę setupu i pozycję ceny w kanale. Przy **NO_TRADE** nie ma planu wejścia. Poziomy SL i TP mają wtedy znaczenie wyłącznie informacyjne. Niżej zobaczysz dziewięć kart wskaźników z krótkimi opisami, odczytami i skalami tam, gdzie mają zastosowanie.

Dla ceny odniesienia od 100 USDT program wyświetla ceny z dwoma miejscami po przecinku, a poniżej 100 USDT z czterema. Dodatnie wartości mniejsze niż 0,0001 USDT oznacza jako **< 0,0001**. Przycisk **Pobierz pełny JSON** zapisuje oryginalne bajty raportu z pełną precyzją liczb. Przechowuj plik prywatnie.

## Kup nową analizę

1. Uruchom program. Otworzy się osobne okno Chrome. Wpisz sam symbol, np. `BTC`, `XRP` lub `SOL`, bez pary walutowej.
2. Kliknij **Sprawdź dostępność**. Sprawdzenie jest bezpłatne. Przy pierwszym braku wyniku sprawdź pisownię. Po kolejnym nieudanym sprawdzeniu tego samego symbolu program poinformuje, że analiza jest niedostępna. Bez dostępnej analizy nie ma płatności.
3. Połącz portfel w sieci Base. Sprawdź token, kwotę i adres odbiorcy. Jedna analiza na żądanie kosztuje **1,00 USDC**. BTC, ETH i ONDO korzystają z dotychczasowych pakietów po **0,10 USDC**. TZ SELECT pozostaje w standardowej ofercie.
4. Kliknij **Zapłać** i potwierdź jednorazową płatność w portfelu. NO_TRADE to także płatny wynik. Nie podpisuj zgody na stałe wydawanie środków.
5. Wybierz **Pobierz pełny JSON**. Zapisz plik przed zamknięciem okna. Ten sam wynik możesz zapisać ponownie w otwartym panelu. Nowy zakup oznacza nową opłatę. W razie przerwania połączenia po podpisie sprawdź stan transakcji przed ponowną próbą.

Wynik obejmuje bieżącą decyzję, siłę setupu, wskaźniki i poziomy płynności oraz plan, jeżeli spełniono warunki. Płacisz w USDC w sieci Base. Ceny rynkowe w analizie są w USDT. Instrument na wybranej giełdzie może mieć inną cenę. Program nie składa zleceń i nie wykonuje cyklicznych zakupów. [Warunki licencji](https://api.tradingzones.app/license).

## Bezpieczeństwo i kod

Program zawiera cały interfejs. Udostępnia go tylko na tym komputerze, na losowym porcie adresu `127.0.0.1`. Rozszerzenie portfela może poprosić o ponowne połączenie przy następnym uruchomieniu. Po zamknięciu okna proces kończy pracę w ciągu około dwóch minut.

Okno aplikacji komunikuje się bezpośrednio z `https://api.tradingzones.app` przez HTTPS. Rozszerzenie obsługuje podpis. Program nie prosi o klucz prywatny ani frazę odzyskiwania. Sprawdź przed podpisaniem kwotę, sieć Base i adres odbiorcy `0x449352D4B7A7928dBE64eec73B2427B7b3C98e81`.

Wydanie 1.2.0 dla Windows x64 nie ma podpisu Authenticode. Suma SHA-256 pliku EXE to `064797f106e52c9525cda51b0a58477d4a654db2deb70d7ac8dfc0ee758a3f23`. Aby sprawdzić plik w PowerShell, wykonaj

```powershell
Get-FileHash -Algorithm SHA256 .\Pobierz-analize-dowolnego-tokena.exe
```

Budowanie ze źródeł wymaga Python 3 i Zig 0.13.0. W folderze **Pobierz analizę pod Windows** uruchom poniższe polecenie. Skrypt osadza pliki `panel.html` i `token.js` w aplikacji, kompiluje `token.c` oraz aktualizuje obie kopie EXE w repozytorium.

```sh
python build.py
```

## HTTP x402 for autonomous agents

Use the read-only MCP tool `check_token_4h_availability` with `{"symbol":"SOL"}` or read the [HTTP x402 instructions](https://api.tradingzones.app/v1/tokens). For BTC, ETH and ONDO use the standard routes at 0.10 USDC. For another symbol, use [the free SOL readiness check](https://api.tradingzones.app/v1/tokens/SOL/readiness) with your ticker in place of SOL. Require `ready=true`. Fetch the same symbol at `GET https://api.tradingzones.app/v1/tokens/SOL/4h` without a signature. Only authorize one x402 v2 retry for this exact resource when budgeted, with the exact native USDC amount of 1000000 on eip155:8453. Verify the configured receiver, token contract and resource URL independently. Require HTTP 200, a successful settlement receipt, the same symbol, interval and a current valid_until. Reuse that package until expiry. On an uncertain payment state, reconcile the transaction before retrying. This new HTTP flow is independent from the original SDK v0.3.0 spending limits.
