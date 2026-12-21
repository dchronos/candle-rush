import type { CSSProperties } from "react";
import { Loader2, PackageOpen, Sparkles } from "lucide-react";
import { cardById, rarityById, RARITIES, CARDS } from "../lib/cards";
import { ProfileSnapshot } from "../lib/candleRush";

export type PackResult = {
  card: number;
  rarity: number;
  clientSeed: number;
  waitedMs: number;
  packsOpened: number;
};

type PackRipProps = {
  isBootstrapped: boolean;
  isBusy: boolean;
  busyLabel: string | null;
  profile: ProfileSnapshot | null;
  packResult: PackResult | null;
  onOpenPack: () => void;
};

function PackRip({
  isBootstrapped,
  isBusy,
  busyLabel,
  profile,
  packResult,
  onOpenPack,
}: PackRipProps) {
  const opening = isBusy && busyLabel === "Opening pack";
  const pending = Boolean(profile?.pendingPack) || opening;
  const revealedCard = packResult ? cardById(packResult.card) : null;
  const revealedRarity = packResult ? rarityById(packResult.rarity) : null;
  const owned = packResult
    ? (profile?.cardCounts[packResult.card] ?? 0)
    : 0;

  return (
    <div className="pack-layout">
      <section className="panel pack-stage">
        <div className="panel-head">
          <div>
            <p className="step-index">VRF</p>
            <h2>Candle Pack</h2>
          </div>
          <span className="quiet-pill">
            {profile?.packsOpened ?? 0} opened
          </span>
        </div>

        {packResult && revealedCard && revealedRarity ? (
          <div
            className={`reveal-card rarity-${revealedRarity.id}`}
            style={
              {
                "--card-accent": revealedCard.accent,
                "--rarity-color": revealedRarity.color,
                "--rarity-glow": revealedRarity.glow,
              } as CSSProperties
            }
          >
            <div className="reveal-burst" aria-hidden="true" />
            <span className="rarity-badge">{revealedRarity.name}</span>
            <div className="reveal-glyph">{revealedCard.glyph}</div>
            <div className="reveal-meta">
              <p className="eyebrow">{revealedCard.symbol} · CARD #{revealedCard.id + 1}</p>
              <h3>{revealedCard.name}</h3>
              <p className="tagline">“{revealedCard.tagline}”</p>
            </div>
            <div className="reveal-stats">
              <span>
                Owned <b>×{owned}</b>
              </span>
              <span>
                Callback <b>{Math.round(packResult.waitedMs)}ms</b>
              </span>
              <span>
                Seed <b>{packResult.clientSeed}</b>
              </span>
            </div>
          </div>
        ) : (
          <div className={`pack-art ${pending ? "shaking" : ""}`}>
            <div className="pack-glow" aria-hidden="true" />
            <div className="pack-body">
              <span className="pack-label">CANDLE RUSH</span>
              <div className="pack-glyphs" aria-hidden="true">
                {CARDS.map((card) => (
                  <span key={card.id} style={{ color: card.accent }}>
                    {card.glyph}
                  </span>
                ))}
              </div>
              <span className="pack-seal">PACK</span>
            </div>
            <p className="pack-caption">
              {pending
                ? "Waiting for the VRF oracle to answer in the next slot…"
                : "One verified random pull. Eight collectible cards. Rarity rolled on-chain."}
            </p>
          </div>
        )}

        <button
          className="primary-button pack-button"
          onClick={onOpenPack}
          disabled={isBusy || !isBootstrapped || pending}
          type="button"
        >
          {opening ? (
            <Loader2 className="spin" size={16} />
          ) : (
            <PackageOpen size={16} />
          )}
          {opening
            ? "Opening pack…"
            : pending
              ? "VRF request pending"
              : "Rip a pack (VRF)"}
        </button>
        <p className="fine-print">
          <Sparkles size={12} /> Calls <code>request_pack</code> on the ER. The
          oracle invokes <code>callback_pack</code> with verifiable randomness
          and your card is written to your on-chain collection.
        </p>
      </section>

      <div className="pack-side">
        <section className="panel odds-panel">
          <div className="panel-head">
            <div>
              <p className="eyebrow">Drop table</p>
              <h2>Rarity odds</h2>
            </div>
          </div>
          <ul className="odds-list">
            {RARITIES.map((rarity) => (
              <li key={rarity.id}>
                <span
                  className="rarity-dot"
                  style={{ background: rarity.color }}
                />
                <span className="odds-name">{rarity.name}</span>
                <span className="odds-bar">
                  <i
                    style={{
                      width: rarity.chance,
                      background: rarity.color,
                    }}
                  />
                </span>
                <b>{rarity.chance}</b>
              </li>
            ))}
          </ul>
          <p className="fine-print">
            Roll 1–100: 1–60 Common, 61–85 Rare, 86–97 Epic, 98–100 Legendary.
            Card index comes from a rotated copy of the same VRF bytes so it is
            independent from rarity.
          </p>
        </section>

        <section className="panel steps-panel">
          <div className="panel-head">
            <div>
              <p className="eyebrow">Under the hood</p>
              <h2>How a pack opens</h2>
            </div>
          </div>
          <ol className="mini-steps">
            <li>
              <b>request_pack</b>
              <span>
                Player signs on the ER; profile marks <code>pending_pack</code>{" "}
                and the VRF program gets a scoped request.
              </span>
            </li>
            <li>
              <b>VRF oracle</b>
              <span>
                Verifiable randomness lands in a later slot and calls back your
                program with the 32-byte seed.
              </span>
            </li>
            <li>
              <b>callback_pack</b>
              <span>
                Card + rarity are rolled, <code>card_counts</code> increments and{" "}
                <code>PackOpened</code> is emitted.
              </span>
            </li>
          </ol>
        </section>
      </div>
    </div>
  );
}

export default PackRip;
