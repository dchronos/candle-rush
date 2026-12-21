# Candle Rush — Submission Kit

Pre-submission package for **MagicBlock Build — Solana Blitz v11 · Play the Market**.

- **Form:** https://build.magicblock.app/?stage=blitz#submit
- **Deadline:** `2026-12-22T10:00:00Z`
- **Status:** everything below is ready to copy/paste. Only human actions remain: GitHub push, public hosting (Vercel or GitHub Pages), video upload (YouTube/Loom/X), connecting a wallet and clicking **Submit**. Nothing external was pushed, deployed, logged in or submitted by the agent.
- **Note on the form:** at the time of writing the page rendered `Submitting for: No open events to submit to right now.` If the event selector is still empty, refresh/re-check with the organizers before the deadline; the field list below matches the form as rendered (`Purpose → About you → Proof of Work → Boost`).

---

## 0. TL;DR — order of operations

1. Verify secrets are still ignored (`git status --ignored --short`) — see §5.
2. Push the repo to GitHub (`git add . && git commit && git push`) — see §3.1.
3. Deploy the frontend to Vercel (recommended) or GitHub Pages — see §3.2 / §3.3.
4. Upload `demo/candle-rush-demo.mp4` to YouTube (unlisted/public) or Loom and copy the link.
5. Replace every `<PLACEHOLDER>` in §1 with your real links/personal data.
6. Open the form, connect your prize wallet, paste each field, submit manually.

---

## 1. Exact form fields (copy/paste)

### 1.1 Personal fields (fill manually — do **not** commit)

| Field | Value to enter |
| --- | --- |
| **Submitting for** | `Solana Blitz v11 — Play the Market` (select the Blitz event when listed) |
| **First name** | `<YOUR_FIRST_NAME>` |
| **Last name** | `<YOUR_LAST_NAME>` |
| **Email** | `<YOUR_EMAIL>` |
| **Country of residence** | `<YOUR_COUNTRY>` |
| **Your role(s)** | `Builder` / `Developer` / `Founder` (pick what applies) |
| **Wallet (required to submit — prizes pay here)** | Connect your own Solana wallet in the form — use `<YOUR_PRIZE_WALLET>`, **not** the local devnet deployer keypair |
| **Your X account (optional)** | `@<YOUR_X_HANDLE>` |
| **Team members (Telegram handles)** | `<@TELEGRAM_HANDLE>` (or leave empty if solo) |

### 1.2 Project name

```text
Candle Rush
```

### 1.3 Description (English, ≤ 5000 chars — this block is 4,763 chars before URL substitution)

