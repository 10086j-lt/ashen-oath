import { getPotionDefL, t, useLanguage } from "../i18n";
import { Icon } from "./Icon";

interface PotionBarProps {
  potions: string[];
  selectedIndex?: number | null;
  onPotionClick?: (index: number) => void;
  disabledReason?: (potionId: string) => string | null;
  testPrefix: string;
  slots?: number;
}

/** 紧凑药水栏：胶囊图标 + 悬停说明；空槽显示占位 */
export function PotionBar({
  potions,
  selectedIndex = null,
  onPotionClick,
  disabledReason,
  testPrefix,
  slots: capacity = 2,
}: PotionBarProps) {
  useLanguage();
  const slots = Array.from({ length: Math.max(capacity, potions.length) }, (_, i) => potions[i] ?? null);
  return (
    <div className="potion-bar" aria-label={t("potion.slotsAria")}>
      {slots.map((potionId, index) => {
        if (!potionId) {
          return (
            <span
              key={`empty-${index}`}
              className="potion-slot is-empty"
              title={t("potion.emptySlot")}
              aria-hidden
            >
              <Icon name="round-potion" />
            </span>
          );
        }
        const def = getPotionDefL(potionId);
        const reason = disabledReason?.(potionId) ?? null;
        const tooltip = t("potion.tooltip", { name: def.name, description: def.description });
        return (
          <button
            key={`${potionId}-${index}`}
            type="button"
            className={`potion-slot ${selectedIndex === index ? "is-selected" : ""}`}
            data-testid={`${testPrefix}-${index}`}
            title={tooltip}
            aria-label={tooltip}
            disabled={!onPotionClick || Boolean(reason)}
            onClick={() => onPotionClick?.(index)}
          >
            <Icon name={def.icon} />
            <span className="potion-name">{def.name}</span>
          </button>
        );
      })}
    </div>
  );
}
