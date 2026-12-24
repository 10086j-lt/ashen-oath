// 合并四段并行抽样（A5–8 / A9–12 / A13–16 / A17–20；各 96 种子 × 3 职业，公平规划模式）
// 为 S34 调参提供 A5–A20 的 96 种子公平口径基线。只合并 highAscension；各段附带的 daily/fresh 不参与合并（保持第一段原样并在 meta 说明）。
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const segments = ["A5-8", "A9-12", "A13-16", "A17-20"];
const classes = ["knight", "witch", "ranger"];
const expectedAsc = Array.from({ length: 16 }, (_, i) => i + 5);
const files = segments.map((s) => path.join(root, "artifacts", `balance-s34-fair-${s}.json`));
const missing = files.filter((f) => !existsSync(f));
if (missing.length) {
  console.error("missing segment files: " + missing.join(", "));
  process.exit(1);
}
const data = files.map((f) => JSON.parse(readFileSync(f, "utf8")));
for (let i = 0; i < data.length; i++) {
  const h = data[i].highAscension;
  if (!Array.isArray(h.seeds) || h.seeds.length !== 96) throw new Error(`${segments[i]}: seeds.length=${h.seeds?.length} != 96`);
  const keys = Object.keys(h.byAscension).map(Number);
  if (keys.some((k) => !expectedAsc.includes(k))) throw new Error(`${segments[i]}: unexpected asc ${keys}`);
}

function mergeNumberMap(target, source) {
  if (!source) return target;
  for (const [key, value] of Object.entries(source)) {
    if (typeof value === "number") target[key] = (target[key] || 0) + value;
  }
  return target;
}
function weightedAverage(a, b, field) {
  const wa = (a.attempts ?? 0) * (a[field] ?? 0);
  const wb = (b.attempts ?? 0) * (b[field] ?? 0);
  const denom = (a.attempts ?? 0) + (b.attempts ?? 0);
  return denom > 0 ? Math.round(((wa + wb) / denom) * 10) / 10 : 0;
}
function mergeCell(a, b) {
  if (!a) return b;
  if (!b) return a;
  const wins = a.wins + b.wins;
  const attempts = a.attempts + b.attempts;
  return {
    wins,
    attempts,
    winRate: attempts > 0 ? Math.round((wins / attempts) * 10000) / 10000 : 0,
    winningSeeds: [...new Set([...(a.winningSeeds || []), ...(b.winningSeeds || [])])].sort((x, y) => x - y),
    avgTurnsWin: weightedAverage(a, b, "avgTurnsWin"),
    avgTurnsLoss: weightedAverage(a, b, "avgTurnsLoss"),
    failures: {
      byAct: mergeNumberMap(mergeNumberMap({}, a.failures?.byAct), b.failures?.byAct),
      byKind: mergeNumberMap(mergeNumberMap({}, a.failures?.byKind), b.failures?.byKind),
      byStage: mergeNumberMap(mergeNumberMap({}, a.failures?.byStage), b.failures?.byStage),
      byEncounter: mergeNumberMap(mergeNumberMap({}, a.failures?.byEncounter), b.failures?.byEncounter),
    },
  };
}

const byAscension = {};
for (const asc of expectedAsc) {
  const cell = {};
  for (const cls of classes) {
    let merged = null;
    for (const seg of data) {
      const cur = seg.highAscension.byAscension[String(asc)]?.[cls];
      if (cur) merged = mergeCell(merged, cur);
    }
    if (!merged) throw new Error(`missing A${asc} ${cls}`);
    if (merged.attempts !== 96) throw new Error(`A${asc} ${cls}: attempts=${merged.attempts} != 96`);
    cell[cls] = merged;
  }
  const wins = classes.reduce((s, c) => s + cell[c].wins, 0);
  const attempts = classes.reduce((s, c) => s + cell[c].attempts, 0);
  cell.total = { wins, attempts, winRate: Math.round((wins / attempts) * 10000) / 10000 };
  byAscension[String(asc)] = cell;
}

const totalsByClass = {};
for (const cls of classes) {
  const wins = expectedAsc.reduce((s, a) => s + byAscension[String(a)][cls].wins, 0);
  const attempts = expectedAsc.reduce((s, a) => s + byAscension[String(a)][cls].attempts, 0);
  totalsByClass[cls] = { wins, attempts, winRate: Math.round((wins / attempts) * 10000) / 10000 };
}
const totalWins = classes.reduce((s, c) => s + totalsByClass[c].wins, 0);
const totalAttempts = classes.reduce((s, c) => s + totalsByClass[c].attempts, 0);
const highestWinningAscension = {};
for (const cls of classes) {
  highestWinningAscension[cls] = expectedAsc.filter((a) => byAscension[String(a)][cls].wins > 0).pop() ?? null;
}
const merged = {
  meta: {
    generatedAt: new Date().toISOString(),
    source: "scripts/merge-fair-baselines.mjs",
    segments: segments.map((s, i) => ({ name: s, file: `artifacts/balance-s34-fair-${s}.json`, durationMs: data[i].meta?.durationMs ?? null })),
    seedCount: 96,
    ascensions: expectedAsc,
    classes,
    planner: "plannerAllClasses=true (fair full-turn planner for knight/witch/ranger)",
    bot: data[0].meta?.bot ?? null,
    note: "A5–A20 fair 96-seed baseline. Each segment ran after the high-ascension matrix; its daily/fresh outputs are duplicates across segments and are NOT used for the merged high-ascension analysis (kept from segment A17-20 below).",
  },
  highAscension: {
    seeds: Array.from({ length: 96 }, (_, i) => i + 1),
    ascensions: expectedAsc,
    classes,
    byAscension,
    totalsByClass,
    totals: { wins: totalWins, attempts: totalAttempts, winRate: Math.round((totalWins / totalAttempts) * 10000) / 10000 },
    highestWinningAscension,
    highestWinningAscensionOverall: expectedAsc.filter((a) => byAscension[String(a)].total.wins > 0).pop() ?? null,
  },
  daily: data[3].daily,
  freshProfile: data[3].freshProfile,
};
const out = path.join(root, "artifacts", "balance-s34-fair-full-96.json");
writeFileSync(out, JSON.stringify(merged, null, 2));
console.log(`merged -> ${out}`);
console.log(`total ${totalWins}/${totalAttempts} = ${(merged.highAscension.totals.winRate * 100).toFixed(2)}%`);
for (const cls of classes) console.log(`  ${cls.padEnd(6)} ${totalsByClass[cls].wins}/${totalsByClass[cls].attempts} = ${(totalsByClass[cls].winRate * 100).toFixed(1)}%`);
for (const asc of expectedAsc) {
  const c = byAscension[String(asc)];
  console.log(`  A${String(asc).padStart(2)} total ${c.total.wins}/${c.total.attempts} (${(c.total.winRate * 100).toFixed(1)}%)  K${c.knight.wins} W${c.witch.wins} R${c.ranger.wins} (+failures byStage: ${JSON.stringify(c.total.wins === c.total.attempts ? {} : classes.reduce((acc, cls) => mergeNumberMap(acc, c[cls].failures?.byStage), {}))})`);
}
