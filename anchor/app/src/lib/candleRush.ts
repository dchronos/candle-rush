import * as anchor from "@coral-xyz/anchor";
import {
  ASSOCIATED_TOKEN_PROGRAM_ID,
  createAssociatedTokenAccount,
  createMint,
  getAccount,
  getAssociatedTokenAddressSync,
  mintTo,
  TOKEN_PROGRAM_ID,
} from "@solana/spl-token";
import {
  Commitment,
  ComputeBudgetProgram,
  Connection,
  Keypair,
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
import { BN, Idl, Program } from "@coral-xyz/anchor";
import candleRushIdl from "../idl/candle_rush.json";

export type Direction = "up" | "down";

export type LogEntry = {
  id: number;
  tone: "info" | "success" | "error";
  message: string;
  signature?: string;
};

export type TransactionResult = {
  signature: string;
  sendMs: number;
};

export type ProfileSnapshot = {
  owner: string;
  streak: number;
  bestStreak: number;
  wins: number;
  losses: number;
  ties: number;
  packsOpened: number;
  legendaryCount: number;
  cardCounts: number[];
  lastCard: number;
  lastRarity: number;
  pendingPack: boolean;
  requestTs: number;
  delegated: boolean;
};

export type MarketSnapshot = {
  admin: string;
  user: string;
  adminSol: string;
  userSol: string;
  poolSol: string;
  mint?: string;
  pool: string;
  bet: string;
  playerProfile: string;
  priceFeed: string;
  userTokens: string;
  poolTokens: string;
  openPrice: string;
  currentPrice: string;
  payoutBps: string;
  minStake: string;
  betDurationSeconds: string;
  direction?: Direction;
  stake: string;
  expiry: string;
  isOpen: boolean;
  profile: ProfileSnapshot | null;
};

export type OraclePrice = {
  raw: string;
  display: string;
  exponent: number;
  publishTime: number;
  slot: string;
};

export type StoredMarket = {
  version: 1;
  programId?: string;
  adminSecret: number[];
  userSecret: number[];
  mint?: string;
  userAta?: string;
  poolAta?: string;
};

export type LeaderboardEntry = {
  owner: string;
  label: string;
  streak: number;
  bestStreak: number;
  wins: number;
  losses: number;
  ties: number;
  packsOpened: number;
  legendaryCount: number;
  cardCounts: number[];
  isLocal: boolean;
  isDemo: boolean;
};

type ProviderPair = {
  base: anchor.AnchorProvider;
  er: anchor.AnchorProvider;
  program: Program;
  erProgram: Program;
};

const MIN_OPERATOR_SOL = 0.25;

export const CRUSH_DECIMALS = 6;
export const ONE_CRUSH = 1_000_000;

const idlAddress = (candleRushIdl as Idl & { address?: string }).address;
export const PROGRAM_ID = new PublicKey(
  import.meta.env.VITE_CANDLE_RUSH_PROGRAM_ID ?? idlAddress,
);
export const BASE_ENDPOINT =
  import.meta.env.VITE_PROVIDER_ENDPOINT ?? "https://rpc.magicblock.app/devnet";
export const ER_ENDPOINT =
  import.meta.env.VITE_EPHEMERAL_PROVIDER_ENDPOINT ??
  "https://devnet-as.magicblock.app";
export const ER_WS_ENDPOINT =
  import.meta.env.VITE_EPHEMERAL_WS_ENDPOINT ??
  "wss://devnet-as.magicblock.app";
export const VALIDATOR = new PublicKey(
  import.meta.env.VITE_VALIDATOR ??
    "MAS1Dt9qreoRMQ14YQuhg8UTZMMzDdKhmkZMECCzk57",
);

export const VRF_PROGRAM_ID = new PublicKey(
  "Vrf1RNUjXmQGjmQrQLvJHs9SNkvDJEsRVFPkfSQUwGz",
);
export const EPHEMERAL_VRF_QUEUE = new PublicKey(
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

const STORAGE_KEY = "candleRushMarketV1";
export const ORACLE_SYMBOL = "SOL/USD";
export const SOL_PRICE_FEED = new PublicKey(
  "ENYwebBThHzmzwPLAQvCucUTsjyfBSZdD9ViXksS4jPu",
);
const POOL_SEED = Buffer.from("pool");
const BET_SEED = Buffer.from("bet");
const PLAYER_SEED = Buffer.from("player");

class KeypairWallet implements anchor.Wallet {
  constructor(readonly payer: Keypair) {}

  get publicKey() {
    return this.payer.publicKey;
  }

  async signTransaction<T extends Transaction | VersionedTransaction>(
    transaction: T,
  ): Promise<T> {
    if (transaction instanceof VersionedTransaction) {
      transaction.sign([this.payer]);
    } else {
      transaction.partialSign(this.payer);
    }
    return transaction;
  }

  async signAllTransactions<T extends Transaction | VersionedTransaction>(
    transactions: T[],
  ): Promise<T[]> {
    return Promise.all(
      transactions.map((transaction) => this.signTransaction(transaction)),
    );
  }
}

export function shortKey(value?: string | PublicKey | null) {
  if (!value) return "-";
  const text = typeof value === "string" ? value : value.toBase58();
  return `${text.slice(0, 4)}...${text.slice(-4)}`;
}

export function explorerTxUrl(signature: string) {
  return `https://explorer.solana.com/tx/${signature}?cluster=devnet`;
}

export function explorerAddressUrl(address: string) {
  return `https://explorer.solana.com/address/${address}?cluster=devnet`;
}

export function toRawCrush(amount: number): number {
  return Math.round(amount * ONE_CRUSH);
}

export function formatCrush(
  raw: string | number | bigint,
  maxFractionDigits = 2,
): string {
  let value: bigint;
  try {
    value = typeof raw === "bigint" ? raw : BigInt(raw);
  } catch {
    return "-";
  }
  const negative = value < 0n;
  const abs = negative ? -value : value;
  const whole = abs / BigInt(ONE_CRUSH);
  const fraction = abs % BigInt(ONE_CRUSH);
  const sign = negative ? "-" : "";
  if (fraction === 0n) return `${sign}${whole.toString()}`;
  const digits = fraction
    .toString()
    .padStart(CRUSH_DECIMALS, "0")
    .slice(0, maxFractionDigits)
    .replace(/0+$/, "");
  return `${sign}${whole.toString()}${digits ? `.${digits}` : ""}`;
}

function directionFromAccount(value: unknown): Direction | undefined {
  if (!value || typeof value !== "object") return undefined;
  if ("up" in value) return "up";
  if ("down" in value) return "down";
  return undefined;
}

export function loadOrCreateMarket(): StoredMarket {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored) {
    try {
      const market = JSON.parse(stored) as StoredMarket;
      if (market.programId === PROGRAM_ID.toBase58()) return market;
    } catch {
      // Malformed/partial JSON — fall through and reset rather than crash init.
    }
    localStorage.removeItem(STORAGE_KEY);
  }

  const market: StoredMarket = {
    version: 1,
    programId: PROGRAM_ID.toBase58(),
    adminSecret: Array.from(Keypair.generate().secretKey),
    userSecret: Array.from(Keypair.generate().secretKey),
  };
  saveMarket(market);
  return market;
}

export function saveMarket(market: StoredMarket) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(market));
}

