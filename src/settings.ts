import { isLanguage, setLanguage, type Language } from "./i18n/language";

export type { Language } from "./i18n/language";
export type TextSize = "small" | "medium" | "large";
export type CardControl = "click" | "drag";
/** 战斗表现层档位：full 完整粒子/震动；lite 减少粒子并关闭受击震动（不影响规则/数值）。 */
export type FxQuality = "full" | "lite";

export interface GameSettings {
  version: number;
  /** 0–100，作用于所有音效 */
  masterVolume: number;
  /** 0–100，与总音量相乘后即时作用于动态配乐 */
  musicVolume: number;
  sfxVolume: number;
  textSize: TextSize;
  reduceMotion: boolean;
  fxQuality: FxQuality;
  /** 界面与内容语言；默认中文，可选英文 */
  language: Language;
  cardControl: CardControl;
  haptics: boolean;
}

export const SETTINGS_KEY = "ashen-oath-settings-v1";
export const SETTINGS_VERSION = 1;

export const DEFAULT_SETTINGS: GameSettings = {
  version: SETTINGS_VERSION,
  masterVolume: 100,
  musicVolume: 70,
  sfxVolume: 100,
  textSize: "medium",
  reduceMotion: false,
  fxQuality: "full",
  language: "zh",
  cardControl: "click",
  haptics: false,
};

let cache: GameSettings | null = null;

function clampVolume(value: unknown, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(100, Math.max(0, Math.round(value)));
}

export function normalizeSettings(raw: unknown): GameSettings {
  const base: GameSettings = { ...DEFAULT_SETTINGS };
  if (!raw || typeof raw !== "object") return base;
  const data = raw as Partial<GameSettings>;
  base.masterVolume = clampVolume(data.masterVolume, base.masterVolume);
  base.musicVolume = clampVolume(data.musicVolume, base.musicVolume);
  base.sfxVolume = clampVolume(data.sfxVolume, base.sfxVolume);
  if (data.textSize === "small" || data.textSize === "medium" || data.textSize === "large") base.textSize = data.textSize;
  if (typeof data.reduceMotion === "boolean") base.reduceMotion = data.reduceMotion;
  if (data.fxQuality === "full" || data.fxQuality === "lite") base.fxQuality = data.fxQuality;
  if (typeof data.haptics === "boolean") base.haptics = data.haptics;
  if (data.cardControl === "click" || data.cardControl === "drag") base.cardControl = data.cardControl;
  base.language = isLanguage(data.language) ? data.language : DEFAULT_SETTINGS.language;
  return base;
}

/** 读取设置（带内存缓存；localStorage 不可用时返回默认值） */
export function loadSettings(): GameSettings {
  if (!cache) {
    cache = { ...DEFAULT_SETTINGS };
    try {
      if (typeof window !== "undefined" && window.localStorage) {
        const raw = window.localStorage.getItem(SETTINGS_KEY);
        if (raw) cache = normalizeSettings(JSON.parse(raw));
      }
    } catch {
      cache = { ...DEFAULT_SETTINGS };
    }
  }
  // Keep the standalone i18n store aligned with what was loaded, even when
  // callers read settings before App's applySettings(loadSettings()) effect.
  setLanguage(cache.language);
  return { ...cache };
}

/** 应用视觉/动效/缩放设置到根元素（不影响音频；音频读取同一份缓存） */
export function applySettings(settings: GameSettings): void {
  setLanguage(settings.language);
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.dataset.textSize = settings.textSize;
  root.dataset.reduceMotion = settings.reduceMotion ? "true" : "false";
  root.dataset.fxQuality = settings.fxQuality;
  root.dataset.cardControl = settings.cardControl;
}

export function saveSettings(raw: GameSettings): GameSettings {
  const next = normalizeSettings(raw);
  cache = next;
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
    }
  } catch {
    // 隐私模式/配额不足：仅保留内存设置
  }
  applySettings(next);
  return { ...next };
}

export function resetSettings(): GameSettings {
  return saveSettings({ ...DEFAULT_SETTINGS });
}