```text
Candle Rush is a play-to-own market arcade on Solana where every click is a real on-chain action that feels instant. Players call the next 30-second SOL/USD candle UP or DOWN, staking the CRUSH SPL token against an on-chain liquidity pool, settle against MagicBlock's live ephemeral oracle on an Ephemeral Rollup, then rip a verifiable-random Candle Pack to collect on-chain cards stored in their PlayerProfile PDA.

Built for MagicBlock Solana Blitz v11 (Play the Market), Candle Rush is a complete end-to-end product: a deployed Anchor program on Solana devnet, a production React/Vite client, real ER delegation, real VRF callbacks, and a base-layer commit path that makes streaks and cards provable in any explorer.

HOW IT WORKS
1. Call the candle: choose UP or DOWN and stake CRUSH (min 10, 1.9x payout in the demo pool). Bets run directly on the MagicBlock Ephemeral Rollup — no base-layer wait, no ER fees.
2. Settle on the ER: at expiry, settle reads MagicBlock's ephemeral SOL/USD oracle price, pays winners from the delegated pool vault, updates streak/wins/losses/ties, and emits BetSettled.
3. Rip a pack: request_pack marks the profile pending and opens a scoped MagicBlock VRF request on the ER queue. In a later slot the VRF oracle invokes callback_pack with verifiable randomness; the program rolls one of 8 collectible Candle Cards across four rarities (Common 60%, Rare 25%, Epic 12%, Legendary 3%), updates card_counts, last_card, last_rarity, packs_opened, legendary_count and emits PackOpened. Real callbacks landed in 332–1087 ms across script and browser sessions.
4. Commit to Solana: undelegate_player commits the PlayerProfile back to the Solana base layer, where the program owns it again and any explorer can verify the collection and record. Players can re-delegate to the ER and keep playing at any time.

MAGICBLOCK INTEGRATION
- Ephemeral Rollup: validator MAS1Dt9qreoRMQ14YQuhg8UTZMMzDdKhmkZMECCzk57 at devnet-as.magicblock.app; delegation program DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh; Magic program Magic111... / MagicContext111...
- Ephemeral SPL: pool custody, vault and player token accounts are delegated via the eSPL program SPLxh1LVZzEkX99H6rqYizhytLWPZVV296zyYDPagv2; bet settlement moves CRUSH on the ER.
- Ephemeral oracle: SOL/USD price feed ENYwebBThHzmzwPLAQvCucUTsjyfBSZdD9ViXksS4jPu is read on the ER for live chart, open price and settlement.
- VRF: request_pack / callback_pack use the MagicBlock VRF program Vrf1RNUjXmQGjmQrQLvJHs9SNkvDJEsRVFPkfSQUwGz with the ER queue 5hBR571xnXppuCPveTrctfTU7tJLSN94nq7kv7FRK5Tc, pending_pack guard and 60s timeout.
- ER-first UX: burner keypairs sign locally in the browser (no wallet popup per action), the ER handles bets/settlements/VRF, and the base layer is used for initialization and final ownership proofs.

ON-CHAIN PROOF (SOLANA DEVNET)
- Program ID: G18D9neYu5nP8qf7LrbTuo6nkiNfjtpa931SWYheW1G3 (deployed at slot 535345863, SBPFv3).
- ProgramData: BXeoMieWQEVH3aBWgt22E36ynYYcrALd65qdG8ujGjYm
- Real devnet flow: pool init (100,000 CRUSH seed + delegated EATAs) -> init/delegate Bet, PlayerProfile, player EATA -> place_bet 100 CRUSH UP on ER -> settle (loss) -> request_pack + real callback_pack -> undelegate_player commit to base -> browser Delegate to ER / Rip a pack (VRF) / Commit to Solana.
- Verified base-layer PlayerProfile DzuVTtKgvaxvtaFHg1qVwEprpZr6j87FTeXnUdcdjuBB after the demo-video session: packs_opened=4, wins=0, losses=1, ties=0, card_counts=[0,2,1,0,0,0,1,0], last_card=1 (#2 Red Wedding, Rare), pending_pack=false, owned by the program.
- Deploy tx: 3DdKeKTjNRqw6TDLTzQ4UfPMuh8RneP2ovW4gKnkjBPpLRaGB4oJhbCLZVLEX1SMvVBh4ydurB62KZhqMaCB6k7Q
- Real VRF callback tx: 39CtfhbB8yiGG32KiGEf6j9G9zoDp6Dq4Y2R4ThRmN5h9CWHF33n7bythe4GKEw7i3bUf83iUdzZZcHaTZ6A96iS (332 ms after request)
- Full addresses, PDAs, signatures and Explorer links: DEVNET_PROOF.md.
- Quality: 5/5 MagicSVM tests passing (initialize, place_bet, settle, VRF callback + timeout, undelegate); strict TypeScript production build green.

TECH STACK
Anchor 1.0.2 / Rust 1.89 (SBF) / Agave 4.5.0 deploy / MagicBlock ephemeral-rollups-sdk (anchor + vrf) / Vite 6 + React 18 + TypeScript 5.8 / @solana/web3.js / @solana/spl-token.

WHY IT MATTERS
Candle Rush shows what consumer DeFi games on Solana can feel like when market actions, verifiable randomness and ownership live on-chain without UX friction: instant fee-free rounds on an Ephemeral Rollup, provable fairness via VRF, real SPL payouts and collectibles, and a base-layer exit for trustless verification.

LINKS
- Demo video: https://dchronos.github.io/candle-rush/demo/candle-rush-demo.mp4 (57s, real devnet + ER + VRF session)
- GitHub: https://github.com/dchronos/candle-rush
- Explorer: https://explorer.solana.com/address/G18D9neYu5nP8qf7LrbTuo6nkiNfjtpa931SWYheW1G3?cluster=devnet
```

