import { getCardDefL, getRelicDefL, t, useLanguage } from "../i18n";
import { useGame } from "../store";
import { Icon } from "./Icon";

export function TreasureScreen() {
  useLanguage();
  const run = useGame((s) => s.run);
  const continueTreasure = useGame((s) => s.continueTreasure);
  const openCursedTreasure = useGame((s) => s.openCursedTreasure);
  const abandonTreasure = useGame((s) => s.abandonTreasure);
  const takeTreasureNeutralCard = useGame((s) => s.takeTreasureNeutralCard);
  const relic = run.treasureRelicId ? getRelicDefL(run.treasureRelicId) : null;
  const unopenedCursed = run.treasureCursed && !run.treasureOpened;
  const openedCursed = run.treasureCursed && run.treasureOpened;
  const neutralId = run.treasureNeutralCardId ?? null;
  const neutralDef = neutralId ? getCardDefL(neutralId) : null;
  const neutralTaken = run.treasureNeutralTaken ?? false;
  const neutralOffer = neutralDef ? (
    <section className="treasure-neutral" data-testid="treasure-neutral">
      <span className="treasure-neutral-icon"><Icon name={neutralDef.icon} /></span>
      <div className="treasure-neutral-info">
        <span className="treasure-neutral-kicker">{t("treasure.neutralKicker")}</span>
        <h3>{neutralDef.name}</h3>
        <p>{neutralDef.base.text}</p>
      </div>
      <button
        type="button"
        className="btn btn-secondary treasure-neutral-btn"
        data-testid="treasure-take-neutral"
        disabled={neutralTaken}
        onClick={() => takeTreasureNeutralCard()}
      >
        {neutralTaken ? t("treasure.taken") : t("treasure.take")}
      </button>
    </section>
  ) : null;

  return (
    <main className="treasure-screen" data-testid="treasure-screen">
      <div className="result-mark">
        <Icon name={run.treasureGold > 0 ? "gold-stack" : unopenedCursed ? "cursed-star" : "gem-pendant"} />
      </div>
      <div className="title-kicker">{t("treasure.floorKicker")}</div>
      <h1>
        {unopenedCursed
          ? t("treasure.cursedTitle")
          : run.treasureGold > 0
            ? t("treasure.goldTitle")
            : relic
              ? t("treasure.relicTitle")
              : t("treasure.emptyTitle")}
      </h1>

      {unopenedCursed ? (
        <>
          <p className="result-line">{t("treasure.cursedText")}</p>
          <div className="result-actions">
            <button type="button" className="btn btn-primary" data-testid="treasure-open-cursed" onClick={openCursedTreasure}>
              {t("treasure.openCursed")}
            </button>
            <button type="button" className="btn btn-secondary" data-testid="treasure-abandon" onClick={abandonTreasure}>
              {t("treasure.abandon")}
            </button>
          </div>
        </>
      ) : run.treasureGold > 0 ? (
        <>
          <section className="treasure-card">
            <span className="treasure-icon"><Icon name="gold-stack" /></span>
            <h2>{t("treasure.goldGain", { gold: run.treasureGold })}</h2>
            <p>{t("treasure.goldText")}</p>
            <span className="treasure-note">{t("treasure.goldNote")}</span>
          </section>
          {neutralOffer}
          <div className="result-actions">
            <button type="button" className="btn btn-primary" data-testid="treasure-continue" onClick={continueTreasure}>
              {neutralOffer && !neutralTaken ? t("treasure.continueWithExtra") : t("treasure.takeAndContinue")}
            </button>
          </div>
        </>
      ) : relic ? (
        <>
          <section className="treasure-card">
            <span className="treasure-icon"><Icon name={relic.icon} /></span>
            <h2>{relic.name}</h2>
            <p>{relic.description}</p>
            <span className="treasure-note">
              {openedCursed ? t("treasure.relicNoteCursed") : t("treasure.relicNote")}
            </span>
          </section>
          {neutralOffer}
          <div className="result-actions">
            <button type="button" className="btn btn-primary" data-testid="treasure-continue" onClick={continueTreasure}>
              {neutralOffer && !neutralTaken ? t("treasure.continueWithExtra") : t("treasure.takeAndContinue")}
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="result-line">{t("treasure.emptyText")}</p>
          <div className="result-actions">
            <button type="button" className="btn btn-primary" data-testid="treasure-continue" onClick={continueTreasure}>
              {t("treasure.continue")}
            </button>
          </div>
        </>
      )}
    </main>
  );
}
