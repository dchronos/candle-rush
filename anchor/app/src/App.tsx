import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  Layers,
  Loader2,
  PackageOpen,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trophy,
} from "lucide-react";
import {
  BASE_ENDPOINT,
  bootstrapMarket,
  commitPlayer,
  delegatePlayer,
  Direction,
  ER_ENDPOINT,
  explorerTxUrl,
  fetchOraclePrice,
  formatCrush,
  loadOrCreateMarket,
  LogEntry,
  MarketSnapshot,
  ORACLE_SYMBOL,
  OraclePrice,
  placeBet,
  refreshSnapshot,
  requestPack,
  resetStoredMarket,
  settleBet,
  shortKey,
  StoredMarket,
  subscribeOraclePrice,
  TransactionResult,
  waitForPack,
} from "./lib/candleRush";
import Arena, { ResultDisplay } from "./components/Arena";
import Collection from "./components/Collection";
import DevnetProof from "./components/DevnetProof";
import Leaderboard from "./components/Leaderboard";
import PackRip, { PackResult } from "./components/PackRip";

type Toast = {
  id: number;
  tone: "success" | "error" | "info";
  title: string;
  detail: string;
};

type TabId = "arena" | "packs" | "collection" | "leaderboard" | "proof";

const TABS: { id: TabId; label: string; icon: typeof Activity }[] = [
  { id: "arena", label: "Arena", icon: Activity },
  { id: "packs", label: "Pack Rip", icon: PackageOpen },
  { id: "collection", label: "Collection", icon: Layers },
  { id: "leaderboard", label: "Leaderboard", icon: Trophy },
  { id: "proof", label: "Devnet Proof", icon: ShieldCheck },
];

const initialLogs: LogEntry[] = [
  {
    id: 1,
    tone: "info",
    message: "Client ready — MagicBlock ER + VRF",
  },
];

function numberOrDefault(value: string, fallback: number) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function expiryLabel(snapshot: MarketSnapshot | null) {
  if (!snapshot?.isOpen || snapshot.expiry === "-") return "No open ticket";
  const expiry = Number(snapshot.expiry);
  const remaining = Math.max(0, expiry - Math.floor(Date.now() / 1000));
  return remaining > 0 ? `${remaining}s to settle` : "Ready to settle";
}

function isReadyToSettle(snapshot: MarketSnapshot | null) {
  if (!snapshot?.isOpen || snapshot.expiry === "-") return false;
  const expiry = Number(snapshot.expiry);
  return Number.isFinite(expiry) && expiry <= Math.floor(Date.now() / 1000);
}

function formatDuration(milliseconds?: number) {
  if (!milliseconds || !Number.isFinite(milliseconds)) return "";
  if (milliseconds < 1_000) return `${Math.max(1, Math.round(milliseconds))}ms`;
  return `${(milliseconds / 1_000).toFixed(2)}s`;
}

function formatTransactionTiming(result: TransactionResult) {
  return `sent in ${formatDuration(result.sendMs)}`;
}

function amountSummary(
  snapshot: MarketSnapshot,
  won: boolean,
  refunded = false,
) {
  const stake = BigInt(snapshot.stake);
  const stakeText = formatCrush(stake);
  if (refunded) return `${stakeText} CRUSH refunded.`;
  if (!won) return `You lost ${stakeText} CRUSH.`;

  const payoutBps = BigInt(snapshot.payoutBps);
  const payout = (stake * payoutBps) / 10_000n;
  const net = payout - stake;
  return `You won ${formatCrush(payout)} CRUSH (net +${formatCrush(net)} CRUSH).`;
}

function settlementOutcome(
  snapshot: MarketSnapshot | null,
  settlementPrice?: string,
  result?: TransactionResult,
): { tone: ResultDisplay["tone"]; title: string; detail: string; log: string } {
  const timingDetail = result ? ` ER ${formatTransactionTiming(result)}.` : "";
  if (!snapshot?.direction || snapshot.openPrice === "-") {
    return {
      tone: "info",
      title: "Settlement submitted",
      detail: `Settlement submitted to the ER.${timingDetail}`,
      log: "Settlement submitted",
    };
  }

  const openPrice = Number(snapshot.openPrice);
  const settlePrice = settlementPrice ? Number(settlementPrice) : NaN;
  const hasAmounts =
    /^\d+$/.test(snapshot.stake) && /^\d+$/.test(snapshot.payoutBps);
  if (
    !Number.isFinite(openPrice) ||
    !Number.isFinite(settlePrice) ||
    !hasAmounts
  ) {
    return {
      tone: "info",
      title: "Settlement submitted",
      detail: `Settlement submitted with the live oracle price.${timingDetail}`,
      log: "Settlement submitted",
    };
  }

  if (settlePrice === openPrice) {
    return {
      tone: "info",
      title: "Stake refunded · tie",
      detail: `${amountSummary(snapshot, false, true)} Open ${openPrice} matched settle ${settlePrice}.${timingDetail}`,
      log: "Settlement submitted: tie refund expected",
    };
  }

  const marketDirection: Direction = settlePrice > openPrice ? "up" : "down";
  const won = marketDirection === snapshot.direction;

  return {
    tone: won ? "success" : "error",
    title: won ? "You won the candle" : "You lost the candle",
    detail: `${amountSummary(snapshot, won)} ${snapshot.direction.toUpperCase()} call vs ${marketDirection.toUpperCase()} move (${openPrice} -> ${settlePrice}).${timingDetail}`,
    log: won
      ? "Settlement submitted: win expected"
      : "Settlement loss submitted",
  };
}

