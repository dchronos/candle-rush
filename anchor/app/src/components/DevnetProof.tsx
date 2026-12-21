import {
  CheckCircle2,
  ExternalLink,
  Loader2,
  RefreshCw,
  UploadCloud,
  Zap,
} from "lucide-react";
import {
  BASE_ENDPOINT,
  EPHEMERAL_VRF_QUEUE,
  ER_ENDPOINT,
  explorerAddressUrl,
  explorerTxUrl,
  LogEntry,
  MarketSnapshot,
  PROGRAM_ID,
  shortKey,
  VRF_PROGRAM_ID,
} from "../lib/candleRush";

type DevnetProofProps = {
  snapshot: MarketSnapshot | null;
  isBootstrapped: boolean;
  isBusy: boolean;
  busyLabel: string | null;
  logs: LogEntry[];
  onCommit: () => void;
  onRedelegate: () => void;
  onRefresh: () => void;
};

type AddressRow = {
  label: string;
  value: string;
  link?: boolean;
};

function DevnetProof({
  snapshot,
  isBootstrapped,
  isBusy,
  busyLabel,
  logs,
  onCommit,
  onRedelegate,
  onRefresh,
}: DevnetProofProps) {
  const profile = snapshot?.profile ?? null;
  const delegated = Boolean(profile?.delegated);
  const canCommit = Boolean(profile) && delegated;
  const canRedelegate = Boolean(profile) && !delegated;

  const rows: AddressRow[] = [
    { label: "Program", value: PROGRAM_ID.toBase58(), link: true },
    { label: "Pool PDA", value: snapshot?.pool ?? "-", link: Boolean(snapshot?.pool) },
    {
      label: "PlayerProfile PDA",
      value: snapshot?.playerProfile ?? "-",
      link: Boolean(snapshot?.playerProfile),
    },
    { label: "Bet PDA", value: snapshot?.bet ?? "-", link: Boolean(snapshot?.bet) },
    { label: "CRUSH mint", value: snapshot?.mint ?? "-", link: Boolean(snapshot?.mint) },
    { label: "Player wallet", value: snapshot?.user ?? "-", link: Boolean(snapshot?.user) },
    { label: "Operator wallet", value: snapshot?.admin ?? "-", link: Boolean(snapshot?.admin) },
    { label: "SOL/USD oracle", value: snapshot?.priceFeed ?? "-", link: Boolean(snapshot?.priceFeed) },
    { label: "VRF program", value: VRF_PROGRAM_ID.toBase58(), link: true },
    { label: "VRF queue (ER)", value: EPHEMERAL_VRF_QUEUE.toBase58(), link: true },
  ];

  const signedLogs = logs.filter((entry) => entry.signature);

  return (
    <div className="proof">
      <section className="panel proof-head">
        <div>
          <p className="eyebrow">Devnet proof</p>
          <h2>Everything is on-chain</h2>
          <p className="panel-copy">
            Streaks, results and card pulls are written to your{" "}
            <code>PlayerProfile</code> PDA on MagicBlock's Ephemeral Rollup,
            then committed to Solana devnet. Use <b>Commit to Solana</b> to
            undelegate the profile and prove ownership on the base layer.
          </p>
        </div>
        <div className="proof-actions">
          <button
            className="ghost-button"
            type="button"
            onClick={onRefresh}
            disabled={isBusy}
          >
            <RefreshCw size={15} />
            Refresh
          </button>
          <button
            className="primary-button"
            type="button"
            onClick={onCommit}
            disabled={isBusy || !canCommit}
          >
            {isBusy && busyLabel === "Committing profile" ? (
              <Loader2 className="spin" size={15} />
            ) : (
              <UploadCloud size={15} />
            )}
            Commit to Solana
          </button>
          <button
            className="ghost-button"
            type="button"
            onClick={onRedelegate}
            disabled={isBusy || !canRedelegate}
          >
            {isBusy && busyLabel === "Delegating profile" ? (
              <Loader2 className="spin" size={15} />
            ) : (
              <Zap size={15} />
            )}
            Delegate to ER
          </button>
        </div>
      </section>

      <div className="proof-grid">
        <section className="panel profile-panel">
          <div className="panel-head">
            <div>
              <p className="eyebrow">Account snapshot</p>
              <h2>PlayerProfile</h2>
            </div>
            <span className={`layer-pill ${delegated ? "er" : "base"}`}>
              {!profile
                ? "not created"
                : delegated
                  ? "delegated → ER"
                  : "on Solana base"}
            </span>
          </div>

          {profile ? (
            <>
              <dl className="account-list">
                <div>
                  <dt>Owner</dt>
                  <dd>{shortKey(profile.owner)}</dd>
                </div>
                <div>
                  <dt>Streak / best</dt>
                  <dd>
                    {profile.streak} / {profile.bestStreak}
                  </dd>
                </div>
                <div>
                  <dt>Wins / losses / ties</dt>
                  <dd>
                    {profile.wins} / {profile.losses} / {profile.ties}
                  </dd>
                </div>
                <div>
                  <dt>Packs opened</dt>
                  <dd>{profile.packsOpened}</dd>
                </div>
                <div>
                  <dt>Legendary pulls</dt>
                  <dd className="gold">{profile.legendaryCount}</dd>
                </div>
                <div>
                  <dt>Last card / rarity</dt>
                  <dd>
                    #{profile.lastCard + 1} / {profile.lastRarity}
                  </dd>
                </div>
                <div>
                  <dt>Pending pack</dt>
                  <dd>{profile.pendingPack ? "yes" : "no"}</dd>
                </div>
                <div>
                  <dt>card_counts</dt>
                  <dd>
                    <code>[{profile.cardCounts.join(", ")}]</code>
                  </dd>
                </div>
              </dl>
              {canRedelegate && (
                <p className="fine-print">
                  Profile is on the base layer. Delegate it back to the ER to
                  keep playing — bets and packs need the delegated profile.
                </p>
              )}
              {canCommit && (
                <p className="fine-print">
                  <CheckCircle2 size={12} /> Delegated profile is live on the
                  ER. Commit it to Solana whenever you want a base-layer proof.
                </p>
              )}
            </>
          ) : (
            <p className="empty-note">
              {isBootstrapped
                ? "No profile found yet — refresh in a moment."
                : "Initialize the arena to create your PlayerProfile PDA."}
            </p>
          )}
        </section>

        <section className="panel addresses-panel">
          <div className="panel-head">
            <div>
              <p className="eyebrow">Explorer links</p>
              <h2>Addresses</h2>
            </div>
          </div>
          <ul className="address-list">
            {rows.map((row) => (
              <li key={row.label}>
                <span>{row.label}</span>
                {row.link && row.value !== "-" ? (
                  <a
                    href={explorerAddressUrl(row.value)}
                    target="_blank"
                    rel="noreferrer"
                    title={row.value}
                  >
                    <code>{shortKey(row.value)}</code>
                    <ExternalLink size={12} />
                  </a>
                ) : (
                  <code title={row.value}>{shortKey(row.value)}</code>
                )}
              </li>
            ))}
          </ul>
          <div className="endpoint-box">
            <div>
              <span>Base RPC</span>
              <code>{BASE_ENDPOINT.replace("https://", "")}</code>
            </div>
            <div>
              <span>Ephemeral RPC</span>
              <code>{ER_ENDPOINT.replace("https://", "")}</code>
            </div>
          </div>
        </section>
      </div>

      <section className="panel tx-panel">
        <div className="panel-head">
          <div>
            <p className="eyebrow">Session activity</p>
            <h2>Transactions</h2>
          </div>
          <span className="quiet-pill">{signedLogs.length} signed</span>
        </div>
        {signedLogs.length === 0 ? (
          <p className="empty-note">
            No transactions yet. Initialize the arena, place a bet or rip a
            pack and signatures will show up here with explorer links.
          </p>
        ) : (
          <ol className="log-list">
            {signedLogs.map((entry) => (
              <li key={entry.id} className={entry.tone}>
                <span>{entry.message}</span>
                {entry.signature && (
                  <a
                    href={explorerTxUrl(entry.signature)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <code>{shortKey(entry.signature)}</code>
                    <ExternalLink size={11} />
                  </a>
                )}
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}

export default DevnetProof;
