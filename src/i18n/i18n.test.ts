import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ACT_EN,
  ASCENSION_EN,
  CARD_EN,
  CLASS_EN,
  ENCOUNTER_EN,
  ENEMY_EN,
  EVENT_EN,
  INSCRIPTION_EN,
  MESSAGES,
  POTION_EN,
  RELIC_EN,
  getActMetaL,
  getAscensionEffectsL,
  getBossEpithetL,
  getCardDefL,
  getCardLevelTextL,
  getCardTypeLabel,
  getClassDefL,
  getEncounterDefL,
  getEnemyDefL,
  getEndingChoiceL,
  getEndingInfoL,
  getEventDefL,
  getEventOptionDisabledReason,
  getInscriptionDefL,
  getIntentInfoL,
  getLanguage,
  getNodeTypeLabels,
  getPotionDefL,
  getRelicDefL,
  localizeEventDisabledReason,
  localizeMusicSceneLabel,
  setLanguage,
  subscribeLanguage,
  t,
  type MessageKey,
} from "./index";
import { CARD_DEFS, getCardDef, getCardLevel } from "../engine/cards";
import { RELIC_DEFS, getRelicDef } from "../engine/relics";
import { POTION_DEFS, getPotionDef } from "../engine/potions";
import { INSCRIPTIONS, getInscriptionDef } from "../engine/inscriptions";
import { ENEMY_DEFS, getEnemyDef } from "../engine/enemies";
import { ENCOUNTERS, getEncounterDef } from "../engine/encounters";
import { EVENTS, getEventDef } from "../engine/events";
import { CLASS_DEFS, CLASS_LIST } from "../engine/classes";
import { getActMeta } from "../engine/acts";
import { GameEngine, getIntentInfo } from "../engine/engine";
import { getAscensionEffects as getZhAscensionEffects } from "../engine/ascension";

const HAN = /\p{Script=Han}/u;

function digits(value: string): number[] {
  return (value.match(/\d+/g) ?? []).map(Number).sort((a, b) => a - b);
}

beforeEach(() => {
  setLanguage("zh");
});

afterEach(() => {
  setLanguage("zh");
});

