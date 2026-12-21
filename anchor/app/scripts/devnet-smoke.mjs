#!/usr/bin/env node
/**
 * Candle Rush — real devnet + MagicBlock Ephemeral Rollup + VRF smoke test.
 *
 * Executes the full Bloco 3 flow against live Solana devnet and MagicBlock ER:
 *   fund operator/player → create CRUSH mint + ATAs → initialize pool
 *   → initialize/delegate Bet, PlayerProfile, user EATA
 *   → place_bet on ER → settle on ER → request_pack (VRF) on ER
 *   → wait for real callback_pack → undelegate_player (commit to base layer)
 *
 * State and signatures are written to anchor/target/devnet-smoke-state.json
 * so the Playwright screenshot pass can seed localStorage with the real keys.
 */
import anchor from "@coral-xyz/anchor";
const { BN, Program } = anchor;
import {
  ASSOCIATED_TOKEN_PROGRAM_ID,
  MINT_SIZE,
  TOKEN_PROGRAM_ID,
  createAssociatedTokenAccountInstruction,
  createInitializeMintInstruction,
  createMintToInstruction,
  getAssociatedTokenAddressSync,
  getMinimumBalanceForRentExemptMint,
} from "@solana/spl-token";
import {
  ComputeBudgetProgram,
  Connection,
  Keypair,
  LAMPORTS_PER_SOL,
  PublicKey,
  SystemProgram,
  Transaction,
  VersionedTransaction,
} from "@solana/web3.js";
import {
  DELEGATION_PROGRAM_ID,
  delegateSpl,
  EPHEMERAL_SPL_TOKEN_PROGRAM_ID,
} from "@magicblock-labs/ephemeral-rollups-sdk";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const APP_DIR = path.resolve(__dirname, "..");
const PROJECT_DIR = path.resolve(APP_DIR, "../..");
const STATE_PATH = path.join(
  PROJECT_DIR,
  "anchor/target/devnet-smoke-state.json",
);
const DEPLOYER_PATH = path.join(
  PROJECT_DIR,
  "anchor/target/deploy/devnet-deployer.json",
);
const IDL_PATH = path.join(APP_DIR, "src/idl/candle_rush.json");

const PROGRAM_ID = new PublicKey(
  "G18D9neYu5nP8qf7LrbTuo6nkiNfjtpa931SWYheW1G3",
);
const BASE_ENDPOINT = "https://rpc.magicblock.app/devnet";
const ER_ENDPOINT = "https://devnet-as.magicblock.app";
const VALIDATOR = new PublicKey("MAS1Dt9qreoRMQ14YQuhg8UTZMMzDdKhmkZMECCzk57");
const VRF_PROGRAM_ID = new PublicKey(
  "Vrf1RNUjXmQGjmQrQLvJHs9SNkvDJEsRVFPkfSQUwGz",
);
const EPHEMERAL_VRF_QUEUE = new PublicKey(
  "5hBR571xnXppuCPveTrctfTU7tJLSN94nq7kv7FRK5Tc",
);
const SLOT_HASHES = new PublicKey(
  "SysvarS1otHashes111111111111111111111111111",
);
const MAGIC_PROGRAM_ID = new PublicKey(
  "Magic11111111111111111111111111111111111111",
);
const MAGIC_CONTEXT_ID = new PublicKey(
  "MagicContext1111111111111111111111111111111",
);
const SOL_PRICE_FEED = new PublicKey(
  "ENYwebBThHzmzwPLAQvCucUTsjyfBSZdD9ViXksS4jPu",
);

const CRUSH_DECIMALS = 6;
const ONE_CRUSH = 1_000_000;
const SEED_AMOUNT = 100_000 * ONE_CRUSH;
const USER_AMOUNT = 10_000 * ONE_CRUSH;
const MIN_STAKE = 10 * ONE_CRUSH;
const BET_DURATION_SECONDS = 30;
const PAYOUT_BPS = 19_000;
const BET_STAKE = 100 * ONE_CRUSH; // 100 CRUSH
const PACK_CLIENT_SEED = 42;

const idl = JSON.parse(fs.readFileSync(IDL_PATH, "utf8"));
const idlWithAddress = { ...idl, address: PROGRAM_ID.toBase58() };