export function resetStoredMarket() {
  localStorage.removeItem(STORAGE_KEY);
}

export function keypairs(market: StoredMarket) {
  return {
    admin: Keypair.fromSecretKey(Uint8Array.from(market.adminSecret)),
    user: Keypair.fromSecretKey(Uint8Array.from(market.userSecret)),
  };
}

export function pda(seeds: Buffer[], programId: PublicKey): PublicKey {
  return PublicKey.findProgramAddressSync(seeds, programId)[0];
}

export function priceFeed(): PublicKey {
  return SOL_PRICE_FEED;
}

export function poolPda(programId: PublicKey, mint: PublicKey): PublicKey {
  return pda([POOL_SEED, mint.toBuffer()], programId);
}

export function betPda(programId: PublicKey, user: PublicKey): PublicKey {
  return pda([BET_SEED, user.toBuffer()], programId);
}

export function playerPda(programId: PublicKey, owner: PublicKey): PublicKey {
  return pda([PLAYER_SEED, owner.toBuffer()], programId);
}

export function eata(owner: PublicKey, mint: PublicKey): PublicKey {
  return pda(
    [owner.toBuffer(), mint.toBuffer()],
    EPHEMERAL_SPL_TOKEN_PROGRAM_ID,
  );
}

export function vault(mint: PublicKey): PublicKey {
  return pda([mint.toBuffer()], EPHEMERAL_SPL_TOKEN_PROGRAM_ID);
}

export function delegationBuffer(
  account: PublicKey,
  ownerProgram: PublicKey,
): PublicKey {
  return pda([Buffer.from("buffer"), account.toBuffer()], ownerProgram);
}

export function delegationRecord(account: PublicKey): PublicKey {
  return pda(
    [Buffer.from("delegation"), account.toBuffer()],
    DELEGATION_PROGRAM_ID,
  );
}