describe("i18n runtime", () => {
  it("默认中文；t() 支持中英切换与 {变量} 插值", () => {
    expect(getLanguage()).toBe("zh");
    expect(t("map.currentFloor", { row: 3 })).toBe("当前第 3 层");
    setLanguage("en");
    expect(getLanguage()).toBe("en");
    expect(t("common.goldValue", { gold: 42 })).toBe("42 Gold");
    expect(t("common.healthValue", { hp: 7, maxHp: 75 })).toBe("Health 7 / 75");
    expect(t("bossReward.kicker", { act: "Act I", boss: "Selwyn" })).toBe("Act I · Selwyn Has Fallen");
    setLanguage("zh");
  });

  it("缺失变量保留占位符，未知 key 回退为 key 本身", () => {
    expect(t("common.goldValue")).toBe("{gold} 金币");
    expect(t("map.currentFloor", {})).toBe("当前第 {row} 层");
    expect(t("not.a.real.key" as MessageKey)).toBe("not.a.real.key");
    setLanguage("en");
    expect(t("not.a.real.key" as MessageKey)).toBe("not.a.real.key");
  });

  it("订阅者在语言真正变化时被通知，同语言重复设置不重复通知", () => {
    const seen: string[] = [];
    const unsubscribe = subscribeLanguage(() => seen.push(getLanguage()));
    setLanguage("en");
    expect(seen).toEqual(["en"]);
    setLanguage("en");
    expect(seen).toEqual(["en"]);
    setLanguage("zh");
    expect(seen).toEqual(["en", "zh"]);
    unsubscribe();
    setLanguage("en");
    expect(seen).toEqual(["en", "zh"]);
  });

  it("中英 UI 消息键完全一致、非空，且英文消息除“中文”语言名外不含汉字", () => {
    expect(Object.keys(MESSAGES.en).sort()).toEqual(Object.keys(MESSAGES.zh).sort());
    for (const key of Object.keys(MESSAGES.zh) as MessageKey[]) {
      expect(MESSAGES.zh[key].trim().length, `zh ${key}`).toBeGreaterThan(0);
      expect(MESSAGES.en[key].trim().length, `en ${key}`).toBeGreaterThan(0);
      if (key !== "settings.languageZh") {
        expect(MESSAGES.en[key], `untranslated en ${key}`).not.toMatch(HAN);
      }
    }
  });

  it("标签与节点类型 helper 随语言切换", () => {
    expect(getNodeTypeLabels().battle).toBe("战斗");
    expect(getNodeTypeLabels().boss).toBe("首领");
    expect(getCardTypeLabel("attack")).toBe("攻击");
    setLanguage("en");
    expect(getNodeTypeLabels()).toMatchObject({
      battle: "Battle",
      event: "Event",
      elite: "Elite",
      shop: "Shop",
      rest: "Rest",
      treasure: "Treasure",
      boss: "Boss",
    });
    expect(getCardTypeLabel("power")).toBe("Power");
  });

  it("共享 UI helper：卡牌等级文本、Boss 立绘称号、配乐场景名随语言切换", () => {
    const strike = getCardDef("strike");
    expect(getCardLevelTextL("strike", strike.base.text, "zh")).toBe("造成 6 点伤害。");
    expect(getCardLevelTextL("strike", strike.upgraded.text, "en")).toBe("Deal 9 damage.");
    expect(getCardLevelTextL("shield-bash", getCardDef("shield-bash").base.text, "en")).toContain("Gain 3 Block");

    const bosses = ["gatewarden", "morga", "usurper", "oathshade"];
    for (const id of bosses) {
      const en = getBossEpithetL(id, "中文称号", "en");
      expect(en, id).not.toMatch(HAN);
      expect(en, id).not.toBe("中文称号");
      expect(getBossEpithetL(id, "中文称号", "zh")).toBe("中文称号");
    }
    expect(localizeMusicSceneLabel("title", "标题 · 余烬序曲", "zh")).toBe("标题 · 余烬序曲");
    const musicEn = localizeMusicSceneLabel("boss", "首领 · 长夜加冕", "en");
    expect(musicEn).toBe("Boss · Crown of the Long Night");
    setLanguage("en");
    expect(localizeMusicSceneLabel("battle", "战斗 · 铁与誓")).toBe("Battle · Iron and Oath");
  });

  it("设置中的音量说明已更新为 BGM 上线后的语义，不再出现过期暗示", () => {
    const zh = MESSAGES.zh["settings.volumeHint"];
    const en = MESSAGES.en["settings.volumeHint"];
    expect(zh).toContain("音乐音量即时作用于动态配乐");
    expect(zh).toContain("同时静音音效与配乐");
    expect(zh).not.toContain("没有 BGM");
    expect(en).toContain("Music volume applies to the dynamic score in real time");
    expect(en).toContain("mutes both sound effects and music");
    expect(en.toLowerCase()).not.toContain("no bgm");
    expect(en).not.toContain("once music is added");
  });
});

