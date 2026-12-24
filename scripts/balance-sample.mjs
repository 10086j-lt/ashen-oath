// S21 平衡抽样：七列分支地图下的强代理量化（女巫/游侠整回合规划 + A19/A20 调参后的数值）
//  1) 高阶（5–20）× 三职业 × 同一种子集合
//  2) 每日试炼多日期（含固定 2027-01-06）+ 真实当天
//  3) 全新档案多种子 × 三种开局铭文（可与旧断言对账）
//
// 用法：
//   node scripts/balance-sample.mjs                # 完整（约 2–3 分钟）
//   node scripts/balance-sample.mjs --quick        # 快速冒烟
//   node scripts/balance-sample.mjs --seeds=16 --asc=5,8,10,15,20 --classes=knight,witch,ranger
//   node scripts/balance-sample.mjs --fresh-seeds=24 --out=artifacts/balance-s21.json
//   node scripts/balance-sample.mjs --planner-knight   # S32 诊断：骑士也使用整回合规划（只影响抽样代理）
//
// 说明：不启动预览服务器、不写 dist；用 Vite 的 middleware 模式 + ssrLoadModule 直接加载 TS。
import { createServer } from "vite";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const root = resolve(scriptDir, "..");

const argv = process.argv.slice(2);
const hasFlag = (name) => argv.includes(`--${name}`);
const getOpt = (name, fallback) => {
  const prefix = `--${name}=`;
  const hit = argv.find((a) => a.startsWith(prefix));
  return hit ? hit.slice(prefix.length) : fallback;
};

const QUICK = hasFlag("quick");
const PLANNER_KNIGHT = hasFlag("planner-knight");
const botOptions = PLANNER_KNIGHT ? { plannerAllClasses: true } : {};
const seedCount = Math.max(1, Number(getOpt("seeds", QUICK ? "6" : "24")) || 1);
const ascList = getOpt("asc", QUICK ? "5,8,10,15,20" : "5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20")
  .split(",")
  .map((s) => Number(s.trim()))
  .filter((n) => Number.isFinite(n));
const classes = getOpt("classes", "knight,witch,ranger")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);
const freshSeedCount = Math.max(1, Number(getOpt("fresh-seeds", QUICK ? "12" : "48")) || 1);
const dailyLimit = Math.max(1, Number(getOpt("daily-count", QUICK ? "5" : "16")) || 16);
const outPath = resolve(root, getOpt("out", "artifacts/balance-s21.json"));
const seeds = Array.from({ length: seedCount }, (_, i) => i + 1);

const DAILY_DATES = [
  "2026-12-01",
  "2026-12-05",
  "2026-12-09",
  "2026-12-13",
  "2026-12-17",
  "2026-12-21",
  "2026-12-25",
  "2026-12-31",
  "2027-01-01",
  "2027-01-03",
  "2027-01-06",
  "2027-01-10",
  "2027-01-15",
  "2027-01-20",
  "2027-01-27",
  "2027-01-31",
].slice(0, dailyLimit);

const FRESH_INSCRIPTIONS = ["vigil", "bulwark", "hunter"];

const round = (n, digits = 4) => Number(n.toFixed(digits));
const mean = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);

function summarize(results) {
  const failures = results.filter((r) => !r.won);
  const byAct = {};
  const byKind = {};
  const byStage = {};
  const byEncounter = {};
  const byEnemy = {};
  for (const r of failures) {
    const d = r.death;
    const act = d?.act ?? r.act ?? null;
    const kind = d?.encounterKind ?? "non-combat";
    const stage = `act${act}:${kind}`;
    byAct[act] = (byAct[act] ?? 0) + 1;
    byKind[kind] = (byKind[kind] ?? 0) + 1;
    byStage[stage] = (byStage[stage] ?? 0) + 1;
    const enc = d?.encounterId ?? "unknown";
    byEncounter[enc] = (byEncounter[enc] ?? 0) + 1;
    for (const name of d?.enemies ?? []) byEnemy[name] = (byEnemy[name] ?? 0) + 1;
  }
  const wins = results.filter((r) => r.won);
  return {
    wins: wins.length,
    attempts: results.length,
    winRate: results.length ? round(wins.length / results.length) : 0,
    winningSeeds: wins.map((r) => r.seed),
    avgTurnsWin: round(mean(wins.map((r) => r.turns)), 1),
    avgTurnsLoss: round(mean(failures.map((r) => r.turns)), 1),
    failures: { byAct, byKind, byStage, byEncounter, byEnemy },
  };
}

const server = await createServer({
  root,
  server: { middlewareMode: true },
  appType: "custom",
  logLevel: "error",
  optimizeDeps: { noDiscovery: true, include: [] },
});

const started = Date.now();
const progress = (label, extra = "") => {
  const sec = ((Date.now() - started) / 1000).toFixed(1);
  console.log(`[${sec}s] ${label}${extra ? ` — ${extra}` : ""}`);
};