const deployer = Keypair.fromSecretKey(
  Uint8Array.from(JSON.parse(fs.readFileSync(DEPLOYER_PATH, "utf8"))),
);
const state = loadOrInitState();
const admin = Keypair.fromSecretKey(Uint8Array.from(state.adminSecret));
const user = Keypair.fromSecretKey(Uint8Array.from(state.userSecret));

const baseConn = new Connection(BASE_ENDPOINT, "confirmed");
const erConn = new Connection(ER_ENDPOINT, "confirmed");

class KeypairWallet {
  constructor(payer) {
    this.payer = payer;
  }
  get publicKey() {
    return this.payer.publicKey;
  }
  async signTransaction(tx) {
    if (tx instanceof VersionedTransaction) tx.sign([this.payer]);
    else tx.partialSign(this.payer);
    return tx;
  }
  async signAllTransactions(txs) {
    return Promise.all(txs.map((tx) => this.signTransaction(tx)));
  }
}

function makeProgram(connection, payer) {
  const provider = new anchor.AnchorProvider(
    connection,
    new KeypairWallet(payer),
    anchor.AnchorProvider.defaultOptions(),
  );
  return new Program(idlWithAddress, provider);
}
const baseProgram = makeProgram(baseConn, admin);
const erProgram = makeProgram(erConn, admin);

function loadOrInitState() {
  if (fs.existsSync(STATE_PATH)) {
    try {
      const existing = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
      if (existing.programId === PROGRAM_ID.toBase58()) {
        console.log("Resuming state from", STATE_PATH);
        return existing;
      }
    } catch {
      // fall through
    }
  }
  const adminKp = Keypair.generate();
  const userKp = Keypair.generate();
  return {
    version: 1,
    createdAt: new Date().toISOString(),
    programId: PROGRAM_ID.toBase58(),
    baseEndpoint: BASE_ENDPOINT,
    erEndpoint: ER_ENDPOINT,
    deployer: deployer.publicKey.toBase58(),
    admin: adminKp.publicKey.toBase58(),
    user: userKp.publicKey.toBase58(),
    adminSecret: Array.from(adminKp.secretKey),
    userSecret: Array.from(userKp.secretKey),
    steps: {},
    transactions: [],
  };
}

function saveState() {
  fs.mkdirSync(path.dirname(STATE_PATH), { recursive: true });
  fs.writeFileSync(STATE_PATH, JSON.stringify(state, null, 2));
}

function pda(seeds, programId) {
  return PublicKey.findProgramAddressSync(seeds, programId)[0];
}
function poolPdaFor(mint) {
  return pda([Buffer.from("pool"), mint.toBuffer()], PROGRAM_ID);
}
function betPdaFor(owner) {
  return pda([Buffer.from("bet"), owner.toBuffer()], PROGRAM_ID);
}
function playerPdaFor(owner) {
  return pda([Buffer.from("player"), owner.toBuffer()], PROGRAM_ID);
}
function eataPda(owner, mint) {
  return pda([owner.toBuffer(), mint.toBuffer()], EPHEMERAL_SPL_TOKEN_PROGRAM_ID);
}
function vaultPda(mint) {
  return pda([mint.toBuffer()], EPHEMERAL_SPL_TOKEN_PROGRAM_ID);
}
function delegationBuffer(account, ownerProgram) {
  return pda([Buffer.from("buffer"), account.toBuffer()], ownerProgram);
}
function delegationRecord(account) {
  return pda(
    [Buffer.from("delegation"), account.toBuffer()],
    DELEGATION_PROGRAM_ID,
  );
}
function delegationMetadata(account) {
  return pda(
    [Buffer.from("delegation-metadata"), account.toBuffer()],
    DELEGATION_PROGRAM_ID,
  );
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function explorerTx(sig) {
  return `https://explorer.solana.com/tx/${sig}?cluster=devnet`;
}

async function getLogs(connection, sig) {
  try {
    const tx = await connection.getTransaction(sig, {
      commitment: "confirmed",
      maxSupportedTransactionVersion: 0,
    });
    return tx?.meta?.logMessages ?? [];
  } catch {
    return [];
  }
}

function decodeEvents(logs) {
  const out = [];
  for (const line of logs) {
    if (!line.startsWith("Program data: ")) continue;
    try {
      const decoded = erProgram.coder.events.decode(line.slice("Program data: ".length));
      if (decoded) out.push({ name: decoded.name, data: JSON.parse(JSON.stringify(decoded.data, (_k, v) => (typeof v === "bigint" ? v.toString() : v))) });
    } catch {
      // not an Anchor event
    }
  }
  return out;
}

async function confirmSignature(connection, signature, commitment, timeoutMs = 90_000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const res = await connection.getSignatureStatuses([signature], {
      searchTransactionHistory: true,
    });
    const status = res?.value?.[0];
    if (status?.err) {
      const logs = await getLogs(connection, signature);
      throw new Error(
        `Transaction ${signature} failed: ${JSON.stringify(status.err)}\n${logs.join("\n")}`,
      );
    }
    const conf = status?.confirmationStatus;
    const ok =
      commitment === "processed"
        ? conf === "processed" || conf === "confirmed" || conf === "finalized"
        : conf === "confirmed" || conf === "finalized";
    if (ok) return status;
    await sleep(500);
  }
  throw new Error(`Timed out waiting for ${signature} (${commitment})`);
}