export function delegationMetadata(account: PublicKey): PublicKey {
  return pda(
    [Buffer.from("delegation-metadata"), account.toBuffer()],
    DELEGATION_PROGRAM_ID,
  );
}

export function providers(market: StoredMarket): ProviderPair {
  const { admin } = keypairs(market);
  const wallet = new KeypairWallet(admin);
  const base = new anchor.AnchorProvider(
    new Connection(BASE_ENDPOINT, "confirmed"),
    wallet,
    anchor.AnchorProvider.defaultOptions(),
  );
  const er = new anchor.AnchorProvider(
    new Connection(ER_ENDPOINT, {
      commitment: "confirmed",
      wsEndpoint: ER_WS_ENDPOINT,
    }),
    wallet,
    anchor.AnchorProvider.defaultOptions(),
  );
  const idl = {
    ...candleRushIdl,
    address: PROGRAM_ID.toBase58(),
  } as Idl;
  const program = new Program(idl, base);
  const erProgram = new Program(idl, er);

  return { base, er, program, erProgram };
}

function formatOraclePrice(raw: bigint, exponent: number) {
  const scale = Math.abs(exponent);
  if (scale === 0) return raw.toString();
  const denominator = 10n ** BigInt(scale);
  const whole = raw / denominator;
  const fraction = (raw % denominator).toString().padStart(scale, "0");
  return `${whole}.${fraction}`.replace(/\.?0+$/, "");
}

// Accepted 8-byte account discriminators for the SOL/USD price feed. Both
// accounts share the PriceUpdateV2 field layout read below; validating the
// discriminator makes a wrong/corrupt account fail clearly instead of silently
// decoding garbage into the UI.
const PRICE_UPDATE_DISCRIMINATORS = [
  Buffer.from([234, 161, 14, 36, 172, 239, 15, 232]), // ephemeral oracle
  Buffer.from([34, 241, 35, 99, 157, 126, 244, 205]), // Pyth PriceUpdateV2
];

export function decodeOraclePrice(data: Buffer): OraclePrice {
  if (data.length < 133) {
    throw new Error("Oracle price account has invalid data");
  }
  const discriminator = data.subarray(0, 8);
  if (!PRICE_UPDATE_DISCRIMINATORS.some((d) => discriminator.equals(d))) {
    throw new Error("Oracle account is not a recognized price-update account");
  }

  // PriceUpdateV2 fields from pyth_solana_receiver_sdk, after the discriminator.
  const raw = data.readBigInt64LE(73);
  const exponent = data.readInt32LE(89);
  const publishTime = Number(data.readBigInt64LE(93));
  const slot = data.readBigUInt64LE(125).toString();

  return {
    raw: raw.toString(),
    display: formatOraclePrice(raw, exponent),
    exponent,
    publishTime,
    slot,
  };
}

export async function fetchOraclePrice(): Promise<OraclePrice> {
  const connection = new Connection(ER_ENDPOINT, {
    commitment: "confirmed",
    wsEndpoint: ER_WS_ENDPOINT,
  });
  const account = await connection.getAccountInfo(priceFeed(), "confirmed");
  if (!account) throw new Error(`${ORACLE_SYMBOL} oracle account not found`);
  return decodeOraclePrice(account.data);
}

export function subscribeOraclePrice(
  onPrice: (price: OraclePrice) => void,
  onError: (error: unknown) => void,
) {
  const connection = new Connection(ER_ENDPOINT, {
    commitment: "confirmed",
    wsEndpoint: ER_WS_ENDPOINT,
  });
  let subscriptionId: number | null = null;
  let disposed = false;

  fetchOraclePrice().then(onPrice).catch(onError);
  try {
    const id = connection.onAccountChange(
      priceFeed(),
      (account) => {
        try {
          onPrice(decodeOraclePrice(account.data));
        } catch (error) {
          onError(error);
        }
      },
      "confirmed",
    );
    if (disposed) {
      void connection.removeAccountChangeListener(id);
    } else {
      subscriptionId = id;
    }
  } catch (error) {
    onError(error);
  }

  return () => {
    disposed = true;
    if (subscriptionId !== null) {
      void connection.removeAccountChangeListener(subscriptionId);
    }
  };
}

async function maybeAirdrop(connection: Connection, publicKey: PublicKey) {
  const balance = await connection.getBalance(publicKey, "confirmed");
  if (balance > MIN_OPERATOR_SOL * anchor.web3.LAMPORTS_PER_SOL) return;
  try {
    const signature = await connection.requestAirdrop(
      publicKey,
      anchor.web3.LAMPORTS_PER_SOL,
    );
    await connection.confirmTransaction(signature, "confirmed");
  } catch (error) {
    throw new Error(
      [
        `Devnet faucet could not fund ${publicKey.toBase58()}.`,
        `Send at least ${MIN_OPERATOR_SOL} devnet SOL to this address and retry Initialize.`,
        error instanceof Error ? error.message : String(error),
      ].join(" "),
    );
  }
}