### 1.4 Categories (up to 3)

Select:

```text
Games
DeFi
Consumer
```

### 1.5 Project website

```text
https://dchronos.github.io/candle-rush/
```

Example after Vercel deploy: `https://candle-rush.vercel.app` (replace with the real URL).

### 1.6 GitHub Project Repo (must be accessible)

```text
https://github.com/dchronos/candle-rush
```

Example: `https://github.com/<YOUR_GITHUB_USER>/candle-rush` — must be public (or accessible to reviewers).

### 1.7 Pitch & Demo

```text
Demo video (57s, 1440×900, H.264, real Solana Devnet + MagicBlock ER + VRF session): https://dchronos.github.io/candle-rush/demo/candle-rush-demo.mp4
Local copy in repo: demo/candle-rush-demo.mp4
Screenshots: demo/arena.png · demo/pack_rip.png · demo/devnet_proof.png
On-chain proof: DEVNET_PROOF.md (all signatures + Explorer links)
```

### 1.8 Explorer link (integration proof)

Primary (program on Solana Devnet):

```text
https://explorer.solana.com/address/G18D9neYu5nP8qf7LrbTuo6nkiNfjtpa931SWYheW1G3?cluster=devnet
```

Alternatives (also valid integration proof, include in Additional information):

- Deploy tx: https://explorer.solana.com/tx/3DdKeKTjNRqw6TDLTzQ4UfPMuh8RneP2ovW4gKnkjBPpLRaGB4oJhbCLZVLEX1SMvVBh4ydurB62KZhqMaCB6k7Q?cluster=devnet
- Real VRF `callback_pack` tx (332 ms after request): https://explorer.solana.com/tx/39CtfhbB8yiGG32KiGEf6j9G9zoDp6Dq4Y2R4ThRmN5h9CWHF33n7bythe4GKEw7i3bUf83iUdzZZcHaTZ6A96iS?cluster=devnet
- ER `place_bet` / `settle` / `undelegate_player`: see `DEVNET_PROOF.md` §4. ER signatures may not be indexed by the base-layer Explorer; the committed `PlayerProfile` is visible on the base layer.
- Demo-video session commit (base layer): https://explorer.solana.com/tx/4xnMdUxsqckeHe3iQDaAn4STQ3jxTfd1kQwHz78zvEjEoPMk321GWotPpiMPtVKos2LzYHGGXAaNUmMoyxMXQ6et?cluster=devnet

### 1.9 On-chain addresses (optional — add each with “+ Add another address”)

| Form slot | Address | What it is / activity |
| --- | --- | --- |
| **Program** | `G18D9neYu5nP8qf7LrbTuo6nkiNfjtpa931SWYheW1G3` | Deployed Anchor program. Its delegations, VRF requests and state updates count. |
| **Wallet** (relayer / fee payer / app wallet) | `EVNrmeFkqoJy3vVZVzeHGTU9nLUtvRDjjvYi22GYZ4aP` | Operator/admin relayer. Paid fees and signed base-layer `initialize` (pool + delegated EATAs), `initialize_bet`, `delegate_bet`, `initialize_player`, `delegate_player`, `delegateSpl`, plus ER `settle` and `undelegate_player`. |
| **Fee vault** (pool vault) | `bdUXowwLoqs4pFr66GVuwNhK12FocgBfqBm3q1py8s7` | Pool liquidity vault PDA (eSPL `vault` PDA for the CRUSH mint, holds pool custody on the ER; `vaultEata = 7Hif89L3P7erqh5nYfpgvFHiVGM26kAZaLnGfYMd2us9`). **Note:** the app currently has no `platformFeeAccount` / private payment fees; this is the pool vault requested as “pool vault”, not a fee-charging account. |

Additional addresses (optional “+ Add another address”):

