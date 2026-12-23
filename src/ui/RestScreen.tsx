import { useState } from "react";
import { getActMetaL, t, useLanguage } from "../i18n";
import { useGame } from "../store";
import { CardView } from "./CardView";
import { Icon } from "./Icon";

export function RestScreen() {
  useLanguage();
  const run = useGame((s) => s.run);
  const restHeal = useGame((s) => s.restHeal);
  const restUpgrade = useGame((s) => s.restUpgrade);
  const restMeditate = useGame((s) => s.restMeditate);
  const restLeave = useGame((s) => s.restLeave);
  const [mode, setMode] = useState<"idle" | "upgrade">("idle");

  const baseHeal = Math.floor(
    run.player.maxHp * 0.3 * (run.inscriptions.includes("ascetic") ? 1.4 : 1) * (run.ascension >= 5 ? 0.5 : 1),
  );
  const healAmount = baseHeal + (run.relics.includes("blood-grail") ? Math.floor(baseHeal * 0.5) : 0);
  const upgradable = run.deck.filter((card) => !card.upgraded);
  const healMods =
    (run.inscriptions.includes("ascetic") ? t("rest.healModAscetic") : "") +
    (run.ascension >= 5 ? t("rest.healModAscension") : "") +
    (run.relics.includes("blood-grail") ? t("rest.healModGrail") : "");

  return (
    <main className="rest-screen" data-testid="rest-screen">
      <header className="reward-head">
        <div className="title-kicker">{getActMetaL(run.act).restKicker}</div>
        <h1>{t("rest.title")}</h1>
        <p>{t("rest.subtitle")}</p>
        <div className="reward-stats">
          <span>{t("common.healthValue", { hp: run.player.hp, maxHp: run.player.maxHp })}</span>
          <span>{t("common.deckCount", { count: run.deck.length })}</span>
        </div>
      </header>

      {mode === "idle" ? (
        <section className="rest-actions" aria-label={t("rest.actionsAria")}>
          <button type="button" className="rest-option" data-testid="rest-heal" onClick={restHeal}>
            <span className="rest-option-icon"><Icon name="healing" /></span>
            <span className="rest-option-title">{t("rest.heal")}</span>
            <span className="rest-option-desc">
              {t("rest.healDesc", { amount: healAmount, mods: healMods })}
            </span>
          </button>
          <button
            type="button"
            className="rest-option"
            data-testid="rest-upgrade"
            onClick={() => setMode("upgrade")}
            disabled={upgradable.length === 0}
          >
            <span className="rest-option-icon"><Icon name="anvil" /></span>
            <span className="rest-option-title">{t("rest.forge")}</span>
            <span className="rest-option-desc">{t("rest.forgeDesc")}</span>
          </button>
          <button type="button" className="rest-option" data-testid="rest-meditate" onClick={restMeditate}>
            <span className="rest-option-icon"><Icon name="lantern-flame" /></span>
            <span className="rest-option-title">{t("rest.meditate")}</span>
            <span className="rest-option-desc">{t("rest.meditateDesc")}</span>
          </button>
        </section>
      ) : (
        <section className="rest-upgrade" aria-label={t("rest.chooseUpgradeAria")}>
          <div className="rest-upgrade-head">
            <h2>{t("rest.chooseUpgrade")}</h2>
            <button type="button" className="btn btn-secondary" data-testid="rest-upgrade-back" onClick={() => setMode("idle")}>
              {t("rest.forgeBack")}
            </button>
          </div>
          <div className="rest-deck">
            {upgradable.map((card, index) => (
              <CardView
                key={card.uid}
                card={card}
                onClick={() => restUpgrade(card.uid)}
                testId={`upgrade-card-${index}`}
              />
            ))}
          </div>
        </section>
      )}

      <button type="button" className="btn btn-secondary" data-testid="rest-leave" onClick={restLeave}>
        {t("rest.leave")}
      </button>
      <p className="map-hint">{t("rest.hint")}</p>
    </main>
  );
}