async function sendSignedTransaction(
  connection: Connection,
  transaction: Transaction,
  feePayer: Keypair,
  signers: Keypair[] = [],
  commitment: Commitment = "confirmed",
): Promise<TransactionResult> {
  const blockhash = await connection.getLatestBlockhash(commitment);
  const signerMap = new Map<string, Keypair>();
  [feePayer, ...signers].forEach((signer) =>
    signerMap.set(signer.publicKey.toBase58(), signer),
  );

  transaction.feePayer = feePayer.publicKey;
  transaction.recentBlockhash = blockhash.blockhash;
  transaction.partialSign(...signerMap.values());

  const sendStart = performance.now();
  const signature = await connection.sendRawTransaction(
    transaction.serialize(),
    {
      preflightCommitment: commitment,
      skipPreflight: true,
    },
  );
  const sendMs = performance.now() - sendStart;

  // A raw send returns a signature even when the transaction reverts on-chain,
  // which silently hides failures from the UI. Confirm it and surface the real
  // error (with program logs) so a failed action is never mistaken for success.
  const confirmation = await connection.confirmTransaction(
    {
      signature,
      blockhash: blockhash.blockhash,
      lastValidBlockHeight: blockhash.lastValidBlockHeight,
    },
    commitment,
  );
  if (confirmation.value.err) {
    throw new Error(
      await describeTransactionError(
        connection,
        signature,
        confirmation.value.err,
      ),
    );
  }

  return {
    signature,
    sendMs,
  };
}

async function describeTransactionError(
  connection: Connection,
  signature: string,
  err: unknown,
): Promise<string> {
  let logs: string[] | undefined;
  try {
    const tx = await connection.getTransaction(signature, {
      commitment: "confirmed",
      maxSupportedTransactionVersion: 0,
    });
    logs = tx?.meta?.logMessages ?? undefined;
  } catch {
    // Best effort — fall back to the raw error code below.
  }
  const anchorLine = logs?.find(
    (line) => line.includes("AnchorError") || line.includes("Error Message:"),
  );
  const detail = anchorLine ?? JSON.stringify(err);
  return `Transaction ${signature.slice(0, 8)}… failed: ${detail}`;
}

