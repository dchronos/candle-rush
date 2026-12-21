import type { CSSProperties } from "react";
import { Sparkles } from "lucide-react";
import { CARDS, rarityById, totalCards } from "../lib/cards";
import { ProfileSnapshot } from "../lib/candleRush";

type CollectionProps = {
  profile: ProfileSnapshot | null;
};

function Collection({ profile }: CollectionProps) {
  const counts = profile?.cardCounts ?? [];
  const total = totalCards(counts);
  const unique = CARDS.filter((card) => (counts[card.id] ?? 0) > 0).length;

  return (
    <div className="collection">
      <section className="panel collection-head">
        <div>
          <p className="eyebrow">On-chain collection</p>
          <h2>Candle Cards</h2>
          <p className="panel-copy">
            Every card lives in your <code>PlayerProfile</code> PDA. Open packs
            to fill the album — pulls are verifiable VRF randomness on
            MagicBlock's Ephemeral Rollup.
          </p>
        </div>
        <div className="collection-stats">
          <div>
            <small>Unique cards</small>
            <strong>
              {unique}
              <span>/ {CARDS.length}</span>
            </strong>
          </div>
          <div>
            <small>Total pulls</small>
            <strong>{total}</strong>
          </div>
          <div>
            <small>Legendary</small>
            <strong className="gold">{profile?.legendaryCount ?? 0}</strong>
          </div>
        </div>
      </section>

      <div className="card-grid">
        {CARDS.map((card) => {
          const count = counts[card.id] ?? 0;
          const isLatest =
            Boolean(profile) && profile?.lastCard === card.id && count > 0;
          const rarity = isLatest
            ? rarityById(profile?.lastRarity ?? 0)
            : null;
          return (
            <article
              key={card.id}
              className={`collection-card ${count > 0 ? "owned" : "locked"} ${
                isLatest ? "latest" : ""
              }`}
              style={
                {
                  "--card-accent": card.accent,
                  "--rarity-color": rarity?.color ?? card.accent,
                } as CSSProperties
              }
            >
              {isLatest && rarity && (
                <span
                  className="latest-ribbon"
                  style={{ background: rarity.color }}
                >
                  <Sparkles size={11} /> {rarity.name}
                </span>
              )}
              <span className="card-index">#{card.id + 1}</span>
              <div className="card-glyph">{card.glyph}</div>
              <div className="card-body">
                <p className="eyebrow">{card.symbol}</p>
                <h3>{card.name}</h3>
                <p className="tagline">“{card.tagline}”</p>
              </div>
              <div className="card-count">
                <span>Owned</span>
                <b>×{count}</b>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

export default Collection;
