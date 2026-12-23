import { getActMetaL, getInscriptionDefL, getRelicDefL, t, useLanguage } from "../i18n";
import { useGame } from "../store";
import { CardView } from "./CardView";
import { Icon } from "./Icon";

export function BossRewardScreen() {
  useLanguage();
  const run = useGame((s) => s.run);
  const chooseCard = useGame((s) => s.chooseBossRewardCard);
  const chooseRelic = useGame((s) => s.chooseBossRewardRelic);
  const chooseInscription = useGame((s) => s.chooseBossRewardInscription);
  const reward = run.bossReward;
  if (!reward) return null;
  const actMeta = getActMetaL(run.act);
  const progressSteps = [
    { key: "card", label: t("bossReward.progressCard"), chosen: Boolean(reward.cardChosen), available: reward.cardOptions.length > 0 },
    { key: "relic", label: t("bossReward.progressRelic"), chosen: Boolean(reward.relicChosen), available: reward.relicOptions.length > 0 },
    {
      key: "inscription",
      label: t("bossReward.progressInscription"),
      chosen: Boolean(reward.inscriptionChosen),
      available: reward.inscriptionOptions.length > 0,
    },
  ].filter((step) => step.available);
  const progressDone = progressSteps.filter((step) => step.chosen).length;

  return (
    <main className="boss-reward-screen" data-testid="boss-reward-screen">
      <header className="boss-reward-head">
        <div className="title-kicker">{t("bossReward.kicker", { act: actMeta.indexLabel, boss: actMeta.bossName })}</div>
        <h1>{t("bossReward.title")}</h1>
        <p>
          {t("bossReward.subtitle", { boss: actMeta.bossName, notice: actMeta.nextActNotice })}
        </p>
        <div className="reward-stats">
          <span>{t("common.healthValue", { hp: run.player.hp, maxHp: run.player.maxHp })}</span>
          <span>{t("event.goldStat", { gold: run.gold })}</span>
          <span>{t("common.deckCount", { count: run.deck.length })}</span>
        </div>
      </header>

      {reward.cardOptions.length > 0 && (
        <section className="boss-reward-section" aria-label={t("bossReward.cardsAria")}>
          <h2>{t("bossReward.cardsTitle")}{reward.cardChosen && <span className="boss-reward-chosen">{t("common.selected")}</span>}</h2>
          <div className="boss-reward-cards">
            {reward.cardOptions.map((defId, index) => {
              const chosen = reward.cardChosen === defId;
              return (
                <CardView
                  key={defId}
                  card={{ uid: `boss-${defId}`, defId, upgraded: false }}
                  selected={chosen}
                  disabled={Boolean(reward.cardChosen) && !chosen}
                  onClick={() => chooseCard(defId)}
                  testId={`boss-card-${index}`}
                />
              );
            })}
          </div>
        </section>
      )}

      {reward.relicOptions.length > 0 && (
        <section className="boss-reward-section" aria-label={t("bossReward.relicsAria")}>
          <h2>{t("bossReward.relicsTitle")}{reward.relicChosen && <span className="boss-reward-chosen">{t("bossReward.relicChosen")}</span>}</h2>
          <div className="boss-reward-options">
            {reward.relicOptions.map((relicId, index) => {
              const relic = getRelicDefL(relicId);
              const chosen = reward.relicChosen === relicId;
              return (
                <button
                  key={relicId}
                  type="button"
                  className={`boss-reward-option ${chosen ? "is-chosen" : ""}`}
                  data-testid={`boss-relic-${index}`}
                  disabled={Boolean(reward.relicChosen)}
                  onClick={() => chooseRelic(relicId)}
                >
                  <span className="inscription-icon"><Icon name={relic.icon} /></span>
                  <span className="inscription-info">
                    <b>{relic.name}{chosen ? t("bossReward.chosenSuffix") : ""}</b>
                    <small>{relic.description}</small>
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {reward.inscriptionOptions.length > 0 && (
        <section className="boss-reward-section" aria-label={t("bossReward.inscriptionsAria")}>
          <h2>{t("bossReward.inscriptionsTitle")}{reward.inscriptionChosen && <span className="boss-reward-chosen">{t("bossReward.relicChosen")}</span>}</h2>
          <div className="boss-reward-options">
            {reward.inscriptionOptions.map((id, index) => {
              const def = getInscriptionDefL(id);
              const chosen = reward.inscriptionChosen === id;
              return (
                <button
                  key={id}
                  type="button"
                  className={`boss-reward-option ${chosen ? "is-chosen" : ""}`}
                  data-testid={`boss-inscription-${index}`}
                  disabled={Boolean(reward.inscriptionChosen)}
                  onClick={() => chooseInscription(id)}
                >
                  <span className="inscription-icon"><Icon name={def.icon} /></span>
                  <span className="inscription-info">
                    <b>{def.name}{chosen ? t("bossReward.chosenSuffix") : ""}</b>
                    <small>{def.description}</small>
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}
      <div className="boss-reward-progress" data-testid="boss-reward-progress" role="status" aria-live="polite">
        <span className="boss-reward-progress-label">
          <Icon name="lantern-flame" /> {t("bossReward.progress", { done: progressDone, total: progressSteps.length })}
        </span>
        <span className="boss-reward-progress-steps">
          {progressSteps.map((step) => (
            <span key={step.key} className={`boss-reward-step ${step.chosen ? "is-done" : ""}`}>
              {step.chosen ? "✓" : "○"} {step.label}
            </span>
          ))}
        </span>
      </div>
    </main>
  );
}
