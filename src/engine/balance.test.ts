import { describe, expect, it } from "vitest";
import { GameEngine } from "./engine";
import type { PlayerClass } from "./classes";
import { getCardCost, getCardDef } from "./cards";
import { getSelectableNodeIds } from "./map";
import { eventOptionDisabledReason, getEventDef } from "./events";
import type { RunState } from "./types";
import { getDailyInfo } from "../daily";
import { autoRunTactical } from "./auto-bot";

const DEFENSIVE_BY_CLASS: Record<PlayerClass, Set<string>> = {
  knight: new Set(["defend", "iron-wall", "shield-wall", "quick-defense", "shield-bash"]),
  witch: new Set(["frost-shield", "frost-ring", "protective-ward", "frost-armor", "arcane-shield"]),
  ranger: new Set(["dodge", "wind-step", "dodge-roll", "smoke-screen", "quick-blade"]),
};

function playCombatTurn(engine: GameEngine, run: RunState) {
  const combat = run.combat!;
  const lowHp =
    run.player.hp / run.player.maxHp <
    (combat.encounterKind === "boss" ? 0.8 : combat.encounterKind === "elite" ? 0.65 : 0.52);
  const DEFENSIVE = DEFENSIVE_BY_CLASS[(run.classId === "neutral" ? "knight" : run.classId) as PlayerClass];
  const playable = combat.hand.filter((card) => getCardCost(card) <= combat.energy);
  const rank = (defId: string) => {
    const def = getCardDef(defId);
    if (lowHp) {
      if (DEFENSIVE.has(defId)) return 0;
      if (def.type === "attack") return 2;
      return 1;
    }
    if (def.type === "attack") return 0;
    if (defId === "battle-cry" || defId === "quick-defense") return 1;
    if (def.type === "power") return 2;
    if (DEFENSIVE.has(defId)) return 3;
    return 4;
  };
  playable.sort((a, b) => rank(a.defId) - rank(b.defId));

  for (const card of playable) {
    const now = engine.snapshot();
    if (now.phase !== "combat" || !now.combat || now.combat.outcome !== "ongoing") return true;
    if (getCardCost(card) > now.combat.energy) continue;
    const def = getCardDef(card.defId);
    try {
      if (def.target === "enemy") {
        const alive = now.combat.enemies.map((e, i) => ({ e, i })).filter(({ e }) => e.hp > 0);
        if (alive.length === 0) break;
        alive.sort((a, b) => a.e.hp - b.e.hp);
        engine.playCard(card.uid, alive[0].i);
      } else {
        engine.playCard(card.uid);
      }
    } catch {
      // 跳过不可出的牌
    }
  }
  return false;
}

