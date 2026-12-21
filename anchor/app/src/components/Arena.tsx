import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Flame,
  Loader2,
  Play,
  Trophy,
} from "lucide-react";
import {
  Direction,
  formatCrush,
  MarketSnapshot,
  OraclePrice,
  shortKey,
} from "../lib/candleRush";
import PriceChart from "./PriceChart";

export type ResultDisplay = {
  tone: "info" | "success" | "error";
  title: string;
  detail: string;
};

type ArenaProps = {
  snapshot: MarketSnapshot | null;
  oraclePrice: OraclePrice | null;
  isBootstrapped: boolean;
  isBusy: boolean;
  busyLabel: string | null;
  direction: Direction;
  onDirectionChange: (direction: Direction) => void;
  stake: string;
  onStakeChange: (value: string) => void;
  tick: number;
  chartPrice: number | null;
  expiryLabel: string;
  readyToSettle: boolean;
  resultDisplay: ResultDisplay;
  onPlaceBet: () => void;
  onSettle: () => void;
};

const QUICK_STAKES = ["10", "25", "50"];

function Arena({
  snapshot,
  oraclePrice,
  isBootstrapped,
  isBusy,
  busyLabel,
  direction,
  onDirectionChange,
  stake,
  onStakeChange,
  tick,
  chartPrice,
  expiryLabel,
  readyToSettle,
  resultDisplay,
  onPlaceBet,
  onSettle,
}: ArenaProps) {
  const profile = snapshot?.profile ?? null;
  const activeDirection = snapshot?.isOpen
    ? (snapshot.direction ?? direction)
    : direction;
  const stakeNumber = Number(stake);
  const payoutBpsRaw = Number(snapshot?.payoutBps ?? "");
  const payoutBps =
    Number.isFinite(payoutBpsRaw) && payoutBpsRaw > 0 ? payoutBpsRaw : 19_000;
  const potentialPayout =
    Number.isFinite(stakeNumber) && stakeNumber > 0
      ? (stakeNumber * payoutBps) / 10_000
      : 0;
  const minStakeCrush =
    snapshot?.minStake && snapshot.minStake !== "-"
      ? Number(formatCrush(snapshot.minStake))
      : 10;
  const betWindow =
    snapshot?.betDurationSeconds && snapshot.betDurationSeconds !== "-"
      ? snapshot.betDurationSeconds
      : "30";
  const marketStatus = !isBootstrapped
    ? "Uninitialized"
    : snapshot?.isOpen
      ? "Candle live"
      : "Arena ready";

  return (
    <div className="arena">
      <section className="panel chart-panel">
        <div className="chart-head">
          <div className="chart-price">
            <p className="eyebrow">{snapshot?.priceFeed ? "SOL / USD · MagicBlock oracle" : "SOL / USD"}</p>
            <strong className="price-value">
              {oraclePrice?.display ?? "—"}
            </strong>
            <div className="price-balances">
              <span>
                Wallet <b>{formatCrush(snapshot?.userTokens ?? "0")} CRUSH</b>
              </span>
              <span>
                Pool <b>{formatCrush(snapshot?.poolTokens ?? "0")} CRUSH</b>
              </span>
              {snapshot?.isOpen && (
                <>
                  <span>
                    Open <b>{snapshot.openPrice}</b>
                  </span>
                  <span className={`dir-tag ${activeDirection}`}>
                    {activeDirection === "up" ? (
                      <ArrowUp size={13} />
                    ) : (
                      <ArrowDown size={13} />
                    )}
                    {activeDirection.toUpperCase()}
                  </span>
                  <span key={tick}>
                    Expiry <b>{expiryLabel}</b>
                  </span>
                </>
              )}
            </div>
          </div>
          <span
            className={`market-pill ${snapshot?.isOpen ? "open" : "idle"}`}
          >
            {marketStatus}
          </span>
        </div>
        <PriceChart price={chartPrice} />
        <div className="chart-foot">
          <span>
            Oracle slot <b>{oraclePrice?.slot ?? "-"}</b>
          </span>
          <span>
            Bet window <b>{betWindow}s</b>
          </span>
          <span>
            Min stake <b>{minStakeCrush} CRUSH</b>
          </span>
          <span>
            Payout <b>1.9x</b>
          </span>
          <span>
            ER <b>{shortKey(snapshot?.user ?? null)}</b>
          </span>
        </div>
      </section>

      <div className="arena-rail">
        <section className="panel ticket-panel">
          <div className="panel-head">
            <div>
              <p className="step-index">01</p>
              <h2>Call the candle</h2>
            </div>
            {snapshot?.isOpen ? (
              <span className="live-pill">Open</span>
            ) : (
              <span className="quiet-pill">Idle</span>
            )}
          </div>
          <p className="panel-copy">
            Predict where SOL/USD lands when the 30-second candle closes. Win
            and the pool pays 1.9x in CRUSH.
          </p>
          <div className="segmented">
            <button
              className={direction === "up" ? "selected up" : ""}
              onClick={() => onDirectionChange("up")}
              disabled={isBusy}
              type="button"
            >
              <ArrowUp size={16} />
              Up
            </button>
            <button
              className={direction === "down" ? "selected down" : ""}
              onClick={() => onDirectionChange("down")}
              disabled={isBusy}
              type="button"
            >
              <ArrowDown size={16} />
              Down
            </button>
          </div>
          <label className="field">
            Stake (CRUSH)
            <input
              value={stake}
              onChange={(event) => onStakeChange(event.target.value)}
              inputMode="decimal"
            />
          </label>
          <div className="quick-stakes">
            {QUICK_STAKES.map((value) => (
              <button
                key={value}
                type="button"
                className={stake === value ? "active" : ""}
                onClick={() => onStakeChange(value)}
                disabled={isBusy}
              >
                {value}
              </button>
            ))}
          </div>
          <div className="payout-line">
            <span>Potential payout</span>
            <b>{potentialPayout.toFixed(2)} CRUSH</b>
          </div>
          <button
            className="primary-button trade"
            onClick={onPlaceBet}
            disabled={isBusy || !isBootstrapped || Boolean(snapshot?.isOpen)}
            type="button"
          >
            {isBusy && busyLabel === "Placing prediction" ? (
              <Loader2 className="spin" size={16} />
            ) : (
              <Play size={16} />
            )}
            {snapshot?.isOpen ? "Ticket open" : "Place bet on ER"}
          </button>
        </section>

        <section className="panel result-panel">
          <div className="panel-head">
            <div>
              <p className="step-index">02</p>
              <h2>Result</h2>
            </div>
            <span className="quiet-pill" key={tick}>
              {expiryLabel}
            </span>
          </div>
          <div className={`result-readout ${resultDisplay.tone}`}>
            <strong>{resultDisplay.title}</strong>
            <p>{resultDisplay.detail}</p>
          </div>
          <button
            className="primary-button settle"
            onClick={onSettle}
            disabled={isBusy || !readyToSettle || !oraclePrice}
            type="button"
          >
            {isBusy &&
            (busyLabel === "Settling ticket" ||
              busyLabel === "Auto-settling ticket") ? (
              <Loader2 className="spin" size={16} />
            ) : (
              <CheckCircle2 size={16} />
            )}
            Settle candle
          </button>
        </section>
      </div>

      <section className="panel profile-strip">
        <div className="stat">
          <span className="stat-icon flame">
            <Flame size={16} />
          </span>
          <div>
            <small>Current streak</small>
            <strong>{profile?.streak ?? 0}</strong>
          </div>
        </div>
        <div className="stat">
          <span className="stat-icon trophy">
            <Trophy size={16} />
          </span>
          <div>
            <small>Best streak</small>
            <strong>{profile?.bestStreak ?? 0}</strong>
          </div>
        </div>
        <div className="stat">
          <small>Record</small>
          <strong>
            {profile?.wins ?? 0}
            <em>W</em> · {profile?.losses ?? 0}
            <em>L</em> · {profile?.ties ?? 0}
            <em>T</em>
          </strong>
        </div>
        <div className="stat">
          <small>Packs opened</small>
          <strong>{profile?.packsOpened ?? 0}</strong>
        </div>
        <div className="stat">
          <small>Legendary pulls</small>
          <strong className="gold">{profile?.legendaryCount ?? 0}</strong>
        </div>
      </section>
    </div>
  );
}

export default Arena;
