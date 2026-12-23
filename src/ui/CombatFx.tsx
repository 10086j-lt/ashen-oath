import { useEffect, useRef, useState, type CSSProperties } from "react";
import { getEnemyDefL, t, useLanguage, type Language } from "../i18n";
import { loadSettings } from "../settings";
import { EmberLayer } from "./Artwork";

/**
 * 战斗表现层：只读观察战斗状态变化，在独立覆盖层里播放弹道、命中、格挡/治疗、
 * 回合横幅、Boss 阶段转场与受击抖动。
 *
 * 约束（与 E2E 兼容）：
 *  - 覆盖层 pointer-events:none，不拦截任何点击/拖拽；
 *  - 不向 .enemy-floaters / .hp-block 内插入节点、不改其结构或定位（飘字 E2E 依赖）；
 *  - 受击抖动通过 Web Animations API 临时作用于既有元素，动画结束自动还原；
 *  - reduceMotion 开启时不创建任何动画元素（仅保留静态环境）。
 */

export interface CombatFxEnemy {
  uid: string;
  /** Stable enemy ID used to localize the displayed name from engine state. */
  defId?: string;
  name: string;
  hp: number;
  block: number;
  phase: 1 | 2;
}

export interface CombatFxProps {
  encounterId: string;
  encounterKind: "battle" | "elite" | "boss";
  turn: number;
  playerHp: number;
  playerBlock: number;
  energy: number;
  enemies: CombatFxEnemy[];
}

type FxTone = "ember" | "blood" | "jade" | "steel" | "gold" | "spectral";
type FxKind = "burst" | "cast" | "heal" | "block" | "projectile" | "banner" | "flash";