export async function bootstrapMarket(
  market: StoredMarket,
  options: {
    seedAmount: number;
    userAmount: number;
    durationSeconds: number;
    minStake: number;
    payoutBps: number;
    onLog: (entry: Omit<LogEntry, "id">) => void;
  },
): Promise<StoredMarket> {
  const nextMarket = { ...market };
  const { admin, user } = keypairs(nextMarket);
  const { base, program } = providers(nextMarket);
  const feed = priceFeed();
  const seedRaw = toRawCrush(options.seedAmount);
  const userRaw = toRawCrush(options.userAmount);
  const minStakeRaw = toRawCrush(options.minStake);

  options.onLog({ tone: "info", message: "Funding local operator wallets" });
  await Promise.all([
    maybeAirdrop(base.connection, admin.publicKey),
    maybeAirdrop(base.connection, user.publicKey),
  ]);

  options.onLog({ tone: "info", message: "Creating CRUSH token mint" });
  const mint = await createMint(
    base.connection,
    admin,
    admin.publicKey,
    null,
    CRUSH_DECIMALS,
  );
  const userAta = await createAssociatedTokenAccount(
    base.connection,
    admin,
    mint,
    user.publicKey,
  );
  const adminAta = await createAssociatedTokenAccount(
    base.connection,
    admin,
    mint,
    admin.publicKey,
  );
  const pool = poolPda(program.programId, mint);
  const poolAta = getAssociatedTokenAddressSync(mint, pool, true);
  const poolEata = eata(pool, mint);
  const vaultPda = vault(mint);
  const vaultEata = eata(vaultPda, mint);
  const vaultAta = getAssociatedTokenAddressSync(mint, vaultPda, true);

  await mintTo(base.connection, admin, mint, userAta, admin, userRaw);
  await mintTo(base.connection, admin, mint, adminAta, admin, seedRaw);

  options.onLog({
    tone: "info",
    message: `Using live ${ORACLE_SYMBOL} oracle`,
  });
  await fetchOraclePrice();

  options.onLog({ tone: "info", message: "Seeding CRUSH prediction pool" });
  const initializeTx = await (program as any).methods
    .initialize(
      feed,
      Array.from(feed.toBytes()),
      new BN(seedRaw),
      new BN(options.durationSeconds),
      new BN(minStakeRaw),
      new BN(options.payoutBps),
    )
    .preInstructions([
      ComputeBudgetProgram.setComputeUnitLimit({ units: 1_000_000 }),
    ])
    .accountsPartial({
      admin: admin.publicKey,
      mint,
      pool,
      poolTokenAccount: poolAta,
      adminTokenAccount: adminAta,
      poolEphemeralAta: poolEata,
      vault: vaultPda,
      vaultEphemeralAta: vaultEata,
      vaultTokenAccount: vaultAta,
      poolEataBuffer: delegationBuffer(
        poolEata,
        EPHEMERAL_SPL_TOKEN_PROGRAM_ID,
      ),
      poolEataRecord: delegationRecord(poolEata),
      poolEataMetadata: delegationMetadata(poolEata),
      vaultEataBuffer: delegationBuffer(
        vaultEata,
        EPHEMERAL_SPL_TOKEN_PROGRAM_ID,
      ),
      vaultEataRecord: delegationRecord(vaultEata),
      vaultEataMetadata: delegationMetadata(vaultEata),
      ephemeralTokenProgram: EPHEMERAL_SPL_TOKEN_PROGRAM_ID,
      delegationProgram: DELEGATION_PROGRAM_ID,
      tokenProgram: TOKEN_PROGRAM_ID,
      associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
      systemProgram: SystemProgram.programId,
    })
    .remainingAccounts([
      { pubkey: VALIDATOR, isSigner: false, isWritable: false },
    ])
    .transaction();
  await sendSignedTransaction(base.connection, initializeTx, admin);

  options.onLog({ tone: "info", message: "Preparing user bet account" });
  const bet = betPda(program.programId, user.publicKey);
  const initializeBetTx = await (program as any).methods
    .initializeBet()
    .accountsPartial({
      payer: admin.publicKey,
      user: user.publicKey,
      bet,
      systemProgram: SystemProgram.programId,
    })
    .transaction();
  await sendSignedTransaction(base.connection, initializeBetTx, admin);

  const delegateBetTx = await (program as any).methods
    .delegateBet()
    .accountsPartial({
      payer: admin.publicKey,
      user: user.publicKey,
      bet,
    })
    .remainingAccounts([
      { pubkey: VALIDATOR, isSigner: false, isWritable: false },
    ])
    .signers([user])
    .transaction();
  await sendSignedTransaction(base.connection, delegateBetTx, admin, [user]);

  options.onLog({ tone: "info", message: "Creating on-chain player profile" });
  const playerProfile = playerPda(program.programId, user.publicKey);
  const initializePlayerTx = await (program as any).methods
    .initializePlayer()
    .accountsPartial({
      payer: admin.publicKey,
      user: user.publicKey,
      playerProfile,
      systemProgram: SystemProgram.programId,
    })
    .transaction();
  await sendSignedTransaction(base.connection, initializePlayerTx, admin);

  const delegatePlayerTx = await (program as any).methods
    .delegatePlayer()
    .accountsPartial({
      payer: admin.publicKey,
      user: user.publicKey,
      playerProfile,
    })
    .remainingAccounts([
      { pubkey: VALIDATOR, isSigner: false, isWritable: false },
    ])
    .signers([user])
    .transaction();
  await sendSignedTransaction(base.connection, delegatePlayerTx, admin, [
    user,
  ]);

  const delegateUserIxs = await delegateSpl(
    user.publicKey,
    mint,
    BigInt(userRaw),
    {
      validator: VALIDATOR,
      idempotent: false,
      initVaultIfMissing: false,
      payer: admin.publicKey,
    },
  );
  await sendSignedTransaction(
    base.connection,
    new Transaction().add(...delegateUserIxs),
    admin,
    [user],
  );

  nextMarket.mint = mint.toBase58();
  nextMarket.userAta = userAta.toBase58();
  nextMarket.poolAta = poolAta.toBase58();
  saveMarket(nextMarket);
  options.onLog({ tone: "success", message: "Arena is ready" });
  return nextMarket;
}

