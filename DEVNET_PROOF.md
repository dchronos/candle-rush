# Candle Rush — DEVNET PROOF

> Status: **CONCLUÍDO** — deploy real em Solana Devnet + bootstrap + rodada completa na MagicBlock Ephemeral Rollup (ER) + callback VRF real + commit (`undelegate_player`) para a base layer + screenshots reais do frontend + vídeo demo real (`demo/candle-rush-demo.mp4`) + `SUBMISSION_KIT.md`.
> Todos os endereços e signatures abaixo foram executados em rede real em **2026-12-20/21 UTC**. Nada é mock.

## 1. Deploy do programa

| Item | Valor |
| --- | --- |
| Cluster | Solana Devnet (`https://api.devnet.solana.com` / `https://rpc.magicblock.app/devnet`) |
| Program ID | `G18D9neYu5nP8qf7LrbTuo6nkiNfjtpa931SWYheW1G3` |
| ProgramData | `BXeoMieWQEVH3aBWgt22E36ynYYcrALd65qdG8ujGjYm` |
| Deploy slot | `535345863` |
| Deploy signature | `3DdKeKTjNRqw6TDLTzQ4UfPMuh8RneP2ovW4gKnkjBPpLRaGB4oJhbCLZVLEX1SMvVBh4ydurB62KZhqMaCB6k7Q` |
| CLI usada | Agave CLI v4.5.0 (`/tmp/agave-4.5.0/solana-release/bin/solana`), binário SBPFv3 (`--arch v3`) |
| Authority / Deployer | `HQXsiS3azRSrQJVgG2QP2rTN5TgDrLfh9paksiR7LdQN` |
| Deployer balance final | `5.751077425 SOL` |

- Deploy tx (Explorer): https://explorer.solana.com/tx/3DdKeKTjNRqw6TDLTzQ4UfPMuh8RneP2ovW4gKnkjBPpLRaGB4oJhbCLZVLEX1SMvVBh4ydurB62KZhqMaCB6k7Q?cluster=devnet
- Programa (Explorer): https://explorer.solana.com/address/G18D9neYu5nP8qf7LrbTuo6nkiNfjtpa931SWYheW1G3?cluster=devnet
- ProgramData (Explorer): https://explorer.solana.com/address/BXeoMieWQEVH3aBWgt22E36ynYYcrALd65qdG8ujGjYm?cluster=devnet
- Log on-chain confirmado: `Deployed program G18D9neYu5nP8qf7LrbTuo6nkiNfjtpa931SWYheW1G3`.

### Histórico curto das tentativas anteriores

As tentativas iniciais com o CLI do container `solanafoundation/anchor:v1.0.2` falharam por versão sBPF (`Detected sbpf_version required by the executable which are not enabled`) e rate limit de escrita em `api.devnet.solana.com`. O deploy final passou usando **Agave CLI v4.5.0** com o binário compilado para **SBPFv3**. O buffer antigo foi fechado e os lamports recuperados.

---

## 2. Endereços reais (deploy + bootstrap)

