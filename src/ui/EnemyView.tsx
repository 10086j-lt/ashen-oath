import type { DragEvent } from "react";
import type { EnemyState, RunState } from "../engine/types";
import { getEnemyDefL, getIntentInfoL, t, useLanguage } from "../i18n";
import { BossPortrait, hasBossArt } from "./Artwork";
import { Icon } from "./Icon";
import { StatusChips, enemyStatusChips } from "./StatusChips";

interface EnemyViewProps {
  run: RunState;
  enemy: EnemyState;
  index: number;
  targetable: boolean;
  onTarget: (index: number) => void;
  dragOver?: boolean;
  onDragOver?: (event: DragEvent<HTMLButtonElement>) => void;
  onDragLeave?: (event: DragEvent<HTMLButtonElement>) => void;
  onDrop?: (event: DragEvent<HTMLButtonElement>) => void;
  /** Boss 遭遇（encounterKind === "boss"）时展示该首领的原创立绘 */
  showBossArt?: boolean;
  floaters?: { id: number; amount: number; kind: "damage" | "heal" }[];
}

export function EnemyView({
  run,
  enemy,
  index,
  targetable,
  onTarget,
  dragOver = false,
  onDragOver,
  onDragLeave,
  onDrop,
  showBossArt = false,
  floaters = [],
}: EnemyViewProps) {
  useLanguage();
  const def = getEnemyDefL(enemy.defId);
  const intent = getIntentInfoL(run, enemy);
  const bossArt = showBossArt && hasBossArt(enemy.defId);
  const hpPct = Math.max(0, Math.min(100, (enemy.hp / enemy.maxHp) * 100));
  const intentIcon =
    intent.kind === "attack"
      ? "crossed-swords"
      : intent.kind === "block"
        ? "cross-shield"
        : intent.kind === "debuff"
          ? "cursed-star"
          : intent.kind === "summon"
            ? "ringing-bell"
            : "muscle-up";

  return (
    <button
      type="button"
      className={`enemy ${targetable ? "is-targetable" : ""} ${dragOver ? "is-drag-over" : ""} ${bossArt ? "is-boss" : ""}`}
      onClick={() => onTarget(index)}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      disabled={!targetable}
      data-testid={`enemy-${index}`}
      data-enemy-id={enemy.defId}
      title={intent.detail}
    >
      <span className={`intent intent-${intent.kind}`} data-testid={`intent-${index}`}>
        <Icon name={intentIcon} />
        <span>{intent.summary}</span>
      </span>
      {bossArt ? (
        <BossPortrait defId={enemy.defId} />
      ) : (
        <span className="enemy-art">
          <Icon name={def.icon} />
        </span>
      )}
      {floaters.length > 0 && (
        <span className="enemy-floaters" aria-hidden>
          {floaters.map((floater) => (
            <b key={floater.id} className={`floater floater-${floater.kind}`}>
              {floater.kind === "damage" ? `-${floater.amount}` : `+${floater.amount}`}
            </b>
          ))}
        </span>
      )}
      <span className="enemy-name">{def.name}</span>
      <span className="hp-bar" aria-label={t("enemy.hpValue", { hp: enemy.hp, maxHp: enemy.maxHp })}>
        <i style={{ width: `${hpPct}%` }} />
      </span>
      <span className="enemy-meta">
        <span>{t("enemy.hpValue", { hp: enemy.hp, maxHp: enemy.maxHp })}</span>
        {enemy.block > 0 && (
          <span className="block-badge">
            <Icon name="cross-shield" /> {enemy.block}
          </span>
        )}
      </span>
      <StatusChips chips={enemyStatusChips(enemy.statuses)} />
      {targetable && <span className="target-mark">{t("enemy.targetMark")}</span>}
    </button>
  );
}
