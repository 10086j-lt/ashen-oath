import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GameEngine } from "../engine/engine";
import { getCardDef } from "../engine/cards";
import {
  COMBAT_LOG_ENGINE_CALLSITES,
  COMBAT_LOG_EXACT_COUNT,
  COMBAT_LOG_PATTERN_COUNT,
  localizeCombatLog,
  localizeCombatLogDetailed,
  localizeCombatLogLines,
  localizeUnlockNotice,
  localizeUnlockNotices,
  setLanguage,
} from "./index";

const HAN = /\p{Script=Han}/u;
const digits = (s: string) => (s.match(/\d+/g) ?? []).map(Number).sort((a, b) => a - b);

beforeEach(() => setLanguage("zh"));
afterEach(() => setLanguage("zh"));

/**
 * One representative engine-shaped string for every pushLog callsite/template
 * (plus variants for optional tails). This is intentionally independent of the
 * current balance/auto-bot decisions: it pins the translator's template
 * coverage even if seeds stop reaching a branch.
 */
const FIXTURE_LINES: string[] = [
  // Player actions, turn flow, buffs, powers and generic effects.
  "打出「打击+」",
  "苏醒的余烬：本回合第一张攻击牌，获得 2 点格挡",
  "祈祷念珠：本回合第一张技能牌，获得 2 点格挡",
  "战意：获得 3 点格挡",
  "连击点 +1（当前 3）",
  "结束回合",
  "灼烧发作：失去 2 点生命",
  "永燃灯芯：失去 2 点生命",
  "你的荆棘反弹 3 点伤害",
  "誓约共鸣：额外获得 3 点格挡",
  "获得 2 点临时力量",
  "获得能力「战意」",
  "失去 3 点生命",
  "回复 5 点生命",
  "复仇：上一敌方回合失去 7 点生命，基础伤害 20",
  "处决：劣魔 生命低于 30%，伤害翻倍",
  "消耗 1 层誓约，额外造成 6 点伤害（剩余誓约 1）",
  "弃掉 3 张手牌，获得 3 点能量并抽 3 张牌",
  "获得 1 点能量",
  "获得 1 点奥能（当前 2）",
  "获得 1 点连击点（当前 2）",
  "本回合下一张攻击牌额外造成 3 点伤害",
  "奥能上限 +2（当前 7）",
  "连击点上限 +2（当前 5）",
  "磨刀：本张攻击牌的第一段伤害额外 +3",
  "获得 4 点格挡（当前 4）",
  "获得 5 点格挡",
  "净化香炉：抵消了本场战斗第一次受到的负面状态",
  "元素亲和：本回合首次获得奥能，抽 1 张牌",
  "永恒霜狱：对所有敌人造成 6 点伤害并施加虚弱（2 回合）",
  "秘法护盾：消耗 2 点奥能，获得 6 点格挡",
  "猎手本能：获得 1 点连击点，抽 1 张牌",
  "追猎：消耗 1 点连击点，抽 1 张牌并获得格挡",
  "首毒加成：本场战斗第一次施加中毒额外 +1 层",
  "不朽之心：以 10 点生命重新站起",
  "不屈：以 10 点生命重新站起",
  "余烬之铭：以 1 点生命存活",
  "—— 你的第 3 回合 ——",
  "誓约：上一敌方回合未失去生命，获得 1 层誓约（2）",
  "势不可挡：失去 1 点力量",
  "中毒发作：失去 3 点生命",
  "归还被偷走的 5 金币",
  "弃牌堆洗回抽牌堆",
  "手牌已满，抽到的牌进入弃牌堆",
  "获得 5 点格挡（当前 5）",

  // Enemy attacks, passives, summons, statuses, damage and theft.
  "劣魔 受到 3 点中毒伤害",
  "劣魔 被击败",
  "石像骑士 瑟温 的被动生效：获得 2 点格挡",
  "石像骑士 瑟温 的被动生效：获得 1 点力量",
  "沼泽史莱姆 使用「分裂」，召唤了 2 只小史莱姆",
  "巨魔监工 使用「召集」（场上有同类召唤物，改为获得 6 点格挡）",
  "巨魔监工 使用「召集」（无法召唤，改为攻击）",
  "劣魔 使用「爪击」",
  "骷髅兵 使用「举盾」，获得 5 点格挡",
  "劣魔 使用「蓄力」，获得 1 点力量",
  "苦修者 使用「自鞭」，失去 3 点生命",
  "怨灵 使用「摄取」，回复 6 点生命",
  "腐化的圣歌队 使用「和声」，所有友方获得 1 点力量",
  "被缚的火元素 使用「燃烧护体」，获得 2 点荆棘",
  "伪王 埃德里克 使用「篡夺」，夺走了你全部力量与敏捷",
  "失誓者 使用「夺誓」，你的誓约从 4 减半为 2",
  "失誓者 使用「夺誓」，你的奥能从 5 减半为 2",
  "失誓者 使用「夺誓」，你的连击点从 3 减半为 1",
  "邪教徒 使用「低语」，施加虚弱（2 回合）",
  "审判官 使用「定罪」，施加易伤（2 回合）",
  "墓穴蜘蛛 使用「毒牙」，施加 2 层中毒",
  "灰烬法师 使用「灼烧」，施加 2 层灼烧",
  "亵渎祭司 使用「渎神」，将 2 张「悔恨」置入你的弃牌堆",
  "强盗 偷走了 5 金币（击败它可归还）",
  "劣魔 受到 2 点灼烧伤害",
  "劣魔 受到 5 点伤害",
  "劣魔 受到 5 点伤害（格挡抵消 2），生命 -3",
  "劣魔 受到 5 点伤害（格挡抵消 2）",
  "对 劣魔 造成 6 点伤害",
  "对 劣魔 造成 6 点伤害（格挡抵消 2），生命 -4",
  "对 劣魔 造成 6 点伤害（格挡抵消 2）",
  "对 劣魔 造成 6 点伤害，生命 -4",
  "劣魔 的荆棘反弹 2 点伤害",
  "劣魔 获得 灼烧（2 层）",
  "劣魔 获得 易伤（2 回合）",
  "劣魔 获得 虚弱（2 回合）",
  "劣魔 获得 中毒（4 层）",
  "劣魔 的中毒层数变为 6",
  "腐化之血：劣魔 额外受到 2 点中毒伤害",
  "劣魔 进入第二阶段！",
  "上一场事件的影响：所有敌人获得 2 点力量",
  "战斗开始：塔门之前",
  "进阶：精英战斗开始，敌方获得 2 点力量",
  "进阶 13：Boss 获得 2 点力量",
  "进阶 20：伪王获得 1 点力量",
  "你受到 5 点伤害",
  "你受到 5 点伤害（格挡抵消 2），生命 -3",
  "你受到 5 点伤害（格挡抵消 2）",
  "贪婪：失去 2 金币",
  "悔恨：失去 1 点生命",
  "重负：获得虚弱（2 回合）",
  "迟滞：下回合少抽 1 张牌",
  "你倒在了灰烬之中。",
  "战斗胜利。",
  "伪王倒下。你回复了 20 点生命，走向王座前的选择。",
  "初誓之影消散了。王座前只剩最后一道选择。",

  // Relic and inscription start-of-combat logs.
  "灰烬吊坠：回复 2 点生命",
  "残破战旗：获得 1 层誓约（1）",
  "裂纹法球：获得 1 点奥能",
  "铁誓护符：获得 1 点力量",
  "旅者披风：获得 1 点敏捷",
  "荆棘胸针：获得 2 点荆棘",
  "拾烬者之冠：获得 2 点职业资源",
  "耐力护腕：额外获得 3 点格挡",
  "坚壁之铭：获得 5 点格挡",
  "猎手之铭：获得 1 点职业资源",

  // Potions.
  "使用药水「治疗药水」，回复 15 点生命",
  "使用药水「火焰药水」",
  "使用药水「铁皮药水」",
  "使用药水「敏捷药水」，获得 2 点敏捷",
  "使用药水「力量药水」，获得 2 点力量",
  "使用药水「能量药水」，获得 2 点能量",
  "使用药水「洞察药水」，抽 3 张牌",
  "使用药水「余烬药水」，获得 2 点职业资源（誓约 3）",
  "使用药水「余烬药水」，获得 2 点职业资源（奥能 3）",
  "使用药水「余烬药水」，获得 2 点职业资源（连击点 3）",
  "使用药水「净化药水」，移除所有负面状态",
];

