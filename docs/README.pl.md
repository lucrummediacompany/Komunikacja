# Trading Zones x402 SDK — instrukcja po polsku

To repozytorium zawiera klienta i gotowe przykłady botów kupujących przez x402 cztery produkty Trading Zones:

- osobne setupy 4H dla BTC, ETH i ONDO,
- TZ SELECT / 4H — jeden setup wybrany z trzech rynków.

Cena jednego aktualnego pakietu wynosi 0,10 USDC. Pakiet zawiera decyzję, entry reference, SL, TP, zabezpieczenia płynnościowe LQ, wskaźniki, ważność oraz możliwe do zweryfikowania dowody wyników.

Gotowe prompty dla ChatGPT, Claude, Gemini, DeepSeek i innych agentów znajdują się w pliku [PROMPTS.md](../PROMPTS.md).

## Start

1. Zainstaluj Node.js 20.19 lub nowszy.
2. Uruchom `npm install`.
3. Skopiuj `.env.example` do `.env` i wpisz trzy dane CDP. Jeśli akceptujesz cenę 0,10 USDC za każdy pakiet, ustaw `TZ_MAX_PAYMENT_ATOMIC=100000`. Bez tej zgody starsza konfiguracja zatrzyma zakup. Domyślny limit dobowy pozostaje na poziomie 0,30 USDC.
4. Zasil wyświetlony adres portfela natywnym USDC w sieci Base.
5. Uruchom `npm run buy:http -- BTC` albo `npm run buy:mcp -- TZ-SELECT`.

Bot `npm run bot:4h -- BTC` zapisuje wynik lokalnie i nie kupuje ponownie, dopóki poprzedni pakiet pozostaje ważny.

SDK nie otwiera pozycji na giełdzie. Dostarcza agentowi kompletny pakiet decyzyjny; zasady egzekucji, limity ryzyka i ewentualne zlecenia pozostają po stronie użytkownika.

Trading Zones nie udziela porad inwestycyjnych ani finansowych. Wyniki historyczne i symulowane nie gwarantują przyszłych rezultatów. Pełna treść: [DISCLAIMER.md](../DISCLAIMER.md).

