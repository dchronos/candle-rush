# Candle Rush — Anchor program

Anchor workspace for **Candle Rush**, a play-to-own market arcade on MagicBlock Ephemeral Rollups. See the [root README](../README.md) for the full pitch, architecture and submission notes.

- **Program:** `candle-rush` (`G18D9neYu5nP8qf7LrbTuo6nkiNfjtpa931SWYheW1G3`)
- **Source:** `programs/candle-rush/src/`
- **MagicSVM tests:** `tests-magicsvm-rs/tests/magicsvm.rs` (5 tests)
- **Frontend:** `app/` (Vite + React)

## Build & test

```bash
# program build (Anchor 1.0.2 / Solana 3.1.9 toolchain)
docker run --rm -v "$PWD/..:/work" -w /work/anchor \
  solanafoundation/anchor:v1.0.2 \
  bash -lc 'anchor build --ignore-keys'

# MagicSVM in-process tests (base layer + ER + VRF)
docker run --rm -v "$PWD/..:/work" -w /work/anchor \
  solanafoundation/anchor:v1.0.2 \
  bash -lc 'cargo +stable test --manifest-path tests-magicsvm-rs/Cargo.toml'
```

`cargo +stable` is required for MagicSVM: it needs a newer Rust than the 1.89 toolchain used for the SBF program build.

## Frontend

```bash
cd app
npm install
npm run dev     # https://rpc.magicblock.app/devnet + https://devnet-as.magicblock.app
npm run build   # tsc --noEmit && vite build
```

## Instruction surface

- `initialize(price_feed, price_feed_id, seed_amount, bet_duration_seconds, min_stake, payout_bps)` — create the pool, seed liquidity, delegate pool custody.
- `initialize_bet()` / `delegate_bet()` / `undelegate_bet()` — reusable per-user `Bet` PDA lifecycle.
- `initialize_player()` / `delegate_player()` / `undelegate_player()` — `PlayerProfile` PDA lifecycle (`[b"player", owner]`).
- `place_bet(direction, stake)` — ER instruction, reads the ephemeral oracle and opens the bet.
- `settle()` — ER instruction, settles against the oracle and updates the `PlayerProfile` streak/record.
- `request_pack(client_seed)` — ER instruction, requests scoped VRF randomness (ER queue `5hBR...`).
- `callback_pack(randomness, client_seed)` — VRF callback, rolls rarity + card and emits `PackOpened`.
