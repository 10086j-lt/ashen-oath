import { useEffect, useRef, useState } from "react";
import { initAudio, isAudioMuted, playSfx, toggleAudioMuted } from "./audio";
import {
  MUSIC_SCENE_LABEL,
  getMusicState,
  initMusic,
  musicSceneFor,
  setMusicScene,
  subscribeMusicState,
} from "./music";
import { applySettings, loadSettings } from "./settings";
import { applyPwaUpdate, isPwaUpdateAvailable } from "./pwa";
import { localizeMusicSceneLabel, localizeUnlockNotice, t, useLanguage } from "./i18n";
import { useGame } from "./store";
import { TitleScreen } from "./ui/TitleScreen";
import { BattleScreen } from "./ui/BattleScreen";
import { RewardScreen } from "./ui/RewardScreen";
import { ResultScreen } from "./ui/ResultScreen";
import { MapScreen } from "./ui/MapScreen";
import { RestScreen } from "./ui/RestScreen";
import { TreasureScreen } from "./ui/TreasureScreen";
import { ShopScreen } from "./ui/ShopScreen";
import { EventScreen } from "./ui/EventScreen";
import { BossRewardScreen } from "./ui/BossRewardScreen";
import { EndingScreen } from "./ui/EndingScreen";

// Hydrate the persisted language before the first React render so an English
// setting does not flash Chinese while App's mount effects are still pending.
loadSettings();

export default function App() {
  const language = useLanguage();
  const phase = useGame((s) => s.run.phase);
  const encounterKind = useGame((s) => s.run.combat?.encounterKind ?? null);
  const unlockNotice = useGame((s) => s.unlockNotice);
  const dismissUnlockNotice = useGame((s) => s.dismissUnlockNotice);
  const [updateAvailable, setUpdateAvailable] = useState(() => isPwaUpdateAvailable());
  const [muted, setMuted] = useState(isAudioMuted());
  const [musicState, setMusicState] = useState(() => getMusicState());
  const previousPhase = useRef(phase);
  const scene = musicSceneFor(phase, encounterKind);
  const sceneLabel = localizeMusicSceneLabel(scene, MUSIC_SCENE_LABEL[scene], language);

  // 配乐场景：标题 → 地图（奖励/商店/休息等沿用）→ 战斗 → 精英/Boss → 胜利/失败/终局
  useEffect(() => {
    setMusicScene(scene);
  }, [scene]);

  useEffect(() => {
    const unsubscribe = subscribeMusicState(() => setMusicState(getMusicState()));
    return unsubscribe;
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0 });
  }, [phase]);

  useEffect(() => {
    applySettings(loadSettings());
    initAudio();
    initMusic();
    setMusicState(getMusicState());
  }, []);

  useEffect(() => {
    const onUpdate = () => setUpdateAvailable(true);
    window.addEventListener("ashen-update-available", onUpdate);
    return () => window.removeEventListener("ashen-update-available", onUpdate);
  }, []);

  useEffect(() => {
    if (previousPhase.current !== phase) {
      if (phase === "victory") playSfx("victory");
      else if (phase === "defeat") playSfx("defeat");
      previousPhase.current = phase;
    }
  }, [phase]);

  return (
    <div className="app-shell">
      <button
        type="button"
        className="audio-toggle"
        data-testid="audio-toggle"
        aria-pressed={!muted}
        aria-label={t("app.audioAria", {
          scene: sceneLabel,
          status: muted ? t("app.audioStatusMuted") : t("app.audioStatusOn"),
        })}
        title={
          muted
            ? t("app.audioTitleEnable", { scene: sceneLabel })
            : t("app.audioTitleDisable", { scene: sceneLabel })
        }
        data-music-scene={scene}
        data-music-state={musicState.unlocked ? "playing" : "locked"}
        onClick={() => setMuted(toggleAudioMuted())}
      >
        {muted ? t("app.audioOff") : t("app.audioOn")}
        <span className="sr-only" data-testid="music-status" role="status" aria-live="off">
          {t("app.musicStatus", {
            scene: sceneLabel,
            status: musicState.unlocked ? t("app.musicPlaying") : t("app.musicLocked"),
          })}
        </span>
      </button>
      {phase === "title" && <TitleScreen />}
      {phase === "map" && <MapScreen />}
      {phase === "combat" && <BattleScreen />}
      {phase === "reward" && <RewardScreen />}
      {phase === "rest" && <RestScreen />}
      {phase === "treasure" && <TreasureScreen />}
      {phase === "shop" && <ShopScreen />}
      {phase === "event" && <EventScreen />}
      {phase === "boss-reward" && <BossRewardScreen />}
      {phase === "ending" && <EndingScreen />}
      {(phase === "victory" || phase === "defeat") && <ResultScreen />}
      {unlockNotice.length > 0 && (
        <div className="unlock-toast" role="status" data-testid="unlock-toast">
          <div className="unlock-toast-body">
            <b>{t("app.unlockTitle")}</b>
            <ul>
              {unlockNotice.map((notice) => (
                <li key={notice}>{localizeUnlockNotice(notice, language)}</li>
              ))}
            </ul>
          </div>
          <button
            type="button"
            className="btn btn-secondary unlock-toast-close"
            data-testid="unlock-dismiss"
            onClick={dismissUnlockNotice}
          >
            {t("app.unlockDismiss")}
          </button>
        </div>
      )}
      {updateAvailable && (
        <div className="pwa-update-banner" role="status" data-testid="pwa-update-banner">
          <span>{t("app.pwaAvailable")}</span>
          <button
            type="button"
            className="btn btn-primary pwa-update-button"
            data-testid="pwa-update"
            onClick={() => applyPwaUpdate()}
          >
            {t("app.pwaUpdate")}
          </button>
        </div>
      )}
    </div>
  );
}