function autoRun(
  seed: number,
  classId: PlayerClass = "knight",
  ascension = 0,
  extra: { startingInscriptions?: string[]; thirdCardGroupUnlocked?: boolean; dailyKey?: string } = {},
) {
  const engine = new GameEngine({
    seed,
    classId,
    ascension,
    startingInscriptions: extra.startingInscriptions,
    thirdCardGroupUnlocked: extra.thirdCardGroupUnlocked ?? true,
    dailyKey: extra.dailyKey ?? null,
  });
  engine.startRun();
  let guard = 0;
  let ended = false;

  while (guard++ < 6000) {
    const run = engine.snapshot();
    if (run.phase === "victory" || run.phase === "defeat") {
      ended = true;
      break;
    }
    if (run.phase === "ending") {
      engine.chooseEnding("rekindle");
      continue;
    }
    if (run.phase === "boss-reward" && run.bossReward) {
      const reward = run.bossReward;
      if (reward.cardOptions.length > 0 && !reward.cardChosen) {
        engine.chooseBossRewardCard(reward.cardOptions[0]);
      } else if (reward.relicOptions.length > 0 && !reward.relicChosen) {
        const preferredRelic =
          ["ashbearer-crown", "ember-crown", "eternal-wick"].find((id) => reward.relicOptions.includes(id)) ??
          reward.relicOptions[0];
        engine.chooseBossRewardRelic(preferredRelic);
      } else if (reward.inscriptionOptions.length > 0 && !reward.inscriptionChosen) {
        const preferredInscription =
          ["ember", "vigil", "bulwark", "starfire", "hunter", "mist", "ashgreed", "focus", "resolve", "oathbreak"].find(
            (id) => reward.inscriptionOptions.includes(id),
          ) ?? reward.inscriptionOptions[0];
        engine.chooseBossRewardInscription(preferredInscription);
      }
      continue;
    }
    if (run.phase === "map") {
      const selectable = getSelectableNodeIds(run);
      const nodes = selectable.map((id) => run.map!.nodes[id]);
      const score = (node: (typeof nodes)[number]) => {
        if (node.type === "treasure") return 0;
        if (node.type === "rest") return run.player.hp / run.player.maxHp < 0.7 ? 1 : 5;
        if (node.type === "event") return 2.5;
        if (node.type === "shop") return 3.5;
        if (node.type === "battle") return 2;
        if (node.type === "elite") return run.player.hp / run.player.maxHp < 0.62 ? 7 : 3;
        if (node.type === "boss") return 6;
        return 2;
      };
      nodes.sort((a, b) => score(a) - score(b));
      engine.enterNode(nodes[0].id);
      continue;
    }
    if (run.phase === "rest") {
      if (run.player.hp / run.player.maxHp < 0.75) {
        engine.restHeal();
      } else {
        const upgradable = run.deck.find((c) => !c.upgraded);
        if (upgradable) engine.restUpgrade(upgradable.uid);
        else engine.restMeditate();
      }
      continue;
    }
    if (run.phase === "treasure") {
      if (run.treasureCursed && !run.treasureOpened) engine.abandonTreasure();
      else engine.continueTreasure();
      continue;
    }
    if (run.phase === "shop") {
      const shop = run.shop;
      if (shop) {
        for (let i = 0; i < shop.relics.length; i++) {
          const offer = shop.relics[i];
          if (!offer.sold && run.gold >= offer.price) {
            engine.buyShopRelic(i);
            break;
          }
        }
        const afterRelic = engine.snapshot();
        if (afterRelic.shop) {
          for (let i = 0; i < afterRelic.shop.potions.length; i++) {
            const offer = afterRelic.shop.potions[i];
            const capacity = 2 + (afterRelic.relics.includes("potion-belt") ? 1 : 0);
            if (!offer.sold && afterRelic.gold >= offer.price && afterRelic.potions.length < capacity) {
              engine.buyShopPotion(i);
              break;
            }
          }
        }
      }
      engine.leaveShop();
      continue;
    }
    if (run.phase === "event") {
      if (!run.currentEventId) break;
      if (run.currentEventId === "ember-trial" || run.currentEventId === "bound-merchant") {
        engine.resolveEvent("leave");
        continue;
      }
      const event = getEventDef(run.currentEventId);
      const choices = event.options
        .map((option) => ({ option, reason: eventOptionDisabledReason(option, run) }))
        .filter(({ reason }) => !reason);
      // 优先尝试非离开选项（含押注/移除牌）；没有可选或只有离开时离开
      const nonLeave = choices.filter(({ option }) => !option.effects.some((e) => e.kind === "leave"));
      const chosen = nonLeave[0] ?? choices.find(({ option }) => option.effects.some((e) => e.kind === "leave"));
      if (!chosen) {
        engine.resolveEvent("leave");
        continue;
      }
      const removeEffect = chosen.option.effects.find((e) => e.kind === "removeCard");
      const upgradeEffect = chosen.option.effects.find((e) => e.kind === "upgradeCard");
      const copyEffect = chosen.option.effects.some((e) => e.kind === "copyCard");
      const removeManyEffect = chosen.option.effects.find(
        (e): e is { kind: "removeCards"; count: number } => e.kind === "removeCards",
      );
      if (copyEffect) {
        const card = run.deck.find((c) => getCardDef(c.defId).type !== "curse");
        if (card) engine.resolveEvent(chosen.option.id, card.uid);
        else engine.resolveEvent(chosen.option.id);
      } else if (removeManyEffect) {
        const cards = run.deck.slice(0, removeManyEffect.count).map((c) => c.uid);
        if (cards.length === removeManyEffect.count) engine.resolveEvent(chosen.option.id, cards);
        else engine.resolveEvent(chosen.option.id);
      } else if (upgradeEffect) {
        const card = run.deck.find((c) => !c.upgraded);
        if (card) engine.resolveEvent(chosen.option.id, card.uid);
        else engine.resolveEvent(chosen.option.id);
      } else if (removeEffect) {
        const card = [...run.deck].sort((a, b) => (a.defId === "strike" ? -1 : b.defId === "strike" ? 1 : 0))[0];
        engine.resolveEvent(chosen.option.id, card?.uid);
      } else {
        engine.resolveEvent(chosen.option.id);
      }
      continue;
    }
    if (run.phase === "reward") {
      engine.chooseReward(run.rewardOptions?.[0] ?? null);
      continue;
    }
    if (run.phase === "combat") {
      const hpRatio = run.player.hp / run.player.maxHp;
      const potionThreshold =
        run.combat!.encounterKind === "boss" ? 0.72 : run.combat!.encounterKind === "elite" ? 0.6 : 0.5;
      if (hpRatio < potionThreshold && run.potions.length > 0) {
        const targetIndex = run.combat!.enemies.findIndex((enemy) => enemy.hp > 0);
        try {
          engine.usePotion(0, targetIndex >= 0 ? targetIndex : undefined);
          continue;
        } catch {
          // 药水使用失败（例如没有可选目标）则继续正常出牌
        }
      }
      const finished = playCombatTurn(engine, run);
      if (finished) continue;
      const after = engine.snapshot();
      if (after.phase === "combat" && after.combat?.outcome === "ongoing") {
        engine.endTurn();
      }
    }
  }
  const final = engine.snapshot();
  return {
    seed,
    phase: final.phase,
    ended,
    hp: final.player.hp,
    maxHp: final.player.maxHp,
    relics: final.relics.length,
    fights: final.stats.fightsWon,
  };
}

