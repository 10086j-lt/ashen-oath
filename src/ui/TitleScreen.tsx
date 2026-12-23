import { useEffect, useState } from "react";
import { CLASS_LIST, type PlayerClass } from "../engine/classes";
import { INSCRIPTION_IDS } from "../engine/inscriptions";
import { MAX_ASCENSION } from "../engine/ascension";
import {
  getAscensionEffectsL,
  getClassDefL,
  getInscriptionDefL,
  getRelicDefL,
  t,
  useLanguage,
} from "../i18n";
import { canInstallPwa, promptInstallPwa } from "../pwa";
import { useGame } from "../store";
import { Icon } from "./Icon";
import { ClassPortrait, EmberLayer, TitleBackdropArt } from "./Artwork";
import { CompendiumModal, SettingsModal, StatsModal } from "./MetaPanels";
import { canStartDaily, getDailyBest, getDailyInfo, isDailyUnlocked } from "../daily";

const FIRST_RUN_KEY = "ashen-oath-started-before";
const FIRST_RUN_INSCRIPTIONS = ["vigil", "bulwark", "hunter"];

function pickInscriptionChoices(): string[] {
  let startedBefore = false;
  try {
    startedBefore = window.localStorage.getItem(FIRST_RUN_KEY) === "1";
  } catch {
    startedBefore = false;
  }
  if (!startedBefore) return FIRST_RUN_INSCRIPTIONS;
  const pool = [...INSCRIPTION_IDS];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, 3);
}

function markFirstRunStarted(): void {
  try {
    window.localStorage.setItem(FIRST_RUN_KEY, "1");
  } catch {
    // 隐私模式/配额不足时忽略
  }
}