let out;
try {
  const { autoRunTactical } = await server.ssrLoadModule("/src/engine/auto-bot.ts");
  const { getDailyInfo } = await server.ssrLoadModule("/src/daily.ts");

  // -------------------------------------------------------------------------
  // 1) 高阶平衡
  // -------------------------------------------------------------------------
  const byAscension = {};
  const classTotals = Object.fromEntries(classes.map((c) => [c, { wins: 0, attempts: 0 }]));
  const highestWinningAscension = Object.fromEntries(classes.map((c) => [c, null]));
  progress(`high ascension: ${ascList.length} ascensions × ${classes.length} classes × ${seeds.length} seeds`);

  for (const asc of ascList) {
    const cell = {};
    for (const classId of classes) {
      const results = [];
      for (const seed of seeds) results.push(autoRunTactical(seed, classId, asc, botOptions));
      const s = summarize(results);
      cell[classId] = s;
      classTotals[classId].wins += s.wins;
      classTotals[classId].attempts += s.attempts;
      if (s.wins > 0) highestWinningAscension[classId] = asc;
      console.log(
        `  A${String(asc).padStart(2)} ${classId.padEnd(6)} ${String(s.wins).padStart(2)}/${s.attempts}  seeds=[${s.winningSeeds.join(",")}]  failures=${JSON.stringify(s.failures.byStage)}`,
      );
    }
    const totalResults = classes.flatMap((c) => cell[c]);
    const wins = totalResults.reduce((a, r) => a + r.wins, 0);
    const attempts = totalResults.reduce((a, r) => a + r.attempts, 0);
    cell.total = { wins, attempts, winRate: attempts ? round(wins / attempts) : 0 };
    byAscension[String(asc)] = cell;
  }

  const overallTotals = {
    wins: Object.values(classTotals).reduce((a, c) => a + c.wins, 0),
    attempts: Object.values(classTotals).reduce((a, c) => a + c.attempts, 0),
  };
  overallTotals.winRate = overallTotals.attempts ? round(overallTotals.wins / overallTotals.attempts) : 0;
  for (const c of classes) classTotals[c].winRate = classTotals[c].attempts ? round(classTotals[c].wins / classTotals[c].attempts) : 0;

  const highAscension = {
    seeds,
    ascensions: ascList,
    classes,
    byAscension,
    totalsByClass: classTotals,
    totals: overallTotals,
    highestWinningAscension,
    highestWinningAscensionOverall: ascList.filter((a) => byAscension[String(a)].total.wins > 0).pop() ?? null,
  };
  progress("high ascension done");

  // -------------------------------------------------------------------------
  // 2) 每日多日期
  // -------------------------------------------------------------------------
  const dailyRuns = [];
  const runDaily = (key) => {
    const [y, m, d] = key.split("-").map(Number);
    const info = getDailyInfo(new Date(y, m - 1, d, 12, 0, 0));
    const result = autoRunTactical(info.seed, info.classId, 0, {
      startingInscriptions: [info.inscriptionId],
      thirdCardGroupUnlocked: true,
      dailyKey: info.key,
      ...botOptions,
    });
    return {
      date: key,
      key: info.key,
      seed: info.seed,
      classId: info.classId,
      inscriptionId: info.inscriptionId,
      wins: result.won ? 1 : 0,
      attempts: 1,
      won: result.won,
      turns: result.turns,
      fights: result.fights,
      hp: result.hp,
      maxHp: result.maxHp,
      act: result.act,
      ended: result.ended,
      steps: result.steps,
      death: result.death,
    };
  };
  for (const key of DAILY_DATES) {
    const row = runDaily(key);
    dailyRuns.push(row);
    console.log(`  daily ${row.key} ${row.classId.padEnd(6)} ${String(row.inscriptionId).padEnd(9)} ${row.won ? "WIN " : "LOSE"} seed=${row.seed} turns=${row.turns}`);
  }
  const today = new Date();
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const todayRow = runDaily(todayKey);
  console.log(`  daily ${todayRow.key} (real today) ${todayRow.won ? "WIN" : "LOSE"} turns=${todayRow.turns}`);
  const fixed = dailyRuns.find((r) => r.key === "2027-01-06") ?? null;
  const daily = {
    dates: dailyRuns,
    totals: {
      wins: dailyRuns.reduce((a, r) => a + r.wins, 0),
      attempts: dailyRuns.length,
      winRate: dailyRuns.length ? round(dailyRuns.reduce((a, r) => a + r.wins, 0) / dailyRuns.length) : 0,
    },
    fixedDate2027_01_06: fixed,
    realToday: todayRow,
  };
  progress("daily done");

  // -------------------------------------------------------------------------
  // 3) 全新档案多种子 × 三种铭文
  // -------------------------------------------------------------------------
  const perSeed = [];
  const byInscription = Object.fromEntries(FRESH_INSCRIPTIONS.map((i) => [i, { wins: 0, attempts: 0, winningSeeds: [] }]));
  for (let seed = 1; seed <= freshSeedCount; seed++) {
    const row = { seed };
    for (const inscription of FRESH_INSCRIPTIONS) {
      const r = autoRunTactical(seed, "knight", 0, {
        startingInscriptions: [inscription],
        thirdCardGroupUnlocked: false,
        ...botOptions,
      });
      row[inscription] = r.won;
      row[`${inscription}Detail`] = { won: r.won, hp: r.hp, maxHp: r.maxHp, act: r.act, turns: r.turns, fights: r.fights, death: r.death };
      byInscription[inscription].attempts += 1;
      if (r.won) {
        byInscription[inscription].wins += 1;
        byInscription[inscription].winningSeeds.push(seed);
      }
    }
    perSeed.push(row);
  }
  for (const inscription of FRESH_INSCRIPTIONS) {
    const s = byInscription[inscription];
    s.winRate = s.attempts ? round(s.wins / s.attempts) : 0;
    console.log(`  fresh ${inscription.padEnd(8)} ${s.wins}/${s.attempts} seeds=[${s.winningSeeds.join(",")}]`);
  }
  const seed9 = perSeed.find((r) => r.seed === 9) ?? null;
  const freshProfile = {
    seeds: Array.from({ length: freshSeedCount }, (_, i) => i + 1),
    classId: "knight",
    ascension: 0,
    thirdCardGroupUnlocked: false,
    inscriptions: FRESH_INSCRIPTIONS,
    perSeed,
    byInscription,
    totals: {
      wins: FRESH_INSCRIPTIONS.reduce((a, i) => a + byInscription[i].wins, 0),
      attempts: FRESH_INSCRIPTIONS.reduce((a, i) => a + byInscription[i].attempts, 0),
    },
    reconciliation: {
      note: "旧断言：全新档案 骑士 / 种子 9 / 坚壁铭文 可完整通关（balance.test.ts）",
      seed: 9,
      inscription: "bulwark",
      botWon: seed9 ? seed9.bulwark === true : null,
      oldBotWon: seed9 ? true : true,
      matchesOld: seed9 ? seed9.bulwark === true : false,
    },
  };
  freshProfile.totals.winRate = freshProfile.totals.attempts ? round(freshProfile.totals.wins / freshProfile.totals.attempts) : 0;
  progress("fresh profile done");

  out = {
    meta: {
      generatedAt: new Date().toISOString(),
      durationMs: Date.now() - started,
      quick: QUICK,
      node: process.version,
      bot: "src/engine/auto-bot.ts: autoRunTactical (S21; full-turn planner for witch/ranger, one-ply for knight; 15x7 branching maps)",
      planner: PLANNER_KNIGHT ? "S32 experiment: plannerAllClasses=true (knight also uses full-turn planner)" : "default (knight one-ply; witch/ranger full-turn)",
      tuning:
        "S21: map generation is now 15 rows x 7 columns with 3-4 nodes/row, non-crossing branching edges and design constraints; A19/A20 combat rules and the S20 planner/bot are unchanged. Rates are not directly comparable to S20's 3-column maps.",
      seedCount,
      ascensions: ascList,
      classes,
      freshSeedCount,
      dailyDates: DAILY_DATES,
      dailyCount: dailyRuns.length,
      note: "autoRunTactical 只用 GameEngine 公开 API；每种子的随机序列确定，可复现。胜率不代表真人平衡。",
    },
    highAscension,
    daily,
    freshProfile,
  };

  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, `${JSON.stringify(out, null, 2)}\n`, "utf8");

  // -------------------------------------------------------------------------
  // 摘要
  // -------------------------------------------------------------------------
  console.log("\n================ 高阶平衡（wins/attempts） ================");
  const header = `${"asc".padEnd(4)}${classes.map((c) => c.padEnd(16)).join("")}total`;
  console.log(header);
  for (const asc of ascList) {
    const cell = byAscension[String(asc)];
    console.log(
      `${String(asc).padEnd(4)}${classes.map((c) => `${cell[c].wins}/${cell[c].attempts} (${(cell[c].winRate * 100).toFixed(0)}%)`.padEnd(16)).join("")}${cell.total.wins}/${cell.total.attempts}`,
    );
  }
  console.log("highest winning ascension by class:", JSON.stringify(highestWinningAscension));
  console.log("\n================ 每日 ================");
  for (const r of dailyRuns) console.log(`${r.key}  ${r.classId.padEnd(6)} ${String(r.inscriptionId).padEnd(9)} ${r.won ? "WIN " : "LOSE"}  turns=${r.turns}  seed=${r.seed}`);
  console.log(`real today ${todayRow.key}: ${todayRow.won ? "WIN" : "LOSE"} (turns=${todayRow.turns})`);
  console.log(`daily total: ${daily.totals.wins}/${daily.totals.attempts}`);
  console.log("\n================ 全新档案（骑士 / 进阶0 / 未解锁第三组） ================");
  for (const i of FRESH_INSCRIPTIONS) console.log(`${i.padEnd(8)} ${byInscription[i].wins}/${byInscription[i].attempts}`);
  console.log(`seed 9 + bulwark: ${seed9 ? (seed9.bulwark ? "WIN" : "LOSE") : "n/a"} (old assertion: WIN)`);
  console.log(`\nJSON -> ${outPath}`);
  console.log(`elapsed ${((Date.now() - started) / 1000).toFixed(1)}s`);
} finally {
  await server.close();
}
