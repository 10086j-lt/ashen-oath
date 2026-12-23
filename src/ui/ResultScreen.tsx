import { getActMetaL, getEndingInfoL, t, useLanguage } from "../i18n";
import { useGame } from "../store";
import { Icon } from "./Icon";
import type { Ending } from "../engine/types";

/** Chinese ending copy kept as a stable export for older callers/tests. */
export const ENDING_INFO: Record<Ending, { kicker: string; title: string; text: string; icon: string }> = {
  rekindle: {
    kicker: "重燃之誓",
    title: "余烬重燃",
    text: "以自己之名作薪，长明圣火重新亮起。长夜结束，誓约税继续；城里没有人记得你的名字。",
    icon: "flame-claws",
  },
  extinguish: {
    kicker: "熄灭之誓",
    title: "长夜归寂",
    text: "你没有重燃圣火。从此不再有人被烧掉名字，但永夜成为常态，秩序在黑暗里慢慢崩解。",
    icon: "cursed-star",
  },
  "new-oath": {
    kicker: "新誓",
    title: "初誓已散",
    text: "你念出了新誓。原初之火第一次只为照亮而燃，清晨第一次到来。旧王权与教团失去了合法性，王国必须学会在没有神火的世界上生活。",
    icon: "knight-banner",
  },
};

export function ResultScreen() {
  useLanguage();
  const run = useGame((s) => s.run);
  const backToTitle = useGame((s) => s.backToTitle);
  const victory = run.phase === "victory";
  const actMeta = getActMetaL(run.act);
  const endingInfo = run.ending ? getEndingInfoL(run.ending) : null;
  const elapsedSeconds = Math.max(0, Math.floor((Date.now() - run.startedAt) / 1000));
  const elapsedLabel = `${Math.floor(elapsedSeconds / 60)}:${String(elapsedSeconds % 60).padStart(2, "0")}`;

  return (
    <main className={`result-screen ${victory ? "is-victory" : "is-defeat"}`} data-testid="result-screen">
      <div className="result-mark">
        <Icon name={victory ? endingInfo?.icon ?? "knight-banner" : "cursed-star"} />
      </div>
      <div className="title-kicker">
        {victory ? endingInfo?.kicker ?? actMeta.completeKicker : t("result.defeatKicker")}
      </div>
      <h1>{victory ? endingInfo?.title ?? actMeta.completeTitle : t("result.defeatTitle")}</h1>
      <p className="result-line">
        {victory
          ? endingInfo?.text ?? actMeta.completeText
          : t("result.defeatText")}
      </p>

      <section className="result-stats" aria-label={t("result.statsAria")}>
        <div className="result-stat">
          <span>{t("result.fightsWon")}</span>
          <b>{t("result.fightsWonValue", { count: run.stats.fightsWon })}</b>
        </div>
        <div className="result-stat">
          <span>{t("result.enemiesDefeated")}</span>
          <b>{t("result.enemiesDefeatedValue", { count: run.stats.enemiesDefeated })}</b>
        </div>
        <div className="result-stat">
          <span>{t("result.cardsPlayed")}</span>
          <b>{t("result.cardsPlayedValue", { count: run.stats.cardsPlayed })}</b>
        </div>
        <div className="result-stat">
          <span>{t("result.damageDealt")}</span>
          <b>{run.stats.damageDealt}</b>
        </div>
        <div className="result-stat">
          <span>{t("result.turns")}</span>
          <b>{run.stats.turns}</b>
        </div>
        <div className="result-stat">
          <span>{t("result.time")}</span>
          <b>{elapsedLabel}</b>
        </div>
        <div className="result-stat">
          <span>{t("result.finalDeck")}</span>
          <b>{t("result.finalDeckValue", { count: run.deck.length })}</b>
        </div>
        <div className="result-stat">
          <span>{t("result.relics")}</span>
          <b>{t("result.relicsValue", { count: run.relics.length })}</b>
        </div>
        <div className="result-stat">
          <span>{t("result.inscriptions")}</span>
          <b>{t("result.inscriptionsValue", { count: run.inscriptions.length })}</b>
        </div>
        <div className="result-stat">
          <span>{t("result.trueNameEmbers")}</span>
          <b>{run.trueNameEmbers} / 3</b>
        </div>
        {run.ascension > 0 && (
          <div className="result-stat">
            <span>{t("result.ascension")}</span>
            <b>{run.ascension}</b>
          </div>
        )}
        {run.dailyKey && (
          <div className="result-stat">
            <span>{t("result.dailyTrial")}</span>
            <b>{run.dailyKey}</b>
          </div>
        )}
        <div className="result-stat">
          <span>{t("result.seed")}</span>
          <b>{run.seed}</b>
        </div>
        {run.ending && (
          <div className="result-stat">
            <span>{t("result.ending")}</span>
            <b>{getEndingInfoL(run.ending).kicker}</b>
          </div>
        )}
      </section>

      <div className="result-actions">
        <button type="button" className="btn btn-primary" data-testid="restart" onClick={backToTitle}>
          {t("result.restart")}
        </button>
      </div>
    </main>
  );
}