export async function placeBet(
  market: StoredMarket,
  direction: Direction,
  stakeCrush: number,
): Promise<TransactionResult> {
  if (!market.mint || !market.userAta || !market.poolAta) {
    throw new Error("Arena setup is incomplete");
  }
  const { admin, user } = keypairs(market);
  const { er, erProgram } = providers(market);
  const mint = new PublicKey(market.mint);
  const pool = poolPda(erProgram.programId, mint);
  const bet = betPda(erProgram.programId, user.publicKey);
  const poolTokenAccount = new PublicKey(market.poolAta);
  const userTokenAccount = new PublicKey(market.userAta);

  const transaction = await (erProgram as any).methods
    .placeBet(direction === "up" ? { up: {} } : { down: {} }, new BN(toRawCrush(stakeCrush)))
    .accountsPartial({
      payer: user.publicKey,
      user: user.publicKey,
      mint,
      pool,
      bet,
      userTokenAccount,
      poolTokenAccount,
      priceUpdate: priceFeed(),
      tokenProgram: TOKEN_PROGRAM_ID,
      sessionToken: null,
    })
    .signers([user])
    .transaction();
  return sendSignedTransaction(
    er.connection,
    transaction,
    admin,
    [user],
    "processed",
  );
}

export async function settleBet(
  market: StoredMarket,
): Promise<TransactionResult> {
  if (!market.mint || !market.userAta || !market.poolAta) {
    throw new Error("Arena setup is incomplete");
  }
  const { admin, user } = keypairs(market);
  const { er, erProgram } = providers(market);
  const mint = new PublicKey(market.mint);
  const pool = poolPda(erProgram.programId, mint);
  const bet = betPda(erProgram.programId, user.publicKey);
  const playerProfile = playerPda(erProgram.programId, user.publicKey);

  const transaction = await (erProgram as any).methods
    .settle()
    .accountsPartial({
      payer: admin.publicKey,
      user: user.publicKey,
      mint,
      pool,
      bet,
      playerProfile,
      userTokenAccount: new PublicKey(market.userAta),
      poolTokenAccount: new PublicKey(market.poolAta),
      priceUpdate: priceFeed(),
      tokenProgram: TOKEN_PROGRAM_ID,
    })
    .transaction();
  return sendSignedTransaction(
    er.connection,
    transaction,
    admin,
    [],
    "processed",
  );
}

function normalizeProfile(account: any, delegated: boolean): ProfileSnapshot {
  return {
    owner: account.owner.toBase58(),
    streak: Number(account.streak),
    bestStreak: Number(account.bestStreak),
    wins: Number(account.wins),
    losses: Number(account.losses),
    ties: Number(account.ties),
    packsOpened: Number(account.packsOpened),
    legendaryCount: Number(account.legendaryCount),
    cardCounts: Array.from({ length: 8 }, (_, i) =>
      Number(account.cardCounts?.[i] ?? 0),
    ),
    lastCard: Number(account.lastCard),
    lastRarity: Number(account.lastRarity),
    pendingPack: Boolean(account.pendingPack),
    requestTs: Number(account.requestTs?.toString?.() ?? account.requestTs ?? 0),
    delegated,
  };
}

/** Reads the local player's profile from whichever layer currently owns it. */
export async function fetchProfile(
  market: StoredMarket,
): Promise<ProfileSnapshot | null> {
  const { base, erProgram, program } = providers(market);
  const { user } = keypairs(market);
  const profile = playerPda(program.programId, user.publicKey);

  let delegated = false;
  try {
    const info = await base.connection.getAccountInfo(profile, "confirmed");
    delegated = Boolean(info && info.owner.equals(DELEGATION_PROGRAM_ID));
  } catch {
    delegated = false;
  }

  if (delegated) {
    try {
      const account = await (erProgram as any).account.playerProfile.fetch(
        profile,
      );
      return normalizeProfile(account, true);
    } catch {
      return null;
    }
  }

  try {
    const account = await (program as any).account.playerProfile.fetch(profile);
    return normalizeProfile(account, false);
  } catch {
    try {
      const account = await (erProgram as any).account.playerProfile.fetch(
        profile,
      );
      return normalizeProfile(account, false);
    } catch {
      return null;
    }
  }
}

/** Requests VRF randomness on the ER to open a Candle Pack. */
export async function requestPack(
  market: StoredMarket,
  clientSeed: number,
): Promise<TransactionResult> {
  const { user } = keypairs(market);
  const { er, erProgram } = providers(market);
  const playerProfile = playerPda(erProgram.programId, user.publicKey);
  const [programIdentity] = PublicKey.findProgramAddressSync(
    [Buffer.from("identity")],
    PROGRAM_ID,
  );

  const transaction = await (erProgram as any).methods
    .requestPack(clientSeed)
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
  return sendSignedTransaction(
    er.connection,
    transaction,
    user,
    [],
    "processed",
  );
}

const sleep = (ms: number) =>
  new Promise((resolve) => window.setTimeout(resolve, ms));

