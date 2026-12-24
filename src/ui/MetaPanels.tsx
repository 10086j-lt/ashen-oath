import { useEffect, useState, type ReactNode } from "react";
import type { MetaProfile } from "../meta";
import { CARD_DEFS } from "../engine/cards";
import { RELIC_DEFS } from "../engine/relics";
import { ENEMY_DEFS } from "../engine/enemies";
import { EVENTS } from "../engine/events";
import { CLASS_DEFS, type PlayerClass } from "../engine/classes";
import type { Ending } from "../engine/types";
import { CardView } from "./CardView";
import { Icon } from "./Icon";
import { RunHistoryPanel } from "./RunHistoryPanel";
import {
  getCardDefL,
  getClassDefL,
  getEndingInfoL,
  getEnemyDefL,
  getEventDefL,
  getRelicDefL,
  getRelicRarityLabel,
  t,
  useLanguage,
  type MessageKey,
} from "../i18n";
import { loadSettings, resetSettings, saveSettings, type GameSettings, type Language } from "../settings";

type CompendiumTab = "cards" | "relics" | "enemies" | "events" | "endings";
const PLAYER_CLASSES: PlayerClass[] = ["knight", "witch", "ranger"];
const TABS: { id: CompendiumTab; labelKey: MessageKey }[] = [
  { id: "cards", labelKey: "compendium.tab.cards" },
  { id: "relics", labelKey: "compendium.tab.relics" },
  { id: "enemies", labelKey: "compendium.tab.enemies" },
  { id: "events", labelKey: "compendium.tab.events" },
  { id: "endings", labelKey: "compendium.tab.endings" },
];
const ENDING_ORDER: Ending[] = ["rekindle", "extinguish", "new-oath"];

function useEscapeToClose(onClose: () => void) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);
}

function formatDuration(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return t("stats.duration", { minutes, seconds: String(seconds).padStart(2, "0") });
}

function ModalFrame(props: {
  title: string;
  subtitle: string;
  onClose: () => void;
  testId: string;
  children: ReactNode;
}) {
  useEscapeToClose(props.onClose);
  return (
    <div
      className="meta-modal-backdrop"
      data-testid={props.testId}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) props.onClose();
      }}
    >
      <section className="meta-modal" role="dialog" aria-modal="true" aria-label={props.title}>
        <header className="meta-modal-head">
          <div>
            <div className="title-kicker">{props.subtitle}</div>
            <h1>{props.title}</h1>
          </div>
          <button
            type="button"
            className="btn btn-secondary meta-modal-close"
            data-testid={`${props.testId}-close`}
            onClick={props.onClose}
          >
            {t("common.close")}
          </button>
        </header>
        {props.children}
      </section>
    </div>
  );
}

