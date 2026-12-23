import { t, useLanguage, type MessageKey } from "../i18n";

export interface StatusChip {
  label: string;
  /** When present, StatusChips renders the translated label live. */
  labelKey?: MessageKey;
  value: number;
  tone?: "good" | "bad" | "neutral";
}

export function StatusChips({ chips }: { chips: StatusChip[] }) {
  useLanguage();
  const active = chips.filter((c) => c.value > 0);
  if (active.length === 0) return null;
  return (
    <div className="chips">
      {active.map((chip) => {
        const label = chip.labelKey ? t(chip.labelKey) : chip.label;
        return (
          <span key={chip.labelKey ?? chip.label} className={`chip chip-${chip.tone ?? "neutral"}`} title={`${label} ${chip.value}`}>
            {label} <b>{chip.value}</b>
          </span>
        );
      })}
    </div>
  );
}

export function playerStatusChips(statuses: {
  strength: number;
  dexterity: number;
  thorns: number;
  tempStrength: number;
  vulnerable: number;
  weak: number;
  poison: number;
  burn: number;
}): StatusChip[] {
  return [
    { label: "力量", labelKey: "status.strength", value: statuses.strength, tone: "good" },
    { label: "临时力量", labelKey: "status.tempStrength", value: statuses.tempStrength, tone: "good" },
    { label: "敏捷", labelKey: "status.dexterity", value: statuses.dexterity, tone: "good" },
    { label: "荆棘", labelKey: "status.thorns", value: statuses.thorns, tone: "good" },
    { label: "易伤", labelKey: "status.vulnerable", value: statuses.vulnerable, tone: "bad" },
    { label: "虚弱", labelKey: "status.weak", value: statuses.weak, tone: "bad" },
    { label: "中毒", labelKey: "status.poison", value: statuses.poison, tone: "bad" },
    { label: "灼烧", labelKey: "status.burn", value: statuses.burn, tone: "bad" },
  ];
}

export function enemyStatusChips(statuses: {
  strength: number;
  dexterity: number;
  thorns: number;
  tempStrength: number;
  vulnerable: number;
  weak: number;
  poison: number;
  burn: number;
}): StatusChip[] {
  return [
    { label: "力量", labelKey: "status.strength", value: statuses.strength, tone: "good" },
    { label: "荆棘", labelKey: "status.thorns", value: statuses.thorns, tone: "good" },
    { label: "易伤", labelKey: "status.vulnerable", value: statuses.vulnerable, tone: "bad" },
    { label: "虚弱", labelKey: "status.weak", value: statuses.weak, tone: "bad" },
    { label: "中毒", labelKey: "status.poison", value: statuses.poison, tone: "bad" },
    { label: "灼烧", labelKey: "status.burn", value: statuses.burn, tone: "bad" },
  ];
}