| Type | Address | Notes |
| --- | --- | --- |
| Deployer / upgrade authority | `HQXsiS3azRSrQJVgG2QP2rTN5TgDrLfh9paksiR7LdQN` | Program deploy + funded operator/player burners |
| Player wallet (demo player) | `6zLpcVPMGWumJHFoANrWK4q72uBemvemKLm1ZpRTUXoa` | Owns the `PlayerProfile` and signs ER `place_bet` / `request_pack` |
| Pool PDA | `vF1WGTSFHrYkS26hoCW8yS2XNoPs1AKYbML2SqTHL4e` | Pool state PDA `[b"pool", mint]` |
| PlayerProfile PDA | `DzuVTtKgvaxvtaFHg1qVwEprpZr6j87FTeXnUdcdjuBB` | Committed on Solana base layer (packs_opened=4) |
| Bet PDA | `FGoVyLkM1mvAMrtSXGuWfSMtAikUyQvvdGDGhnuLLCQS` | Reusable per-player bet account (delegated to ER) |
| CRUSH mint | `8h7yd75u9NTeyU68o2AoPrjerjNcEGnVVfmnDytPFGcm` | SPL token, 6 decimals, 100,000 seed + 10,000 player |
| SOL/USD ephemeral oracle | `ENYwebBThHzmzwPLAQvCucUTsjyfBSZdD9ViXksS4jPu` | Read by the program on the ER |
| VRF program | `Vrf1RNUjXmQGjmQrQLvJHs9SNkvDJEsRVFPkfSQUwGz` | MagicBlock VRF |
| VRF queue (ER) | `5hBR571xnXppuCPveTrctfTU7tJLSN94nq7kv7FRK5Tc` | Scoped request queue |
| ER validator | `MAS1Dt9qreoRMQ14YQuhg8UTZMMzDdKhmkZMECCzk57` | MagicBlock devnet ER validator |

### 1.10 Additional information (optional)