| Conta | Endereço | Explorer |
| --- | --- | --- |
| Program | `G18D9neYu5nP8qf7LrbTuo6nkiNfjtpa931SWYheW1G3` | https://explorer.solana.com/address/G18D9neYu5nP8qf7LrbTuo6nkiNfjtpa931SWYheW1G3?cluster=devnet |
| ProgramData | `BXeoMieWQEVH3aBWgt22E36ynYYcrALd65qdG8ujGjYm` | https://explorer.solana.com/address/BXeoMieWQEVH3aBWgt22E36ynYYcrALd65qdG8ujGjYm?cluster=devnet |
| Deployer wallet | `HQXsiS3azRSrQJVgG2QP2rTN5TgDrLfh9paksiR7LdQN` | https://explorer.solana.com/address/HQXsiS3azRSrQJVgG2QP2rTN5TgDrLfh9paksiR7LdQN?cluster=devnet |
| Operator / admin wallet | `EVNrmeFkqoJy3vVZVzeHGTU9nLUtvRDjjvYi22GYZ4aP` | https://explorer.solana.com/address/EVNrmeFkqoJy3vVZVzeHGTU9nLUtvRDjjvYi22GYZ4aP?cluster=devnet |
| Player / user wallet | `6zLpcVPMGWumJHFoANrWK4q72uBemvemKLm1ZpRTUXoa` | https://explorer.solana.com/address/6zLpcVPMGWumJHFoANrWK4q72uBemvemKLm1ZpRTUXoa?cluster=devnet |
| CRUSH mint (6 decimals) | `8h7yd75u9NTeyU68o2AoPrjerjNcEGnVVfmnDytPFGcm` | https://explorer.solana.com/address/8h7yd75u9NTeyU68o2AoPrjerjNcEGnVVfmnDytPFGcm?cluster=devnet |
| Admin CRUSH ATA | `2pwnYveXFuRNQz5ojkqz79egTgDzE5MUrFjD5vLCEJyA` | https://explorer.solana.com/address/2pwnYveXFuRNQz5ojkqz79egTgDzE5MUrFjD5vLCEJyA?cluster=devnet |
| User CRUSH ATA / EATA (delegada) | `DLL99JEYuhm9qaeRzdemJw9M5WZ1iKehdaXw9VWaJjrn` | https://explorer.solana.com/address/DLL99JEYuhm9qaeRzdemJw9M5WZ1iKehdaXw9VWaJjrn?cluster=devnet |
| Pool PDA | `vF1WGTSFHrYkS26hoCW8yS2XNoPs1AKYbML2SqTHL4e` | https://explorer.solana.com/address/vF1WGTSFHrYkS26hoCW8yS2XNoPs1AKYbML2SqTHL4e?cluster=devnet |
| Pool CRUSH ATA | `Gq7d7ske5BhCLBGJtmDaZzVdesbL1nceNrSDeRF777Cr` | https://explorer.solana.com/address/Gq7d7ske5BhCLBGJtmDaZzVdesbL1nceNrSDeRF777Cr?cluster=devnet |
| Pool EATA (delegada) | `5BMB3oUbcNAQoEL9HyCRJUnTma1cPxmpGkkLdKQssdG7` | https://explorer.solana.com/address/5BMB3oUbcNAQoEL9HyCRJUnTma1cPxmpGkkLdKQssdG7?cluster=devnet |
| Vault PDA (eSPL) | `bdUXowwLoqs4pFr66GVuwNhK12FocgBfqBm3q1py8s7` | https://explorer.solana.com/address/bdUXowwLoqs4pFr66GVuwNhK12FocgBfqBm3q1py8s7?cluster=devnet |
| Vault EATA (delegada) | `7Hif89L3P7erqh5nYfpgvFHiVGM26kAZaLnGfYMd2us9` | https://explorer.solana.com/address/7Hif89L3P7erqh5nYfpgvFHiVGM26kAZaLnGfYMd2us9?cluster=devnet |
| Vault CRUSH ATA | `7tHPfUKfbvMexZxqktAxed61PSfibdHTdTpciGxotcsz` | https://explorer.solana.com/address/7tHPfUKfbvMexZxqktAxed61PSfibdHTdTpciGxotcsz?cluster=devnet |
| Bet PDA | `FGoVyLkM1mvAMrtSXGuWfSMtAikUyQvvdGDGhnuLLCQS` | https://explorer.solana.com/address/FGoVyLkM1mvAMrtSXGuWfSMtAikUyQvvdGDGhnuLLCQS?cluster=devnet |
| PlayerProfile PDA | `DzuVTtKgvaxvtaFHg1qVwEprpZr6j87FTeXnUdcdjuBB` | https://explorer.solana.com/address/DzuVTtKgvaxvtaFHg1qVwEprpZr6j87FTeXnUdcdjuBB?cluster=devnet |

### Infra / programas externos

| Item | Endereço |
| --- | --- |
| Base RPC | `https://rpc.magicblock.app/devnet` |
| ER RPC | `https://devnet-as.magicblock.app` |
| ER WS | `wss://devnet-as.magicblock.app` |
| ER validator | `MAS1Dt9qreoRMQ14YQuhg8UTZMMzDdKhmkZMECCzk57` |
| SOL/USD ephemeral oracle | `ENYwebBThHzmzwPLAQvCucUTsjyfBSZdD9ViXksS4jPu` |
| VRF program | `Vrf1RNUjXmQGjmQrQLvJHs9SNkvDJEsRVFPkfSQUwGz` |
| VRF queue (ER) | `5hBR571xnXppuCPveTrctfTU7tJLSN94nq7kv7FRK5Tc` |
| VRF queue (base) | `Cuj97ggrhhidhbu39TijNVqE74xvKJ69gDervRUXAxGh` |
| Ephemeral SPL Token program | `SPLxh1LVZzEkX99H6rqYizhytLWPZVV296zyYDPagv2` |
| Delegation program | `DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh` |
| Magic program / context | `Magic11111111111111111111111111111111111111` / `MagicContext1111111111111111111111111111111` |

---

## 3. Bootstrap real na base layer

Todas as transações abaixo foram confirmadas na Solana Devnet. Script reproduzível: `anchor/app/scripts/devnet-smoke.mjs` (estado/segredos em `anchor/target/devnet-smoke-state.json`, gitignored).

