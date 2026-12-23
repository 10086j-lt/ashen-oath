import { useGame } from "../store";
import { getPotionCapacity } from "../engine/engine";
import { getActMetaL, getRelicDefL, t, useLanguage } from "../i18n";
import { CardView } from "./CardView";
import { Icon } from "./Icon";

export function RewardScreen() {
  useLanguage();
  const run = useGame((s) => s.run);
  const chooseReward = useGame((s) => s.chooseReward);
  const options = run.rewardOptions ?? [];
  const actMeta = getActMetaL(run.act);
  const relic = run.rewardRelicId ? getRelicDefL(run.rewardRelicId) : null;
  const nextLabel = run.map
    ? t("reward.returnToMap")
    : t("reward.nextTrial", { index: run.encounterIndex + 2, total: run.encounterIds.length });

  return (
    <main className="reward-screen" data-testid="reward-screen">
      <header className="reward-head">
        <div className="title-kicker">{t("reward.kicker")}</div>
        <h1>{t("reward.title")}</h1>
        <p>{t("reward.subtitle", { act: actMeta.mapTitle })}</p>
        <div className="reward-stats">
          <span>{t("common.healthValue", { hp: run.player.hp, maxHp: run.player.maxHp })}</span>
          <span>{t("event.goldStat", { gold: run.gold })}</span>
          <span>{t("reward.potionStat", { used: run.potions.length, capacity: getPotionCapacity(run) })}</span>
          <span>{t("common.deckCount", { count: run.deck.length })}</span>
          <span>{nextLabel}</span>
        </div>
        {relic && (
          <div className="relic-reward" data-testid="reward-relic">
            <Icon name={relic.icon} />
            <span>
              {t("reward.spoilsPrefix")}
              <b>{relic.name}</b>
              {t("reward.spoilsSeparator")}
              {relic.description}
            </span>
          </div>
        )}
      </header>

      <section className="reward-cards" aria-label={t("reward.cardsAria")}>
        {options.map((defId, index) => {
          return (
            <CardView
              key={defId}
              card={{ uid: `reward-${defId}`, defId, upgraded: false }}
              onClick={() => chooseReward(defId)}
              testId={`reward-card-${index}`}
            />
          );
        })}
        {options.length === 0 && <p className="muted">{t("reward.empty")}</p>}
      </section>

      <div className="reward-actions">
        <button type="button" className="btn btn-secondary" data-testid="skip-reward" onClick={() => chooseReward(null)}>
          {t("reward.skip")}
        </button>
      </div>
    </main>
  );
}