```text
Candle Rush — play-to-own market arcade on Solana (MagicBlock Solana Blitz v11 · Play the Market).

WHAT IS LIVE ON DEVNET
- Program G18D9neYu5nP8qf7LrbTuo6nkiNfjtpa931SWYheW1G3 (slot 535345863, SBPFv3, Agave CLI 4.5.0), ProgramData BXeoMieWQEVH3aBWgt22E36ynYYcrALd65qdG8ujGjYm.
- Full real flow executed on Solana Devnet + MagicBlock ER: pool init (100,000 CRUSH seed + delegated EATAs) -> init/delegate Bet + PlayerProfile + player EATA -> place_bet 100 CRUSH UP on ER -> settle on ER (loss recorded, BetSettled) -> request_pack + real VRF callback_pack -> undelegate_player commit to base -> browser Delegate to ER -> Rip a pack (VRF) -> Commit to Solana.
- Four real VRF callbacks observed: 332 ms (smoke script), 530 ms, 564 ms and 1087 ms (browser sessions). Cards pulled: Diamond Hands, Red Wedding, Green Candle, Red Wedding.
- Final committed base-layer PlayerProfile DzuVTtKgvaxvtaFHg1qVwEprpZr6j87FTeXnUdcdjuBB: packs_opened=4, wins=0, losses=1, ties=0, card_counts=[0,2,1,0,0,0,1,0], last_card=1 (#2 Red Wedding, Rare), pending_pack=false.

PROOF LINKS
- Deploy tx: https://explorer.solana.com/tx/3DdKeKTjNRqw6TDLTzQ4UfPMuh8RneP2ovW4gKnkjBPpLRaGB4oJhbCLZVLEX1SMvVBh4ydurB62KZhqMaCB6k7Q?cluster=devnet
- Initialize pool + delegate EATAs: https://explorer.solana.com/tx/5K4RGac7jap5Na62byYB5494zNAvyNt8aJLttNkxWv1FkEHZTD9vBc7XFtkLpvyuEKGPf9hYkYhhGwPcbJZiGdpn?cluster=devnet
- ER place_bet (100 CRUSH UP): https://explorer.solana.com/tx/3reBumopMpmed6gfG5yfRdEqTA2jLb1Xfh5odQDMmgpeNtRUoavgA6CqU9JEX8JakwvssvtcpsJ3vzfArYpzMiJQ?cluster=devnet
- ER settle (loss, profile updated): https://explorer.solana.com/tx/4noEkye88FjeUsCjNBD9Rk4zAgtVohwBB7e775DQ6z7GfYHDLsyPKtzGK8F56nRqidSVntZoFLbtrQWfBwYoFu8s?cluster=devnet
- ER request_pack (seed 42): https://explorer.solana.com/tx/2Pdn7F8SciCktVN4z8GrSqorbbGCtkJSuLAQinSeZygAj7p4d2C33S8E3eaR7fBEcWoH6TT8qPQ82zezS1AEkBqY?cluster=devnet
- ER callback_pack (real VRF, 332 ms): https://explorer.solana.com/tx/39CtfhbB8yiGG32KiGEf6j9G9zoDp6Dq4Y2R4ThRmN5h9CWHF33n7bythe4GKEw7i3bUf83iUdzZZcHaTZ6A96iS?cluster=devnet
- ER undelegate_player (commit to base): https://explorer.solana.com/tx/36rJCFq9QgW7yTC2BoWuE5vAfj95RxuJoeQi1Nzcc1EVuPQLx5z9VZrsALdyJWM3gK4ytqbZv4QDq5WkfcGU3Y7x?cluster=devnet
- Demo-video session (browser, real txs): delegate 3TYDTsR9Vy4EP5MavBrDfqHeKtqbcmsTExAwjdo8ZsmNikiFTfPQU8eMn6YbVt62MTLYA1EzCBD1vWanUBMmUnrd (base slot 535349036); request_pack 3ggxq5f9YMch8E3xzyRsScUjXR3htwZUeKDbaYnTjoBbvCj5CduV94KSmKRpK9JNduSK48xFZB1GrHXwtAvHUFkw (ER slot 1384290167); callback_pack 4h6iZRdKAri8c6CAqFdBnWRMh9QE6aiJKYWGT7QXcxKF41QysXMgkRciTDt1VXJzSyJNjwnn3fWKjdEEsDmBMhUE (ER slot 1384290169, seed 224, card #2 Red Wedding Rare); undelegate_player 4VxwodySmCTxaXy5sJAJpNPxiUG8NmZQ3zpKvZDZCdikEszxTvLGev12bTHdAKGzjD5H6hzvt5TtatBPev5Aw1yS (ER slot 1384292091); commit reflected on base layer in tx 4xnMdUxsqckeHe3iQDaAn4STQ3jxTfd1kQwHz78zvEjEoPMk321GWotPpiMPtVKos2LzYHGGXAaNUmMoyxMXQ6et (base slot 535349151).

REPO / DEMO
- Repo includes: Anchor program + IDL, MagicSVM Rust tests (5/5 passing), Vite/React frontend, real devnet smoke script (anchor/app/scripts/devnet-smoke.mjs), DEVNET_PROOF.md with every address/signature, README.md, SUBMISSION_KIT.md, demo/candle-rush-demo.mp4 (57s, 1440×900, H.264) and 3 real screenshots in demo/.
- The frontend signs with local burner keypairs in the browser (no wallet popup per action); the operator wallet EVNrmeFkqoJy3vVZVzeHGTU9nLUtvRDjjvYi22GYZ4aP pays base-layer fees and settles on the ER. No private payment fees are charged; the pool vault bdUXowwLoqs4pFr66GVuwNhK12FocgBfqBm3q1py8s7 is the delegated liquidity custody account.
- Tech: Anchor 1.0.2, Rust 1.89 (SBF), Agave 4.5.0, MagicBlock ephemeral-rollups-sdk 0.14.3 (anchor + vrf), Vite 6 + React 18 + TypeScript 5.8, @solana/web3.js, @solana/spl-token.
```

### 1.11 X account / team members

- **Your X account:** `@<YOUR_X_HANDLE>` (optional; tracked on the leaderboard)
- **Team members:** `<@TELEGRAM_HANDLE>` (optional; add with “+ Add team member”)

---

