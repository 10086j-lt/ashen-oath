import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_SETTINGS,
  SETTINGS_KEY,
  loadSettings,
  normalizeSettings,
  resetSettings,
  saveSettings,
} from "./settings";
import { getLanguage, subscribeLanguage } from "./i18n";

const memory = new Map<string, string>();
const dataset: Record<string, string> = {};

beforeAll(() => {
  (globalThis as unknown as { window: unknown }).window = {
    localStorage: {
      getItem: (key: string) => memory.get(key) ?? null,
      setItem: (key: string, value: string) => {
        memory.set(key, value);
      },
      removeItem: (key: string) => {
        memory.delete(key);
      },
    },
  };
  (globalThis as unknown as { document: unknown }).document = {
    documentElement: { dataset },
  };
});

afterAll(() => {
  delete (globalThis as unknown as { window?: unknown }).window;
  delete (globalThis as unknown as { document?: unknown }).document;
});

describe("设置", () => {
  it("默认设置：全音量、中号字、不减少动态、点击出牌、中文", () => {
    const settings = loadSettings();
    expect(settings).toEqual(DEFAULT_SETTINGS);
    expect(settings.textSize).toBe("medium");
    expect(settings.cardControl).toBe("click");
    expect(settings.language).toBe("zh");
  });

  it("归一化：音量限制在 0–100，非法选项回退默认，语言接受中文/英文", () => {
    const normalized = normalizeSettings({
      masterVolume: 999,
      musicVolume: -5,
      sfxVolume: 33.6,
      textSize: "huge",
      reduceMotion: true,
      fxQuality: "ultra",
      cardControl: "hover",
      haptics: true,
      language: "en",
    });
    expect(normalized.masterVolume).toBe(100);
    expect(normalized.musicVolume).toBe(0);
    expect(normalized.sfxVolume).toBe(34);
    expect(normalized.textSize).toBe("medium");
    expect(normalized.cardControl).toBe("click");
    expect(normalized.reduceMotion).toBe(true);
    expect(normalized.fxQuality).toBe("full");
    expect(normalized.haptics).toBe(true);
    expect(normalized.language).toBe("en");
    expect(normalizeSettings({ language: "zh" }).language).toBe("zh");
    expect(normalizeSettings({ language: "fr" }).language).toBe("zh");
    expect(normalizeSettings({ language: null }).language).toBe("zh");
    expect(normalizeSettings(null).language).toBe("zh");
    expect(normalizeSettings({ fxQuality: "lite" }).fxQuality).toBe("lite");
  });

  it("保存设置会写入 localStorage 并应用到根元素；恢复默认同时还原", () => {
    const saved = saveSettings({
      ...DEFAULT_SETTINGS,
      masterVolume: 80,
      sfxVolume: 55,
      musicVolume: 0,
      textSize: "large",
      reduceMotion: true,
      fxQuality: "lite",
      cardControl: "drag",
      haptics: true,
    });
    expect(saved.masterVolume).toBe(80);
    expect(dataset.textSize).toBe("large");
    expect(dataset.reduceMotion).toBe("true");
    expect(dataset.fxQuality).toBe("lite");
    expect(dataset.cardControl).toBe("drag");
    const raw = JSON.parse(memory.get(SETTINGS_KEY)!);
    expect(raw.sfxVolume).toBe(55);
    expect(raw.cardControl).toBe("drag");
    expect(loadSettings().textSize).toBe("large");

    const reset = resetSettings();
    expect(reset).toEqual(DEFAULT_SETTINGS);
    expect(dataset.textSize).toBe("medium");
    expect(dataset.reduceMotion).toBe("false");
    expect(dataset.fxQuality).toBe("full");
    expect(dataset.cardControl).toBe("click");
    expect(JSON.parse(memory.get(SETTINGS_KEY)!).textSize).toBe("medium");
  });

  it("损坏的设置 JSON 会回退默认值", async () => {
    memory.set(SETTINGS_KEY, "{broken");
    vi.resetModules();
    const fresh = await import("./settings");
    expect(fresh.loadSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it("语言设置会持久化、更新 <html lang>、通知订阅者，并在重置后回到中文", () => {
    const listener = vi.fn();
    const unsubscribe = subscribeLanguage(listener);
    const saved = saveSettings({ ...DEFAULT_SETTINGS, language: "en" });
    expect(saved.language).toBe("en");
    expect(JSON.parse(memory.get(SETTINGS_KEY)!).language).toBe("en");
    const docEl = (globalThis as unknown as { document: { documentElement: { lang?: string } } }).document.documentElement;
    const doc = (globalThis as unknown as { document: { title?: string } }).document;
    expect(docEl.lang).toBe("en");
    expect(doc.title).toBe("Ashen Oath");
    expect(getLanguage()).toBe("en");
    expect(listener).toHaveBeenCalledTimes(1);

    // saveSettings with the same language should not spam subscribers.
    saveSettings({ ...DEFAULT_SETTINGS, language: "en", masterVolume: 30 });
    expect(listener).toHaveBeenCalledTimes(1);
    expect(getLanguage()).toBe("en");

    const reset = resetSettings();
    expect(reset.language).toBe("zh");
    expect(getLanguage()).toBe("zh");
    expect(docEl.lang).toBe("zh-CN");
    expect(doc.title).toBe("灰烬誓约 · Ashen Oath");
    expect(listener).toHaveBeenCalledTimes(2);
    unsubscribe();
  });
});