interface FxItem {
  id: number;
  kind: FxKind;
  x: number;
  y: number;
  dx?: number;
  dy?: number;
  /** 弹道方向角（度），用于让尾焰指向来路 */
  angle?: number;
  text?: string;
  sub?: string;
  tone?: FxTone;
  life: number;
  delay: number;
  scale?: number;
  /** 绝对过期时间（ms）。清理由 items 变化驱动的 useEffect 负责，StrictMode 重放也不会丢。 */
  expiresAt: number;
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Snapshot {
  encounterId: string;
  turn: number;
  playerHp: number;
  playerBlock: number;
  energy: number;
  enemies: { uid: string; defId?: string; name: string; hp: number; block: number; phase: 1 | 2 }[];
}

function localizedEnemyName(enemy: { defId?: string; name: string }, language: Language): string {
  if (enemy.defId) {
    try {
      return getEnemyDefL(enemy.defId, language).name;
    } catch {
      // Fall back to the name carried by engine state if an unknown ID appears.
    }
  }
  return enemy.name;
}

function reducedMotion(): boolean {
  try {
    return loadSettings().reduceMotion;
  } catch {
    return false;
  }
}

/** 用 Web Animations API 让既有元素临时抖动（不改 class / 结构，结束自动还原） */
function shakeElement(el: Element | null, intensity = 1): void {
  if (!el || typeof el.animate !== "function") return;
  try {
    el.animate(
      [
        { transform: "translate(0, 0) rotate(0deg)" },
        { transform: `translate(${-7 * intensity}px, ${3 * intensity}px) rotate(-0.8deg)` },
        { transform: `translate(${6 * intensity}px, ${-2 * intensity}px) rotate(0.6deg)` },
        { transform: `translate(${-4 * intensity}px, ${1 * intensity}px) rotate(-0.3deg)` },
        { transform: "translate(0, 0) rotate(0deg)" },
      ],
      { duration: 300, easing: "ease-out" },
    );
  } catch {
    // 动画失败不影响游戏
  }
}

const BURST_SPARKS = [0, 1, 2, 3, 4, 5];
const CAST_SPARKS = [0, 1, 2, 3];
const HEAL_SPARKS = [0, 1, 2, 3, 4];

function FxNode({ item }: { item: FxItem }) {
  const vars = {
    "--fx-delay": `${item.delay}ms`,
    "--fx-life": `${item.life}ms`,
  } as CSSProperties;
  switch (item.kind) {
    case "burst":
      return (
        <span
          className={`fx-burst fx-tone-${item.tone ?? "ember"}`}
          style={{ left: item.x, top: item.y, ...vars, "--fx-scale": item.scale ?? 1 } as CSSProperties}
        >
          <i className="fx-burst-core" />
          {BURST_SPARKS.map((index) => (
            <i key={index} className="fx-spark" style={{ "--i": index } as CSSProperties} />
          ))}
        </span>
      );
    case "cast":
      return (
        <span className={`fx-cast fx-tone-${item.tone ?? "gold"}`} style={{ left: item.x, top: item.y, ...vars } as CSSProperties}>
          <i className="fx-cast-ring" />
          {CAST_SPARKS.map((index) => (
            <i key={index} className="fx-cast-mote" style={{ "--i": index } as CSSProperties} />
          ))}
        </span>
      );
    case "heal":
      return (
        <span className={`fx-heal fx-tone-${item.tone ?? "jade"}`} style={{ left: item.x, top: item.y, ...vars } as CSSProperties}>
          <i className="fx-heal-ring" />
          {HEAL_SPARKS.map((index) => (
            <i key={index} className="fx-heal-mote" style={{ "--i": index } as CSSProperties} />
          ))}
        </span>
      );
    case "block":
      return (
        <span className={`fx-tag fx-tone-${item.tone ?? "steel"}`} style={{ left: item.x, top: item.y, ...vars } as CSSProperties}>
          {item.text}
        </span>
      );
    case "projectile":
      return (
        <span
          className="fx-projectile"
          style={
            {
              left: item.x,
              top: item.y,
              "--fx-dx": `${item.dx ?? 0}px`,
              "--fx-dy": `${item.dy ?? 0}px`,
              "--fx-angle": `${item.angle ?? 0}deg`,
              ...vars,
            } as CSSProperties
          }
        />
      );
    case "banner":
      return (
        <span className={`fx-banner fx-banner-${item.tone ?? "gold"}`} style={vars}>
          <i className="fx-banner-rule" />
          <b>{item.text}</b>
          {item.sub && <small>{item.sub}</small>}
          <i className="fx-banner-rule" />
        </span>
      );
    case "flash":
      return <span className={`fx-flash fx-tone-${item.tone ?? "blood"}`} style={vars} />;
    default:
      return null;
  }
}

/** 覆盖层本体：必须作为 <main class="battle-screen"> 的直接子元素渲染 */
export function CombatFx({ encounterId, encounterKind, turn, playerHp, playerBlock, energy, enemies }: CombatFxProps) {
  const language = useLanguage();
  const layerRef = useRef<HTMLDivElement>(null);
  const prevRef = useRef<Snapshot | null>(null);
  const prevRectsRef = useRef<Record<string, Rect>>({});
  const nextIdRef = useRef(0);
  const [items, setItems] = useState<FxItem[]>([]);

  const signature = [
    encounterId,
    encounterKind,
    turn,
    playerHp,
    playerBlock,
    energy,
    language,
    enemies.map((enemy) => `${enemy.uid}:${enemy.hp}:${enemy.block}:${enemy.phase}`).join(","),
  ].join("|");

  // 特效到期清理：由 items 变化驱动，组件重挂载/StrictMode 重放 effect 时会自动重新排程
  useEffect(() => {
    if (items.length === 0) return;
    const now = Date.now();
    const nextExpiry = Math.min(...items.map((item) => item.expiresAt));
    const timer = window.setTimeout(
      () => setItems((list) => list.filter((item) => item.expiresAt > Date.now())),
      Math.max(0, nextExpiry - now) + 30,
    );
    return () => window.clearTimeout(timer);
  }, [items]);

  useEffect(() => {
    const layer = layerRef.current;
    const root = layer?.parentElement;
    if (!layer || !root) return;
    const base = layer.getBoundingClientRect();
    const rectOf = (selector: string): Rect | null => {
      const el = root.querySelector(selector);
      if (!el) return null;
      const rect = el.getBoundingClientRect();
      return { x: rect.left - base.left, y: rect.top - base.top, w: rect.width, h: rect.height };
    };

    // 当前敌人卡位置（死亡敌人已从 DOM 移除，用上一帧记录的位置）
    const currentRects: Record<string, Rect> = {};
    enemies.forEach((enemy, index) => {
      const rect = rectOf(`[data-testid="enemy-${index}"]`);
      if (rect) currentRects[enemy.uid] = rect;
    });
    const previousRects = prevRectsRef.current;
    prevRectsRef.current = { ...previousRects, ...currentRects };

    const current: Snapshot = {
      encounterId,
      turn,
      playerHp,
      playerBlock,
      energy,
      enemies: enemies.map((enemy) => ({
        uid: enemy.uid,
        defId: enemy.defId,
        name: enemy.name,
        hp: enemy.hp,
        block: enemy.block,
        phase: enemy.phase,
      })),
    };
    const previous = prevRef.current;
    prevRef.current = current;

    const reduce = reducedMotion();
    // 精简档只收表现、不改规则：减少粒子（由根元素 data-fx-quality 的 CSS 处理）并关闭受击/阶段震动。
    const liteFx = loadSettings().fxQuality === "lite";

    // 新遭遇：展示开场横幅（不显示伤害/回合特效）
    if (!previous || previous.encounterId !== encounterId) {
      if (reduce) return;
      const title =
        encounterKind === "boss" ? t("fx.boss") : encounterKind === "elite" ? t("fx.elite") : t("fx.encounter");
      const firstName = enemies[0] ? localizedEnemyName(enemies[0], language) : "";
      const sub = firstName ? t("fx.introSub", { name: firstName }) : t("fx.roundOneYourTurn");
      const intro: FxItem = {
        id: nextIdRef.current++,
        kind: "banner",
        x: 0,
        y: 0,
        text: title,
        sub,
        tone: encounterKind === "battle" ? "gold" : "blood",
        life: 1600,
        delay: 120,
        expiresAt: Date.now() + 1600 + 120 + 200,
      };
      setItems([intro]);
      return;
    }

    // 减少动态效果：不创建任何新特效（状态比较仍继续，避免关闭后误触发旧差值）
    if (reduce) return;

    const additions: Omit<FxItem, "id" | "expiresAt">[] = [];
    const previousEnemies = new Map(previous.enemies.map((enemy) => [enemy.uid, enemy]));
    const shakeTargets: { index: number; intensity: number }[] = [];
    let firstHitUid: string | null = null;
    const phaseBanner: { name: string | null } = { name: null };

    enemies.forEach((enemy, index) => {
      const before = previousEnemies.get(enemy.uid);
      if (!before) return;
      const rect = currentRects[enemy.uid] ?? previousRects[enemy.uid];
      if (!rect) return;
      const cx = rect.x + rect.w / 2;
      const cy = rect.y + Math.min(rect.h * 0.42, rect.h * 0.5);

      if (enemy.hp < before.hp) {
        if (!firstHitUid) firstHitUid = enemy.uid;
        additions.push({ kind: "burst", x: cx, y: cy, tone: "ember", life: 560, delay: 90 });
        if (!liteFx) shakeTargets.push({ index, intensity: 1 });
      } else if (enemy.hp > before.hp) {
        additions.push({ kind: "heal", x: cx, y: cy, tone: "jade", life: 720, delay: 0 });
      }
      if (enemy.block > before.block) {
        additions.push({
          kind: "block",
          x: cx,
          y: rect.y + rect.h - 24,
          text: t("fx.blockGain", { amount: enemy.block - before.block }),
          tone: "steel",
          life: 900,
          delay: enemy.hp < before.hp ? 160 : 0,
        });
      }
      if (enemy.phase > before.phase) {
        phaseBanner.name = localizedEnemyName(enemy, language);
        if (!liteFx) shakeTargets.push({ index, intensity: 1.7 });
      }
    });

    const hpRect = rectOf(".hp-block");
    if (previous.playerHp > playerHp) {
      additions.push({ kind: "flash", x: 0, y: 0, tone: "blood", life: 480, delay: 0 });
      if (hpRect) {
        additions.push({
          kind: "burst",
          x: hpRect.x + hpRect.w / 2,
          y: hpRect.y + hpRect.h / 2,
          tone: "blood",
          life: 520,
          delay: 0,
          scale: 0.72,
        });
      }
      shakeElement(root.querySelector(".hp-block"), 0.7);
    } else if (previous.playerHp < playerHp) {
      if (hpRect) {
        additions.push({
          kind: "heal",
          x: hpRect.x + hpRect.w / 2,
          y: hpRect.y + hpRect.h / 2,
          tone: "jade",
          life: 760,
          delay: 0,
        });
      }
    }
    if (previous.playerBlock < playerBlock && hpRect) {
      additions.push({
        kind: "block",
        x: hpRect.x + hpRect.w / 2,
        y: hpRect.y + hpRect.h + 12,
        text: t("fx.blockGain", { amount: playerBlock - previous.playerBlock }),
        tone: "steel",
        life: 900,
        delay: 0,
      });
    }

    // 手牌位置 → 敌人：出牌弹道；非攻击牌只做一次施法脉冲
    const handRect = rectOf(".hand");
    const castFrom = handRect
      ? { x: handRect.x + handRect.w / 2, y: handRect.y + Math.min(24, handRect.h * 0.2) }
      : { x: base.width / 2, y: base.height - 60 };
    if (firstHitUid) {
      const target = currentRects[firstHitUid] ?? previousRects[firstHitUid];
      if (target) {
        const dx = target.x + target.w / 2 - castFrom.x;
        const dy = target.y + Math.min(target.h * 0.42, target.h * 0.5) - castFrom.y;
        additions.push({
          kind: "projectile",
          x: castFrom.x,
          y: castFrom.y,
          dx,
          dy,
          angle: (Math.atan2(dy, dx) * 180) / Math.PI,
          life: 320,
          delay: 0,
        });
      }
    } else if (energy < previous.energy) {
      additions.push({ kind: "cast", x: castFrom.x, y: castFrom.y, tone: "gold", life: 480, delay: 0 });
    }

    // 回合横幅 / Boss 阶段转场
    if (phaseBanner.name) {
      additions.push({
        kind: "banner",
        x: 0,
        y: 0,
        text: t("fx.phaseTwo"),
        sub: t("fx.phaseTwoSub", { name: phaseBanner.name }),
        tone: "blood",
        life: 2100,
        delay: 80,
      });
      additions.push({ kind: "flash", x: 0, y: 0, tone: "blood", life: 720, delay: 80 });
    } else if (turn > previous.turn) {
      additions.push({
        kind: "banner",
        x: 0,
        y: 0,
        text: t("fx.turn", { turn }),
        sub: t("fx.yourTurn"),
        tone: "gold",
        life: 1400,
        delay: 80,
      });
    }

    if (shakeTargets.length > 0) {
      shakeTargets.forEach(({ index, intensity }) => {
        shakeElement(root.querySelector(`[data-testid="enemy-${index}"]`), intensity);
      });
    }

    if (additions.length === 0) return;
    const createdAt = Date.now();
    const created: FxItem[] = additions.map((item) => ({
      ...item,
      id: nextIdRef.current++,
      expiresAt: createdAt + item.delay + item.life + 180,
    }));
    setItems((list) => [...list, ...created]);
  }, [signature]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="combat-fx" ref={layerRef} aria-hidden="true">
      {items.map((item) => (
        <FxNode key={item.id} item={item} />
      ))}
    </div>
  );
}

/** 战斗环境层：余烬粒子 + 暗角。pointer-events:none，不改变布局 */
export function BattleAtmosphere() {
  return (
    <div className="battle-atmosphere" aria-hidden="true">
      <EmberLayer variant="battle" />
      <span className="battle-vignette" />
    </div>
  );
}