## 2. On-chain reference (full table)

| Account | Address | Explorer |
| --- | --- | --- |
| Program | `G18D9neYu5nP8qf7LrbTuo6nkiNfjtpa931SWYheW1G3` | https://explorer.solana.com/address/G18D9neYu5nP8qf7LrbTuo6nkiNfjtpa931SWYheW1G3?cluster=devnet |
| ProgramData | `BXeoMieWQEVH3aBWgt22E36ynYYcrALd65qdG8ujGjYm` | https://explorer.solana.com/address/BXeoMieWQEVH3aBWgt22E36ynYYcrALd65qdG8ujGjYm?cluster=devnet |
| Deployer / authority | `HQXsiS3azRSrQJVgG2QP2rTN5TgDrLfh9paksiR7LdQN` | https://explorer.solana.com/address/HQXsiS3azRSrQJVgG2QP2rTN5TgDrLfh9paksiR7LdQN?cluster=devnet |
| Operator / admin relayer | `EVNrmeFkqoJy3vVZVzeHGTU9nLUtvRDjjvYi22GYZ4aP` | https://explorer.solana.com/address/EVNrmeFkqoJy3vVZVzeHGTU9nLUtvRDjjvYi22GYZ4aP?cluster=devnet |
| Player wallet | `6zLpcVPMGWumJHFoANrWK4q72uBemvemKLm1ZpRTUXoa` | https://explorer.solana.com/address/6zLpcVPMGWumJHFoANrWK4q72uBemvemKLm1ZpRTUXoa?cluster=devnet |
| CRUSH mint | `8h7yd75u9NTeyU68o2AoPrjerjNcEGnVVfmnDytPFGcm` | https://explorer.solana.com/address/8h7yd75u9NTeyU68o2AoPrjerjNcEGnVVfmnDytPFGcm?cluster=devnet |
| Pool PDA | `vF1WGTSFHrYkS26hoCW8yS2XNoPs1AKYbML2SqTHL4e` | https://explorer.solana.com/address/vF1WGTSFHrYkS26hoCW8yS2XNoPs1AKYbML2SqTHL4e?cluster=devnet |
| Pool ATA / EATA | `Gq7d7ske5BhCLBGJtmDaZzVdesbL1nceNrSDeRF777Cr` / `5BMB3oUbcNAQoEL9HyCRJUnTma1cPxmpGkkLdKQssdG7` | https://explorer.solana.com/address/5BMB3oUbcNAQoEL9HyCRJUnTma1cPxmpGkkLdKQssdG7?cluster=devnet |
| Vault PDA (eSPL) | `bdUXowwLoqs4pFr66GVuwNhK12FocgBfqBm3q1py8s7` | https://explorer.solana.com/address/bdUXowwLoqs4pFr66GVuwNhK12FocgBfqBm3q1py8s7?cluster=devnet |
| Vault EATA / ATA | `7Hif89L3P7erqh5nYfpgvFHiVGM26kAZaLnGfYMd2us9` / `7tHPfUKfbvMexZxqktAxed61PSfibdHTdTpciGxotcsz` | https://explorer.solana.com/address/7Hif89L3P7erqh5nYfpgvFHiVGM26kAZaLnGfYMd2us9?cluster=devnet |
| Player ATA / EATA | `DLL99JEYuhm9qaeRzdemJw9M5WZ1iKehdaXw9VWaJjrn` | https://explorer.solana.com/address/DLL99JEYuhm9qaeRzdemJw9M5WZ1iKehdaXw9VWaJjrn?cluster=devnet |
| Bet PDA | `FGoVyLkM1mvAMrtSXGuWfSMtAikUyQvvdGDGhnuLLCQS` | https://explorer.solana.com/address/FGoVyLkM1mvAMrtSXGuWfSMtAikUyQvvdGDGhnuLLCQS?cluster=devnet |
| PlayerProfile PDA | `DzuVTtKgvaxvtaFHg1qVwEprpZr6j87FTeXnUdcdjuBB` | https://explorer.solana.com/address/DzuVTtKgvaxvtaFHg1qVwEprpZr6j87FTeXnUdcdjuBB?cluster=devnet |