async function sendTx(connection, transaction, feePayer, signers = [], opts = {}) {
  const { commitment = "confirmed", skipPreflight = false, label = "tx" } = opts;
  const blockhash = await connection.getLatestBlockhash(commitment);
  const signerMap = new Map();
  for (const s of [feePayer, ...signers]) signerMap.set(s.publicKey.toBase58(), s);
  transaction.feePayer = feePayer.publicKey;
  transaction.recentBlockhash = blockhash.blockhash;
  transaction.partialSign(...signerMap.values());
  const started = Date.now();
  const signature = await connection.sendRawTransaction(transaction.serialize(), {
    preflightCommitment: commitment,
    skipPreflight,
    maxRetries: 5,
  });
  await confirmSignature(connection, signature, commitment);
  const ms = Date.now() - started;
  console.log(`✓ ${label}: ${signature} (${ms}ms)`);
  return { signature, ms };
}

function record(step, result, extra = {}) {
  state.steps[step] = {
    signature: result?.signature ?? null,
    explorer: result?.signature ? explorerTx(result.signature) : null,
    ms: result?.ms ?? null,
    at: new Date().toISOString(),
    ...extra,
  };
  if (result?.signature) {
    state.transactions.push({
      step,
      layer: extra.layer ?? "base",
      signature: result.signature,
      explorer: explorerTx(result.signature),
      at: state.steps[step].at,
    });
  }
  saveState();
}

async function ensureFunded() {
  if (state.steps.fund?.signature) return;
  const [adminBal, userBal] = await Promise.all([
    baseConn.getBalance(admin.publicKey),
    baseConn.getBalance(user.publicKey),
  ]);
  if (adminBal >= 1 * LAMPORTS_PER_SOL && userBal >= 0.4 * LAMPORTS_PER_SOL) {
    console.log("✓ fund: already funded", adminBal / 1e9, userBal / 1e9);
    state.steps.fund = { signature: null, note: "already funded", at: new Date().toISOString() };
    saveState();
    return;
  }
  const tx = new Transaction().add(
    SystemProgram.transfer({ fromPubkey: deployer.publicKey, toPubkey: admin.publicKey, lamports: Math.floor(1.5 * LAMPORTS_PER_SOL) }),
    SystemProgram.transfer({ fromPubkey: deployer.publicKey, toPubkey: user.publicKey, lamports: Math.floor(0.5 * LAMPORTS_PER_SOL) }),
  );
  const res = await sendTx(baseConn, tx, deployer, [], { label: "fund admin 1.5 SOL + user 0.5 SOL" });
  record("fund", res, { layer: "base", adminLamports: Math.floor(1.5 * LAMPORTS_PER_SOL), userLamports: Math.floor(0.5 * LAMPORTS_PER_SOL) });
}

