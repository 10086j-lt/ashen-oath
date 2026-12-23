import { useState } from "react";
import { getEndingChoiceL, t, useLanguage } from "../i18n";
import { useGame } from "../store";
import type { Ending } from "../engine/types";
import { Icon } from "./Icon";

interface EndingChoice {
  id: Ending | "say-true-name";
  label: string;
  detail: string;
  description: string;
  danger?: boolean;
}

type EndingChoiceBase = Pick<EndingChoice, "id" | "danger">;

const REKINDLE: EndingChoiceBase = { id: "rekindle" };
const EXTINGUISH: EndingChoiceBase = { id: "extinguish" };
const NEW_OATH: EndingChoiceBase = { id: "new-oath" };
const SAY_TRUE_NAME: EndingChoiceBase = { id: "say-true-name", danger: true };

function localizeChoice(base: EndingChoiceBase): EndingChoice {
  return { ...base, ...getEndingChoiceL(base) };
}

export function EndingScreen() {
  useLanguage();
  const run = useGame((s) => s.run);
  const chooseEnding = useGame((s) => s.chooseEnding);
  const sayTrueName = useGame((s) => s.sayTrueName);
  const [confirming, setConfirming] = useState<EndingChoiceBase | null>(null);
  const hiddenFinal = run.hiddenBossDefeated;
  const choices: EndingChoice[] = (
    hiddenFinal
      ? [NEW_OATH, REKINDLE, EXTINGUISH]
      : [REKINDLE, EXTINGUISH, ...(run.trueNameEmbers >= 3 ? [SAY_TRUE_NAME] : [])]
  ).map(localizeChoice);
  const confirmingChoice = confirming ? localizeChoice(confirming) : null;

  const confirm = () => {
    if (!confirming) return;
    if (confirming.id === "say-true-name") sayTrueName();
    else chooseEnding(confirming.id);
  };

  return (
    <main className="result-screen ending-screen" data-testid="ending-screen">
      <div className="result-mark">
        <Icon name={hiddenFinal ? "knight-banner" : "flame-claws"} />
      </div>
      <div className="title-kicker">
        {hiddenFinal ? t("ending.kickerFinal") : t("ending.kickerNormal")}
      </div>
      <h1>{hiddenFinal ? t("ending.titleFinal") : t("ending.titleNormal")}</h1>
      <p className="result-line">
        {hiddenFinal
          ? t("ending.introFinal")
          : `${t("ending.introNormal")}${
              run.trueNameEmbers >= 3
                ? t("ending.introEmbersReady")
                : t("ending.introEmbersMissing", { count: run.trueNameEmbers })
            }`}
      </p>
      <div className="reward-stats">
        <span>{t("common.healthValue", { hp: run.player.hp, maxHp: run.player.maxHp })}</span>
        <span>{t("map.trueNameEmbers", { count: run.trueNameEmbers })}</span>
        <span>{hiddenFinal ? t("ending.hiddenDone") : t("ending.confirmBefore")}</span>
      </div>

      {confirmingChoice ? (
        <section className="ending-confirm" data-testid="ending-confirm-panel">
          <h2>{confirmingChoice.label}</h2>
          <p>{confirmingChoice.description}</p>
          <p className="ending-warning">
            {t("ending.warning")}
            {confirmingChoice.id === "say-true-name" ? t("ending.warningTrueName") : ""}
          </p>
          <div className="result-actions">
            <button type="button" className="btn btn-primary" data-testid="ending-confirm" onClick={confirm}>
              {t("ending.confirm", { label: confirmingChoice.label })}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              data-testid="ending-cancel"
              onClick={() => setConfirming(null)}
            >
              {t("ending.reconsider")}
            </button>
          </div>
        </section>
      ) : (
        <section className="ending-options" aria-label={t("ending.optionsAria")}>
          {choices.map((choice) => (
            <button
              key={choice.id}
              type="button"
              className={`ending-option ${choice.danger ? "is-danger" : ""}`}
              data-testid={`ending-option-${choice.id}`}
              onClick={() => setConfirming({ id: choice.id, danger: choice.danger })}
            >
              <b>{choice.label}</b>
              <small>{choice.detail}</small>
              <span>{choice.description}</span>
            </button>
          ))}
        </section>
      )}
      {!confirmingChoice && <p className="map-hint">{t("ending.hint")}</p>}
    </main>
  );
}
