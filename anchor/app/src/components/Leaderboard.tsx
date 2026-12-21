import { useCallback, useEffect, useState } from "react";
import { Loader2, RefreshCw, Trophy } from "lucide-react";
import {
  fetchLeaderboard,
  LeaderboardEntry,
  ProfileSnapshot,
  StoredMarket,
} from "../lib/candleRush";

type LeaderboardProps = {
  market: StoredMarket;
  profile: ProfileSnapshot | null;
  isBootstrapped: boolean;
};

function Leaderboard({ market, profile, isBootstrapped }: LeaderboardProps) {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setEntries(await fetchLeaderboard(market, profile));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [market, profile]);

  useEffect(() => {
    void load();
  }, [load]);

  const podium = entries.slice(0, 3);
  const rest = entries.slice(3);

  return (
    <div className="leaderboard">
      <section className="panel leaderboard-head">
        <div>
          <p className="eyebrow">Season standings</p>
          <h2>Candle Rush Leaderboard</h2>
          <p className="panel-copy">
            Ranked by best streak, then total wins. Real rows are read from{" "}
            <code>PlayerProfile</code> accounts on devnet; demo rivals are
            tagged until the board fills up with players.
          </p>
        </div>
        <button
          className="ghost-button"
          type="button"
          onClick={() => void load()}
          disabled={loading}
        >
          {loading ? (
            <Loader2 className="spin" size={15} />
          ) : (
            <RefreshCw size={15} />
          )}
          Refresh
        </button>
      </section>

      {!isBootstrapped && (
        <p className="empty-note">
          Initialize the arena to create your on-chain profile and join the
          board.
        </p>
      )}
      {error && <p className="error-note">{error}</p>}

      {podium.length > 0 && (
        <div className="podium">
          {podium.map((entry, index) => (
            <article
              key={entry.owner}
              className={`podium-card rank-${index + 1} ${
                entry.isLocal ? "local" : ""
              }`}
            >
              <span className="podium-rank">
                {index === 0 ? <Trophy size={16} /> : `#${index + 1}`}
              </span>
              <strong>{entry.label}</strong>
              <div className="podium-tags">
                {entry.isLocal && <span className="tag you">you</span>}
                {entry.isDemo && <span className="tag demo">demo</span>}
              </div>
              <div className="podium-streak">
                <b>{entry.bestStreak}</b>
                <small>best streak</small>
              </div>
              <div className="podium-meta">
                <span>{entry.wins} wins</span>
                <span>{entry.packsOpened} packs</span>
                <span>{entry.legendaryCount} legendary</span>
              </div>
            </article>
          ))}
        </div>
      )}

      <section className="panel board-panel">
        <div className="table-wrap">
          <table className="board-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Player</th>
                <th>Best streak</th>
                <th>Current</th>
                <th>W / L / T</th>
                <th>Packs</th>
                <th>Legendary</th>
              </tr>
            </thead>
            <tbody>
              {entries.length === 0 && (
                <tr>
                  <td colSpan={7} className="table-empty">
                    {loading ? "Reading profiles…" : "No players yet."}
                  </td>
                </tr>
              )}
              {[...podium, ...rest].map((entry, index) => (
                <tr
                  key={entry.owner}
                  className={entry.isLocal ? "local-row" : ""}
                >
                  <td>{index + 1}</td>
                  <td>
                    <span className="player-name">{entry.label}</span>
                    {entry.isLocal && <span className="tag you">you</span>}
                    {entry.isDemo && <span className="tag demo">demo</span>}
                  </td>
                  <td>
                    <b>{entry.bestStreak}</b>
                  </td>
                  <td>{entry.streak}</td>
                  <td>
                    {entry.wins} / {entry.losses} / {entry.ties}
                  </td>
                  <td>{entry.packsOpened}</td>
                  <td className="gold">{entry.legendaryCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export default Leaderboard;