---

## 3. Deployment checklist (human-run — not executed by agent)

### 3.1 GitHub push

The repo is already initialized locally with `git init` and secrets are gitignored (see §5). Nothing is committed yet.

```bash
cd /home/dchronos/codes/ex02/projects/candle-rush

# 1. Final secret check — must show ONLY safe files, no *keypair*.json, no *deployer*.json, no *smoke-state*.json
git status --short --ignored

# 2. Stage and review before committing
git add .
git status --short
git diff --cached --stat

# 3. Commit locally
git commit -m "Candle Rush — Solana Blitz v11 submission (program + frontend + devnet proof + demo video)"

# 4. Create a public GitHub repo and push (choose one)
gh repo create candle-rush --public --source=. --remote=origin --push
# OR:
# git remote add origin git@github.com:<YOUR_GITHUB_USER>/candle-rush.git
# git branch -M main && git push -u origin main
```

After pushing, verify on GitHub that these files are **absent**: `anchor/target/deploy/devnet-deployer.json`, `anchor/target/deploy/candle_rush-keypair.json`, `anchor/target/deploy/deploy-buffer.json`, `anchor/target/devnet-smoke-state.json`.

### 3.2 Vercel (recommended — zero config SPA)

1. Log in to https://vercel.com (human) → **Add New… → Project** → import the GitHub repo.
2. Settings:
   - **Root Directory:** `anchor/app`
   - **Framework Preset:** `Vite`
   - **Install Command:** `npm ci` (or `npm install`)
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
   - **Node.js Version:** `20.x` or newer
3. Optional environment variables (code defaults already match devnet, but explicit is safer):

```text
VITE_CANDLE_RUSH_PROGRAM_ID=G18D9neYu5nP8qf7LrbTuo6nkiNfjtpa931SWYheW1G3
VITE_PROVIDER_ENDPOINT=https://rpc.magicblock.app/devnet
VITE_EPHEMERAL_PROVIDER_ENDPOINT=https://devnet-as.magicblock.app
VITE_EPHEMERAL_WS_ENDPOINT=wss://devnet-as.magicblock.app
VITE_VALIDATOR=MAS1Dt9qreoRMQ14YQuhg8UTZMMzDdKhmkZMECCzk57
```

4. Deploy. CLI alternative (after `vercel login`):

```bash
cd /home/dchronos/codes/ex02/projects/candle-rush/anchor/app
npx vercel --prod
```

5. Smoke-check the deployed URL: open it, confirm **Arena live**, live SOL/USD price, and that the Devnet Proof tab lists the real addresses. Copy the URL into §1.5 and the description `https://dchronos.github.io/candle-rush/demo/candle-rush-demo.mp4`/`https://github.com/dchronos/candle-rush` placeholders as appropriate.

### 3.3 GitHub Pages (alternative)

GitHub Pages serves a project site under `https://<user>.github.io/candle-rush/`, so Vite needs a matching `base`:

```bash
cd /home/dchronos/codes/ex02/projects/candle-rush/anchor/app
npm ci
npx vite build --base=/candle-rush/
# publish dist/ to the gh-pages branch (human-run):
npx gh-pages -d dist
```

Then in GitHub → **Settings → Pages**: Source `Deploy from a branch`, Branch `gh-pages` / `/ (root)`. Site URL: `https://<YOUR_GITHUB_USER>.github.io/candle-rush/`.

Alternative: use a GitHub Actions workflow (`actions/upload-pages-artifact` + `actions/deploy-pages`) with the same `--base=/candle-rush/` build. Vercel is simpler because `base` stays `/`.

---

## 4. Demo video & assets