describe("内容翻译完整性", () => {
  it("90 张卡牌：每条都有英文名称、基础与升级描述，无汉字；zh→en 的数字不丢失", () => {
    expect(Object.keys(CARD_EN).sort()).toEqual(Object.keys(CARD_DEFS).sort());
    for (const [id, def] of Object.entries(CARD_DEFS)) {
      const tr = CARD_EN[id];
      expect(tr, id).toBeDefined();
      expect(tr.name.trim().length, id).toBeGreaterThan(0);
      expect(tr.base.trim().length, id).toBeGreaterThan(0);
      expect(tr.upgraded.trim().length, id).toBeGreaterThan(0);
      expect(`${tr.name} ${tr.base} ${tr.upgraded}`, id).not.toMatch(HAN);
      expect(tr.name, id).not.toBe(def.name);
      // Numbers >= 2 in the Chinese text are mechanics and must survive in English.
      for (const n of new Set(digits(`${def.base.text} ${def.upgraded.text}`))) {
        if (n >= 2) expect(digits(`${tr.base} ${tr.upgraded}`), `${id} missing number ${n}`).toContain(n);
      }
    }
  });

  it("卡牌本地化保留 ID、费用、类型、稀有度、目标与效果，仅替换文字", () => {
    for (const id of Object.keys(CARD_DEFS)) {
      const zh = getCardDef(id);
      const en = getCardDefL(id, "en");
      expect(en.id).toBe(zh.id);
      expect(en.cost).toBe(zh.cost);
      expect(en.upgradedCost).toBe(zh.upgradedCost);
      expect(en.type).toBe(zh.type);
      expect(en.rarity).toBe(zh.rarity);
      expect(en.classId).toBe(zh.classId);
      expect(en.target).toBe(zh.target);
      expect(en.icon).toBe(zh.icon);
      expect(en.base.effects).toEqual(zh.base.effects);
      expect(en.upgraded.effects).toEqual(zh.upgraded.effects);
      expect(getCardDefL(id, "zh")).toBe(zh);
    }
  });

  it("遗物、药水、铭文：全集覆盖且名称/描述为非空英文", () => {
    for (const [collection, table] of [
      [RELIC_DEFS, RELIC_EN],
      [POTION_DEFS, POTION_EN],
      [INSCRIPTIONS, INSCRIPTION_EN],
    ] as const) {
      expect(Object.keys(table).sort()).toEqual(Object.keys(collection).sort());
    }
    for (const [id, def] of Object.entries(RELIC_DEFS)) {
      const tr = RELIC_EN[id];
      expect(`${tr.name} ${tr.description}`, id).not.toMatch(HAN);
      expect(tr.name.trim().length, id).toBeGreaterThan(0);
      expect(tr.description.trim().length, id).toBeGreaterThan(0);
      const en = getRelicDefL(id, "en");
      expect(en.name).toBe(tr.name);
      expect(en.description).toBe(tr.description);
      expect(en.icon).toBe(def.icon);
      expect(en.rarity).toBe(def.rarity);
      expect(en.combatStart).toEqual(def.combatStart);
      expect(en.maxHpOnAcquire).toBe(def.maxHpOnAcquire);
      expect(getRelicDefL(id, "zh")).toBe(getRelicDef(id));
    }
    for (const [id, def] of Object.entries(POTION_DEFS)) {
      const tr = POTION_EN[id];
      expect(`${tr.name} ${tr.description}`, id).not.toMatch(HAN);
      const en = getPotionDefL(id, "en");
      expect(en).toMatchObject({ ...def, name: tr.name, description: tr.description });
      expect(getPotionDefL(id, "zh")).toBe(getPotionDef(id));
    }
    for (const [id, def] of Object.entries(INSCRIPTIONS)) {
      const tr = INSCRIPTION_EN[id];
      expect(`${tr.name} ${tr.description}`, id).not.toMatch(HAN);
      const en = getInscriptionDefL(id, "en");
      expect(en).toMatchObject({ ...def, name: tr.name, description: tr.description });
      expect(getInscriptionDefL(id, "zh")).toBe(getInscriptionDef(id));
    }
  });

  it("36 个敌人：名称、全部招式（含第二阶段）均有英文且不丢招式数值", () => {
    expect(Object.keys(ENEMY_EN).sort()).toEqual(Object.keys(ENEMY_DEFS).sort());
    for (const [id, def] of Object.entries(ENEMY_DEFS)) {
      const tr = ENEMY_EN[id];
      expect(tr.name.trim().length, id).toBeGreaterThan(0);
      expect(tr.name, id).not.toMatch(HAN);
      expect(tr.moves, `${id} moves`).toHaveLength(def.moves.length);
      for (const name of tr.moves) {
        expect(name.trim().length, `${id} move`).toBeGreaterThan(0);
        expect(name, `${id} move`).not.toMatch(HAN);
      }
      if (def.phase2Moves) {
        expect(tr.phase2Moves, `${id} phase2Moves`).toHaveLength(def.phase2Moves.length);
        for (const name of tr.phase2Moves ?? []) {
          expect(name.trim().length, `${id} phase2`).toBeGreaterThan(0);
          expect(name, `${id} phase2`).not.toMatch(HAN);
        }
      }
      const en = getEnemyDefL(id, "en");
      expect(en.name).toBe(tr.name);
      const stripNames = (moves: typeof def.moves) => moves.map(({ name: _name, ...rest }) => rest);
      expect(stripNames(en.moves)).toEqual(stripNames(def.moves));
      expect(en.phaseThreshold).toBe(def.phaseThreshold);
      expect(en.phase2TurnStartBlock).toBe(def.phase2TurnStartBlock);
      expect(en.phase2TurnStartStrength).toEqual(def.phase2TurnStartStrength);
      expect(en.select).toBe(def.select);
      if (def.phase2Moves) {
        expect(stripNames(en.phase2Moves ?? [])).toEqual(stripNames(def.phase2Moves));
      }
      expect(getEnemyDefL(id, "zh")).toBe(getEnemyDef(id));
    }
  });

  it("全部遭遇战：标题与副标题非空、无汉字，敌人编成/血量覆盖完全保留", () => {
    expect(Object.keys(ENCOUNTER_EN).sort()).toEqual(Object.keys(ENCOUNTERS).sort());
    for (const [id, def] of Object.entries(ENCOUNTERS)) {
      const tr = ENCOUNTER_EN[id];
      expect(tr.name.trim().length, id).toBeGreaterThan(0);
      expect(tr.subtitle.trim().length, id).toBeGreaterThan(0);
      expect(`${tr.name} ${tr.subtitle}`, id).not.toMatch(HAN);
      const en = getEncounterDefL(id, "en");
      expect(en.id).toBe(def.id);
      expect(en.enemies).toEqual(def.enemies);
      expect(en.name).toBe(tr.name);
      expect(en.subtitle).toBe(tr.subtitle);
      expect(getEncounterDefL(id, "zh")).toBe(getEncounterDef(id));
    }
  });

  it("13 个事件：标题/氛围/正文/全部选项完整，效果与条件对象不被改写", () => {
    expect(Object.keys(EVENT_EN).sort()).toEqual(Object.keys(EVENTS).sort());
    for (const [id, def] of Object.entries(EVENTS)) {
      const tr = EVENT_EN[id];
      expect(tr.title.trim().length, id).toBeGreaterThan(0);
      expect(tr.kicker.trim().length, id).toBeGreaterThan(0);
      expect(tr.text.trim().length, id).toBeGreaterThan(0);
      expect(`${tr.title} ${tr.kicker} ${tr.text}`, id).not.toMatch(HAN);
      expect(Object.keys(tr.options).sort(), `${id} options`).toEqual(def.options.map((o) => o.id).sort());
      for (const option of def.options) {
        const o = tr.options[option.id];
        expect(o.label.trim().length, `${id}/${option.id} label`).toBeGreaterThan(0);
        expect(o.detail.trim().length, `${id}/${option.id} detail`).toBeGreaterThan(0);
        expect(`${o.label} ${o.detail}`, `${id}/${option.id}`).not.toMatch(HAN);
      }
      const en = getEventDefL(id, "en");
      expect(en.icon).toBe(def.icon);
      expect(en.options.map((o) => ({ id: o.id, effects: o.effects, requires: o.requires, stayInEvent: o.stayInEvent }))).toEqual(
        def.options.map((o) => ({ id: o.id, effects: o.effects, requires: o.requires, stayInEvent: o.stayInEvent })),
      );
      expect(getEventDefL(id, "zh")).toBe(getEventDef(id));
    }
  });

  it("全部战斗意图：英文名称/摘要/说明无汉字，摘要与说明里的数字与中文引擎一致", () => {
    let checked = 0;
    for (const encounterId of Object.keys(ENCOUNTERS)) {
      for (const seed of [1, 7]) {
        const engine = new GameEngine({ seed, encounterIds: [encounterId] });
        engine.startRun();
        const run = engine.snapshot();
        for (const enemy of run.combat?.enemies ?? []) {
          const zh = getIntentInfo(run, enemy);
          const en = getIntentInfoL(run, enemy, "en");
          expect(en.name, `${encounterId}/${enemy.defId}`).not.toMatch(HAN);
          expect(en.summary, `${encounterId}/${enemy.defId}`).not.toMatch(HAN);
          expect(en.detail, `${encounterId}/${enemy.defId}`).not.toMatch(HAN);
          expect(en.kind).toBe(zh.kind);
          expect(en.moveIndex, `${encounterId}/${enemy.defId} moveIndex`).toBe(zh.moveIndex);
          expect(digits(en.summary), `${encounterId}/${enemy.defId} summary ${zh.summary} => ${en.summary}`).toEqual(
            digits(zh.summary),
          );
          expect(digits(en.detail), `${encounterId}/${enemy.defId} detail ${zh.detail} => ${en.detail}`).toEqual(
            digits(zh.detail),
          );
          checked += 1;
        }
      }
    }
    expect(checked).toBeGreaterThan(80);
  });

  it("职业、幕、进阶 1–20、结局文案全部有英文，且结构数值保持不变", () => {
    expect(Object.keys(CLASS_EN).sort()).toEqual(Object.keys(CLASS_DEFS).sort());
    for (const cls of CLASS_LIST) {
      const tr = CLASS_EN[cls.id];
      for (const field of ["name", "title", "resourceName", "tagline", "description"] as const) {
        expect(tr[field].trim().length, `${cls.id}.${field}`).toBeGreaterThan(0);
        expect(tr[field], `${cls.id}.${field}`).not.toMatch(HAN);
      }
      const en = getClassDefL(cls.id, "en");
      expect(en.hp).toBe(cls.hp);
      expect(en.resourceCap).toBe(cls.resourceCap);
      expect(en.resourceCapMax).toBe(cls.resourceCapMax);
      expect(en.deckDefIds).toEqual(cls.deckDefIds);
      expect(en.starterRelicId).toBe(cls.starterRelicId);
      expect(en.icon).toBe(cls.icon);
      expect(en.resourceIcon).toBe(cls.resourceIcon);
      expect(getClassDefL(cls.id, "zh")).toEqual(CLASS_DEFS[cls.id]);
    }

    for (const act of [1, 2, 3] as const) {
      const tr = ACT_EN[act];
      const fields = [
        "indexLabel",
        "mapKicker",
        "mapTitle",
        "mapSubtitle",
        "mapAriaLabel",
        "restKicker",
        "shopKicker",
        "shopTitle",
        "bossName",
        "completeKicker",
        "completeTitle",
        "completeText",
        "nextActNotice",
      ] as const;
      for (const field of fields) {
        expect(tr[field].trim().length, `act ${act}.${field}`).toBeGreaterThan(0);
        expect(tr[field], `act ${act}.${field}`).not.toMatch(HAN);
      }
      const en = getActMetaL(act, "en");
      expect(en.act).toBe(getActMeta(act).act);
      expect(getActMetaL(act, "zh")).toEqual(getActMeta(act));
    }

    expect(Object.keys(ASCENSION_EN)).toEqual(Array.from({ length: 20 }, (_, i) => String(i + 1)));
    for (let level = 1; level <= 20; level++) {
      expect(ASCENSION_EN[level].trim().length).toBeGreaterThan(0);
      expect(ASCENSION_EN[level]).not.toMatch(HAN);
    }
    const enEffects = getAscensionEffectsL(20, "en");
    expect(enEffects).toHaveLength(20);
    expect(enEffects[0]).toBe("1. " + ASCENSION_EN[1]);
    expect(enEffects[19]).toBe("20. " + ASCENSION_EN[20]);
    for (let i = 1; i <= 20; i++) {
      const zhLine = getZhAscensionEffects(i).at(-1)!;
      const enLine = getAscensionEffectsL(i, "en").at(-1)!;
      // Every number >= 2 in the Chinese effect line (percentages, thresholds, counts) must survive.
      for (const n of new Set(digits(zhLine))) {
        if (n >= 2) expect(digits(enLine), `ascension ${i} missing ${n}`).toContain(n);
      }
    }
    expect(getAscensionEffectsL(20, "zh")).toEqual(getZhAscensionEffects(20));
    expect(getAscensionEffectsL(0, "en")).toEqual([]);

    for (const ending of ["rekindle", "extinguish", "new-oath"] as const) {
      const info = getEndingInfoL(ending, "en");
      expect(`${info.kicker} ${info.title} ${info.text}`).not.toMatch(HAN);
      expect(info.icon.length).toBeGreaterThan(0);
    }
    for (const id of ["rekindle", "extinguish", "new-oath", "say-true-name"] as const) {
      const choice = getEndingChoiceL({ id }, "en");
      for (const value of Object.values(choice)) {
        expect(value.trim().length, id).toBeGreaterThan(0);
        expect(value, id).not.toMatch(HAN);
      }
    }
  });
});