async function createMintAndAtas() {
  if (state.steps.createMint?.signature) return;
  const mint = Keypair.generate();
  state.mint = mint.publicKey.toBase58();
  const userAta = getAssociatedTokenAddressSync(mint.publicKey, user.publicKey);
  const adminAta = getAssociatedTokenAddressSync(mint.publicKey, admin.publicKey);
  state.userAta = userAta.toBase58();
  state.adminAta = adminAta.toBase58();
  const pool = poolPdaFor(mint.publicKey);
  const poolAta = getAssociatedTokenAddressSync(mint.publicKey, pool, true);
  const poolEata = eataPda(pool, mint.publicKey);
  const vault = vaultPda(mint.publicKey);
  const vaultEata = eataPda(vault, mint.publicKey);
  const vaultAta = getAssociatedTokenAddressSync(mint.publicKey, vault, true);
  const bet = betPdaFor(user.publicKey);
  const playerProfile = playerPdaFor(user.publicKey);
  Object.assign(state, {
    pool: pool.toBase58(),
    poolAta: poolAta.toBase58(),
    poolEata: poolEata.toBase58(),
    vault: vault.toBase58(),
    vaultEata: vaultEata.toBase58(),
    vaultAta: vaultAta.toBase58(),
    bet: bet.toBase58(),
    playerProfile: playerProfile.toBase58(),
  });
  saveState();

  const lamports = await getMinimumBalanceForRentExemptMint(baseConn);
  const tx = new Transaction().add(
    SystemProgram.createAccount({
      fromPubkey: admin.publicKey,
      newAccountPubkey: mint.publicKey,
      space: MINT_SIZE,
      lamports,
      programId: TOKEN_PROGRAM_ID,
    }),
    createInitializeMintInstruction(
      mint.publicKey,
      CRUSH_DECIMALS,
      admin.publicKey,
      null,
      TOKEN_PROGRAM_ID,
    ),
  );
  const res = await sendTx(baseConn, tx, admin, [mint], { label: "create CRUSH mint" });
  record("createMint", res, { layer: "base", mint: mint.publicKey.toBase58() });

  const ataUserTx = new Transaction().add(
    createAssociatedTokenAccountInstruction(admin.publicKey, userAta, user.publicKey, mint.publicKey),
  );
  record("createUserAta", await sendTx(baseConn, ataUserTx, admin, [], { label: "create user ATA" }), { layer: "base" });

  const ataAdminTx = new Transaction().add(
    createAssociatedTokenAccountInstruction(admin.publicKey, adminAta, admin.publicKey, mint.publicKey),
  );
  record("createAdminAta", await sendTx(baseConn, ataAdminTx, admin, [], { label: "create admin ATA" }), { layer: "base" });

  const mintUserTx = new Transaction().add(
    createMintToInstruction(mint.publicKey, userAta, admin.publicKey, USER_AMOUNT),
  );
  record("mintUser", await sendTx(baseConn, mintUserTx, admin, [], { label: "mint 10,000 CRUSH to user" }), { layer: "base" });

  const mintAdminTx = new Transaction().add(
    createMintToInstruction(mint.publicKey, adminAta, admin.publicKey, SEED_AMOUNT),
  );
  record("mintAdmin", await sendTx(baseConn, mintAdminTx, admin, [], { label: "mint 100,000 CRUSH to admin" }), { layer: "base" });
}

async function initializePool() {
  if (state.steps.initializePool?.signature) return;
  const mint = new PublicKey(state.mint);
  const pool = new PublicKey(state.pool);
  const tx = await baseProgram.methods
    .initialize(
      SOL_PRICE_FEED,
      Array.from(SOL_PRICE_FEED.toBytes()),
      new BN(SEED_AMOUNT),
      new BN(BET_DURATION_SECONDS),
      new BN(MIN_STAKE),
      new BN(PAYOUT_BPS),
    )
    .preInstructions([ComputeBudgetProgram.setComputeUnitLimit({ units: 1_000_000 })])
    .accountsPartial({
      admin: admin.publicKey,
      mint,
      pool,
      poolTokenAccount: new PublicKey(state.poolAta),
      adminTokenAccount: new PublicKey(state.adminAta),
      poolEphemeralAta: new PublicKey(state.poolEata),
      vault: new PublicKey(state.vault),
      vaultEphemeralAta: new PublicKey(state.vaultEata),
      vaultTokenAccount: new PublicKey(state.vaultAta),
      poolEataBuffer: delegationBuffer(new PublicKey(state.poolEata), EPHEMERAL_SPL_TOKEN_PROGRAM_ID),
      poolEataRecord: delegationRecord(new PublicKey(state.poolEata)),
      poolEataMetadata: delegationMetadata(new PublicKey(state.poolEata)),
      vaultEataBuffer: delegationBuffer(new PublicKey(state.vaultEata), EPHEMERAL_SPL_TOKEN_PROGRAM_ID),
      vaultEataRecord: delegationRecord(new PublicKey(state.vaultEata)),
      vaultEataMetadata: delegationMetadata(new PublicKey(state.vaultEata)),
      ephemeralTokenProgram: EPHEMERAL_SPL_TOKEN_PROGRAM_ID,
      delegationProgram: DELEGATION_PROGRAM_ID,
      tokenProgram: TOKEN_PROGRAM_ID,
      associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
      systemProgram: SystemProgram.programId,
    })
    .remainingAccounts([{ pubkey: VALIDATOR, isSigner: false, isWritable: false }])
    .transaction();
  record("initializePool", await sendTx(baseConn, tx, admin, [], { label: "initialize pool + delegate EATAs" }), { layer: "base" });
}