| Asset | Path | Specs / notes |
| --- | --- | --- |
| Demo video | `demo/candle-rush-demo.mp4` | **56.7 s**, 1440×900, H.264 High, yuv420p, 25 fps, ~3.1 MB. Intro card 3 s → real app session on devnet/ER/VRF (Arena → Devnet Proof Delegate to ER → Pack Rip real VRF → Collection → Leaderboard → Devnet Proof Commit to Solana + Explorer tx links) → outro card 4 s with Program ID + Solana Devnet. Silent (no audio track). Session proof: `DEVNET_PROOF.md` §5.1. |
| Screenshot Arena | `demo/arena.png` | 1440×1150, real devnet state |
| Screenshot Pack Rip | `demo/pack_rip.png` | 1440×1150, real VRF pack reveal |
| Screenshot Devnet Proof | `demo/devnet_proof.png` | 1440×1150, committed profile + addresses |

Suggested upload metadata (YouTube unlisted/public or Loom):

- **Title:** `Candle Rush — Play the Market on MagicBlock ER + VRF (Solana Blitz v11 demo)`
- **Description:** `Candle Rush is a play-to-own market arcade on Solana. Call the next 30-second SOL/USD candle UP or DOWN on MagicBlock's Ephemeral Rollup, settle against the live ephemeral oracle, rip a verifiable-random VRF Candle Pack into your on-chain PlayerProfile, and commit your streak + cards back to Solana. Program (devnet): G18D9neYu5nP8qf7LrbTuo6nkiNfjtpa931SWYheW1G3. Full proof: https://github.com/dchronos/candle-rush/blob/main/DEVNET_PROOF.md`
- **Tags:** `Solana`, `MagicBlock`, `Ephemeral Rollup`, `VRF`, `Solana Blitz`, `web3 game`, `DeFi`

---

## 5. Secret hygiene verification

`git init` was run locally (no remote, no commit, no push). `.gitignore` covers build output and all local key/state files. Verification commands and expected results:

```bash
cd /home/dchronos/codes/ex02/projects/candle-rush
git check-ignore -v \
  anchor/target/deploy/devnet-deployer.json \
  anchor/target/deploy/candle_rush-keypair.json \
  anchor/target/deploy/deploy-buffer.json \
  anchor/target/devnet-smoke-state.json \
  anchor/target/deploy-v3/candle_rush-keypair.json \
  anchor/target/deploy-v0/candle_rush-keypair.json

git status --ignored --short
git ls-files --others --exclude-standard   # files that would be staged by `git add .`
```

Rules in `.gitignore` that protect secrets:

```gitignore
# local keys / deploy artifacts / smoke state — NEVER commit
devnet-deployer.json
candle_rush-keypair.json
deploy-buffer.json
devnet-smoke-state.json
*keypair*.json
*secret*.json
*wallet*.json
anchor/target/
anchor/app/dist/
.env
.env.local
```

**Never paste private keys or `devnet-smoke-state.json` contents into the submission form, GitHub, chat or the video.** Only public addresses/signatures belong in `SUBMISSION_KIT.md`, `README.md`, `DEVNET_PROOF.md` and the form.

---

## 6. Final pre-submit checklist

- [ ] `git status --ignored --short` reviewed — zero secret files staged/tracked
- [ ] GitHub repo public and accessible; `DEVNET_PROOF.md`, `README.md`, `SUBMISSION_KIT.md`, `demo/` present
- [ ] Vercel (or GitHub Pages) URL live; Arena shows live price + on-chain profile
- [ ] `demo/candle-rush-demo.mp4` uploaded; `https://dchronos.github.io/candle-rush/demo/candle-rush-demo.mp4` replaced
- [ ] `https://dchronos.github.io/candle-rush/` and `https://github.com/dchronos/candle-rush` replaced in §1.5, §1.6, §1.7 and description LINKS
- [ ] Description char count ≤ 5000 (verify in form counter)
- [ ] Personal fields + prize wallet filled manually in the form
- [ ] Categories: `Games`, `DeFi`, `Consumer`
- [ ] On-chain addresses added: Program `G18D9…W1G3`, Wallet `EVNrme…Z4aP`, Fee vault/pool vault `bdUXow…y8s7` (+ optional extras)
- [ ] Explorer link: `https://explorer.solana.com/address/G18D9neYu5nP8qf7LrbTuo6nkiNfjtpa931SWYheW1G3?cluster=devnet`
- [ ] Human clicks **Submit** before `2026-12-22T10:00:00Z`