function App() {
  const [market, setMarket] = useState<StoredMarket>(() =>
    loadOrCreateMarket(),
  );
  const [snapshot, setSnapshot] = useState<MarketSnapshot | null>(null);
  const [logs, setLogs] = useState<LogEntry[]>(initialLogs);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [lastResult, setLastResult] = useState<ResultDisplay | null>(null);
  const [showResetModal, setShowResetModal] = useState(false);
  const [busyLabel, setBusyLabel] = useState<string | null>(null);
  const [oraclePrice, setOraclePrice] = useState<OraclePrice | null>(null);
  const [stake, setStake] = useState("25");
  const [direction, setDirection] = useState<Direction>("up");
  const [tick, setTick] = useState(0);
  const [activeTab, setActiveTab] = useState<TabId>("arena");
  const [packResult, setPackResult] = useState<PackResult | null>(null);
  const autoSettleInFlight = useRef(false);
  const lastAutoSettleAt = useRef(0);
  const resetModalRef = useRef<HTMLElement>(null);

  const isBusy = Boolean(busyLabel);
  const isBootstrapped = Boolean(
    market.mint && market.userAta && market.poolAta,
  );
  const profile = snapshot?.profile ?? null;

  const pushLog = useCallback((entry: Omit<LogEntry, "id">) => {
    setLogs((current) => [
      { ...entry, id: Date.now() + Math.random() },
      ...current,
    ]);
  }, []);

  const pushToast = useCallback((toast: Omit<Toast, "id">) => {
    const id = Date.now() + Math.random();
    setToasts((current) => [{ ...toast, id }, ...current].slice(0, 3));
    window.setTimeout(() => {
      setToasts((current) => current.filter((entry) => entry.id !== id));
    }, 5_000);
  }, []);

  const refresh = useCallback(async () => {
    const nextSnapshot = await refreshSnapshot(market);
    setSnapshot(nextSnapshot);
  }, [market]);

  useEffect(() => {
    refresh().catch(() => {
      setSnapshot(null);
    });
  }, [refresh]);

  useEffect(() => {
    return subscribeOraclePrice(
      (price) => setOraclePrice(price),
      (error) => {
        console.error(error);
        pushLog({
          tone: "error",
          message: error instanceof Error ? error.message : String(error),
        });
      },
    );
  }, [pushLog]);

  useEffect(() => {
    const id = window.setInterval(() => setTick((value) => value + 1), 1000);
    return () => window.clearInterval(id);
  }, []);

  // If a VRF pack request is pending, poll until the callback lands.
  useEffect(() => {
    if (!profile?.pendingPack || isBusy) return;
    const id = window.setInterval(() => {
      refresh().catch((error) => console.error(error));
    }, 2_000);
    return () => window.clearInterval(id);
  }, [isBusy, profile?.pendingPack, refresh]);

  // Reset dialog: close on Escape and move focus into the dialog when it opens
  // so keyboard users aren't left interacting with the page behind it.
  useEffect(() => {
    if (!showResetModal) return;
    resetModalRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setShowResetModal(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showResetModal]);

  const readyToSettle = isReadyToSettle(snapshot);
  // Derive the chart value from the already-normalized display string so it
  // always matches the price shown in the header, regardless of exponent sign.
  const chartPrice = oraclePrice ? Number(oraclePrice.display) : null;

  const activeDirection = snapshot?.isOpen
    ? (snapshot.direction ?? direction)
    : direction;
  const resultDisplay: ResultDisplay = lastResult ?? {
    tone: "info",
    title: snapshot?.isOpen ? "Candle live" : "No result yet",
    detail: snapshot?.isOpen
      ? `${activeDirection.toUpperCase()} ticket opened at ${snapshot.openPrice}. Settle when the 30s candle closes.`
      : "Call the next candle, settle on the ER and build your streak.",
  };

  const run = useCallback(
    async (label: string, task: () => Promise<void>) => {
      setBusyLabel(label);
      try {
        await task();
      } catch (error) {
        console.error(error);
        pushLog({
          tone: "error",
          message: error instanceof Error ? error.message : String(error),
        });
        pushToast({
          tone: "error",
          title: "Transaction failed",
          detail: error instanceof Error ? error.message : String(error),
        });
      } finally {
        setBusyLabel(null);
      }

      refresh().catch((error) => {
        console.error(error);
        pushLog({
          tone: "error",
          message: error instanceof Error ? error.message : String(error),
        });
      });
    },
    [pushLog, pushToast, refresh],
  );

  const settleCurrentTicket = useCallback(async () => {
    if (snapshot?.profile && !snapshot.profile.delegated) {
      throw new Error(
        "Your profile is on the Solana base layer. Delegate it back to the ER in Devnet Proof to keep playing.",
      );
    }
    const livePrice = oraclePrice ?? (await fetchOraclePrice());
    const result = await settleBet(market);
    const outcome = settlementOutcome(snapshot, livePrice.raw, result);
    pushToast({
      tone: outcome.tone,
      title: outcome.title,
      detail: outcome.detail,
    });
    setLastResult({
      tone: outcome.tone,
      title: outcome.title,
      detail: outcome.detail,
    });
    pushLog({
      tone: outcome.tone === "error" ? "error" : "success",
      message: `${outcome.log}: ER ${formatTransactionTiming(result)}`,
      signature: result.signature,
    });
  }, [market, oraclePrice, pushLog, pushToast, snapshot]);

  const handleBootstrap = () =>
    run("Bootstrapping arena", async () => {
      const nextMarket = await bootstrapMarket(market, {
        seedAmount: 100_000,
        userAmount: 10_000,
        durationSeconds: 30,
        minStake: 10,
        payoutBps: 19_000,
        onLog: pushLog,
      });
      setMarket(nextMarket);
      pushToast({
        tone: "success",
        title: "Arena is live",
        detail:
          "CRUSH minted, pool seeded with 100,000 CRUSH, profile delegated to the ER.",
      });
    });

  const handlePlaceBet = () =>
    run("Placing prediction", async () => {
      if (snapshot?.profile && !snapshot.profile.delegated) {
        throw new Error(
          "Your profile is on the Solana base layer. Delegate it back to the ER in Devnet Proof to place bets.",
        );
      }
      setLastResult(null);
      autoSettleInFlight.current = false;
      lastAutoSettleAt.current = 0;
      const result = await placeBet(
        market,
        direction,
        numberOrDefault(stake, 25),
      );
      pushLog({
        tone: "success",
        message: `${direction.toUpperCase()} ticket submitted: ER ${formatTransactionTiming(result)}`,
        signature: result.signature,
      });
    });

  const handleSettle = () =>
    run("Settling ticket", async () => {
      await settleCurrentTicket();
    });

  const handleOpenPack = () =>
    run("Opening pack", async () => {
      if (!profile) {
        throw new Error(
          "No PlayerProfile found yet. Initialize the arena first.",
        );
      }
      if (!profile.delegated) {
        throw new Error(
          "Your profile is on the Solana base layer. Delegate it back to the ER in Devnet Proof to open packs.",
        );
      }
      if (profile.pendingPack) {
        throw new Error(
          "A pack request is already pending. Wait for the VRF callback.",
        );
      }
      const beforePacks = profile.packsOpened;
      const clientSeed = Math.floor(Math.random() * 250) + 1;
      const requestResult = await requestPack(market, clientSeed);
      pushLog({
        tone: "success",
        message: `Pack request sent (seed ${clientSeed}): ER ${formatTransactionTiming(requestResult)}`,
        signature: requestResult.signature,
      });
      const { profile: nextProfile, waitedMs } = await waitForPack(
        market,
        beforePacks,
      );
      const nextResult: PackResult = {
        card: nextProfile.lastCard,
        rarity: nextProfile.lastRarity,
        clientSeed,
        waitedMs,
        packsOpened: nextProfile.packsOpened,
      };
      setPackResult(nextResult);
      pushToast({
        tone: "success",
        title: `Pack #${nextProfile.packsOpened} opened`,
        detail: `VRF callback landed in ${Math.round(waitedMs)}ms — card written on-chain.`,
      });
      pushLog({
        tone: "success",
        message: `Pack opened: card #${nextProfile.lastCard + 1}, rarity ${nextProfile.lastRarity} (VRF ${Math.round(waitedMs)}ms)`,
      });
      setSnapshot((current) =>
        current ? { ...current, profile: nextProfile } : current,
      );
    });

  const handleCommitProfile = () =>
    run("Committing profile", async () => {
      const result = await commitPlayer(market);
      pushLog({
        tone: "success",
        message: `Profile committed to Solana: ${formatTransactionTiming(result)}`,
        signature: result.signature,
      });
      pushToast({
        tone: "success",
        title: "Committed to Solana",
        detail:
          "Your streak and card collection are now on the Solana base layer.",
      });
    });

  const handleRedelegateProfile = () =>
    run("Delegating profile", async () => {
      const result = await delegatePlayer(market);
      pushLog({
        tone: "success",
        message: `Profile delegated to ER: ${formatTransactionTiming(result)}`,
        signature: result.signature,
      });
      pushToast({
        tone: "success",
        title: "Back on the rollup",
        detail: "Your profile is delegated to the ER again — keep playing.",
      });
    });

  useEffect(() => {
    if (
      !snapshot?.isOpen ||
      snapshot.expiry === "-" ||
      !oraclePrice ||
      isBusy ||
      autoSettleInFlight.current
    ) {
      return;
    }

    if (profile && !profile.delegated) return;
    if (!isReadyToSettle(snapshot)) return;

    // Throttle so a premature attempt (ER clock still behind) doesn't spam the
    // rollup with BetNotExpired failures faster than about once per second.
    const nowMs = Date.now();
    if (nowMs - lastAutoSettleAt.current < 750) return;
    lastAutoSettleAt.current = nowMs;

    autoSettleInFlight.current = true;
    setBusyLabel("Auto-settling ticket");
    settleCurrentTicket()
      .catch((error) => {
        console.debug("Auto-settle retry pending:", error);
      })
      .finally(() => {
        autoSettleInFlight.current = false;
        setBusyLabel(null);
        refresh().catch((error) => {
          console.error(error);
        });
      });
  }, [isBusy, oraclePrice, profile, refresh, settleCurrentTicket, snapshot, tick]);

  const handleReset = () => {
    resetStoredMarket();
    const nextMarket = loadOrCreateMarket();
    setMarket(nextMarket);
    setSnapshot(null);
    setLogs(initialLogs);
    setLastResult(null);
    setToasts([]);
    setPackResult(null);
    setActiveTab("arena");
    autoSettleInFlight.current = false;
    setShowResetModal(false);
  };

  const activityLogs = useMemo(() => logs.slice(0, 8), [logs]);

  return (
    <main className="terminal">
      <div className="toast-stack" aria-live="polite" aria-atomic="true">
        {toasts.map((toast) => (
          <div key={toast.id} className={`toast ${toast.tone}`}>
            <strong>{toast.title}</strong>
            <span>{toast.detail}</span>
          </div>
        ))}
      </div>

      {showResetModal && (
        <div
          className="modal-backdrop"
          onMouseDown={() => setShowResetModal(false)}
        >
          <section
            className="reset-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="reset-market-title"
            ref={resetModalRef}
            tabIndex={-1}
            onMouseDown={(event) => event.stopPropagation()}
          >
            <p className="eyebrow">Reset demo</p>
            <h2 id="reset-market-title">Clear saved arena?</h2>
            <p>
              This removes the saved local arena (operator + player burner
              keys) from this browser and returns to the initialize step.
            </p>
            <div className="modal-actions">
              <button
                className="ghost-button"
                type="button"
                onClick={() => setShowResetModal(false)}
              >
                Cancel
              </button>
              <button
                className="danger-button"
                type="button"
                onClick={handleReset}
              >
                <RotateCcw size={16} />
                Clear arena
              </button>
            </div>
          </section>
        </div>
      )}

      <header className="topbar">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            <span className="wick" />
            <span className="body" />
          </div>
          <div>
            <p className="eyebrow">Solana Blitz · Play the Market</p>
            <h1>
              Candle <span>Rush</span>
            </h1>
          </div>
        </div>
        <nav className="tabs" aria-label="Sections">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                className={activeTab === tab.id ? "active" : ""}
                onClick={() => setActiveTab(tab.id)}
              >
                <Icon size={15} />
                {tab.label}
              </button>
            );
          })}
        </nav>
        <div className="network-strip" aria-label="Network endpoints">
          <span>
            <i className="dot base" /> Base{" "}
            {BASE_ENDPOINT.replace("https://", "")}
          </span>
          <span>
            <i className="dot er" /> ER {ER_ENDPOINT.replace("https://", "")}
          </span>
        </div>
      </header>

      <section className="setup-bar">
        {!isBootstrapped ? (
          <div className="panel setup-panel">
            <div className="setup-copy">
              <p className="eyebrow">Step 0 · one-time setup</p>
              <h2>Launch the arena</h2>
              <p className="panel-copy">
                Creates the CRUSH mint (6 decimals), seeds the pool with
                100,000 CRUSH, creates your <code>Bet</code> and{" "}
                <code>PlayerProfile</code> PDAs and delegates them to
                MagicBlock's Ephemeral Rollup.
              </p>
            </div>
            <button
              className="primary-button"
              onClick={handleBootstrap}
              disabled={isBusy}
              type="button"
            >
              {isBusy && busyLabel === "Bootstrapping arena" ? (
                <Loader2 className="spin" size={16} />
              ) : (
                <Play size={16} />
              )}
              {isBusy && busyLabel === "Bootstrapping arena"
                ? "Launching arena…"
                : "Initialize arena"}
            </button>
          </div>
        ) : (
          <div className="panel arena-status">
            <span className="status-dot" />
            <span>
              <b>Arena live</b> · 30s SOL/USD candles · 1.9x payout · min 10
              CRUSH
            </span>
            <span className="status-sep" />
            <span>
              Profile{" "}
              <b>
                {profile
                  ? profile.delegated
                    ? "delegated → ER"
                    : "on Solana base"
                  : "loading…"}
              </b>
            </span>
            <span className="status-sep" />
            <span>
              Streak <b>{profile?.streak ?? 0}</b> · Best{" "}
              <b>{profile?.bestStreak ?? 0}</b> · Packs{" "}
              <b>{profile?.packsOpened ?? 0}</b>
            </span>
            <button
              className="icon-button"
              onClick={() => setShowResetModal(true)}
              disabled={isBusy}
              aria-label="Reset arena"
              type="button"
            >
              <RefreshCw size={15} />
            </button>
          </div>
        )}
      </section>

      <section className="tab-body">
        {activeTab === "arena" && (
          <Arena
            snapshot={snapshot}
            oraclePrice={oraclePrice}
            isBootstrapped={isBootstrapped}
            isBusy={isBusy}
            busyLabel={busyLabel}
            direction={direction}
            onDirectionChange={setDirection}
            stake={stake}
            onStakeChange={setStake}
            tick={tick}
            chartPrice={chartPrice}
            expiryLabel={expiryLabel(snapshot)}
            readyToSettle={readyToSettle}
            resultDisplay={resultDisplay}
            onPlaceBet={handlePlaceBet}
            onSettle={handleSettle}
          />
        )}
        {activeTab === "packs" && (
          <PackRip
            isBootstrapped={isBootstrapped}
            isBusy={isBusy}
            busyLabel={busyLabel}
            profile={profile}
            packResult={packResult}
            onOpenPack={handleOpenPack}
          />
        )}
        {activeTab === "collection" && <Collection profile={profile} />}
        {activeTab === "leaderboard" && (
          <Leaderboard
            market={market}
            profile={profile}
            isBootstrapped={isBootstrapped}
          />
        )}
        {activeTab === "proof" && (
          <DevnetProof
            snapshot={snapshot}
            isBootstrapped={isBootstrapped}
            isBusy={isBusy}
            busyLabel={busyLabel}
            logs={logs}
            onCommit={handleCommitProfile}
            onRedelegate={handleRedelegateProfile}
            onRefresh={() => void refresh()}
          />
        )}
      </section>

      {activeTab !== "proof" && (
        <section className="panel log-panel">
          <div className="panel-head">
            <div>
              <p className="eyebrow">Activity</p>
              <h2>Session feed</h2>
            </div>
            {busyLabel && (
              <span className="busy-label">
                <Loader2 className="spin" size={12} /> {busyLabel}
              </span>
            )}
          </div>
          <ol className="log-list">
            {activityLogs.map((entry) => (
              <li key={entry.id} className={entry.tone}>
                <span>{entry.message}</span>
                {entry.signature && (
                  <a
                    href={explorerTxUrl(entry.signature)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <code>{shortKey(entry.signature)}</code>
                  </a>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}

      <footer className="footer">
        <span>
          <Sparkles size={13} /> Candle Rush — instant predictions + VRF packs
          on MagicBlock's Ephemeral Rollup · Solana devnet
        </span>
        <span>Oracle {ORACLE_SYMBOL}</span>
      </footer>
    </main>
  );
}

export default App;
