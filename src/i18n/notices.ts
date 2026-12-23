import type { PlayerClass } from "../engine/classes";
import { getClassDefL } from "./content";
import { getLanguage, type Language } from "./language";
import { tFor } from "./ui";

/**
 * Language-neutral shape of the unlock messages produced by meta.ts.
 * The persisted meta profile does not store these strings (only the transient
 * store `unlockNotice` does), so the display layer can re-render an already
 * visible toast in the new language by re-parsing the text.
 */
type ParsedUnlock =
  | { kind: "newClass"; classId: PlayerClass }
  | { kind: "thirdGroup"; classId: PlayerClass }
  | { kind: "ascension"; classId: PlayerClass; level: number };

const CLASS_BY_NAME: Record<string, PlayerClass> = {
  骑士: "knight",
  女巫: "witch",
  游侠: "ranger",
  Knight: "knight",
  Witch: "witch",
  Ranger: "ranger",
};

function parseUnlockNotice(notice: string): ParsedUnlock | null {
  let m = notice.match(/^新职业解锁：(骑士|女巫|游侠)$/);
  if (m) return { kind: "newClass", classId: CLASS_BY_NAME[m[1]] };
  m = notice.match(/^New class unlocked: (Knight|Witch|Ranger)$/);
  if (m) return { kind: "newClass", classId: CLASS_BY_NAME[m[1]] };

  m = notice.match(/^(骑士|女巫|游侠) 第 3 组牌已解锁$/);
  if (m) return { kind: "thirdGroup", classId: CLASS_BY_NAME[m[1]] };
  m = notice.match(/^(Knight|Witch|Ranger): Card Group III unlocked$/);
  if (m) return { kind: "thirdGroup", classId: CLASS_BY_NAME[m[1]] };

  m = notice.match(/^(骑士|女巫|游侠) 进阶 (\d+) 已解锁$/);
  if (m) return { kind: "ascension", classId: CLASS_BY_NAME[m[1]], level: Number(m[2]) };
  m = notice.match(/^(Knight|Witch|Ranger): Ascension (\d+) unlocked$/);
  if (m) return { kind: "ascension", classId: CLASS_BY_NAME[m[1]], level: Number(m[2]) };
  return null;
}

function renderUnlock(parsed: ParsedUnlock, language: Language): string {
  const className = getClassDefL(parsed.classId, language).name;
  switch (parsed.kind) {
    case "newClass":
      return tFor(language, "unlock.newClass", { className });
    case "thirdGroup":
      return tFor(language, "unlock.thirdGroup", { className });
    case "ascension":
      return tFor(language, "unlock.ascension", { className, level: parsed.level });
  }
}

/**
 * Convert an unlock toast between Chinese and English in either direction.
 * Chinese input in Chinese mode is rendered back identically. Unknown text
 * (for example a future unlock type) is returned unchanged so it is not lost.
 */
export function localizeUnlockNotice(notice: string, language: Language = getLanguage()): string {
  const parsed = parseUnlockNotice(notice);
  return parsed ? renderUnlock(parsed, language) : notice;
}

/** Map a toast's notice array; safe for mixed Chinese/English input. */
export function localizeUnlockNotices(notices: readonly string[], language: Language = getLanguage()): string[] {
  return notices.map((notice) => localizeUnlockNotice(notice, language));
}