async function initAndDelegateBet() {
  const bet = new PublicKey(state.bet);
  if (!state.steps.initializeBet?.signature) {
    const tx = await baseProgram.methods
      .initializeBet()
      .accountsPartial({
        payer: admin.publicKey,
        user: user.publicKey,
        bet,
        systemProgram: SystemProgram.programId,
      })
      .transaction();
    record("initializeBet", await sendTx(baseConn, tx, admin, [], { label: "initialize Bet PDA" }), { layer: "base" });
  }
  if (!state.steps.delegateBet?.signature) {
    const tx = await baseProgram.methods
      .delegateBet()
      .accountsPartial({ payer: admin.publicKey, user: user.publicKey, bet })
      .remainingAccounts([{ pubkey: VALIDATOR, isSigner: false, isWritable: false }])
      .signers([user])
      .transaction();
    record("delegateBet", await sendTx(baseConn, tx, admin, [user], { label: "delegate Bet → ER" }), { layer: "base" });
  }
}

async function initAndDelegatePlayer() {
  const playerProfile = new PublicKey(state.playerProfile);
  if (!state.steps.initializePlayer?.signature) {
    const tx = await baseProgram.methods
      .initializePlayer()
      .accountsPartial({
        payer: admin.publicKey,
        user: user.publicKey,
        playerProfile,
        systemProgram: SystemProgram.programId,
      })
      .transaction();
    record("initializePlayer", await sendTx(baseConn, tx, admin, [], { label: "initialize PlayerProfile PDA" }), { layer: "base" });
  }
  if (!state.steps.delegatePlayer?.signature) {
    const tx = await baseProgram.methods
      .delegatePlayer()
      .accountsPartial({ payer: admin.publicKey, user: user.publicKey, playerProfile })
      .remainingAccounts([{ pubkey: VALIDATOR, isSigner: false, isWritable: false }])
      .signers([user])
      .transaction();
    record("delegatePlayer", await sendTx(baseConn, tx, admin, [user], { label: "delegate PlayerProfile → ER" }), { layer: "base" });
  }
}

async function delegateUserTokens() {
  if (state.steps.delegateUserTokens?.signature) return;
  const mint = new PublicKey(state.mint);
  const ixs = await delegateSpl(user.publicKey, mint, BigInt(USER_AMOUNT), {
    validator: VALIDATOR,
    idempotent: false,
    initVaultIfMissing: false,
    payer: admin.publicKey,
  });
  const tx = new Transaction().add(...ixs);
  record("delegateUserTokens", await sendTx(baseConn, tx, admin, [user], { label: "delegate user CRUSH EATA → ER" }), { layer: "base" });
}

async function waitForErAccount(pubkey, label, timeoutMs = 45_000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      const info = await erConn.getAccountInfo(pubkey, "confirmed");
      if (info) return info;
    } catch {
      // retry
    }
    await sleep(750);
  }
  throw new Error(`ER account ${label} (${pubkey.toBase58()}) not visible after ${timeoutMs}ms`);
}

