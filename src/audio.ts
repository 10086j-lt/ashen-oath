import { loadSettings } from "./settings";
import { refreshMusic, setMusicMuted } from "./music";

type SfxName = "click" | "card" | "hit" | "confirm" | "victory" | "defeat" | "coin";

const SFX_SOURCES: Record<SfxName, string> = {
  click: "/audio/click.wav",
  card: "/audio/card.wav",
  hit: "/audio/hit.ogg",
  confirm: "/audio/confirm.wav",
  victory: "/audio/victory.wav",
  defeat: "/audio/defeat.wav",
  coin: "/audio/coin.ogg",
};

const SFX_VOLUME: Record<SfxName, number> = {
  click: 0.28,
  card: 0.38,
  hit: 0.34,
  confirm: 0.4,
  victory: 0.5,
  defeat: 0.45,
  coin: 0.35,
};

const MUTE_KEY = "ashen-oath-muted";
let muted = false;
let initialized = false;
const cache = new Map<SfxName, HTMLAudioElement>();

try {
  if (typeof window !== "undefined") muted = window.localStorage.getItem(MUTE_KEY) === "1";
} catch {
  muted = false;
}

export function isAudioMuted(): boolean {
  return muted;
}

export function setAudioMuted(value: boolean): void {
  muted = value;
  try {
    window.localStorage.setItem(MUTE_KEY, value ? "1" : "0");
  } catch {
    // 忽略隐私模式/配额错误
  }
  // 右上角开关同时静音 SFX 与 BGM（音乐音量由 music.ts 平滑过渡到 0）
  setMusicMuted(value);
}

/**
 * 设置弹窗保存后立即重算 BGM 电平（总音量 × 音乐音量；静音为 0）。
 * 由设置保存方（MetaPanels）或主代理按需调用；music.ts 内部也会轮询设置缓存兜底。
 */
export function refreshMusicVolume(): void {
  refreshMusic();
}

export function toggleAudioMuted(): boolean {
  setAudioMuted(!muted);
  return muted;
}

export function playSfx(name: SfxName): void {
  if (muted || typeof window === "undefined") return;
  try {
    const settings = loadSettings();
    const volume = Math.min(
      1,
      Math.max(0, (SFX_VOLUME[name] ?? 0.35) * (settings.masterVolume / 100) * (settings.sfxVolume / 100)),
    );
    if (volume <= 0) return;
    let audio = cache.get(name);
    if (!audio) {
      audio = new Audio(SFX_SOURCES[name]);
      audio.preload = "auto";
      cache.set(name, audio);
    }
    audio.volume = volume;
    audio.currentTime = 0;
    void audio.play().catch(() => {
      // 自动播放限制或解码失败：静默忽略，不影响游戏
    });
  } catch {
    // 忽略音频错误
  }
}

/** 全局按钮点击音效（仅注册一次） */
export function initAudio(): void {
  if (initialized || typeof document === "undefined") return;
  initialized = true;
  document.addEventListener(
    "click",
    (event) => {
      const target = event.target as HTMLElement | null;
      const button = target?.closest("button, [role='button']") as HTMLButtonElement | null;
      if (!button || button.disabled) return;
      if (loadSettings().haptics && typeof navigator.vibrate === "function") {
        navigator.vibrate(8);
      }
      const testId = button.getAttribute("data-testid") ?? "";
      if (testId === "audio-toggle") return;
      if (testId.startsWith("hand-card-")) {
        playSfx("card");
      } else if (testId.startsWith("enemy-")) {
        playSfx("hit");
      } else if (testId === "end-turn") {
        playSfx("confirm");
      } else if (testId.startsWith("shop-relic-") || testId.startsWith("shop-potion-")) {
        playSfx("coin");
      } else {
        playSfx("click");
      }
    },
    { capture: true },
  );
}