/**
 * Polls the ER profile until the VRF callback has recorded the new card
 * (`pendingPack` cleared and `packsOpened` incremented).
 */
export async function waitForPack(
  market: StoredMarket,
  previousPacksOpened: number,
  timeoutMs = 25_000,
): Promise<{ profile: ProfileSnapshot; waitedMs: number }> {
  const started = performance.now();
  while (performance.now() - started < timeoutMs) {
    const profile = await fetchProfile(market);
    if (
      profile &&
      !profile.pendingPack &&
      profile.packsOpened > previousPacksOpened
    ) {
      return { profile, waitedMs: performance.now() - started };
    }
    await sleep(350);
  }
  throw new Error(
    "VRF callback has not landed yet. The pack request is still pending on the ER — try again in a moment.",
  );
}

/** Commits the PlayerProfile back to Solana and undelegates it from the ER. */
export async function commitPlayer(
  market: StoredMarket,
): Promise<TransactionResult> {
  const { admin, user } = keypairs(market);
  const { er, erProgram } = providers(market);
  const playerProfile = playerPda(erProgram.programId, user.publicKey);

  const transaction = await (erProgram as any).methods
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
  return sendSignedTransaction(
    er.connection,
    transaction,
    admin,
    [user],
    "processed",
  );
}

/** Delegates the PlayerProfile from the base layer back to the ER. */
export async function delegatePlayer(
  market: StoredMarket,
): Promise<TransactionResult> {
  const { admin, user } = keypairs(market);
  const { base, program } = providers(market);
  const playerProfile = playerPda(program.programId, user.publicKey);

  const transaction = await (program as any).methods
    .delegatePlayer()
    .accountsPartial({
      payer: admin.publicKey,
      user: user.publicKey,
      playerProfile,
    })
    .remainingAccounts([
      { pubkey: VALIDATOR, isSigner: false, isWritable: false },
    ])
    .signers([user])
    .transaction();
  return sendSignedTransaction(base.connection, transaction, admin, [user]);
}

const DEMO_RIVALS: Omit<LeaderboardEntry, "isLocal" | "isDemo">[] = [
  {
    owner: "demo-diamond-degen",
    label: "DiamondDegen",
    streak: 4,
    bestStreak: 7,
    wins: 23,
    losses: 9,
    ties: 2,
    packsOpened: 41,
    legendaryCount: 2,
    cardCounts: [9, 8, 7, 5, 4, 3, 3, 2],
  },
  {
    owner: "demo-rug-radar",
    label: "RugRadar",
    streak: 0,
    bestStreak: 5,
    wins: 17,
    losses: 11,
    ties: 1,
    packsOpened: 28,
    legendaryCount: 1,
    cardCounts: [7, 5, 5, 4, 3, 2, 1, 1],
  },
  {
    owner: "demo-green-candle",
    label: "GreenCandle",
    streak: 2,
    bestStreak: 4,
    wins: 12,
    losses: 6,
    ties: 3,
    packsOpened: 19,
    legendaryCount: 1,
    cardCounts: [5, 4, 4, 2, 2, 1, 1, 0],
  },
  {
    owner: "demo-paper-hands",
    label: "PaperHands",
    streak: 0,
    bestStreak: 2,
    wins: 6,
    losses: 14,
    ties: 1,
    packsOpened: 11,
    legendaryCount: 0,
    cardCounts: [4, 3, 2, 1, 1, 0, 0, 0],
  },
];

/**
 * Builds the leaderboard from on-chain PlayerProfiles (base layer scan) plus
 * the local player's live profile. Demo rivals fill the board while the devnet
 * program is still young and are clearly tagged in the UI.
 */
export async function fetchLeaderboard(
  market: StoredMarket,
  localProfile: ProfileSnapshot | null,
): Promise<LeaderboardEntry[]> {
  const { program } = providers(market);
  const { user } = keypairs(market);
  const entries: LeaderboardEntry[] = [];
  const seen = new Set<string>();

  if (localProfile) {
    entries.push({
      owner: localProfile.owner,
      label: shortKey(localProfile.owner),
      streak: localProfile.streak,
      bestStreak: localProfile.bestStreak,
      wins: localProfile.wins,
      losses: localProfile.losses,
      ties: localProfile.ties,
      packsOpened: localProfile.packsOpened,
      legendaryCount: localProfile.legendaryCount,
      cardCounts: localProfile.cardCounts,
      isLocal: true,
      isDemo: false,
    });
    seen.add(localProfile.owner);
  }

  try {
    const accounts = await (program as any).account.playerProfile.all();
    for (const item of accounts) {
      const p = normalizeProfile(item.account, false);
      if (seen.has(p.owner)) continue;
      seen.add(p.owner);
      entries.push({
        owner: p.owner,
        label: shortKey(p.owner),
        streak: p.streak,
        bestStreak: p.bestStreak,
        wins: p.wins,
        losses: p.losses,
        ties: p.ties,
        packsOpened: p.packsOpened,
        legendaryCount: p.legendaryCount,
        cardCounts: p.cardCounts,
        isLocal: p.owner === user.publicKey.toBase58(),
        isDemo: false,
      });
    }
  } catch (error) {
    console.debug("Leaderboard scan failed:", error);
  }

  for (const rival of DEMO_RIVALS) {
    if (entries.length >= 6) break;
    entries.push({ ...rival, isLocal: false, isDemo: true });
  }

  return entries.sort(
    (a, b) =>
      b.bestStreak - a.bestStreak ||
      b.wins - a.wins ||
      b.packsOpened - a.packsOpened,
  );
}