async function placeBetOnEr() {
  if (state.steps.placeBet?.signature) return;
  const mint = new PublicKey(state.mint);
  const tx = await erProgram.methods
    .placeBet({ up: {} }, new BN(BET_STAKE))
    .accountsPartial({
      payer: user.publicKey,
      user: user.publicKey,
      mint,
      pool: new PublicKey(state.pool),
      bet: new PublicKey(state.bet),
      userTokenAccount: new PublicKey(state.userAta),
      poolTokenAccount: new PublicKey(state.poolAta),
      priceUpdate: SOL_PRICE_FEED,
      tokenProgram: TOKEN_PROGRAM_ID,
      sessionToken: null,
    })
    .signers([user])
    .transaction();
  const res = await sendTx(erConn, tx, user, [], { commitment: "processed", skipPreflight: true, label: "place_bet 100 CRUSH UP on ER" });
  const account = await erProgram.account.bet.fetch(new PublicKey(state.bet));
  const betSnapshot = {
    openPrice: account.openPrice.toString(),
    expiryTs: Number(account.expiryTs.toString()),
    direction: "up",
    stake: account.stake.toString(),
    isOpen: Boolean(account.isOpen),
  };
  record("placeBet", res, { layer: "er", bet: betSnapshot });
  state.betSnapshot = betSnapshot;
  saveState();
}