export function TitleScreen() {
  const language = useLanguage();
  const startRun = useGame((s) => s.startRun);
  const startDailyRun = useGame((s) => s.startDailyRun);
  const continueRun = useGame((s) => s.continueRun);
  const hasSave = useGame((s) => s.hasSave);
  const meta = useGame((s) => s.meta);
  const [selectedClass, setSelectedClass] = useState<PlayerClass>("knight");
  const [selectedAscension, setSelectedAscension] = useState(0);
  const [inscriptionChoices] = useState(pickInscriptionChoices);
  const [selectedInscription, setSelectedInscription] = useState<string>(() => {
    const safe = ["vigil", "bulwark", "starfire", "hunter", "focus", "mist", "ashgreed", "oathbreak", "resolve", "ember"];
    return inscriptionChoices.find((id) => safe.includes(id)) ?? inscriptionChoices[0];
  });
  const [installAvailable, setInstallAvailable] = useState(canInstallPwa());
  const [metaPanel, setMetaPanel] = useState<"compendium" | "stats" | "settings" | null>(null);

  useEffect(() => {
    const onAvailable = () => setInstallAvailable(true);
    const onUnavailable = () => setInstallAvailable(false);
    window.addEventListener("ashen-install-available", onAvailable);
    window.addEventListener("ashen-install-unavailable", onUnavailable);
    return () => {
      window.removeEventListener("ashen-install-available", onAvailable);
      window.removeEventListener("ashen-install-unavailable", onUnavailable);
    };
  }, []);
  const current = getClassDefL(selectedClass, language);
  const relic = getRelicDefL(current.starterRelicId, language);
  const maxAscension = meta.ascensionUnlocked[selectedClass];
  const ascensionEffects = getAscensionEffectsL(selectedAscension, language);
  const dailyInfo = getDailyInfo();
  const dailyUnlocked = isDailyUnlocked(meta);
  const dailyAvailable = canStartDaily(meta, dailyInfo);
  const dailyBest = getDailyBest(meta, dailyInfo.key);
  const dailyClass = getClassDefL(dailyInfo.classId, language).name;
  const dailyBestText = dailyBest
    ? dailyBest.cleared
      ? t("title.dailyCleared")
      : t("title.dailyNotCleared", { turns: dailyBest.turns })
    : t("title.dailyNoRecord");
  const dailySummary = !dailyUnlocked
    ? t("title.dailyLocked")
    : !dailyAvailable
      ? t("title.dailyClassLocked")
      : t("title.dailySummary", {
          date: dailyInfo.key.slice(5),
          className: dailyClass,
          best: dailyBestText,
        });

  return (
    <main className="title-screen" data-testid="title-screen">
      <TitleBackdropArt />
      <div className="title-glow" aria-hidden />
      <EmberLayer variant="title" />
      <header className="title-hero">
        <div className="title-kicker">{t("title.kicker")}</div>
        <h1 className="title-name">{t("title.name")}</h1>
        <p className="title-sub">{t("title.subtitle")}</p>
      </header>

      <section className="class-row" aria-label={t("title.chooseClassAria")}>
        {CLASS_LIST.map((baseCls) => {
          const cls = getClassDefL(baseCls, language);
          const starterRelic = getRelicDefL(cls.starterRelicId, language);
          const selected = selectedClass === cls.id;
          const unlocked = meta.unlockedClasses[cls.id];
          const unlockHint =
            cls.id === "witch"
              ? t("title.unlockWitch")
              : cls.id === "ranger"
                ? t("title.unlockRanger")
                : "";
          return (
            <button
              key={cls.id}
              type="button"
              className={`class-card ${selected ? "is-chosen" : ""} ${unlocked ? "" : "is-locked"}`}
              data-testid={`class-${cls.id}`}
              data-selected={selected ? "true" : "false"}
              data-locked={unlocked ? "false" : "true"}
              aria-pressed={selected}
              disabled={!unlocked}
              onClick={() => {
                if (unlocked) {
                  setSelectedClass(cls.id);
                  setSelectedAscension(0);
                }
              }}
            >
              <div className="class-art" data-class={cls.id}>
                <ClassPortrait classId={cls.id} />
                <span className="class-art-frame" aria-hidden="true" />
              </div>
              <h2>{cls.name} · {cls.title}</h2>
              <div className="class-resource">{t("title.classResource", { resource: cls.resourceName, hp: cls.hp })}</div>
              <p className="class-desc">{cls.tagline}</p>
              <p className="class-note">
                {cls.description}
                <br />
                {t("title.starterRelic", { name: starterRelic.name, description: starterRelic.description })}
              </p>
              {!unlocked ? (
                <span className="lock-tag class-lock">{t("title.locked", { hint: unlockHint })}</span>
              ) : (
                selected && <span className="lock-tag">{t("common.selected")}</span>
              )}
            </button>
          );
        })}
      </section>

      <section className="title-meta" data-testid="title-meta" aria-label={t("title.metaAria")}>
        <span>{t("title.metaRuns", { count: meta.totalRuns })}</span>
        <span>{t("title.metaWins", { count: meta.wins })}</span>
        <span>{t("title.metaRekindle", { count: meta.endingCounts.rekindle })}</span>
        <span>{t("title.metaExtinguish", { count: meta.endingCounts.extinguish })}</span>
        <span>{t("title.metaNewOath", { count: meta.endingCounts["new-oath"] })}</span>
        {(["knight", "witch", "ranger"] as PlayerClass[]).map((cls) => (
          <span key={cls}>
            {t("title.thirdGroup", {
              className: getClassDefL(cls, language).name,
              progress: meta.thirdCardGroupUnlocked[cls]
                ? t("title.thirdUnlocked")
                : `${Math.min(5, meta.completedRuns[cls])}/5`,
            })}
          </span>
        ))}
      </section>

      <nav className="title-tools" aria-label={t("title.toolsAria")}>
        <button
          type="button"
          className="btn btn-secondary title-tool"
          data-testid="daily-run"
          disabled={!dailyAvailable}
          title={
            dailyAvailable
              ? t("title.dailyTooltip", { seed: dailyInfo.seed, className: dailyClass })
              : t("title.dailyTooltipLocked")
          }
          onClick={() => {
            if (!dailyAvailable) return;
            markFirstRunStarted();
            startDailyRun();
          }}
        >
          {t("title.daily")}
        </button>
        <button
          type="button"
          className="btn btn-secondary title-tool"
          data-testid="open-compendium"
          onClick={() => setMetaPanel("compendium")}
        >
          {t("title.compendium")}
        </button>
        <button
          type="button"
          className="btn btn-secondary title-tool"
          data-testid="open-stats"
          onClick={() => setMetaPanel("stats")}
        >
          {t("title.stats")}
        </button>
        <button
          type="button"
          className="btn btn-secondary title-tool"
          data-testid="open-settings"
          onClick={() => setMetaPanel("settings")}
        >
          {t("title.settings")}
        </button>
        <span className="daily-summary" data-testid="daily-summary">{dailySummary}</span>
      </nav>

      <section className="ascension-picker" aria-label={t("title.ascensionAria")}>
        <label className="ascension-picker-label">
          <span className="title-kicker">{t("title.ascensionLabel")}</span>
          <select
            data-testid="ascension-select"
            value={selectedAscension}
            onChange={(event) => setSelectedAscension(Number(event.target.value))}
          >
            {Array.from({ length: MAX_ASCENSION + 1 }, (_, level) => (
              <option key={level} value={level} disabled={level > maxAscension}>
                {level === 0 ? t("title.noAscension") : t("title.ascensionOption", { level })}
                {level > maxAscension ? t("title.ascensionLockedSuffix") : ""}
              </option>
            ))}
          </select>
          <span className="ascension-picker-cap">
            {t("title.ascensionCap", { max: maxAscension, total: MAX_ASCENSION })}
          </span>
        </label>
        {selectedAscension > 0 ? (
          <details className="ascension-effects" data-testid="ascension-effects">
            <summary>{t("title.ascensionEffectsSummary", { count: ascensionEffects.length })}</summary>
            <ul>
              {ascensionEffects.map((effect) => (
                <li key={effect}>{effect}</li>
              ))}
            </ul>
          </details>
        ) : (
          <span className="ascension-picker-cap">{t("title.ascensionNone")}</span>
        )}
      </section>

      <section className="inscription-row" aria-label={t("title.inscriptionAria")}>
        <div className="title-kicker">{t("title.inscriptionKicker")}</div>
        <div className="inscription-options">
          {inscriptionChoices.map((id) => {
            const def = getInscriptionDefL(id, language);
            const selected = selectedInscription === id;
            return (
              <button
                key={id}
                type="button"
                className={`inscription-option ${selected ? "is-chosen" : ""}`}
                data-testid={`inscription-option-${id}`}
                aria-pressed={selected}
                onClick={() => setSelectedInscription(id)}
              >
                <span className="inscription-icon"><Icon name={def.icon} /></span>
                <span className="inscription-info">
                  <b>{def.name}</b>
                  <small>{def.description}</small>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <div className="title-actions">
        {hasSave && (
          <button type="button" className="btn btn-primary" data-testid="continue-run" onClick={continueRun}>
            {t("title.continue")}
          </button>
        )}
        <button
          type="button"
          className={`btn ${hasSave ? "btn-secondary" : "btn-primary"}`}
          data-testid="start-run"
          onClick={() => {
            markFirstRunStarted();
            startRun(selectedClass, selectedInscription, selectedAscension);
          }}
        >
          {hasSave ? t("title.startNew") : t("title.start")}
        </button>
        {installAvailable && (
          <button
            type="button"
            className="btn btn-secondary"
            data-testid="pwa-install"
            onClick={() => void promptInstallPwa()}
          >
            {t("title.install")}
          </button>
        )}
        <span className="title-note">{t("title.noteProto")}</span>
        <span className="title-note">{t("title.noteRules")}</span>
      </div>

      <footer className="title-foot">{t("title.footer")}</footer>
      {metaPanel === "compendium" && <CompendiumModal meta={meta} onClose={() => setMetaPanel(null)} />}
      {metaPanel === "stats" && <StatsModal meta={meta} onClose={() => setMetaPanel(null)} />}
      {metaPanel === "settings" && <SettingsModal onClose={() => setMetaPanel(null)} />}
    </main>
  );
}