export async function refreshSnapshot(
  market: StoredMarket,
): Promise<MarketSnapshot> {
  const { admin, user } = keypairs(market);
  const { base, er, erProgram, program } = providers(market);
  const bet = betPda(program.programId, user.publicKey);
  const playerProfile = playerPda(program.programId, user.publicKey);
  const feed = priceFeed();
  const mint = market.mint ? new PublicKey(market.mint) : undefined;
  const pool = mint ? poolPda(program.programId, mint) : PublicKey.default;
  const userAta =
    market.userAta ??
    (mint ? getAssociatedTokenAddressSync(mint, user.publicKey) : undefined);
  const poolAta =
    market.poolAta ??
    (mint ? getAssociatedTokenAddressSync(mint, pool, true) : undefined);

  let userTokens = "-";
  let poolTokens = "-";
  const [adminSol, userSol, poolSol] = await Promise.all(
    [admin.publicKey, user.publicKey, pool].map(async (publicKey) => {
      try {
        const balance = await base.connection.getBalance(
          publicKey,
          "confirmed",
        );
        return (balance / anchor.web3.LAMPORTS_PER_SOL).toFixed(3);
      } catch {
        return "-";
      }
    }),
  );

  if (userAta) {
    try {
      userTokens = (
        await getAccount(er.connection, new PublicKey(userAta))
      ).amount.toString();
    } catch {
      try {
        userTokens = (
          await getAccount(base.connection, new PublicKey(userAta))
        ).amount.toString();
      } catch {
        userTokens = "0";
      }
    }
  }
  if (poolAta) {
    try {
      poolTokens = (
        await getAccount(er.connection, new PublicKey(poolAta))
      ).amount.toString();
    } catch {
      try {
        poolTokens = (
          await getAccount(base.connection, new PublicKey(poolAta))
        ).amount.toString();
      } catch {
        poolTokens = "0";
      }
    }
  }

  let openPrice = "-";
  let stake = "-";
  let expiry = "-";
  let isOpen = false;
  let betDirection: Direction | undefined;
  let currentPrice = "-";
  let payoutBps = "-";
  let minStake = "-";
  let betDurationSeconds = "-";
  try {
    currentPrice = (await fetchOraclePrice()).raw;
  } catch {
    currentPrice = "-";
  }

  try {
    const account = await (erProgram as any).account.pool.fetch(pool);
    payoutBps = account.payoutBps.toString();
    minStake = account.minStake.toString();
    betDurationSeconds = account.betDurationSeconds.toString();
  } catch {
    // Pool account has not been initialized or delegated yet.
  }

  try {
    const account = await (erProgram as any).account.bet.fetch(bet);
    openPrice = account.openPrice.toString();
    stake = account.stake.toString();
    expiry = account.expiryTs.toString();
    isOpen = Boolean(account.isOpen);
    betDirection = isOpen ? directionFromAccount(account.direction) : undefined;
  } catch {
    // Bet account has not been initialized or delegated yet.
  }

  let profile: ProfileSnapshot | null = null;
  try {
    profile = await fetchProfile(market);
  } catch {
    profile = null;
  }

  return {
    admin: admin.publicKey.toBase58(),
    user: user.publicKey.toBase58(),
    adminSol,
    userSol,
    poolSol,
    mint: market.mint,
    pool: pool.toBase58(),
    bet: bet.toBase58(),
    playerProfile: playerProfile.toBase58(),
    priceFeed: feed.toBase58(),
    userTokens,
    poolTokens,
    openPrice,
    currentPrice,
    payoutBps,
    minStake,
    betDurationSeconds,
    direction: betDirection,
    stake,
    expiry,
    isOpen,
    profile,
  };
}