export function CompendiumModal({ meta, onClose }: { meta: MetaProfile; onClose: () => void }) {
  useLanguage();
  const [tab, setTab] = useState<CompendiumTab>("cards");
  const cards = Object.values(CARD_DEFS).map((def) => getCardDefL(def));
  const relics = Object.values(RELIC_DEFS).map((def) => getRelicDefL(def));
  const enemies = Object.values(ENEMY_DEFS).map((def) => getEnemyDefL(def));
  const events = Object.values(EVENTS).map((def) => getEventDefL(def));
  const counts: Record<CompendiumTab, [number, number]> = {
    cards: [meta.discoveredCards.length, cards.length],
    relics: [meta.discoveredRelics.length, relics.length],
    enemies: [meta.discoveredEnemies.length, enemies.length],
    events: [meta.discoveredEvents.length, events.length],
    endings: [ENDING_ORDER.filter((ending) => meta.endingCounts[ending] > 0).length, ENDING_ORDER.length],
  };

  return (
    <ModalFrame
      title={t("compendium.title")}
      subtitle={t("compendium.subtitle")}
      onClose={onClose}
      testId="compendium-modal"
    >
      <nav className="compendium-tabs" aria-label={t("compendium.tabsAria")}>
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`compendium-tab ${tab === item.id ? "is-chosen" : ""}`}
            data-testid={`compendium-tab-${item.id}`}
            aria-pressed={tab === item.id}
            onClick={() => setTab(item.id)}
          >
            {t(item.labelKey)} <small>{counts[item.id][0]} / {counts[item.id][1]}</small>
          </button>
        ))}
      </nav>

      {tab === "cards" && (
        <div className="compendium-cards" data-testid="compendium-cards">
          {cards.map((def) => {
            const known = meta.discoveredCards.includes(def.id);
            return known ? (
              <CardView
                key={def.id}
                card={{ uid: `codex-${def.id}`, defId: def.id, upgraded: false }}
                testId={`compendium-card-${def.id}`}
              />
            ) : (
              <div key={def.id} className="compendium-card-locked" data-testid={`compendium-card-locked-${def.id}`}>
                <span>?</span>
                <small>{t("compendium.notEncountered")}</small>
              </div>
            );
          })}
        </div>
      )}

      {tab === "relics" && (
        <div className="compendium-list" data-testid="compendium-relics">
          {relics.map((def) => {
            const known = meta.discoveredRelics.includes(def.id);
            return (
              <article
                key={def.id}
                className={`compendium-entry ${known ? "" : "is-locked"}`}
                data-testid={`compendium-relic-${def.id}`}
                data-known={known ? "true" : "false"}
              >
                <span className="compendium-icon">
                  {known ? <Icon name={def.icon} /> : <b>?</b>}
                </span>
                <div>
                  <b>{known ? def.name : "???"}</b>
                  <small>{known ? getRelicRarityLabel(def.rarity) : t("compendium.notEncountered")}</small>
                  <p>{known ? def.description : t("compendium.relicUnlockHint")}</p>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {tab === "enemies" && (
        <div className="compendium-list" data-testid="compendium-enemies">
          {enemies.map((def) => {
            const known = meta.discoveredEnemies.includes(def.id);
            return (
              <article
                key={def.id}
                className={`compendium-entry ${known ? "" : "is-locked"}`}
                data-testid={`compendium-enemy-${def.id}`}
                data-known={known ? "true" : "false"}
              >
                <span className="compendium-icon">
                  {known ? <Icon name={def.icon} /> : <b>?</b>}
                </span>
                <div>
                  <b>{known ? def.name : "???"}</b>
                  <small>{known ? t("compendium.enemyBaseHp", { hp: def.maxHp }) : t("compendium.notEncounteredEnemy")}</small>
                  <p>{known ? def.moves.map((move) => move.name).join(" · ") : t("compendium.enemyUnlockHint")}</p>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {tab === "events" && (
        <div className="compendium-list" data-testid="compendium-events">
          {events.map((def) => {
            const known = meta.discoveredEvents.includes(def.id);
            return (
              <article
                key={def.id}
                className={`compendium-entry compendium-entry-wide ${known ? "" : "is-locked"}`}
                data-testid={`compendium-event-${def.id}`}
                data-known={known ? "true" : "false"}
              >
                <span className="compendium-icon">
                  {known ? <Icon name={def.icon} /> : <b>?</b>}
                </span>
                <div>
                  <b>{known ? def.title : "???"}</b>
                  <small>
                    {known
                      ? def.kicker.replace(/\bAct I\b/, "All Acts").replace("第一幕", "各幕")
                      : t("compendium.notEncountered")}
                  </small>
                  <p>
                    {known
                      ? `${def.text} ${t("compendium.eventOptions", {
                          options: def.options.map((option) => option.label).join(" / "),
                        })}`
                      : t("compendium.eventUnlockHint")}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {tab === "endings" && (
        <div className="compendium-list" data-testid="compendium-endings">
          {ENDING_ORDER.map((ending) => {
            const info = getEndingInfoL(ending);
            const known = meta.endingCounts[ending] > 0;
            const count = meta.endingCounts[ending];
            return (
              <article
                key={ending}
                className={`compendium-entry compendium-entry-wide ${known ? "" : "is-locked"}`}
                data-testid={`compendium-ending-${ending}`}
                data-known={known ? "true" : "false"}
              >
                <span className="compendium-icon">{known ? <Icon name={info.icon} /> : <b>?</b>}</span>
                <div>
                  <b>{known ? info.title : "???"}</b>
                  <small>
                    {known
                      ? t("compendium.endingReached", {
                          kicker: info.kicker,
                          count,
                          times: count === 1 ? "time" : "times",
                        })
                      : t("compendium.notAchieved")}
                  </small>
                  <p>
                    {known
                      ? info.text
                      : ending === "new-oath"
                        ? t("compendium.newOathUnlockHint")
                        : t("compendium.endingUnlockHint")}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </ModalFrame>
  );
}

export function StatsModal({ meta, onClose }: { meta: MetaProfile; onClose: () => void }) {
  useLanguage();
  const winRate = meta.totalRuns > 0 ? Math.round((meta.wins / meta.totalRuns) * 1000) / 10 : 0;
  const highestAscension = Math.max(...PLAYER_CLASSES.map((cls) => meta.ascensionUnlocked[cls]));
  return (
    <ModalFrame title={t("stats.title")} subtitle={t("stats.subtitle")} onClose={onClose} testId="stats-modal">
      <div className="stats-grid" data-testid="stats-grid">
        <div className="result-stat"><span>{t("stats.completedRuns")}</span><b>{meta.totalRuns}</b></div>
        <div className="result-stat"><span>{t("stats.wins")}</span><b>{meta.wins}</b></div>
        <div className="result-stat"><span>{t("stats.losses")}</span><b>{meta.losses}</b></div>
        <div className="result-stat"><span>{t("stats.winRate")}</span><b>{winRate}%</b></div>
        <div className="result-stat">
          <span>{t("stats.fastestWin")}</span>
          <b>{meta.fastestWinMs === null ? "—" : formatDuration(meta.fastestWinMs)}</b>
        </div>
        <div className="result-stat">
          <span>{t("stats.highestAscension")}</span>
          <b>{t("stats.ascensionValue", { level: highestAscension })}</b>
        </div>
      </div>

      <h2 className="meta-section-title">{t("stats.endingDistribution")}</h2>
      <div className="stats-grid">
        {ENDING_ORDER.map((ending) => (
          <div className="result-stat" key={ending}>
            <span>{getEndingInfoL(ending).kicker}</span>
            <b>{meta.endingCounts[ending]}</b>
          </div>
        ))}
      </div>

      <h2 className="meta-section-title">{t("stats.classes")}</h2>
      <div className="stats-classes">
        {PLAYER_CLASSES.map((cls) => {
          const name = getClassDefL(cls).name;
          const thirdProgress = meta.thirdCardGroupUnlocked[cls]
            ? t("stats.unlocked")
            : `${Math.min(5, meta.completedRuns[cls])}/5`;
          return (
            <div className="stats-class-row" key={cls} data-testid={`stats-class-${cls}`}>
              <b>{name}</b>
              <span>{t("stats.classRuns", { count: meta.completedRuns[cls] })}</span>
              <span>{t("stats.classWins", { count: meta.winsByClass[cls] })}</span>
              <span>{t("stats.thirdGroup", { progress: thirdProgress })}</span>
              <span>{t("stats.classAscension", { level: meta.ascensionUnlocked[cls] })}</span>
            </div>
          );
        })}
      </div>

      <h2 className="meta-section-title">{t("stats.exploration")}</h2>
      <div className="stats-grid">
        <div className="result-stat"><span>{t("stats.cardsDiscovered")}</span><b>{meta.discoveredCards.length} / {Object.keys(CARD_DEFS).length}</b></div>
        <div className="result-stat"><span>{t("stats.relicsDiscovered")}</span><b>{meta.discoveredRelics.length} / {Object.keys(RELIC_DEFS).length}</b></div>
        <div className="result-stat"><span>{t("stats.enemiesDiscovered")}</span><b>{meta.discoveredEnemies.length} / {Object.keys(ENEMY_DEFS).length}</b></div>
        <div className="result-stat"><span>{t("stats.eventsDiscovered")}</span><b>{meta.discoveredEvents.length} / {Object.keys(EVENTS).length}</b></div>
      </div>

      <RunHistoryPanel />
    </ModalFrame>
  );
}

export function SettingsModal({ onClose }: { onClose: () => void }) {
  useLanguage();
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const update = (patch: Partial<GameSettings>) => {
    setSettings(saveSettings({ ...settings, ...patch }));
  };
  return (
    <ModalFrame title={t("settings.title")} subtitle={t("settings.subtitle")} onClose={onClose} testId="settings-modal">
      <div className="settings-grid">
        <section className="settings-section">
          <h2 className="meta-section-title">{t("settings.volume")}</h2>
          <label className="settings-row">
            <span>{t("settings.masterVolume")}</span>
            <input
              type="range"
              min="0"
              max="100"
              value={settings.masterVolume}
              data-testid="settings-master-volume"
              onChange={(event) => update({ masterVolume: Number(event.target.value) })}
            />
            <b>{settings.masterVolume}%</b>
          </label>
          <label className="settings-row">
            <span>{t("settings.musicVolume")}</span>
            <input
              type="range"
              min="0"
              max="100"
              value={settings.musicVolume}
              data-testid="settings-music-volume"
              onChange={(event) => update({ musicVolume: Number(event.target.value) })}
            />
            <b>{settings.musicVolume}%</b>
          </label>
          <label className="settings-row">
            <span>{t("settings.sfxVolume")}</span>
            <input
              type="range"
              min="0"
              max="100"
              value={settings.sfxVolume}
              data-testid="settings-sfx-volume"
              onChange={(event) => update({ sfxVolume: Number(event.target.value) })}
            />
            <b>{settings.sfxVolume}%</b>
          </label>
          <p className="settings-hint">{t("settings.volumeHint")}</p>
        </section>

        <section className="settings-section">
          <h2 className="meta-section-title">{t("settings.display")}</h2>
          <label className="settings-row">
            <span>{t("settings.textSize")}</span>
            <select
              data-testid="settings-text-size"
              value={settings.textSize}
              onChange={(event) => update({ textSize: event.target.value as GameSettings["textSize"] })}
            >
              <option value="small">{t("settings.textSmall")}</option>
              <option value="medium">{t("settings.textMedium")}</option>
              <option value="large">{t("settings.textLarge")}</option>
            </select>
          </label>
          <label className="settings-row settings-check">
            <span>{t("settings.reduceMotion")}</span>
            <input
              type="checkbox"
              data-testid="settings-reduce-motion"
              checked={settings.reduceMotion}
              onChange={(event) => update({ reduceMotion: event.target.checked })}
            />
            <b>{settings.reduceMotion ? t("common.on") : t("common.off")}</b>
          </label>
          <p className="settings-hint">{t("settings.reduceMotionHint")}</p>
          <label className="settings-row">
            <span>{t("settings.fxQuality")}</span>
            <select
              data-testid="settings-fx-quality"
              value={settings.fxQuality}
              onChange={(event) => update({ fxQuality: event.target.value as GameSettings["fxQuality"] })}
            >
              <option value="full">{t("settings.fxFull")}</option>
              <option value="lite">{t("settings.fxLite")}</option>
            </select>
          </label>
          <p className="settings-hint">{t("settings.fxQualityHint")}</p>
        </section>

        <section className="settings-section">
          <h2 className="meta-section-title">{t("settings.controls")}</h2>
          <label className="settings-row">
            <span>{t("settings.cardControl")}</span>
            <select
              data-testid="settings-card-control"
              value={settings.cardControl}
              onChange={(event) => update({ cardControl: event.target.value as GameSettings["cardControl"] })}
            >
              <option value="click">{t("settings.clickOnly")}</option>
              <option value="drag">{t("settings.clickDrag")}</option>
            </select>
          </label>
          <label className="settings-row settings-check">
            <span>{t("settings.haptics")}</span>
            <input
              type="checkbox"
              data-testid="settings-haptics"
              checked={settings.haptics}
              onChange={(event) => update({ haptics: event.target.checked })}
            />
            <b>{settings.haptics ? t("common.on") : t("common.off")}</b>
          </label>
          <p className="settings-hint">{t("settings.hapticsHint")}</p>
        </section>

        <section className="settings-section">
          <h2 className="meta-section-title">{t("settings.language")}</h2>
          <label className="settings-row">
            <span>{t("settings.interfaceLanguage")}</span>
            <select
              data-testid="settings-language"
              value={settings.language}
              onChange={(event) => update({ language: event.target.value as Language })}
            >
              <option value="zh">{t("settings.languageZh")}</option>
              <option value="en">{t("settings.languageEn")}</option>
            </select>
          </label>
          <p className="settings-hint">{t("settings.languageHint")}</p>
        </section>

        <div className="result-actions settings-actions">
          <button
            type="button"
            className="btn btn-secondary"
            data-testid="settings-reset"
            onClick={() => setSettings(resetSettings())}
          >
            {t("settings.reset")}
          </button>
        </div>
      </div>
    </ModalFrame>
  );
}