describe("事件禁用原因本地化", () => {
  const reasons = [
    "需要至少 1 件可交出的非初始遗物",
    "没有可献上的药水",
    "生命不足",
    "牌组为空",
    "没有可获得的对应稀有度卡牌",
    "金币不足，生命也不足以支付",
    "没有可升级的牌",
    "牌组中没有诅咒牌",
    "真名灰烬已集齐",
    "没有可复制的非诅咒牌",
    "没有可获得的遗物",
    "本事件已押注 2 次",
    "金币不足（需要 20）",
    "没有可获得的普通遗物",
    "没有可获得的罕见遗物",
    "没有可获得的稀有遗物",
    "药水栏空位不足（需要 2 格）",
    "生命不足（需要大于 10 点生命）",
    "牌组中没有足够的牌（需要 2 张）",
    "药水不足（需要 1 瓶）",
    "需要至少 1 件非初始遗物",
    "需要至少 2 枚真名灰烬",
  ];

  it("引擎产生的每条禁用原因都有英文分支（无汉字、不原样回退）", () => {
    for (const reason of reasons) {
      const en = localizeEventDisabledReason(reason, "en");
      expect(en, reason).not.toBe(reason);
      expect(en, reason).not.toMatch(HAN);
      expect(digits(en!), reason).toEqual(digits(reason));
    }
    expect(localizeEventDisabledReason("本事件已押注 2 次", "en")).toBe(
      "You have already placed 2 bets in this event.",
    );
    expect(localizeEventDisabledReason("金币不足（需要 50）", "en")).toBe("Not enough Gold (need 50).");
    expect(localizeEventDisabledReason("没有可获得的罕见遗物", "en")).toBe("No Uncommon relic is available.");
    expect(localizeEventDisabledReason("生命不足", "en")).toBe("Not enough HP.");
    expect(localizeEventDisabledReason(null, "en")).toBeNull();
    expect(localizeEventDisabledReason("没有可献上的药水", "zh")).toBe("没有可献上的药水");
  });

  it("英文模式下真实事件选项的禁用原因也是英文；中文模式保持原中文", () => {
    const engine = new GameEngine({ seed: 101, startingGold: 0, startingPotions: [] });
    engine.startRun();
    const run = engine.snapshot();
    // gold=0 makes "押 20 金币" unavailable when the event is selected; construct options directly.
    const event = getEventDefL("tower-gambler", "en");
    const bet = event.options.find((option) => option.id === "bet")!;
    const enReason = getEventOptionDisabledReason(bet, run, "en");
    expect(enReason).toBe("Not enough Gold (need 20).");
    expect(getEventOptionDisabledReason(getEventDef("tower-gambler").options[0], run, "zh")).toBe("金币不足（需要 20）");
  });
});