async function settleOnEr() {
  if (state.steps.settle?.signature) return;
  const mint = new PublicKey(state.mint);
  const bet = new PublicKey(state.bet);
  const expiryTs = state.betSnapshot?.expiryTs ?? Number((await erProgram.account.bet.fetch(bet)).expiryTs.toString());
  const waitMs = Math.max(0, (expiryTs + 2) * 1000 - Date.now());
  if (waitMs > 0) {
    console.log(`… waiting ${Math.ceil(waitMs / 1000)}s for ER candle expiry (${expiryTs})`);
    await sleep(waitMs);
  }
  const before = await erProgram.account.playerProfile.fetch(new PublicKey(state.playerProfile));
  let lastError;
  for (let attempt = 1; attempt <= 6; attempt++) {
    try {
      const tx = await erProgram.methods
        .settle()
        .accountsPartial({
          payer: admin.publicKey,
          user: user.publicKey,
          mint,
          pool: new PublicKey(state.pool),
          bet,
          playerProfile: new PublicKey(state.playerProfile),
          userTokenAccount: new PublicKey(state.userAta),
          poolTokenAccount: new PublicKey(state.poolAta),
          priceUpdate: SOL_PRICE_FEED,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .transaction();
      const res = await sendTx(erConn, tx, admin, [], { commitment: "processed", skipPreflight: true, label: "settle bet on ER" });
      const after = await erProgram.account.playerProfile.fetch(new PublicKey(state.playerProfile));
      const logs = await getLogs(erConn, res.signature);
      const events = decodeEvents(logs);
      const profile = {
        streak: Number(after.streak),
        bestStreak: Number(after.bestStreak),
        wins: Number(after.wins),
        losses: Number(after.losses),
        ties: Number(after.ties),
        packsOpened: Number(after.packsOpened),
        legendaryCount: Number(after.legendaryCount),
        cardCounts: Array.from({ length: 8 }, (_, i) => Number(after.cardCounts[i] ?? 0)),
        lastCard: Number(after.lastCard),
        lastRarity: Number(after.lastRarity),
        pendingPack: Boolean(after.pendingPack),
      };
      record("settle", res, {
        layer: "er",
        profileBefore: {
          wins: Number(before.wins),
          losses: Number(before.losses),
          ties: Number(before.ties),
          streak: Number(before.streak),
        },
        profileAfter: profile,
        events,
        logs: logs.filter((l) => l.includes("pack opened") || l.includes("BetSettled") || l.includes("Program data") || l.includes("Instruction: Settle")),
      });
      state.profileAfterSettle = profile;
      saveState();
      return;
    } catch (error) {
      lastError = error;
      const text = String(error);
      console.log(`settle attempt ${attempt} failed: ${text.split("\n")[0]}`);
      if (!text.includes("BetNotExpired") && !text.includes("Blockhash") && !text.includes("Timed out")) throw error;
      await sleep(2000);
    }
  }
  throw lastError;
}

async function requestPackOnEr() {
  if (state.steps.requestPack?.signature) return;
  const playerProfile = new PublicKey(state.playerProfile);
  const [programIdentity] = PublicKey.findProgramAddressSync(
    [Buffer.from("identity")],
    PROGRAM_ID,
  );
  const tx = await erProgram.methods
    .requestPack(PACK_CLIENT_SEED)
    .accountsPartial({
      payer: user.publicKey,
      playerProfile,
      oracleQueue: EPHEMERAL_VRF_QUEUE,
      programIdentity,
      vrfProgram: VRF_PROGRAM_ID,
      slotHashes: SLOT_HASHES,
      systemProgram: SystemProgram.programId,
    })
    .signers([user])
    .transaction();
  const res = await sendTx(erConn, tx, user, [], { commitment: "processed", skipPreflight: true, label: "request_pack (VRF) on ER" });
  record("requestPack", res, { layer: "er", clientSeed: PACK_CLIENT_SEED });
}

async function waitForVrfCallback() {
  if (state.steps.callbackPack?.signature) return;
  const playerProfile = new PublicKey(state.playerProfile);
  const requestSig = state.steps.requestPack.signature;
  const started = Date.now();
  console.log("… waiting for real VRF callback_pack on ER");
  let finalProfile = null;
  while (Date.now() - started < 120_000) {
    try {
      const account = await erProgram.account.playerProfile.fetch(playerProfile);
      if (!account.pendingPack && Number(account.packsOpened) >= 1) {
        finalProfile = account;
        break;
      }
    } catch {
      // retry
    }
    await sleep(1000);
  }
  if (!finalProfile) throw new Error("VRF callback did not land within 120s");
  const waitedMs = Date.now() - started;

  let callbackSig = null;
  let callbackLogs = [];
  let callbackSlot = null;
  try {
    const sigs = await erConn.getSignaturesForAddress(playerProfile, { limit: 25 });
    for (const item of sigs) {
      if (item.signature === requestSig) continue;
      const logs = await getLogs(erConn, item.signature);
      if (logs.some((l) => l.includes("pack opened:") || l.includes("Instruction: CallbackPack")) || logs.some((l) => l.includes("Program data:"))) {
        callbackSig = item.signature;
        callbackLogs = logs;
        callbackSlot = item.slot;
        break;
      }
    }
  } catch (error) {
    console.log("warning: could not locate callback signature:", String(error).slice(0, 200));
  }
  const events = decodeEvents(callbackLogs);
  const profile = {
    streak: Number(finalProfile.streak),
    bestStreak: Number(finalProfile.bestStreak),
    wins: Number(finalProfile.wins),
    losses: Number(finalProfile.losses),
    ties: Number(finalProfile.ties),
    packsOpened: Number(finalProfile.packsOpened),
    legendaryCount: Number(finalProfile.legendaryCount),
    cardCounts: Array.from({ length: 8 }, (_, i) => Number(finalProfile.cardCounts[i] ?? 0)),
    lastCard: Number(finalProfile.lastCard),
    lastRarity: Number(finalProfile.lastRarity),
    pendingPack: Boolean(finalProfile.pendingPack),
  };
  const result = callbackSig
    ? { signature: callbackSig, ms: waitedMs }
    : { signature: null, ms: waitedMs };
  record("callbackPack", result, {
    layer: "er",
    waitedMs,
    slot: callbackSlot,
    profile,
    events,
    logs: callbackLogs.filter((l) => l.includes("pack opened") || l.includes("Instruction: CallbackPack") || l.includes("Program data") || l.includes("VRF")),
  });
  if (callbackSig) {
    // record() only pushed a tx when signature existed; add explorer link
    state.steps.callbackPack.explorer = explorerTx(callbackSig);
  }
  state.profileAfterPack = profile;
  saveState();
}

async function undelegatePlayer() {
  if (state.steps.undelegatePlayer?.signature) return;
  const playerProfile = new PublicKey(state.playerProfile);
  const tx = await erProgram.methods
    .undelegatePlayer()
    .accountsPartial({
      payer: admin.publicKey,
      user: user.publicKey,
      playerProfile,
      magicProgram: MAGIC_PROGRAM_ID,
      magicContext: MAGIC_CONTEXT_ID,
    })
    .signers([user])
    .transaction();
  const res = await sendTx(erConn, tx, admin, [user], { commitment: "processed", skipPreflight: true, label: "undelegate_player (commit → base) on ER" });
  record("undelegatePlayer", res, { layer: "er" });
  // Wait for base layer to show the committed profile owned by the program.
  const started = Date.now();
  let baseInfo = null;
  let committed = null;
  while (Date.now() - started < 90_000) {
    baseInfo = await baseConn.getAccountInfo(playerProfile, "confirmed");
    if (baseInfo && baseInfo.owner.equals(PROGRAM_ID)) {
      try {
        committed = await baseProgram.account.playerProfile.fetch(playerProfile);
        if (Number(committed.packsOpened) >= 1) break;
      } catch {
        // retry
      }
    }
    await sleep(1000);
  }
  if (!baseInfo || !baseInfo.owner.equals(PROGRAM_ID) || !committed) {
    throw new Error("Base-layer PlayerProfile did not commit within 90s");
  }
  const profile = {
    owner: committed.owner.toBase58(),
    streak: Number(committed.streak),
    bestStreak: Number(committed.bestStreak),
    wins: Number(committed.wins),
    losses: Number(committed.losses),
    ties: Number(committed.ties),
    packsOpened: Number(committed.packsOpened),
    legendaryCount: Number(committed.legendaryCount),
    cardCounts: Array.from({ length: 8 }, (_, i) => Number(committed.cardCounts[i] ?? 0)),
    lastCard: Number(committed.lastCard),
    lastRarity: Number(committed.lastRarity),
    pendingPack: Boolean(committed.pendingPack),
    delegated: false,
  };
  state.steps.undelegatePlayer.commitWaitMs = Date.now() - started;
  state.steps.undelegatePlayer.baseOwner = baseInfo.owner.toBase58();
  state.steps.undelegatePlayer.baseSlot = baseInfo.slot ?? null;
  state.steps.undelegatePlayer.committedProfile = profile;
  state.finalProfile = profile;
  saveState();
  console.log(`✓ base-layer PlayerProfile committed: owner=${baseInfo.owner.toBase58()} packs=${profile.packsOpened} wins=${profile.wins} losses=${profile.losses} ties=${profile.ties}`);
}

async function main() {
  console.log("=== Candle Rush devnet smoke ===");
  console.log("deployer:", deployer.publicKey.toBase58(), "balance:", (await baseConn.getBalance(deployer.publicKey)) / LAMPORTS_PER_SOL, "SOL");
  console.log("admin:", admin.publicKey.toBase58());
  console.log("user:", user.publicKey.toBase58());
  console.log("program:", PROGRAM_ID.toBase58());

  const programInfo = await baseConn.getAccountInfo(PROGRAM_ID);
  if (!programInfo?.executable) throw new Error("Program is not deployed on base RPC");

  await ensureFunded();
  await createMintAndAtas();
  await initializePool();
  await initAndDelegateBet();
  await initAndDelegatePlayer();
  await delegateUserTokens();

  console.log("… waiting for delegated accounts on ER");
  await Promise.all([
    waitForErAccount(new PublicKey(state.poolEata), "pool EATA"),
    waitForErAccount(new PublicKey(state.vaultEata), "vault EATA"),
    waitForErAccount(new PublicKey(state.bet), "Bet"),
    waitForErAccount(new PublicKey(state.playerProfile), "PlayerProfile"),
    waitForErAccount(new PublicKey(state.userAta), "user EATA"),
  ]);

  await placeBetOnEr();
  await settleOnEr();
  await requestPackOnEr();
  await waitForVrfCallback();
  await undelegatePlayer();

  state.finishedAt = new Date().toISOString();
  state.deployerBalance = (await baseConn.getBalance(deployer.publicKey)) / LAMPORTS_PER_SOL;
  state.adminBalance = (await baseConn.getBalance(admin.publicKey)) / LAMPORTS_PER_SOL;
  state.userBalance = (await baseConn.getBalance(user.publicKey)) / LAMPORTS_PER_SOL;
  saveState();
  console.log("=== DONE ===");
  console.log(JSON.stringify({
    state: STATE_PATH,
    steps: Object.fromEntries(Object.entries(state.steps).map(([k, v]) => [k, v.signature ?? v.note ?? null])),
    finalProfile: state.finalProfile,
  }, null, 2));
}

main().catch((error) => {
  console.error("SMOKE FAILED:", error);
  saveState();
  process.exit(1);
});