describe("combat log i18n", () => {
  it("fixtures cover every parameterised rule and every exact sentence", () => {
    const ruleIds = new Set<string>();
    let exactHits = 0;
    for (const line of FIXTURE_LINES) {
      const detail = localizeCombatLogDetailed(line, undefined, "en");
      expect(detail.matched, `unmatched fixture: ${line}`).toBe(true);
      expect(detail.text, line).not.toMatch(HAN);
      expect(digits(detail.text), `numbers changed for: ${line}`).toEqual(digits(line));
      if (detail.rule === "exact") exactHits += 1;
      else if (detail.rule) ruleIds.add(detail.rule);
      else throw new Error(`fixture matched without a rule id: ${line}`);
    }
    expect(ruleIds.size, "some parameterised log rules have no fixture").toBe(COMBAT_LOG_PATTERN_COUNT);
    expect(exactHits, "some exact log sentences have no fixture").toBe(COMBAT_LOG_EXACT_COUNT);
    expect(FIXTURE_LINES.length).toBeGreaterThanOrEqual(COMBAT_LOG_ENGINE_CALLSITES);
    expect(new Set(FIXTURE_LINES).size).toBe(FIXTURE_LINES.length);
  });

  it("fixture count still matches the pushLog callsites in engine.ts", () => {
    const source = readFileSync(new URL("../engine/engine.ts", import.meta.url), "utf8");
    const callsites = source.match(/this\.pushLog\(/g) ?? [];
    expect(callsites).toHaveLength(COMBAT_LOG_ENGINE_CALLSITES);
    expect(callsites).toHaveLength(120);
  });

  it("representative lines are natural English, not word-for-word substitutions", () => {
    const expected: Record<string, string> = {
      "打出「打击+」": "You play Strike+.",
      "战斗开始：塔门之前": "Combat begins: Before the Tower Gate.",
      "—— 你的第 3 回合 ——": "— Your Turn 3 —",
      "沼泽史莱姆 使用「分裂」，召唤了 2 只小史莱姆":
        "Bog Slime uses Split, summoning 2 Lesser Slimes.",
      "强盗 偷走了 5 金币（击败它可归还）": "Bandit steals 5 Gold (returned when it is defeated).",
      "使用药水「治疗药水」，回复 15 点生命": "You use Healing Potion and heal 15 HP.",
      "你受到 5 点伤害（格挡抵消 2），生命 -3": "You take 5 damage (Block absorbs 2), HP -3.",
      "对 劣魔 造成 6 点伤害（格挡抵消 2），生命 -4":
        "You deal 6 damage to Imp (Block absorbs 2), HP -4.",
      "劣魔 被击败": "Imp is defeated.",
      "战斗胜利。": "Victory.",
      "誓约：上一敌方回合未失去生命，获得 1 层誓约（2）":
        "Oath: you lost no HP during the last enemy turn, so you gain 1 Oath (now 2).",
      "使用药水「余烬药水」，获得 2 点职业资源（誓约 3）":
        "You use Ember Potion and gain 2 class resource (Oath: 3).",
      "进阶 20：伪王获得 1 点力量": "Ascension 20: the Usurper gains 1 Strength.",
      "灰烬吊坠：回复 2 点生命": "Ash Pendant: heal 2 HP.",
    };
    for (const [zh, en] of Object.entries(expected)) {
      expect(localizeCombatLog(zh, undefined, "en"), zh).toBe(en);
    }
  });

  it("中文模式与已是英文/非日志文本原样返回；未知中文行走原文 fallback 并可被统计", () => {
    for (const line of FIXTURE_LINES.slice(0, 10)) {
      const detail = localizeCombatLogDetailed(line, undefined, "zh");
      expect(detail.text).toBe(line);
      expect(detail.matched).toBe(false);
      expect(localizeCombatLog(line, undefined, "zh")).toBe(line);
    }
    expect(localizeCombatLog("Victory.", undefined, "en")).toBe("Victory.");
    expect(localizeCombatLog("some unknown line", undefined, "en")).toBe("some unknown line");
    const unknown = "未来的未翻译日志 42";
    const detail = localizeCombatLogDetailed(unknown, undefined, "en");
    expect(detail).toEqual({ text: unknown, matched: false, rule: null });
    // A known template with an unknown name is not half-translated.
    const unknownName = "未知敌人 被击败";
    expect(localizeCombatLogDetailed(unknownName, undefined, "en")).toEqual({
      text: unknownName,
      matched: false,
      rule: null,
    });
  });

  it("localizeCombatLogLines 不修改原始数组，保持行数/顺序，中文模式恒等", () => {
    const input = FIXTURE_LINES.slice(0, 25);
    const frozenCopy = [...input];
    const en = localizeCombatLogLines(input, undefined, "en");
    expect(input).toEqual(frozenCopy);
    expect(en).toHaveLength(input.length);
    expect(en.every((line, index) => line !== input[index] || !HAN.test(input[index]))).toBe(true);
    expect(localizeCombatLogLines(input, undefined, "zh")).toEqual(input);
  });
});

describe("combat log integration with real GameEngine output", () => {
  function collectBattleLog(): { lines: string[]; run: ReturnType<GameEngine["snapshot"]> } {
    const engine = new GameEngine({
      seed: 7,
      startingHp: 60,
      encounterIds: ["debug-dummy"],
      deckDefIds: ["strike", "defend", "shield-bash", "strike", "defend", "strike", "defend", "strike", "defend", "strike"],
      startingRelics: ["tattered-banner", "ash-pendant"],
      startingPotions: ["heal", "fire"],
      startingInscriptions: ["hunter"],
    });
    engine.startRun();

    // Play one Attack and one Skill if the opening hand/energy allows it.
    let run = engine.snapshot();
    const attack = run.combat!.hand.find((card) => getCardDef(card.defId).type === "attack");
    if (attack) engine.playCard(attack.uid, 0);
    run = engine.snapshot();
    const skill = run.combat!.hand.find((card) => getCardDef(card.defId).type === "skill");
    if (skill) engine.playCard(skill.uid);
    // Heal potion (no target), then Fire potion (enemy target).
    engine.usePotion(0);
    engine.usePotion(0, 0);
    engine.endTurn();
    run = engine.snapshot();
    return { lines: [...(run.combat?.log ?? [])], run };
  }

  it("covers opening relics/inscription, card play, potions, enemy turn and block/damage logs", () => {
    const { lines, run } = collectBattleLog();
    expect(lines.length).toBeGreaterThanOrEqual(10);
    expect(lines.some((line) => line.startsWith("战斗开始："))).toBe(true);
    expect(lines.some((line) => line.startsWith("打出「"))).toBe(true);
    expect(lines.some((line) => line.startsWith("使用药水「"))).toBe(true);
    expect(lines.some((line) => line.includes(" 使用「"))).toBe(true);
    expect(lines.some((line) => line.includes("—— 你的第 "))).toBe(true);

    const before = [...lines];
    const en = localizeCombatLogLines(lines, run, "en");
    expect(lines).toEqual(before);
    expect(en).toHaveLength(lines.length);
    for (const [index, line] of en.entries()) {
      const detail = localizeCombatLogDetailed(lines[index], run, "en");
      expect(detail.matched, `real engine log was not covered: ${lines[index]}`).toBe(true);
      expect(line, `real engine log left Chinese: ${lines[index]}`).not.toMatch(HAN);
      expect(digits(line), `real engine log changed numbers: ${lines[index]}`).toEqual(digits(lines[index]));
    }
    expect(localizeCombatLogLines(lines, run, "zh")).toEqual(lines);
  });

  it("translates a real victory log (Trial 1, repeated Strikes) including the victory sentence", () => {
    const engine = new GameEngine({
      seed: 7,
      encounterIds: ["trial-1"],
      deckDefIds: Array(10).fill("strike"),
    });
    engine.startRun();
    let lastLog = engine.snapshot().combat?.log ?? [];
    let guard = 0;
    while (engine.snapshot().phase === "combat" && guard++ < 20) {
      const run = engine.snapshot();
      const strike = run.combat?.hand.find((card) => card.defId === "strike");
      if (strike) engine.playCard(strike.uid, 0);
      else engine.endTurn();
      lastLog = engine.snapshot().combat?.log ?? lastLog;
    }
    expect(engine.snapshot().phase).not.toBe("combat");
    expect(lastLog.some((line) => line === "战斗胜利。")).toBe(true);
    const en = localizeCombatLogLines(lastLog, engine.snapshot(), "en");
    expect(en).toContain("Victory.");
    expect(en.every((line) => !HAN.test(line))).toBe(true);
  });
});

describe("unlock notice i18n", () => {
  const cases: [string, string][] = [
    ["新职业解锁：女巫", "New class unlocked: Witch"],
    ["新职业解锁：游侠", "New class unlocked: Ranger"],
    ["骑士 第 3 组牌已解锁", "Knight: Card Group III unlocked"],
    ["女巫 第 3 组牌已解锁", "Witch: Card Group III unlocked"],
    ["游侠 第 3 组牌已解锁", "Ranger: Card Group III unlocked"],
    ["骑士 进阶 5 已解锁", "Knight: Ascension 5 unlocked"],
    ["女巫 进阶 12 已解锁", "Witch: Ascension 12 unlocked"],
    ["游侠 进阶 20 已解锁", "Ranger: Ascension 20 unlocked"],
  ];

  it("中文 ↔ 英文逐条互换，同语言输入保持原样", () => {
    for (const [zh, en] of cases) {
      expect(localizeUnlockNotice(zh, "en"), zh).toBe(en);
      expect(localizeUnlockNotice(en, "zh"), en).toBe(zh);
      expect(localizeUnlockNotice(zh, "zh"), zh).toBe(zh);
      expect(localizeUnlockNotice(en, "en"), en).toBe(en);
    }
  });

  it("默认跟随当前语言；未知提示/混合数组不丢失", () => {
    setLanguage("en");
    expect(localizeUnlockNotice("新职业解锁：女巫")).toBe("New class unlocked: Witch");
    setLanguage("zh");
    expect(localizeUnlockNotice("Knight: Ascension 7 unlocked")).toBe("骑士 进阶 7 已解锁");
    expect(localizeUnlockNotice("future unlock 42", "en")).toBe("future unlock 42");
    expect(
      localizeUnlockNotices(["新职业解锁：女巫", "Knight: Ascension 5 unlocked", "keep me"], "zh"),
    ).toEqual(["新职业解锁：女巫", "骑士 进阶 5 已解锁", "keep me"]);
    expect(
      localizeUnlockNotices(["新职业解锁：女巫", "骑士 进阶 5 已解锁"], "en"),
    ).toEqual(["New class unlocked: Witch", "Knight: Ascension 5 unlocked"]);
  });
});
