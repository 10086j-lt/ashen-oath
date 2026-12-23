import { useState } from "react";
import { getCardDef } from "../engine/cards";
import { getActMetaL, getEventDefL, getEventOptionDisabledReason, getRelicDefL, t, useLanguage } from "../i18n";
import { useGame } from "../store";
import { CardView } from "./CardView";
import { Icon } from "./Icon";

export function EventScreen() {
  useLanguage();
  const run = useGame((s) => s.run);
  const resolveEvent = useGame((s) => s.resolveEvent);
  const [cardChoiceOptionId, setCardChoiceOptionId] = useState<string | null>(null);
  const [relicChoiceOptionId, setRelicChoiceOptionId] = useState<string | null>(null);
  const [selectedCardUids, setSelectedCardUids] = useState<string[]>([]);

  if (!run.currentEventId) return null;
  const event = getEventDefL(run.currentEventId);
  const actMeta = getActMetaL(run.act);
  const gamblesUsed = run.eventState.gambles ?? 0;
  const cardChoiceOption = cardChoiceOptionId
    ? event.options.find((option) => option.id === cardChoiceOptionId) ?? null
    : null;
  const cardChoiceIsUpgrade = cardChoiceOption?.effects.some((effect) => effect.kind === "upgradeCard") ?? false;
  const cardChoiceIsCopy = cardChoiceOption?.effects.some((effect) => effect.kind === "copyCard") ?? false;
  const removeManyEffect = cardChoiceOption?.effects.find(
    (effect): effect is { kind: "removeCards"; count: number } => effect.kind === "removeCards",
  );
  const cardChoiceCount = removeManyEffect?.count ?? 1;
  const cardChoices = cardChoiceIsUpgrade
    ? run.deck.filter((card) => !card.upgraded)
    : cardChoiceIsCopy
      ? run.deck.filter((card) => getCardDef(card.defId).type !== "curse")
      : run.deck;
  const cardChoiceTitle = cardChoiceIsUpgrade
    ? t("event.chooseUpgrade")
    : cardChoiceIsCopy
      ? t("event.chooseCopy")
      : removeManyEffect
        ? t("event.chooseRemoveMany", { count: cardChoiceCount })
        : t("event.chooseRemoveOne");
  const cardChoiceTestPrefix = cardChoiceIsUpgrade
    ? "event-upgrade-card"
    : cardChoiceIsCopy
      ? "event-copy-card"
      : removeManyEffect
        ? "event-removemany-card"
        : "event-remove-card";

  return (
    <main className="event-screen" data-testid="event-screen">
      <header className="event-head">
        <div className="event-mark"><Icon name={event.icon} /></div>
        <div className="title-kicker">{event.kicker.replace(/\bAct I\b|第一幕/, actMeta.indexLabel)}</div>
        <h1>{event.title}</h1>
        <p className="event-text">{event.text}</p>
        <div className="reward-stats">
          <span>{t("common.healthValue", { hp: run.player.hp, maxHp: run.player.maxHp })}</span>
          <span>{t("event.goldStat", { gold: run.gold })}</span>
          <span>{t("event.potionStat", { count: run.potions.length })}</span>
          <span>{t("common.deckCount", { count: run.deck.length })}</span>
        </div>
        {event.id === "tower-gambler" && (
          <div className="event-status" data-testid="event-gamble-count">
            {t("event.gambleCount", { used: gamblesUsed })}
          </div>
        )}
      </header>

      {cardChoiceOptionId ? (
        <section className="event-deck-section">
          <div className="rest-upgrade-head">
            <h2>{cardChoiceTitle}</h2>
            <button
              type="button"
              className="btn btn-secondary"
              data-testid="event-card-cancel"
              onClick={() => {
                setCardChoiceOptionId(null);
                setSelectedCardUids([]);
              }}
            >
              {t("event.back")}
            </button>
          </div>
          <div className="rest-deck">
            {cardChoices.map((card, index) => (
              <CardView
                key={card.uid}
                card={card}
                selected={removeManyEffect ? selectedCardUids.includes(card.uid) : false}
                onClick={() => {
                  if (!removeManyEffect) {
                    resolveEvent(cardChoiceOptionId, card.uid);
                    return;
                  }
                  setSelectedCardUids((current) => {
                    if (current.includes(card.uid)) return current.filter((uid) => uid !== card.uid);
                    if (current.length >= cardChoiceCount) return current;
                    return [...current, card.uid];
                  });
                }}
                testId={`${cardChoiceTestPrefix}-${index}`}
              />
            ))}
          </div>
          {removeManyEffect && (
            <div className="result-actions">
              <button
                type="button"
                className="btn btn-primary"
                data-testid="event-card-confirm"
                disabled={selectedCardUids.length !== cardChoiceCount}
                onClick={() => resolveEvent(cardChoiceOptionId, selectedCardUids)}
              >
                {t("event.confirmRemove", { selected: selectedCardUids.length, count: cardChoiceCount })}
              </button>
            </div>
          )}
        </section>
      ) : relicChoiceOptionId ? (
        <section className="event-deck-section">
          <div className="rest-upgrade-head">
            <h2>{t("event.chooseRelic")}</h2>
            <button
              type="button"
              className="btn btn-secondary"
              data-testid="event-relic-cancel"
              onClick={() => setRelicChoiceOptionId(null)}
            >
              {t("event.relicBack")}
            </button>
          </div>
          <div className="event-relic-choices">
            {run.relics
              .filter((id) => id !== "tattered-banner" && id !== "cracked-orb" && id !== "hunter-sigil")
              .map((relicId, index) => {
                const relic = getRelicDefL(relicId);
                return (
                  <button
                    key={relicId}
                    type="button"
                    className="boss-reward-option"
                    data-testid={`event-relic-${index}`}
                    onClick={() => resolveEvent(relicChoiceOptionId, undefined, relicId)}
                  >
                    <span className="inscription-icon"><Icon name={relic.icon} /></span>
                    <span className="inscription-info">
                      <b>{relic.name}</b>
                      <small>{relic.description}</small>
                    </span>
                  </button>
                );
              })}
          </div>
        </section>
      ) : (
        <section className="event-options" aria-label={t("event.optionsAria")}>
          {event.options.map((option) => {
            const reason = getEventOptionDisabledReason(option, run);
            const needsCard = option.effects.some(
              (e) => e.kind === "removeCard" || e.kind === "upgradeCard" || e.kind === "copyCard" || e.kind === "removeCards",
            );
            const needsRelic = option.effects.some((e) => e.kind === "trueNameEmber");
            return (
              <button
                key={option.id}
                type="button"
                className="event-option"
                data-testid={`event-option-${option.id}`}
                disabled={Boolean(reason)}
                onClick={() => {
                  if (needsCard) {
                    setCardChoiceOptionId(option.id);
                    setSelectedCardUids([]);
                  }
                  else if (needsRelic) setRelicChoiceOptionId(option.id);
                  else resolveEvent(option.id);
                }}
              >
                <span className="event-option-label">{option.label}</span>
                <span className="event-option-detail">{option.detail}</span>
                {reason && <span className="event-option-reason">{reason}</span>}
              </button>
            );
          })}
        </section>
      )}
      <p className="map-hint">{t("event.hint")}</p>
    </main>
  );
}
