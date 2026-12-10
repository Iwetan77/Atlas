# Atlas

**One balance. The whole world.** Atlas is a money app for people whose salary loses value while it
sits in the bank, Nigerians first. Add naira from your bank, then buy memes, tokenized stocks and
crypto, open perps, call outcomes on Polymarket, save, and pay anyone, from one balance shown in your
own currency, with **one tap to confirm** and no chain names, bridges or gas to think about.

- **Engine (API):** [Iwetan77/Atlas-Engine](https://github.com/Iwetan77/Atlas-Engine), live at
  https://justatlas.xyz
- **This repo:** the client. React Native + Expo (managed workflow), TypeScript, one codebase for iOS,
  Android and web.

Money is shown in the user's chosen currency: 36 of them, each with its flag, from naira, dollars and
euros to CFA francs, shillings, rand, dirhams and rupees. The one balance holds two kinds of cash:
**Spendable** (USDC on Base) for sending, cashing out and saving, and **Trading** (USDC on Solana) for
trades, perps and predictions. Savings have their own balance. Network details are shown only when
needed to pick a deposit or withdrawal route.

---

## How it works

1. **Opening and sign-in.** The app opens with the Atlas logo animation, then Google or email sign-in.
   Privy creates the user's own wallets (EVM and Solana) with no seed phrase and no "create wallet" step.
2. **Account setup**, once: a short Atlas passport with the user's name, where they're from, an @handle
   and a four-digit PIN. A returning account only confirms its handle and PIN.
3. **The lock.** Atlas locks after a minute away (ten minutes in a desktop browser tab) and opens with the
   PIN, or with Face ID or fingerprint once the user turns it on.
4. **Add money** from the Add money sheet:
   - **Bank transfer:** a one-time Nigerian bank account for the exact amount. Enter what you want in
     your balance; the quote shows fees and the full transfer before you go ahead. The screen follows the
     transfer to a green check when it lands in Spendable.
   - **Wallet or exchange:** USDC on Base goes straight into Spendable (USDC on Solana goes straight into
     Trading). USDT on Tron or BNB Chain, USDC on Sui, Stellar, Celo or Arc, SOL, BTC and other supported
     coins get a one-off address with a QR and live status, and land in Spendable. Each option shows its
     coin's logo with the chain as a badge; the quote adds fees on top and shows the full amount to send.
5. **Home** shows the one balance (hide it with the eye: amounts turn into `₦••••`). The chevron under it
   opens **Spendable** and **Trading**: tap Trading to go to Trade, or Add to move money in from
   Spendable. Below: a card per coin held with its gain or loss, shareable as an image, and recent
   activity.
   - **Move money** moves cash between Spendable and Trading in a few seconds for a few cents, one
     confirm. Cash someone sent to the user's Celo or Arc address moves into Spendable the same way.
6. **Trade:** Trending (the day's biggest risers), Crypto, Stocks and Memes across Solana, Base, Sui,
   NEAR and more, plus search by name or pasted address. Searched coins without a verified listing carry
   an **unverified** warning with their address.
7. **Buy or sell in one tap.** The app gets a live quote, the user confirms once, and the app signs the
   engine's plan and follows it to the end. Buys are paid from Trading; sales come back to Trading (a Base
   coin's sale lands in Spendable).
8. **Perps** on Hyperliquid: crypto, stocks, commodities, indices and currencies, long or short with
   leverage, margin from Trading, liquidation price shown before opening, take-profit and stop-loss, one
   tap to close.
9. **Atlas Predictions** (its own tab): live Polymarket events. **For you** ranks events for the user's
   country, topics (Football, Crypto, Politics, Africa…) show whole events, and every option in an event
   has its odds and chart. Buy and sell outcome shares, read and post comments under an @handle, and
   winnings come back to Trading.
10. **Savings:** a savings balance with a projection of what it could grow to, from a month to five years.
    Pick where it earns (Morpho and Aave on Base, Jupiter Lend and Jito on Solana, Blend on Stellar),
    search the list, put in from Spendable and take out any time.
11. **Send**, the mirror of Add money, paid from Spendable:
    - **Atlas Friends:** to an @handle, with Recents and Favourites. It lands in the friend's Spendable.
    - **Atlas Link:** a link anyone can claim on the web, to a Nigerian bank or an @handle, no account
      needed.
    - **Send to bank:** naira to any Nigerian bank account, with recent recipients suggested as you type.
    - **Send abroad:** 15 more countries (Kenya, Ghana, South Africa, the CFA franc countries, the
      Philippines, Brazil, Canada, Australia) receive in their own money, to a wallet or an @handle.
    - **Withdraw to wallet:** paste any address and pick the coin. The amount entered is what the
      recipient gets; the review shows the fees and the full debit.
12. **Money moments:** sends, moves and savings finish with a short animation (and a sound on Android).
13. **Errors speak money:** "Not enough in Trading. You have ₦12,400", with a button that fills in what's
    missing from the other balance.

The bottom bar floats over the page with a sliding pink pill and shrinks as you scroll: Home, Trade,
Perps, Atlas Predictions and More. On a laptop, task screens (Send, Add money, a trade) open as a window
over the page.

---

## What's integrated

| | What it does in the app |
|---|---|
| **Expo SDK 57 + Expo Router** | One codebase for iOS, Android and web; file-based routes in `src/app`. |
| **Expo Updates** | Over-the-air JavaScript updates for the installed Android app. |
| **Privy (Expo and React SDKs)** | Google and email sign-in, the user's embedded wallets, headless signing after the one confirm. |
| **Atlas Engine** | Everything with money in it: balance, quotes, plans, deposits, sends, payouts, perps, savings, predictions, friends. The app sends the Privy access token on every request. |
| **Expo Local Authentication** | Face ID and fingerprint unlock. |
| **react-native-qrcode-styled** | Deposit QR codes. |
| **EAS** | Native builds and updates, using the project's signing credentials. |

---

## Safety model

- **Wallet ownership and configuration.** Users sign through their Privy embedded wallets. Provider
  secrets stay on the engine; the app contains only public configuration.
- **One confirm, then only what was confirmed.** The confirm sheet shows the plan in plain words; the
  app signs exactly the engine's plan: transactions, pinned EVM typed data, or one-use Privy device
  approvals.
- **No wallet pop-ups.** Privy's own UIs are off, so the confirm sheet is the only prompt the user
  answers.
- **A PIN and a lock.** The payment PIN protects returning sign-ins and money actions, and the app locks
  when the user steps away. Changing the PIN needs the current one; a normal sign-in can't reset a
  forgotten PIN.
- **No gas to buy, and Atlas pays no one's fees.** Network fees come out of the user's own money inside
  the action they confirmed, shown before they confirm. The app never asks Privy to sponsor gas.
- **Unverified coins say so**, with the address, before any money moves.

---

## Architecture

```mermaid
flowchart LR
  U[User] --> APP[Atlas app<br/>Expo: iOS · Android · web]
  APP -->|sign-in, wallets, signing| PRIVY[Privy]
  APP -->|quote → plan → signed → status| ENGINE[Atlas Engine<br/>Render]
  ENGINE --> VENUES[Jupiter · 1Click · Relay · Hyperliquid · Polymarket · Mento · Blend · Morpho · Aave …]
```

```
src/app            Screens (Expo Router): tabs (Home, Trade, Perps, Predictions, More), trade/[assetId],
                   perps/*, predictions/*, earn, deposit, send/* (friend, link, bank, abroad, wallet),
                   claim/[linkId], onboarding, profile, sign-in, install
src/api            Engine client and the typed contract (contract.ts); intents.ts runs every action
src/signing        Confirm sheet, signers (native and web), chain helpers
src/auth           Privy provider (native and web), session state
src/security       PIN, app lock, Face ID and fingerprint
src/funding        The Add money sheet
src/components     Home cards, trade, perps, predictions, send, money moments, share cards, UI kit
src/components/web The website's shell, sidebar and landing page
src/format         Money, the 36 currencies and their flags
```

**Action lifecycle:** `getPlan()` (quote → execute) → the confirm sheet → sign or send each
transaction → `POST /v1/intents/{id}/signed` → poll `GET /v1/intents/{id}`; when the engine says the
second step is ready (cash or gas landed), `GET /next`, sign, report, and keep polling until filled or
failed (`src/api/intents.ts`). If the app closes before a later signature, Home's pending card lets the
user finish from their own wallet without paying again. Activity shows the latest actions on Home, with
the full history, statuses and transaction IDs under See more. Money emails go to the sign-in address;
Profile can turn them off. Push notifications and price alerts work once the device allows notifications.

---

## Run it locally

Requires Node.js 22.13 or later and npm. These instructions are for authorized development; see
[LICENSE](LICENSE).

```bash
npm ci
cp .env.example .env
npx expo start
```

Set `EXPO_PUBLIC_ENGINE_URL` to the engine you want to use and `EXPO_PUBLIC_WEB_URL` to the hosted
website used by invitation and claim links. `EXPO_PUBLIC_PRIVY_CLIENT_ID` optionally overrides the
native Privy client. These values are public; server credentials must never use an `EXPO_PUBLIC_` prefix.

The app uses native modules beyond Expo Go. For a phone, create and install a development build:

```bash
npx eas-cli@latest build --platform android --profile development
npx expo start --dev-client
```

For iOS, use `--platform ios` with the required Apple signing credentials. Local engine setup is
documented in [Atlas Engine](https://github.com/Iwetan77/Atlas-Engine#run-it-locally).

### Checks

```bash
npx tsc --noEmit
npx expo lint
node --test scripts/test-*.mjs
git diff --check
```

These cover types, lint and mocked wallet, bank, send-fee, withdrawal, prediction and push boundaries.
They do not prove funded settlement across every venue.

## Build and deployment

```bash
npx eas-cli@latest build --platform android --profile preview
npx eas-cli@latest build --platform ios --profile preview
```

The preview Android profile produces an installable APK. Two GitHub Actions workflows ship Android:

- **Android update** publishes an over-the-air update on every push to `main` that touches the app.
  The installed APK downloads it when it opens and runs it from the next launch.
- **Android release** builds a new signed APK with the existing key and publishes `atlas.apk` as a
  versioned release. A new native module or permission needs a release; JavaScript-only changes don't.

Keep the same signing credentials so updates can replace an installed app.

The website is the engine's static Expo export:

```bash
EXPO_PUBLIC_ENGINE_URL=https://justatlas.xyz \
EXPO_PUBLIC_WEB_URL=https://justatlas.xyz \
npx expo export -p web
```

Copy `dist/` into the engine's `crates/engine-service/web/`, run its
`scripts/normalize-web-export.py`, and deploy the engine. For another origin, update both the engine's
`ATLAS_ALLOWED_ORIGINS` and Privy's allowed web origins.

### Installation and platform support

- **Web:** responsive desktop and mobile layouts share account, signing and money-action flows.
- **iPhone:** `/install` explains Safari → Share → Add to Home Screen. This installs the web app;
  it is not a native iOS binary.
- **Android:** [download the latest signed APK](https://justatlas.xyz/download/android). Profile shows
  the installed version and build number. Over-the-air updates keep it current between releases.

Position share cards can be downloaded as images, and asset pages provide short sharing links and price
alerts in the selected currency.

Market data, routes, transaction times and notification delivery depend on external providers.
Quotes and pending receipts report available routes and settlement progress; provider availability
is not guaranteed.

## License

Proprietary. Copyright © 2026 Atlas. All rights reserved. Source is publicly viewable for evaluation,
demonstration and reference only. Use, copying, modification, distribution and deployment require
prior written permission. See [LICENSE](LICENSE). Third-party dependencies and bundled fonts retain
their own licenses.