| # | Ação | Signature | Explorer |
| --- | --- | --- | --- |
| 1 | Fundear operator (1.5 SOL) + player (0.5 SOL) a partir do deployer | `4AMZsYBQ8W5VXhoTkQWC3PFFjXMYSGVC492NnFUSgSFaE2zvUqPc28Srb2qmxoU9mAHaEpofB4RGEuHw5U74YZcS` | [tx](https://explorer.solana.com/tx/4AMZsYBQ8W5VXhoTkQWC3PFFjXMYSGVC492NnFUSgSFaE2zvUqPc28Srb2qmxoU9mAHaEpofB4RGEuHw5U74YZcS?cluster=devnet) |
| 2 | Criar mint CRUSH (6 decimais) | `9u8XiDfCc7z5CZby1FNexyUoL8Lu939ML2ceAZkYAAQMwH7Ay2HX3ZgvxKCcmVbbD9CSzDKvKjXZRY2S8NGWXNw` | [tx](https://explorer.solana.com/tx/9u8XiDfCc7z5CZby1FNexyUoL8Lu939ML2ceAZkYAAQMwH7Ay2HX3ZgvxKCcmVbbD9CSzDKvKjXZRY2S8NGWXNw?cluster=devnet) |
| 3 | Criar ATA do player | `2mxyDTxKYqgabHi5ydtV4uGrRo9wiP1dm88mVb8YA2zSrcfNWyBkxaufGg8Aeo65rsCW6EdmMGgcxxVquSgosFN1` | [tx](https://explorer.solana.com/tx/2mxyDTxKYqgabHi5ydtV4uGrRo9wiP1dm88mVb8YA2zSrcfNWyBkxaufGg8Aeo65rsCW6EdmMGgcxxVquSgosFN1?cluster=devnet) |
| 4 | Criar ATA do operator | `31vG1fHENUsnhKna3qhPLxKTHV2Jq2K5H7fo2KQ2ZAFDRXnCf9f36pqiWFEFeG6HZs9BepiHDnnMRYB3BoiPbaes` | [tx](https://explorer.solana.com/tx/31vG1fHENUsnhKna3qhPLxKTHV2Jq2K5H7fo2KQ2ZAFDRXnCf9f36pqiWFEFeG6HZs9BepiHDnnMRYB3BoiPbaes?cluster=devnet) |
| 5 | Mint 10,000 CRUSH para o player | `3pTdsrVRU5axHvFTqwLzJtkE7e1KgtD6EKXgJCC7vxrZtrPjLDGWwNrkVDKTXxBJWManoi8hvwNkntPnvqin5EHA` | [tx](https://explorer.solana.com/tx/3pTdsrVRU5axHvFTqwLzJtkE7e1KgtD6EKXgJCC7vxrZtrPjLDGWwNrkVDKTXxBJWManoi8hvwNkntPnvqin5EHA?cluster=devnet) |
| 6 | Mint 100,000 CRUSH para o operator (seed do pool) | `4S8QUV5gih5nzCXZeGwQ9hokPZ6rMCfdLnjPQX2o6ZfdbiEuzJnWsTGXsnVcRF3UotnvGYRtAXjviuAHwRuXL8D4` | [tx](https://explorer.solana.com/tx/4S8QUV5gih5nzCXZeGwQ9hokPZ6rMCfdLnjPQX2o6ZfdbiEuzJnWsTGXsnVcRF3UotnvGYRtAXjviuAHwRuXL8D4?cluster=devnet) |
| 7 | `initialize` — Pool PDA + vault/EATAs + seed 100,000 CRUSH + delegate EATAs → ER | `5K4RGac7jap5Na62byYB5494zNAvyNt8aJLttNkxWv1FkEHZTD9vBc7XFtkLpvyuEKGPf9hYkYhhGwPcbJZiGdpn` | [tx](https://explorer.solana.com/tx/5K4RGac7jap5Na62byYB5494zNAvyNt8aJLttNkxWv1FkEHZTD9vBc7XFtkLpvyuEKGPf9hYkYhhGwPcbJZiGdpn?cluster=devnet) |
| 8 | `initialize_bet` — cria Bet PDA | `okrVUSnF2SWDXwyU2Cn5EsuEdpDhh72FGfgw8TFy9ht88u8LNY1dvQ7X1yYkmHpsUS9puLLX9jH4YvDo51sHKuX` | [tx](https://explorer.solana.com/tx/okrVUSnF2SWDXwyU2Cn5EsuEdpDhh72FGfgw8TFy9ht88u8LNY1dvQ7X1yYkmHpsUS9puLLX9jH4YvDo51sHKuX?cluster=devnet) |
| 9 | `delegate_bet` — delega Bet → ER | `4sTTh5hNs3nvA1p8cnsG65mvwmDkK5GR9KbvvPG4fktb9fip1Gv6gATv9vZSY8jefZ4zX3vSK2WbcLN2hGYx7WeJ` | [tx](https://explorer.solana.com/tx/4sTTh5hNs3nvA1p8cnsG65mvwmDkK5GR9KbvvPG4fktb9fip1Gv6gATv9vZSY8jefZ4zX3vSK2WbcLN2hGYx7WeJ?cluster=devnet) |
| 10 | `initialize_player` — cria PlayerProfile PDA | `3jQEwudXTUG5DFDmgZzyh2gvVofVcE6JLRa2iJWPFNhxmN1nAKdgpKRQYH4vFXxauk3p9F9hvhWb2fwwgoxQ92fu` | [tx](https://explorer.solana.com/tx/3jQEwudXTUG5DFDmgZzyh2gvVofVcE6JLRa2iJWPFNhxmN1nAKdgpKRQYH4vFXxauk3p9F9hvhWb2fwwgoxQ92fu?cluster=devnet) |
| 11 | `delegate_player` — delega PlayerProfile → ER | `2M5xSF4mpDJS8Pwsd9FyMG41gm1MXVZXgcEKRYXhnEusseuE4WiJiwjT2URP3V2eMpJgp5qSZsmk7M1ZTvyQmurH` | [tx](https://explorer.solana.com/tx/2M5xSF4mpDJS8Pwsd9FyMG41gm1MXVZXgcEKRYXhnEusseuE4WiJiwjT2URP3V2eMpJgp5qSZsmk7M1ZTvyQmurH?cluster=devnet) |
| 12 | `delegateSpl` — delega o EATA do player (10,000 CRUSH) → ER | `5gSSLagQis5DXmwzv2kwBv76djmYBsDEjqVYpDW4ohkKf7kSE6N9p4gUJCZe7JZB3QT36dVmpvyykWyh891jyf4e` | [tx](https://explorer.solana.com/tx/5gSSLagQis5DXmwzv2kwBv76djmYBsDEjqVYpDW4ohkKf7kSE6N9p4gUJCZe7JZB3QT36dVmpvyykWyh891jyf4e?cluster=devnet) |

---

## 4. Rodada real na MagicBlock Ephemeral Rollup (ER) + VRF

As transações marcadas como **ER** foram executadas em `https://devnet-as.magicblock.app`. Os links do Solana Explorer são fornecidos como solicitado; signatures de ER podem não aparecer no indexador da base layer (o estado correspondente foi commitado na base — §5).

| # | Ação (layer) | Signature | Detalhes on-chain |
| --- | --- | --- | --- |
| 13 | `place_bet` (ER) — 100 CRUSH UP | `3reBumopMpmed6gfG5yfRdEqTA2jLb1Xfh5odQDMmgpeNtRUoavgA6CqU9JEX8JakwvssvtcpsJ3vzfArYpzMiJQ` | ~1.64s; `open_price=5897885130`, `expiry_ts=1797818803`, `stake=100000000`, `is_open=true` · [Explorer](https://explorer.solana.com/tx/3reBumopMpmed6gfG5yfRdEqTA2jLb1Xfh5odQDMmgpeNtRUoavgA6CqU9JEX8JakwvssvtcpsJ3vzfArYpzMiJQ?cluster=devnet) |
| 14 | `settle` (ER) — após 30s | `4noEkye88FjeUsCjNBD9Rk4zAgtVohwBB7e775DQ6z7GfYHDLsyPKtzGK8F56nRqidSVntZoFLbtrQWfBwYoFu8s` | ~0.83s; evento `BetSettled { won:false, tie:false, payout:0, streak:0 }`; perfil atualizado para `losses=1, wins=0, ties=0, streak=0`; Bet zerado · [Explorer](https://explorer.solana.com/tx/4noEkye88FjeUsCjNBD9Rk4zAgtVohwBB7e775DQ6z7GfYHDLsyPKtzGK8F56nRqidSVntZoFLbtrQWfBwYoFu8s?cluster=devnet) |
| 15 | `request_pack` (ER) — VRF seed 42 | `2Pdn7F8SciCktVN4z8GrSqorbbGCtkJSuLAQinSeZygAj7p4d2C33S8E3eaR7fBEcWoH6TT8qPQ82zezS1AEkBqY` | ~0.86s; `pending_pack=true`, request scoped na fila ER `5hBR…5Tc` · [Explorer](https://explorer.solana.com/tx/2Pdn7F8SciCktVN4z8GrSqorbbGCtkJSuLAQinSeZygAj7p4d2C33S8E3eaR7fBEcWoH6TT8qPQ82zezS1AEkBqY?cluster=devnet) |
| 16 | `callback_pack` (ER) — **callback VRF real** | `39CtfhbB8yiGG32KiGEf6j9G9zoDp6Dq4Y2R4ThRmN5h9CWHF33n7bythe4GKEw7i3bUf83iUdzZZcHaTZ6A96iS` | Callback real **332ms** após o request (slot ER `1384236105`); log `pack opened: seed=42 card=6 rarity=0`; evento `PackOpened { card:6, rarity:0, packs_opened:1, client_seed:42 }`; `pending_pack=false`, `card_counts[6]=1` · [Explorer](https://explorer.solana.com/tx/39CtfhbB8yiGG32KiGEf6j9G9zoDp6Dq4Y2R4ThRmN5h9CWHF33n7bythe4GKEw7i3bUf83iUdzZZcHaTZ6A96iS?cluster=devnet) |
| 17 | `undelegate_player` (ER) — commit → base layer | `36rJCFq9QgW7yTC2BoWuE5vAfj95RxuJoeQi1Nzcc1EVuPQLx5z9VZrsALdyJWM3gK4ytqbZv4QDq5WkfcGU3Y7x` | ~0.66s; commit visível na base em ~2.0s; `PlayerProfile` volta a ser owned por `G18D9…W1G3` com `losses=1, packs_opened=1, card_counts=[0,0,0,0,0,0,1,0]` · [Explorer](https://explorer.solana.com/tx/36rJCFq9QgW7yTC2BoWuE5vAfj95RxuJoeQi1Nzcc1EVuPQLx5z9VZrsALdyJWM3gK4ytqbZv4QDq5WkfcGU3Y7x?cluster=devnet) |

---

## 5. Interações reais pelo frontend (Playwright headless)

O frontend buildado (`vite preview`) foi aberto com o estado real do smoke (localStorage `candleRushMarketV1` com as keypairs/mint/ATAs reais) e executou transações de verdade no browser:

| # | Ação pelo browser | Layer | Signature | Detalhes |
| --- | --- | --- | --- | --- |
| 18 | Botão **Delegate to ER** (Devnet Proof) | base | `5wB9gSEwkMF3LgGPwahqfMcDUnSksLG1t3iwPrstm1dqocFVVSsKNoY5w3sn3gxqZgZmk4f9hCz6LjmSnMj16QUg` | `delegate_player` levou o PlayerProfile de volta à ER em ~161ms · [Explorer](https://explorer.solana.com/tx/5wB9gSEwkMF3LgGPwahqfMcDUnSksLG1t3iwPrstm1dqocFVVSsKNoY5w3sn3gxqZgZmk4f9hCz6LjmSnMj16QUg?cluster=devnet) |
| 19 | Botão **Rip a pack (VRF)** (Pack Rip) | ER | `3BdPXs8VdCX8FtaFDXYVesFuFKkj1uMmfsrPeiwrMn2y2A9CWD9UmkrKCmvToTKbc964yfLBD5wQFUTPibMbyYL1` | `request_pack` seed 184 (~383ms) · [Explorer](https://explorer.solana.com/tx/3BdPXs8VdCX8FtaFDXYVesFuFKkj1uMmfsrPeiwrMn2y2A9CWD9UmkrKCmvToTKbc964yfLBD5wQFUTPibMbyYL1?cluster=devnet) |
| 20 | Callback VRF real do pack do browser | ER | `3XbCViVFEgRJYgARDWmpKHWhoK9YrhuGN4oAQ632jekc1aiEoqbEmEnTWh3hR5LcnraJ4pcqnrhaQHceBd5Mup7n` | Slot ER `1384242417`; log `pack opened: seed=184 card=1 rarity=1`; `PackOpened { card:1, rarity:1, packs_opened:2, client_seed:184 }` → carta **#2 Red Wedding · Rare**; UI mostrou callback **530ms** · [Explorer](https://explorer.solana.com/tx/3XbCViVFEgRJYgARDWmpKHWhoK9YrhuGN4oAQ632jekc1aiEoqbEmEnTWh3hR5LcnraJ4pcqnrhaQHceBd5Mup7n?cluster=devnet) |
| 21 | Botão **Commit to Solana** (Devnet Proof) | ER | `qwfS4CCxJ9YjVaLc7m6gJRgcCUVtLJRfECYCob7YyCnHJwDPBY6mkUxgsLj1bWs2Z65EYtmNuXM5kXL1rdaXwqG` | `undelegate_player` (~353ms); perfil commitado na base com `packs_opened=2, losses=1, card_counts=[0,1,0,0,0,0,1,0], last_card=1 (#2), last_rarity=1 (Rare)` · [Explorer](https://explorer.solana.com/tx/qwfS4CCxJ9YjVaLc7m6gJRgcCUVtLJRfECYCob7YyCnHJwDPBY6mkUxgsLj1bWs2Z65EYtmNuXM5kXL1rdaXwqG?cluster=devnet) |

### Estado on-chain após a sessão dos screenshots (verificado após o commit)

**PlayerProfile na base layer** (`DzuVTtKgvaxvtaFHg1qVwEprpZr6j87FTeXnUdcdjuBB`, owner `G18D9neYu5nP8qf7LrbTuo6nkiNfjtpa931SWYheW1G3`, 90 bytes, slot base `535347264`):

```json
{
  "owner": "6zLpcVPMGWumJHFoANrWK4q72uBemvemKLm1ZpRTUXoa",
  "streak": 0,
  "bestStreak": 0,
  "wins": 0,
  "losses": 1,
  "ties": 0,
  "packsOpened": 2,
  "legendaryCount": 0,
  "cardCounts": [0, 1, 0, 0, 0, 0, 1, 0],
  "lastCard": 1,
  "lastRarity": 1,
  "pendingPack": false
}
```

**Pool na ER**: `min_stake=10,000,000` (10 CRUSH), `payout_bps=19,000` (1.9x), `bet_duration_seconds=30`, mint `8h7y…FGcm`.
**Bet na ER**: `is_open=false`, `stake=0`, `open_price=0` (zerado após settle).
**Saldos CRUSH (ER)**: player `9,900 CRUSH` (10,000 − 100 perdidos no bet), pool `100,100 CRUSH` (100,000 seed + 100 stake).
**Saldos SOL (base)**: deployer `5.751077425 SOL`, operator `1.47345206 SOL`, player `0.5 SOL`.

---

## 5.1 Sessão do vídeo demo (browser real, 2 takes)

O roteiro do vídeo executou o fluxo completo no browser contra o build de produção (`vite preview`) e o estado real de devnet/ER. Foram feitos 2 takes; o **take 2** é o usado em `demo/candle-rush-demo.mp4`.

| Take | Ação | Layer | Signature | Detalhes |
| --- | --- | --- | --- | --- |
| 1 | `delegate_player` | base | `5omweTAcMw5wsQCV76ApajLcKuYKzrZ36jSBYG91tDj9RM51bYe9mebHKqFidT5aZk4FF9nVWEpfdtFTx9AuxkTX` | slot base `535348661` · [Explorer](https://explorer.solana.com/tx/5omweTAcMw5wsQCV76ApajLcKuYKzrZ36jSBYG91tDj9RM51bYe9mebHKqFidT5aZk4FF9nVWEpfdtFTx9AuxkTX?cluster=devnet) |
| 1 | `request_pack` | ER | `2633CWZMcdaSXgv3CisFMWcenQwNUuWZkogB5Vb5fUs3HpqoqZPowibQ89f1Fos9WvtmuAqnLd7pDSY6BUTt8eaJ` | slot ER `1384281353` · [Explorer](https://explorer.solana.com/tx/2633CWZMcdaSXgv3CisFMWcenQwNUuWZkogB5Vb5fUs3HpqoqZPowibQ89f1Fos9WvtmuAqnLd7pDSY6BUTt8eaJ?cluster=devnet) |
| 1 | `callback_pack` (VRF real) | ER | — (não capturada no painel; log da UI: `seed=201 card=3 rarity=0`, callback **564ms**) | Carta **#3 Green Candle · Common**; perfil foi a `packs_opened=3` |
| 1 | `undelegate_player` | ER | `cKZLywtFkBbczo3VeGsxQpRC4gVjNK32iykY3mWhTN25oYoEC2X2rLU2LQ2umSSrxyH69RUPHqa5uG2y37Zd2EG` | slot ER `1384283641` · [Explorer](https://explorer.solana.com/tx/cKZLywtFkBbczo3VeGsxQpRC4gVjNK32iykY3mWhTN25oYoEC2X2rLU2LQ2umSSrxyH69RUPHqa5uG2y37Zd2EG?cluster=devnet) |
| 2 | `delegate_player` | base | `3TYDTsR9Vy4EP5MavBrDfqHeKtqbcmsTExAwjdo8ZsmNikiFTfPQU8eMn6YbVt62MTLYA1EzCBD1vWanUBMmUnrd` | slot base `535349036` · [Explorer](https://explorer.solana.com/tx/3TYDTsR9Vy4EP5MavBrDfqHeKtqbcmsTExAwjdo8ZsmNikiFTfPQU8eMn6YbVt62MTLYA1EzCBD1vWanUBMmUnrd?cluster=devnet) |
| 2 | `request_pack` (VRF seed 224) | ER | `3ggxq5f9YMch8E3xzyRsScUjXR3htwZUeKDbaYnTjoBbvCj5CduV94KSmKRpK9JNduSK48xFZB1GrHXwtAvHUFkw` | slot ER `1384290167` · [Explorer](https://explorer.solana.com/tx/3ggxq5f9YMch8E3xzyRsScUjXR3htwZUeKDbaYnTjoBbvCj5CduV94KSmKRpK9JNduSK48xFZB1GrHXwtAvHUFkw?cluster=devnet) |
| 2 | `callback_pack` (**callback VRF real**) | ER | `4h6iZRdKAri8c6CAqFdBnWRMh9QE6aiJKYWGT7QXcxKF41QysXMgkRciTDt1VXJzSyJNjwnn3fWKjdEEsDmBMhUE` | slot ER `1384290169` (2 slots após o request); log `pack opened: seed=224 card=1 rarity=1`; evento `PackOpened { card:1, rarity:1, packs_opened:4, client_seed:224 }`; UI mostrou callback **1087ms** · [Explorer](https://explorer.solana.com/tx/4h6iZRdKAri8c6CAqFdBnWRMh9QE6aiJKYWGT7QXcxKF41QysXMgkRciTDt1VXJzSyJNjwnn3fWKjdEEsDmBMhUE?cluster=devnet) |
| 2 | `undelegate_player` (commit → base) | ER | `4VxwodySmCTxaXy5sJAJpNPxiUG8NmZQ3zpKvZDZCdikEszxTvLGev12bTHdAKGzjD5H6hzvt5TtatBPev5Aw1yS` | slot ER `1384292091`; commit visível na base em `4xnMdUxsqckeHe3iQDaAn4STQ3jxTfd1kQwHz78zvEjEoPMk321GWotPpiMPtVKos2LzYHGGXAaNUmMoyxMXQ6et` (slot base `535349151`) · [Explorer ER](https://explorer.solana.com/tx/4VxwodySmCTxaXy5sJAJpNPxiUG8NmZQ3zpKvZDZCdikEszxTvLGev12bTHdAKGzjD5H6hzvt5TtatBPev5Aw1yS?cluster=devnet) · [Explorer base](https://explorer.solana.com/tx/4xnMdUxsqckeHe3iQDaAn4STQ3jxTfd1kQwHz78zvEjEoPMk321GWotPpiMPtVKos2LzYHGGXAaNUmMoyxMXQ6et?cluster=devnet) |

O take 2 abriu a carta **#2 Red Wedding · Rare** (`seed=224`) e terminou com o perfil commitado na base layer. Nenhum `pageerror` nas duas gravações; apenas `ERR_NETWORK_CHANGED` transitório em POSTs ao RPC da ER.

### Estado final on-chain após a sessão do vídeo

**PlayerProfile na base layer** (`DzuVTtKgvaxvtaFHg1qVwEprpZr6j87FTeXnUdcdjuBB`, owner `G18D9neYu5nP8qf7LrbTuo6nkiNfjtpa931SWYheW1G3`, 90 bytes, commit no slot base `535349151`):

```json
{
  "owner": "6zLpcVPMGWumJHFoANrWK4q72uBemvemKLm1ZpRTUXoa",
  "streak": 0,
  "bestStreak": 0,
  "wins": 0,
  "losses": 1,
  "ties": 0,
  "packsOpened": 4,
  "legendaryCount": 0,
  "cardCounts": [0, 2, 1, 0, 0, 0, 1, 0],
  "lastCard": 1,
  "lastRarity": 1,
  "pendingPack": false
}
```

**Saldos CRUSH (ER)**: player `9,900 CRUSH`, pool `100,100 CRUSH` (inalterados — packs não movem CRUSH).

---

## 6. Screenshots reais do frontend

Capturados com Playwright headless (Chromium, viewport 1440×1150) contra o build de produção em `vite preview`, conectados ao estado real acima. A única mensagem de console foram 2× `ERR_NETWORK_CHANGED` transitórios em POSTs ao RPC da ER durante a sessão; nenhum `pageerror`.

| Arquivo | Tela | O que mostra |
| --- | --- | --- |
| `demo/arena.png` | Arena | Preço SOL/USD ao vivo (`58.90930987`), carteira `9900 CRUSH`, pool `100100 CRUSH`, perfil on-chain na base (`0W · 1L · 0T`, `1` pack aberto), oracle slot `1384241757`, status `Profile on Solana base`. |
| `demo/pack_rip.png` | Pack Rip | Pack #2 aberto via VRF real no browser: carta **Red Wedding · Rare** (card #2), `Owned ×1`, callback **530ms**, seed **184**, log com signatures reais `5wB9…6QUg` e `3BdP…yYL1`. |
| `demo/devnet_proof.png` | Devnet Proof | PlayerProfile `on Solana base` com `packs_opened=2`, `losses=1`, `last_card #2 / rarity 1`, `card_counts [0,1,0,0,0,0,1,0]`, todos os endereços (Program, Pool, PlayerProfile, Bet, mint, carteiras, oracle, VRF) e as 3 transações da sessão do browser com links de Explorer. |

### Vídeo demo real (`demo/candle-rush-demo.mp4`)

- **56.7s**, 1440×900, H.264 High / yuv420p, 25 fps, ~3.1 MB, sem áudio, `+faststart` (pronto para YouTube/Loom/X/GitHub).
- Estrutura: cartela de abertura 3s (`Candle Rush — Play the Market on MagicBlock ER + VRF`) → sessão real no app (Arena ao vivo → Devnet Proof `Delegate to ER` → Pack Rip com VRF real → Collection → Leaderboard → Devnet Proof `Commit to Solana` + links de Explorer) → cartela final 4s com Program ID `G18D9neYu5nP8qf7LrbTuo6nkiNfjtpa931SWYheW1G3` + `Solana Devnet`.
- Gravado com Playwright Chromium (`record_video`) contra o build de produção em `vite preview`, com o estado real de devnet/ER e o cursor/legendas injetados via JS; cartelas geradas com PIL e montagem com `ffmpeg`. Take 2 descrito em §5.1.

---

## 7. Airdrop / funding do deployer (histórico)

O faucet público `api.devnet.solana.com` retorna `410 The RPC faucet is closed on this cluster`; `faucet.solana.com` exige login GitHub. O SOL devnet foi obtido via `requestAirdrop` de 1 SOL por pubkey nova em `https://rpc.magicblock.app/devnet` (5 chamadas diretas no deployer + 4 em carteiras efêmeras transferidas para o deployer).

| Airdrop direto no deployer (1 SOL) | Slot |
| --- | --- |
| `pYXScPha8HgiLuBno3tktNu4Pb7hSAY6wcEfV6Kkwjky64TzRfj8TESBSjHinK49R1a5SeAAnt15brgGbtJTscK` | 535339218 |
| `4KCJjqfUBi9ykaVHPr2pt2hYDW4uH1ZhsUrmQBMkra4FdR4n9mEFzzKqoAykZbKup3e96KKG6Trj7h21cE5jfaMG` | 535339244 |
| `65ibxLN8aKybyLigCEkHC5PhWtqCdRzKwtAk1WRfR8i5Lgaie2F9zx9iDjfspvZ3advmnEzabe1UULo3ZhBJg4d8` | 535339252 |
| `5UgZW4rPVDFUzn7p4YhouQNcav2PsZNFrsULKPYvRK1Pth6Q4ciMZ8hYYBxk3dWxr6XU1DnyJvmTFEfBXBwu3Ac4` | 535339261 |
| `47rpayrgrHPEauKJGqpN3xybP8ZfgTcMiidiC1ciwPQq2TfjvF461XNB2pAWNWKKs7n6yt16Hf3QjU9mF6PWN4Lw` | 535339267 |

| Carteira efêmera | Airdrop 1 SOL | Transferência 0.999995 SOL → deployer |
| --- | --- | --- |
| `GE4n4X4aaHSeQdhjg337d7e2Jd2DSoLxUkFc1uNooAYh` | `2RsoCmY2sisWRifQ7tjYip4DNXu13eUsrx6Zkfwx9cgKciSzBpXHMHTpP9bVQ9gNc2JU8SAJEPMpHGDCQZ7TMtuQ` | `39dFZzgPkundUc2oUBFSn6k4m1yvy5wjaujmPJwBbbYdt7hdLUuMpK9gotCYpJy5bT214j8WMEAEQW45FHUZCX6K` |
| `4wi6hfqK7SRqXa82XzgwZT7zQzJUtdZ1Cb7C9hbKmYCg` | `2mF2j4i9RK88VgTydyhNkETizKnh7x1SJAJFrdtBMF9AXakQV3Q5d3EVrez3ZEAC7YVAt6aRrc465MAU4jYL8uJo` | `4nXSauRqVJEoEXP975bmybPjNRHRhdBKAXgDYcGp3VcsH8ynMf6jLYrXh9mH157cu8yFLTsn1J4gLX1j9XjUM7Ci` |
| `9asAtT9Vx7BwbmJiCyykJbDbUVWVVcd7r3nLn8SrsHPH` | `38Lx5QFydQiaYqiyY3J8Lay5qTCzi3exH8KTQNfetXu8aniLWYxPFxc8QESaxCwM6ye84JLsCdqgoKqHDeVEkKAh` | `2gQhAV5HMwJ9X7bJkktYBsA9i1EXjj7WZnDN9QsE8JoGUEAvvET3AUB8aUPreBLw8T7YHQy2CKnumx4FHK6kYjDz` |
| `3y7wXPszDH5TXKDoa1BU9zY9cdKADStXXHDVWogmyh76` | `3TK77nnufz1uy6ogpeTQekWGWbAep35eYeYZ6eRyLAncrNLp3mUSWJKh9pQasm4qVMUucGbyHrhrxyDtjikH8NXF` | `5Zzhj7UKkEAkMzvNGcrB5DCGsvNMPJt8FpkBbop7JYVQF7c3TrZMr68CK2WYyR79wgLe7jUPv59w434bTDLFJaNx` |
