import { useRef, type DragEvent, type PointerEvent } from "react";
import { getCardCost } from "../engine/cards";
import type { CardInstance } from "../engine/types";
import { getCardDefL, getCardRarityLabel, getCardTypeLabel, t, useLanguage } from "../i18n";
import { Icon } from "./Icon";

interface CardViewProps {
  card: CardInstance;
  selected?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  testId?: string;
  compact?: boolean;
  costOverride?: number;
  draggable?: boolean;
  onDragStart?: (event: DragEvent<HTMLButtonElement>) => void;
  onDragEnd?: (event: DragEvent<HTMLButtonElement>) => void;
  onLongPress?: () => void;
}

export function CardView({
  card,
  selected = false,
  disabled = false,
  onClick,
  testId,
  compact = false,
  costOverride,
  draggable = false,
  onDragStart,
  onDragEnd,
  onLongPress,
}: CardViewProps) {
  useLanguage();
  const def = getCardDefL(card.defId);
  const level = card.upgraded ? def.upgraded : def.base;
  const cost = costOverride ?? getCardCost(card);
  const classes = [
    "card",
    `card-${def.type}`,
    `card-rarity-${def.rarity}`,
    selected ? "is-selected" : "",
    disabled ? "is-disabled" : "",
    compact ? "card-compact" : "",
  ]
    .filter(Boolean)
    .join(" ");
  const longPressTimer = useRef<number | null>(null);
  const longPressResetTimer = useRef<number | null>(null);
  const longPressTriggered = useRef(false);
  const pressStart = useRef<{ x: number; y: number } | null>(null);

  const clearLongPressTimer = () => {
    if (longPressTimer.current !== null) {
      window.clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  };

  const handlePointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    if (!onLongPress || disabled || event.button !== 0) return;
    pressStart.current = { x: event.clientX, y: event.clientY };
    longPressTriggered.current = false;
    clearLongPressTimer();
    longPressTimer.current = window.setTimeout(() => {
      longPressTimer.current = null;
      longPressTriggered.current = true;
      onLongPress();
      if (longPressResetTimer.current !== null) window.clearTimeout(longPressResetTimer.current);
      longPressResetTimer.current = window.setTimeout(() => {
        longPressTriggered.current = false;
        longPressResetTimer.current = null;
      }, 700);
    }, 480);
  };

  const handlePointerMove = (event: PointerEvent<HTMLButtonElement>) => {
    if (!pressStart.current) return;
    if (Math.hypot(event.clientX - pressStart.current.x, event.clientY - pressStart.current.y) > 10) {
      clearLongPressTimer();
      pressStart.current = null;
    }
  };

  const handlePointerEnd = () => {
    clearLongPressTimer();
    pressStart.current = null;
  };

  return (
    <button
      type="button"
      className={classes}
      onClick={(event) => {
        if (longPressTriggered.current) {
          event.preventDefault();
          event.stopPropagation();
          return;
        }
        onClick?.();
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerLeave={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      disabled={disabled}
      data-testid={testId}
      data-card-id={def.id}
      data-target={def.target}
      data-cost={cost}
      title={level.text}
      draggable={draggable}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
    >
      {def.type !== "curse" && (
        <span className="card-cost" aria-label={t("label.cost", { cost })}>
          {cost}
        </span>
      )}
      <span className="card-art">
        <Icon name={def.icon} />
      </span>
      <span className="card-title">{def.name}{card.upgraded ? "+" : ""}</span>
      <span className="card-kind">
        {getCardTypeLabel(def.type)}
        {def.exhaust ? ` · ${t("label.kind.exhaust")}` : ""}
        {def.retain ? ` · ${t("label.kind.retain")}` : ""}
      </span>
      <span className="card-rule" />
      <span className="card-text">{level.text}</span>
      <span className="card-footer">
        {def.type === "curse"
          ? getCardTypeLabel("curse")
          : `${def.classId === "neutral" ? t("label.neutral") : getCardRarityLabel(def.rarity)} · ${getCardTypeLabel(def.type)}`}
      </span>
    </button>
  );
}
