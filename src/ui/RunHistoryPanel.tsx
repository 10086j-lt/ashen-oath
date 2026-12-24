import { useEffect, useRef, useState } from "react";
import { getClassDefL, getEndingInfoL, t, useLanguage } from "../i18n";
import {
  RUN_HISTORY_LIMIT,
  clearRunHistory,
  loadRunHistory,
  serializeRunHistory,
  type RunHistoryEntry,
} from "../run-history";

function formatWhen(timestamp: number, lang: string): string {
  try {
    return new Intl.DateTimeFormat(lang === "en" ? "en-US" : "zh-CN", {
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(new Date(timestamp));
  } catch {
    return new Date(timestamp).toLocaleString();
  }
}

function fallbackCopy(text: string): boolean {
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.top = "-1000px";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    return ok;
  } catch {
    return false;
  }
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // 权限被拒/非安全上下文：退回 execCommand
  }
  return fallbackCopy(text);
}

/**
 * 最近对局面板（S33）：挂在 StatsModal 内部。
 * 数据来自独立 localStorage key；复制种子/导出 JSON/清空历史都在本组件内完成，不改存档/元进度。
 */
export function RunHistoryPanel() {
  const lang = useLanguage();
  const [entries, setEntries] = useState<RunHistoryEntry[]>(() => loadRunHistory());
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    };
  }, []);

  const handleCopySeed = async (entry: RunHistoryEntry) => {
    const ok = await copyText(String(entry.seed));
    if (!ok) return;
    setCopiedId(entry.id);
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopiedId(null), 1600);
  };

  const handleExport = () => {
    const json = serializeRunHistory(entries);
    try {
      const blob = new Blob([json], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `ashen-oath-history-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      // 导出失败不应影响面板/游戏
    }
  };

  const handleClear = () => {
    if (!confirmClear) {
      setConfirmClear(true);
      return;
    }
    clearRunHistory();
    setEntries([]);
    setConfirmClear(false);
    setCopiedId(null);
  };

  return (
    <section className="run-history" data-testid="run-history" aria-label={t("history.title")}>
      <div className="run-history-head">
        <div>
          <h2 className="meta-section-title">{t("history.title")}</h2>
          <p className="run-history-hint">{t("history.hint", { max: RUN_HISTORY_LIMIT })}</p>
        </div>
        <div className="run-history-actions">
          <button
            type="button"
            className="btn btn-secondary run-history-btn"
            data-testid="history-export"
            onClick={handleExport}
            disabled={entries.length === 0}
          >
            {t("history.export")}
          </button>
          {entries.length > 0 && (
            <button
              type="button"
              className="btn btn-secondary run-history-btn"
              data-testid="history-clear"
              onClick={handleClear}
            >
              {confirmClear ? t("history.clearConfirm") : t("history.clear")}
            </button>
          )}
        </div>
      </div>

      {entries.length === 0 ? (
        <p className="run-history-empty" data-testid="history-empty">
          {t("history.empty")}
        </p>
      ) : (
        <div className="run-history-list" data-testid="history-list" data-count={entries.length}>
          {entries.map((entry) => {
            const cls = getClassDefL(entry.classId);
            const ending = entry.ending ? getEndingInfoL(entry.ending) : null;
            const resultLabel = entry.result === "win" ? t("history.win") : t("history.loss");
            return (
              <div
                className={`run-history-row is-${entry.result}`}
                key={entry.id}
                data-testid="history-row"
                data-result={entry.result}
                data-seed={entry.seed}
                data-class={entry.classId}
                data-ascension={entry.ascension}
              >
                <div className="run-history-main">
                  <div className="run-history-top">
                    <b className="run-history-class">{cls.name}</b>
                    <span className={`run-history-tag is-${entry.result}`}>{resultLabel}</span>
                    <span className="run-history-chip">{t("history.ascension", { level: entry.ascension })}</span>
                    {ending && <span className="run-history-chip is-ending">{ending.kicker}</span>}
                    {entry.dailyKey && <span className="run-history-chip">{t("history.daily", { key: entry.dailyKey })}</span>}
                  </div>
                  <div className="run-history-meta">
                    <span>{t("history.act", { act: entry.actReached })}</span>
                    <span>{t("history.turns", { count: entry.turns })}</span>
                    <span>{t("history.seed", { seed: entry.seed })}</span>
                    <span>{formatWhen(entry.recordedAt, lang)}</span>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary run-history-copy"
                  data-testid="history-copy-seed"
                  data-seed={entry.seed}
                  aria-label={`${t("history.copySeed")} ${entry.seed}`}
                  onClick={() => void handleCopySeed(entry)}
                >
                  {copiedId === entry.id ? t("history.seedCopied") : t("history.copySeed")}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
