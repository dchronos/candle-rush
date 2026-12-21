# Candle Rush

**Call the candle. Rip the pack. Own the loot.**

Candle Rush is a play-to-own market arcade on Solana, built for the **MagicBlock Solana Blitz v11 — Play the Market** hackathon. Players call the next 30-second SOL/USD candle **UP** or **DOWN**, staking a devnet SPL token (`CRUSH`) against a liquidity pool settled by MagicBlock's ephemeral price oracle. Bets and settlements run on a MagicBlock **Ephemeral Rollup** (ER) with no base-layer confirmation wait and no ER fees, so every round feels instant. After settling, players rip a verifiable-random **Candle Pack** powered by **MagicBlock VRF** on the ER to collect on-chain cards (Common → Legendary) stored in their `PlayerProfile`. Streaks drive a live leaderboard; cards and streaks live on-chain and can be committed back to Solana's base layer at any time.

> **Status:** programa deployado em Solana Devnet, bootstrap + rodada completa (base → ER → VRF real → commit na base) executados e comprovados em `DEVNET_PROOF.md`, 3 screenshots reais + vídeo demo real (`demo/candle-rush-demo.mp4`, 56.7s) em `demo/`, e `SUBMISSION_KIT.md` pronto para copiar/colar no formulário. Public hosting (Vercel/GitHub Pages), push para o GitHub e submissão do hackathon (humano) ainda pendentes.

- **Categories:** Games · DeFi · Consumer
- **Stack:** Anchor 1.0.2 · Solana/Agave 3.1.9 · Rust 1.89 (SBF) · `ephemeral-rollups-sdk 0.16.2` (`anchor`, `vrf`) · Vite 6 + React 18 + TypeScript 5.8
- **License:** MIT

---

## Table of contents