describe("平衡冒烟：三幕地图自动游玩", () => {
  it("全新档案新手种子：骑士 / 种子 9 / 坚壁铭文可完整通关（第三组牌未解锁）", () => {
    const result = autoRunTactical(9, "knight", 0, {
      startingInscriptions: ["bulwark"],
      thirdCardGroupUnlocked: false,
    });
    expect(result.ended).toBe(true);
    expect(result.phase).toBe("victory");
  });

  it("每日试炼固定测试日期 2027-01-06 可被战术代理通关（每日种子/职业/铭文）", () => {
    const info = getDailyInfo(new Date(2027, 0, 6, 12, 0, 0));
    expect(info.key).toBe("2027-01-06");
    const result = autoRunTactical(info.seed, info.classId, 0, {
      startingInscriptions: [info.inscriptionId],
      thirdCardGroupUnlocked: true,
      dailyKey: info.key,
    });
    expect(result.ended).toBe(true);
    expect(result.phase).toBe("victory");
  });

  it("若干种子下可完成三幕且不崩溃", () => {
    const seeds = Array.from({ length: 24 }, (_, i) => i + 1);
    const results = seeds.map((seed) => autoRun(seed));
    const wins = results.filter((r) => r.phase === "victory");
    const ended = results.filter((r) => r.ended);
    // eslint-disable-next-line no-console
    console.log(
      `wins=${wins.length}/${seeds.length}`,
      results.map((r) => `${r.seed}:${r.phase}(fight${r.fights},hp${r.hp}/${r.maxHp},r${r.relics})`).join(" "),
    );
    expect(ended.length).toBe(seeds.length);
    expect(wins.length).toBeGreaterThan(0);
  });

  it("女巫与游侠在战术代理下同样能完成三幕且不崩溃（冒烟）", () => {
    const seeds = Array.from({ length: 6 }, (_, i) => i + 1);
    const report: Record<string, string> = {};
    for (const classId of ["witch", "ranger"] as PlayerClass[]) {
      const results = seeds.map((seed) => autoRunTactical(seed, classId, 0));
      expect(results.every((r) => r.ended)).toBe(true);
      expect(results.every((r) => r.steps < 6000)).toBe(true);
      expect(results.filter((r) => r.phase === "victory").length).toBeGreaterThan(0);
      report[classId] = `wins=${results.filter((r) => r.phase === "victory").length}/${seeds.length}`;
    }
    // eslint-disable-next-line no-console
    console.log("class balance", report);
  }, 90_000);

  it("低阶进阶冒烟：进阶 1–3 都有完整通关种子（粗糙机器人，不代表真人平衡）", () => {
    const seeds = Array.from({ length: 24 }, (_, i) => i + 1);
    const report: Record<string, string> = {};
    for (const ascension of [1, 2, 3]) {
      const results = seeds.map((seed) => autoRun(seed, "knight", ascension));
      expect(results.every((r) => r.ended)).toBe(true);
      const wins = results.filter((r) => r.phase === "victory");
      expect(wins.length).toBeGreaterThan(0);
      report[`ascension${ascension}`] = `wins=${wins.length}/24 seeds=${wins.map((r) => r.seed).join(",")}`;
    }
    // eslint-disable-next-line no-console
    console.log("ascension balance", report);
  }, 30_000);
});