1. [Pitch](#pitch)
2. [How it works](#how-it-works)
3. [Architecture](#architecture)
4. [On-chain design](#on-chain-design)
5. [Frontend](#frontend)
6. [Build & test](#build--test)
7. [Devnet configuration & addresses](#devnet-configuration--addresses)
8. [Deployment status](#deployment-status)
9. [Security & limitations](#security--limitations)
10. [Roadmap / stretch goals](#roadmap--stretch-goals)
11. [Credits & references](#credits--references)

---

## Pitch

Prediction markets and trading games are fun, but on Solana mainnet every click costs a fee, every confirmation takes a block, and most "play" economies live in a backend database. Candle Rush shows what a **fully on-chain arcade** feels like when the game loop runs on an Ephemeral Rollup:

- **Instant, fee-free rounds.** 30-second SOL/USD candles, placed and settled on the ER against MagicBlock's live ephemeral oracle. No wallet popup per action — a local burner keypair signs on the ER.
- **Real ownership of winnings.** Wins are paid in `CRUSH` SPL tokens straight to the player's token account (payout multiplier configured on-chain, 1.9x in the demo pool).
- **Real ownership of collectibles.** Every pack pull is rolled with MagicBlock VRF on the ER and written into the player's `PlayerProfile` PDA (`card_counts`, `last_card`, `last_rarity`, `packs_opened`, `legendary_count`). No backend, no database.
- **Streaks that matter.** `settle` updates `streak`, `best_streak`, `wins`, `losses` and `ties` on-chain; the leaderboard is derived from `PlayerProfile` accounts.
- **Provable on the base layer.** `undelegate_player` commits the profile back to Solana, so streak and collection are visible in any explorer and owned by the player's wallet.

One-line description (for submissions):

> **Candle Rush** is a play-to-own market arcade on Solana. Call the next 30-second SOL/USD candle UP or DOWN with devnet SPL tokens settled against MagicBlock's ephemeral oracle, then rip verifiable-random VRF Candle Packs to collect on-chain cards stored in your PlayerProfile. Bets, settlements and VRF callbacks run fee-free on an Ephemeral Rollup; streaks and cards can be committed back to Solana.

---

## How it works

```text
initialize            (base)   create Pool PDA, CRUSH vault/EATA, seed LP liquidity, delegate pool custody to the ER
initialize_player     (base)   create PlayerProfile PDA [b"player", owner]
delegate_player       (base)   delegate PlayerProfile to the ER
initialize_bet        (base)   create reusable Bet PDA [b"bet", user]
delegate_bet          (base)   delegate Bet to the ER
place_bet             (ER)     read ephemeral SOL/USD oracle, lock stake, snapshot open price + expiry
settle                (ER)     read oracle after expiry, pay 1.9x / keep stake / refund tie,
                               update PlayerProfile streak, wins, losses, ties
request_pack          (ER)     guard pending_pack, request scoped VRF randomness (ER queue)
callback_pack         (ER)     VRF oracle callback: roll rarity + card, update card_counts,
                               clear pending_pack, emit PackOpened
undelegate_player     (base)   commit PlayerProfile state back to Solana base layer
```

### Round flow

1. **Launch the arena** (one-time): creates the `CRUSH` mint (6 decimals), mints the demo supply, seeds the pool with `100,000 CRUSH`, creates the `Pool`, `Bet` and `PlayerProfile` PDAs and delegates the user's accounts to MagicBlock's Ephemeral Rollup.
2. **Call the candle**: pick UP or DOWN and a stake (min `10 CRUSH`, quick stakes 10 / 25 / 50). `place_bet` reads the ephemeral SOL/USD oracle, checks pool liquidity (`available_after_stake >= required_payout`), snapshots `open_price` and sets `expiry_ts = now + 30s`.
3. **Settle**: once `now >= expiry_ts`, `settle` reads the fresh oracle price, resolves win / loss / tie, pays the pool payout to the player's ER token account (or refunds on a tie) and updates the `PlayerProfile`:
   - **win** → `streak += 1`, `best_streak = max(best_streak, streak)`, `wins += 1`
   - **loss** → `streak = 0`, `losses += 1`
   - **tie** → stake refunded, `ties += 1`, streak unchanged
4. **Rip a pack**: `request_pack` marks `pending_pack = true` with a `request_ts` timestamp and invokes MagicBlock VRF with a scoped request on the ER queue. When the oracle answers in a later slot, `callback_pack` rolls:
   - rarity from `random_u8_with_range(randomness, 1, 100)`: **1–60 Common**, **61–85 Rare**, **86–97 Epic**, **98–100 Legendary**
   - card from `random_u8_with_range(rotated_randomness, 0, 7)` (the VRF bytes are rotated with `rotate_left(11)` so the card roll is independent from rarity)
   - updates `card_counts[card]`, `last_card`, `last_rarity`, `packs_opened`, `legendary_count`, clears `pending_pack`, and emits `PackOpened { player, card, rarity, packs_opened, client_seed }`.
5. **Own it on Solana**: `undelegate_player` commits the profile back to the base layer. The frontend's **Devnet Proof** tab exposes the PDAs, layer status (delegated → ER vs. on Solana base), transaction log with explorer links, and buttons to commit / re-delegate.

---

## Architecture

```text
candle-rush/
├── README.md                          # this file
├── anchor/
│   ├── Anchor.toml                    # program id, cluster, MagicSVM genesis fixtures
│   ├── Cargo.toml                     # workspace (programs/*)
│   ├── package.json                   # build = anchor build --ignore-keys; test = cargo +stable test
│   ├── programs/
│   │   └── candle-rush/
│   │       ├── Cargo.toml             # ephemeral-rollups-sdk 0.16.2 (anchor, vrf)
│   │       └── src/
│   │           ├── lib.rs             # instructions, contexts, VRF request/callback, settle + streak
│   │           ├── state.rs           # Pool, Bet, PlayerProfile, Direction, PackOpened, BetSettled
│   │           ├── error.rs           # program errors (incl. PackPending, NoPendingPack, ...)
│   │           └── utils.rs           # oracle/eSPL/payout helpers (from binary-prediction)
│   ├── tests-magicsvm-rs/
│   │   ├── Cargo.toml                 # magicsvm 0.3.1 + test-utils
│   │   └── tests/magicsvm.rs          # 5 in-process tests (win, loss, tie, VRF pack, undelegate)
│   ├── tests/fixtures/                # eSPL, delegation program, oracle, session-keys .so fixtures
│   └── app/
│       ├── package.json               # candle-rush-app (Vite 6 + React 18 + TS 5.8)
│       ├── index.html
│       ├── scripts/devnet-smoke.mjs   # bootstrap + bet/settle + VRF + undelegate reais em devnet/ER
│       └── src/
│           ├── App.tsx                # tabs, bootstrap, bets, auto-settle, VRF pack polling, logs
│           ├── idl/candle_rush.json   # generated by anchor build
│           ├── lib/candleRush.ts      # protocol/TS layer (Anchor + web3.js + SPL + ER endpoints)
│           ├── lib/cards.ts           # 8 cards + 4 rarities metadata
│           ├── components/
│           │   ├── PriceChart.tsx     # live SOL/USD oracle chart
│           │   ├── Arena.tsx          # ticker, UP/DOWN ticket, stake, settle, streak strip
│           │   ├── PackRip.tsx        # VRF pack opening + card reveal + odds
│           │   ├── Collection.tsx      # 8-card on-chain album from PlayerProfile
│           │   ├── Leaderboard.tsx    # on-chain profiles + demo rivals
│           │   └── DevnetProof.tsx    # PDAs, layer status, commit/re-delegate, tx log
│           └── styles.css             # dark trading-terminal + arcade theme
├── demo/
│   ├── arena.png                      # screenshot real: Arena em devnet
│   ├── pack_rip.png                   # screenshot real: Pack Rip com carta VRF
│   ├── devnet_proof.png               # screenshot real: Devnet Proof (perfil na base)
│   └── candle-rush-demo.mp4           # vídeo demo real (56.7s, 1440×900, H.264): intro → app devnet/ER/VRF → outro
├── DEVNET_PROOF.md                    # endereços, signatures e links reais do deploy/smoke/vídeo
├── SUBMISSION_KIT.md                  # campos do formulário Solana Blitz v11 prontos + checklist de deploy/push
└── test-utils/rust/                   # MagicSVM test harness crate
```

### MagicBlock features used

| Feature | Where |
| --- | --- |
| **Ephemeral Rollup** | `#[ephemeral]` + `#[delegate]` on `Bet` and `PlayerProfile`; base ↔ ER account lifecycle |
| **Ephemeral oracle** | SOL/USD price feed (`ENYwebBThHzmzwPLAQvCucUTsjyfBSZdD9ViXksS4jPu`) read on the ER in `place_bet` / `settle` |
| **Ephemeral SPL tokens** | Pool custody vault + EATA delegated to the ER (`SPLxh1L...`); player stakes move on the ER |
| **VRF** | `#[vrf]` `request_pack` (scoped randomness, ER queue) + `#[vrf_callback]` `callback_pack` |
| **Commit / undelegate** | `undelegate_player` commits profile state back to the base layer |

---

## On-chain design

Program: `candle-rush` — crate `candle-rush`, module `candle_rush`.

### Accounts

| Account | Seeds | Fields |
| --- | --- | --- |
| `Pool` | `[b"pool", mint]` | `mint, authority, price_feed, price_feed_id, bet_duration_seconds, min_stake, payout_bps, bump` |
| `Bet` | `[b"bet", user]` | `is_open, stake, open_price, expiry_ts, direction` (reset in place after settle) |
| `PlayerProfile` | `[b"player", owner]` | `owner: Pubkey, streak: u16, best_streak: u16, wins: u32, losses: u32, ties: u32, packs_opened: u32, legendary_count: u16, card_counts: [u16; 8], last_card: u8, last_rarity: u8, pending_pack: bool, request_ts: i64, bump: u8` (82 bytes + 8-byte Anchor discriminator) |

### Events

```rust
pub struct BetSettled { pub player: Pubkey, pub won: bool, pub tie: bool, pub payout: u64, pub streak: u16 }
pub struct PackOpened { pub player: Pubkey, pub card: u8, pub rarity: u8, pub packs_opened: u32, pub client_seed: u8 }
```

### Errors added on top of `binary-prediction`

- `ProfileOwnerMismatch` — profile passed to an instruction doesn't belong to the signer
- `PackPending` — `request_pack` called while `pending_pack` is set and the 60s timeout hasn't elapsed
- `NoPendingPack` — `callback_pack` called without a pending request

### VRF flow (scoped, ER queue)

`request_pack` uses the same pattern as MagicBlock's `roll-dice-delegated` example (`ephemeral-rollups-sdk 0.16.2`, `create_request_scoped_randomness_ix`) with the ER-delegated VRF queue `5hBR571xnXppuCPveTrctfTU7tJLSN94nq7kv7FRK5Tc`. The profile is marked `pending_pack = true` and `request_ts = now`; a new request is rejected with `PackPending` until the callback clears the flag or 60 seconds pass (timeout recovery). The callback is gated by `#[vrf_callback]` so only the VRF program can invoke it.

### Cards & rarities

| # | Card | Glyph | # | Card | Glyph |
| --- | --- | --- | --- | --- | --- |
| 1 | Paper Hands | ✋ | 5 | Bull Run | 🐂 |
| 2 | Red Wedding | 🩸 | 6 | Moonshot | 🚀 |
| 3 | Green Candle | 🕯️ | 7 | Diamond Hands | 💎 |
| 4 | Bear Trap | 🪤 | 8 | Rug Radar | 📡 |

| Rarity | Roll | Chance |
| --- | --- | --- |
| Common | 1–60 | 60% |
| Rare | 61–85 | 25% |
| Epic | 86–97 | 12% |
| Legendary | 98–100 | 3% |

---

## Frontend

`anchor/app` is a Vite 6 + React 18 + TypeScript app. It creates a local burner/operator keypair set in `localStorage` (no wallet extension needed for the demo) and talks to MagicBlock devnet directly.

Tabs:

- **Arena** — live SOL/USD oracle price chart, UP/DOWN ticket, stake input with quick stakes, 30s expiry countdown, automatic settlement when the candle closes, result toast, streak / record / packs strip.
- **Pack Rip** — VRF pack opening with animated pack, card reveal with rarity glow, drop table, and a short "how a pack opens" explainer.
- **Collection** — 8-card album driven by `PlayerProfile.card_counts`, unique/total/legendary counters, latest pull ribbon.
- **Leaderboard** — on-chain `PlayerProfile` accounts ranked by best streak then wins, with demo rivals tagged until the board fills with real players.
- **Devnet Proof** — program/PDAs/wallets/oracle/VRF addresses with explorer links, live `PlayerProfile` snapshot, layer badge (delegated → ER vs. on Solana base), **Commit to Solana** / **Delegate to ER** buttons, and the browser-session transaction feed.

Environment overrides (defaults target devnet):

```bash
VITE_PROVIDER_ENDPOINT=https://rpc.magicblock.app/devnet
VITE_EPHEMERAL_PROVIDER_ENDPOINT=https://devnet-as.magicblock.app
VITE_EPHEMERAL_WS_ENDPOINT=wss://devnet-as.magicblock.app
VITE_CANDLE_RUSH_PROGRAM_ID=G18D9neYu5nP8qf7LrbTuo6nkiNfjtpa931SWYheW1G3
```

---

## Build & test

### Program build (Anchor 1.0.2 / Solana 3.1.9)

The official container image pins the exact toolchain:

```bash
docker run --rm -v "$PWD:/work" -w /work/anchor \
  solanafoundation/anchor:v1.0.2 \
  bash -lc 'anchor build --ignore-keys'
```

Outputs:

- `anchor/target/deploy/candle_rush.so`
- `anchor/target/idl/candle_rush.json` (copy to `anchor/app/src/idl/candle_rush.json` after IDL changes)

### MagicSVM tests

MagicSVM runs the base layer, the Ephemeral Rollup, the delegation program, eSPL, the ephemeral oracle and VRF in-process — no validator or network required:

```bash
docker run --rm -v "$PWD:/work" -w /work/anchor \
  solanafoundation/anchor:v1.0.2 \
  bash -lc 'cargo +stable test --manifest-path tests-magicsvm-rs/Cargo.toml'
```

Suite (`anchor/tests-magicsvm-rs/tests/magicsvm.rs`), 5 tests:

| Test | What it proves |
| --- | --- |
| `settle_win_pays_payout_and_updates_profile` | Correct call pays 1.9x, increments `streak` / `best_streak` / `wins` |
| `settle_loss_resets_streak_and_keeps_best_streak` | Wrong call loses stake, resets `streak` to 0, preserves `best_streak`, increments `losses` |
| `settle_tie_refunds_stake_and_increments_ties` | Flat price refunds stake, increments `ties`, leaves streak untouched |
| `vrf_pack_records_card_and_clears_pending` | `request_pack` sets `pending_pack`, VRF callback rolls card + rarity, updates `card_counts` / `packs_opened`, clears pending, emits `PackOpened` |
| `undelegate_player_commits_profile_to_base_layer` | Profile state is committed to the base layer after undelegation |

Latest local run: **5 passed; 0 failed** (~3.4s after compile).

### Devnet smoke test (real base layer + ER + VRF)

With the deployer keypair at `anchor/target/deploy/devnet-deployer.json` (local, gitignored) and the program deployed on devnet:

```bash
cd anchor/app
node scripts/devnet-smoke.mjs
```

The script creates fresh operator/player burner keypairs, funds them from the deployer, bootstraps the CRUSH mint + pool + delegated `Bet` / `PlayerProfile` / user EATA, places and settles a 100 CRUSH UP bet on the ER, requests a VRF pack and waits for the real `callback_pack`, then calls `undelegate_player` and verifies the committed `PlayerProfile` on the Solana base layer. State and signatures are written to `anchor/target/devnet-smoke-state.json` (gitignored) and documented in `DEVNET_PROOF.md`.

Latest real run: **all steps confirmed** — 332ms VRF callback on the script run, 530ms in the browser Playwright pass; base-layer profile committed with `losses=1`, `packs_opened=2`, `card_counts=[0,1,0,0,0,0,1,0]`.

### Frontend

```bash
cd anchor/app
npm install
npm run dev      # local dev server
npm run build    # tsc --noEmit && vite build
```

Latest local build: green (Vite production bundle in `anchor/app/dist`).

> The `cargo +stable` in the test command is intentional: MagicSVM needs a newer Rust than the 1.89 toolchain used for the SBF program build.

---

## Devnet configuration & addresses

| Item | Value |
| --- | --- |
| Base RPC | `https://rpc.magicblock.app/devnet` |
| Ephemeral Rollup RPC | `https://devnet-as.magicblock.app` |
| Ephemeral Rollup WS | `wss://devnet-as.magicblock.app` |
| ER validator | `MAS1Dt9qreoRMQ14YQuhg8UTZMMzDdKhmkZMECCzk57` |
| SOL/USD ephemeral oracle | `ENYwebBThHzmzwPLAQvCucUTsjyfBSZdD9ViXksS4jPu` |
| VRF program | `Vrf1RNUjXmQGjmQrQLvJHs9SNkvDJEsRVFPkfSQUwGz` |
| VRF queue (ER, delegated) | `5hBR571xnXppuCPveTrctfTU7tJLSN94nq7kv7FRK5Tc` |
| VRF queue (base) | `Cuj97ggrhhidhbu39TijNVqE74xvKJ69gDervRUXAxGh` |
| Ephemeral SPL Token program | `SPLxh1LVZzEkX99H6rqYizhytLWPZVV296zyYDPagv2` |
| Delegation program | `DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh` |
| Magic program / context | `Magic11111111111111111111111111111111111111` / `MagicContext1111111111111111111111111111111` |
| Program ID (`candle-rush`) | `G18D9neYu5nP8qf7LrbTuo6nkiNfjtpa931SWYheW1G3` |
| ProgramData (devnet) | `BXeoMieWQEVH3aBWgt22E36ynYYcrALd65qdG8ujGjYm` |
| Program keypair | `anchor/target/deploy/candle_rush-keypair.json` (local, not committed) |
| Deployer / authority (devnet) | `HQXsiS3azRSrQJVgG2QP2rTN5TgDrLfh9paksiR7LdQN` (`anchor/target/deploy/devnet-deployer.json`, local) |

Live devnet smoke-run addresses (from `DEVNET_PROOF.md`):

| Account | Address |
| --- | --- |
| Operator / admin wallet | `EVNrmeFkqoJy3vVZVzeHGTU9nLUtvRDjjvYi22GYZ4aP` |
| Player wallet | `6zLpcVPMGWumJHFoANrWK4q72uBemvemKLm1ZpRTUXoa` |
| CRUSH mint (6 decimals) | `8h7yd75u9NTeyU68o2AoPrjerjNcEGnVVfmnDytPFGcm` |
| Pool PDA | `vF1WGTSFHrYkS26hoCW8yS2XNoPs1AKYbML2SqTHL4e` |
| Pool CRUSH ATA / EATA | `Gq7d7ske5BhCLBGJtmDaZzVdesbL1nceNrSDeRF777Cr` / `5BMB3oUbcNAQoEL9HyCRJUnTma1cPxmpGkkLdKQssdG7` |
| Vault PDA / EATA / ATA | `bdUXowwLoqs4pFr66GVuwNhK12FocgBfqBm3q1py8s7` / `7Hif89L3P7erqh5nYfpgvFHiVGM26kAZaLnGfYMd2us9` / `7tHPfUKfbvMexZxqktAxed61PSfibdHTdTpciGxotcsz` |
| Bet PDA | `FGoVyLkM1mvAMrtSXGuWfSMtAikUyQvvdGDGhnuLLCQS` |
| PlayerProfile PDA | `DzuVTtKgvaxvtaFHg1qVwEprpZr6j87FTeXnUdcdjuBB` |

Demo market parameters (frontend bootstrap):

| Parameter | Value |
| --- | --- |
| Token | `CRUSH`, 6 decimals (`1 CRUSH = 1_000_000`) |
| Pool seed | `100,000 CRUSH` |
| Player starting balance | `10,000 CRUSH` |
| `min_stake` | `10 CRUSH` |
| `bet_duration_seconds` | `30` |
| `payout_bps` | `19_000` (1.9x) |

---

## Deployment status

| Item | Status |
| --- | --- |
| Program compiles (`anchor build --ignore-keys`) | ✅ green |
| MagicSVM suite (5 tests) | ✅ 5 passed |
| Frontend production build (`npm run build`) | ✅ green |
| Devnet program deploy (SBPFv3, Agave CLI v4.5.0) | ✅ slot `535345863` — [deploy tx](https://explorer.solana.com/tx/3DdKeKTjNRqw6TDLTzQ4UfPMuh8RneP2ovW4gKnkjBPpLRaGB4oJhbCLZVLEX1SMvVBh4ydurB62KZhqMaCB6k7Q?cluster=devnet) |
| Pool / mint / `PlayerProfile` bootstrap on devnet | ✅ confirmed — see `DEVNET_PROOF.md` |
| ER round (place_bet → settle) + VRF `request_pack` / `callback_pack` + `undelegate_player` | ✅ real callbacks 332ms (script) / 530ms, 564ms, 1087ms (browser); profile committed on base layer |
| Real frontend screenshots (`demo/`) | ✅ `arena.png`, `pack_rip.png`, `devnet_proof.png` |
| Demo video (`demo/candle-rush-demo.mp4`) | ✅ 56.7s, 1440×900, H.264/yuv420p — real devnet + ER + VRF session (Arena → Delegate to ER → VRF pack → Collection → Leaderboard → Commit to Solana) |
| Submission kit (`SUBMISSION_KIT.md`) | ✅ form fields, description EN (≤5000 chars), categories, on-chain addresses, Explorer links, deploy/push checklist |
| Secret hygiene (`.gitignore` + local `git init`) | ✅ keypairs/deploy artifacts/smoke state ignored; no remote, no commit, no push |
| Public site (Vercel/GitHub Pages) | ⏳ pending (human) |
| GitHub push + hackathon submission (human, logged in) | ⏳ pending — deadline `2026-12-22T10:00:00Z` |

### Devnet proof highlights

All addresses, PDAs, signatures and Solana Explorer links are listed in [`DEVNET_PROOF.md`](./DEVNET_PROOF.md). Key transactions:

| Step | Layer | Signature |
| --- | --- | --- |
| Deploy program | base | `3DdKeKTjNRqw6TDLTzQ4UfPMuh8RneP2ovW4gKnkjBPpLRaGB4oJhbCLZVLEX1SMvVBh4ydurB62KZhqMaCB6k7Q` |
| `initialize` pool + seed + delegate EATAs | base | `5K4RGac7jap5Na62byYB5494zNAvyNt8aJLttNkxWv1FkEHZTD9vBc7XFtkLpvyuEKGPf9hYkYhhGwPcbJZiGdpn` |
| `delegate_player` | base | `2M5xSF4mpDJS8Pwsd9FyMG41gm1MXVZXgcEKRYXhnEusseuE4WiJiwjT2URP3V2eMpJgp5qSZsmk7M1ZTvyQmurH` |
| `place_bet` (100 CRUSH UP) | ER | `3reBumopMpmed6gfG5yfRdEqTA2jLb1Xfh5odQDMmgpeNtRUoavgA6CqU9JEX8JakwvssvtcpsJ3vzfArYpzMiJQ` |
| `settle` (loss, profile updated) | ER | `4noEkye88FjeUsCjNBD9Rk4zAgtVohwBB7e775DQ6z7GfYHDLsyPKtzGK8F56nRqidSVntZoFLbtrQWfBwYoFu8s` |
| `request_pack` (VRF seed 42) | ER | `2Pdn7F8SciCktVN4z8GrSqorbbGCtkJSuLAQinSeZygAj7p4d2C33S8E3eaR7fBEcWoH6TT8qPQ82zezS1AEkBqY` |
| `callback_pack` (real VRF, 332ms) | ER | `39CtfhbB8yiGG32KiGEf6j9G9zoDp6Dq4Y2R4ThRmN5h9CWHF33n7bythe4GKEw7i3bUf83iUdzZZcHaTZ6A96iS` |
| `undelegate_player` (commit to base) | ER | `36rJCFq9QgW7yTC2BoWuE5vAfj95RxuJoeQi1Nzcc1EVuPQLx5z9VZrsALdyJWM3gK4ytqbZv4QDq5WkfcGU3Y7x` |
| Browser `request_pack` (seed 184) → `callback_pack` (530ms, Red Wedding Rare) → `undelegate_player` | ER | `3BdPXs8VdCX8FtaFDXYVesFuFKkj1uMmfsrPeiwrMn2y2A9CWD9UmkrKCmvToTKbc964yfLBD5wQFUTPibMbyYL1` → `3XbCViVFEgRJYgARDWmpKHWhoK9YrhuGN4oAQ632jekc1aiEoqbEmEnTWh3hR5LcnraJ4pcqnrhaQHceBd5Mup7n` → `qwfS4CCxJ9YjVaLc7m6gJRgcCUVtLJRfECYCob7YyCnHJwDPBY6mkUxgsLj1bWs2Z65EYtmNuXM5kXL1rdaXwqG` |
| Video session (browser): `delegate_player` (base) → `request_pack` (seed 224) → `callback_pack` (1087ms, Red Wedding Rare) → `undelegate_player` | base/ER | `3TYDTsR9Vy4EP5MavBrDfqHeKtqbcmsTExAwjdo8ZsmNikiFTfPQU8eMn6YbVt62MTLYA1EzCBD1vWanUBMmUnrd` → `3ggxq5f9YMch8E3xzyRsScUjXR3htwZUeKDbaYnTjoBbvCj5CduV94KSmKRpK9JNduSK48xFZB1GrHXwtAvHUFkw` → `4h6iZRdKAri8c6CAqFdBnWRMh9QE6aiJKYWGT7QXcxKF41QysXMgkRciTDt1VXJzSyJNjwnn3fWKjdEEsDmBMhUE` → `4VxwodySmCTxaXy5sJAJpNPxiUG8NmZQ3zpKvZDZCdikEszxTvLGev12bTHdAKGzjD5H6hzvt5TtatBPev5Aw1yS` (commit base `4xnMdUxsqckeHe3iQDaAn4STQ3jxTfd1kQwHz78zvEjEoPMk321GWotPpiMPtVKos2LzYHGGXAaNUmMoyxMXQ6et`) |

Final base-layer `PlayerProfile` (`DzuVTtKgvaxvtaFHg1qVwEprpZr6j87FTeXnUdcdjuBB`, commit slot `535349151`): `wins=0, losses=1, ties=0, packs_opened=4, card_counts=[0,2,1,0,0,0,1,0], last_card=1 (#2), last_rarity=1 (Rare), pending_pack=false`, owned by the program `G18D9…W1G3`. ER balances: player `9,900 CRUSH`, pool `100,100 CRUSH`. Full session details (including both video takes) are in `DEVNET_PROOF.md` §5.1.

---

## Security & limitations

This is a hackathon MVP on devnet, not a production product:

- **Unhedged pool.** The pool is the counterparty to every bet (same as the `binary-prediction` reference). Demo liquidity is seeded generously (`100,000 CRUSH`) and `payout_bps` is configurable (`19_000` = 1.9x). There is no risk engine or AMM hedging.
- **Demo token.** `CRUSH` is a devnet SPL mint with no real value. Mint authority is only used for the demo faucet during bootstrap.
- **Oracle freshness.** `settle` requires `now >= expiry_ts` and a fresh price (≤300s old) from the ephemeral oracle configured on the `Pool`.
- **VRF safety.** `request_pack` is guarded by `pending_pack` plus a 60s timeout for retries; `callback_pack` is only callable through the authenticated `#[vrf_callback]` path.
- **No backend.** Collection and leaderboard are derived from on-chain `PlayerProfile` accounts; the leaderboard pads with clearly tagged demo rivals until real profiles exist.
- **Local keys.** The frontend stores burner/operator keypairs in browser `localStorage` for the demo flow; never use it with real funds.
- **Not for mainnet.** Do not deploy this as a real-money wagering product without audits, legal review and a proper risk model.

---

## Roadmap / stretch goals

- ~~Deploy to devnet and record program / pool / mint / profile addresses and explorer links.~~ ✅ done
- ~~Host the frontend publicly and record a demo video.~~ Demo video ✅ recorded (`demo/candle-rush-demo.mp4`); public hosting ⏳ pending (see `SUBMISSION_KIT.md` §3).
- **Seal Legendary NFT** — mint a Metaplex Core trophy when `legendary_count > 0` (after undelegating the profile to the base layer).
- Crank / auto-settlement keeper and multiple markets (e.g. SOL and BTC feeds).
- Shared pooled rounds, richer stats, card trading.

---

## Credits & references

Built on MagicBlock's open-source examples and infrastructure:

- [`binary-prediction`](https://github.com/magicblock-labs/magicblock-examples) — Pool/Bet flow, eSPL vault + EATA delegation, ephemeral SOL/USD oracle, optional session-token account on `place_bet` (the demo client signs directly with its local burner keypair), `place_bet` / `settle`, Vite client, MagicSVM test harness. Candle Rush is a fork of this example.
- [`roll-dice-delegated`](https://github.com/magicblock-labs/magicblock-examples) — scoped VRF request/callback pattern on the ER (`#[vrf]`, `#[vrf_callback]`, `create_request_scoped_randomness_ix`, ER VRF queue).
- [MagicBlock docs](https://docs.magicblock.gg) — Ephemeral Rollups, VRF, delegation, ephemeral SPL tokens.
- Event: [Solana Blitz v11 — Play the Market](https://build.magicblock.app/?stage=blitz) (MagicBlock).
