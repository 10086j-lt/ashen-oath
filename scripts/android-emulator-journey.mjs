// S30 续走查：从当前 Android WebView 阶段继续，优先走战斗/精英/Boss 节点，自动处理奖励、商店、休息、宝箱、
// 事件简单选项与 Boss 奖励，直到结算；随后回标题 → 统计 → 验证 S33 最近对局在 Android 上可见。
// 前置同 android-emulator-walkthrough.mjs（emulator-5554、devtools 9222 已 forward）。
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const serial = process.env.ANDROID_SERIAL || "emulator-5554";
const devtoolsPort = Number(process.env.ANDROID_DEVTOOLS_PORT || 9222);
const adb = path.join(process.env.LOCALAPPDATA || "", "AshenOathTools", "android-sdk", "platform-tools", "adb.exe");
const outDir = path.resolve("artifacts", "android-s30-emulator");
mkdirSync(outDir, { recursive: true });
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const report = { serial, startedAt: new Date().toISOString(), transitions: [], consoleErrors: [], pageErrors: [] };
function adbRun(args) {
  return execFileSync(adb, ["-s", serial, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
}
function shot(name) {
  adbRun(["shell", "screencap", "-p", `/sdcard/${name}.png`]);
  adbRun(["pull", `/sdcard/${name}.png`, path.join(outDir, `${name}.png`)]);
}
const targets = await (await fetch(`http://127.0.0.1:${devtoolsPort}/json`)).json();
const target = targets.find((t) => t.type === "page" && String(t.url).startsWith("https://localhost"));
if (!target) throw new Error("WebView page target not found");
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  ws.addEventListener("open", resolve, { once: true });
  ws.addEventListener("error", reject, { once: true });
});
let nextId = 0;
const pending = new Map();
ws.addEventListener("message", (event) => {
  const msg = JSON.parse(String(event.data));
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) reject(new Error(JSON.stringify(msg.error)));
    else resolve(msg.result);
  } else if (msg.method === "Runtime.exceptionThrown") {
    report.pageErrors.push(msg.params.exceptionDetails?.text || "exception");
  } else if (msg.method === "Runtime.consoleAPICalled" && msg.params.type === "error") {
    report.consoleErrors.push(msg.params.args?.map((a) => a.value ?? a.description ?? "").join(" "));
  }
});
function send(method, params = {}) {
  const id = ++nextId;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
}
async function evalJs(expression) {
  const res = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
  if (res.exceptionDetails) throw new Error("page eval failed: " + JSON.stringify(res.exceptionDetails));
  return res.result?.value;
}
async function waitFor(expr, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await evalJs(expr)) return true;
    await sleep(300);
  }
  return false;
}
async function click(selector, waitMs = 350) {
  const ok = await evalJs(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return false; el.click(); return true; })()`);
  if (ok) await sleep(waitMs);
  return ok;
}
async function clickAny(selectors, waitMs = 350) {
  for (const selector of selectors) {
    if (await evalJs(`!!document.querySelector(${JSON.stringify(selector)})`)) {
      if (await click(selector, waitMs)) return selector;
    }
  }
  return null;
}
async function stage() {
  return evalJs(`(() => {
    const map = [["boss-reward-screen","boss-reward"],["event-screen","event"],["rest-screen","rest"],["treasure-screen","treasure"],["shop-screen","shop"],["ending-screen","ending"],["reward-screen","reward"],["battle-screen","battle"],["map-screen","map"],["result-screen","result"],["title-screen","title"]];
    for (const [id, name] of map) if (document.querySelector('[data-testid="' + id + '"]')) return name;
    return "other";
  })()`);
}
function log(entry) {
  report.transitions.push({ at: new Date().toISOString(), ...entry });
  console.log(JSON.stringify(entry));
}

await send("Runtime.enable");
await send("Log.enable");
const stateCounts = {};
const bump = (key) => { stateCounts[key] = (stateCounts[key] || 0) + 1; };
let ended = false;
try {
  for (let iter = 0; iter < 80 && !ended; iter++) {
    // 解锁提示条如果出现，先关掉，避免遮挡移动端点击区域
    if (await evalJs(`!!document.querySelector('[data-testid="unlock-dismiss"]')`)) {
      await click('[data-testid="unlock-dismiss"]', 300);
    }
    const s = await stage();
    bump(s);
    if (s === "map") {
      const pick = await evalJs(`(() => {
        const els = Array.from(document.querySelectorAll('[data-testid^="map-node-"][data-selectable="true"]'));
        if (!els.length) return null;
        const priority = ["boss", "elite", "battle", "rest", "treasure", "shop", "event"];
        for (const type of priority) {
          const el = els.find((e) => e.getAttribute("data-node-type") === type);
          if (el) return { testid: el.getAttribute("data-testid"), type: el.getAttribute("data-node-type") };
        }
        return { testid: els[0].getAttribute("data-testid"), type: els[0].getAttribute("data-node-type") };
      })()`);
      if (!pick) { log({ step: "map-no-node", stage: s }); shot("s30-journey-stuck"); break; }
      report.run = await evalJs(`(() => { try { const r = JSON.parse(localStorage.getItem('ashen-oath-save-v11') || '{}').run; return r ? { act: r.act, phase: r.phase, hp: r.player?.hp, maxHp: r.player?.maxHp, gold: r.gold, deck: r.deck?.length, currentNodeId: r.currentNodeId } : null; } catch { return null; } })()`);
      log({ step: "map-enter", iter, type: pick.type, testid: pick.testid, run: report.run });
      await click(`[data-testid="${pick.testid}"]`, 800);
      await sleep(500);
      continue;
    }
    if (s === "battle") {
      let result = "timeout";
      let steps = 0;
      for (let i = 0; i < 320; i++) {
        steps = i;
        if (await evalJs(`!!document.querySelector('[data-testid="reward-screen"]')`)) { result = "reward"; break; }
        if (await evalJs(`!!document.querySelector('[data-testid="boss-reward-screen"]')`)) { result = "boss-reward"; break; }
        if (await evalJs(`!!document.querySelector('[data-testid="result-screen"]')`)) { result = "result"; break; }
        if (!(await evalJs(`!!document.querySelector('[data-testid="battle-screen"]')`))) { result = "other"; break; }
        const cards = await evalJs(`Array.from(document.querySelectorAll('[data-testid^="hand-card-"]')).map((el) => ({ testid: el.getAttribute('data-testid'), target: el.getAttribute('data-target'), disabled: el.disabled }))`);
        const playable = cards.filter((c) => !c.disabled);
        if (playable.length === 0) {
          await click('[data-testid="end-turn"]', 350);
          continue;
        }
        const card = playable.find((c) => c.target === "enemy") ?? playable[0];
        await click(`[data-testid="${card.testid}"]`, 140);
        if (card.target === "enemy" && await evalJs(`!!document.querySelector('[data-testid^="enemy-"]')`)) {
          await click('[data-testid^="enemy-"]', 140);
        }
      }
      log({ step: "battle-end", iter, result, loopSteps: steps });
      if (result === "timeout" || result === "other") { shot("s30-journey-stuck"); break; }
      continue;
    }
    if (s === "reward") {
      const picked = await clickAny(['[data-testid="reward-card-0"]', '[data-testid="skip-reward"]'], 600);
      log({ step: "reward-pick", iter, picked });
      if (picked) await waitFor(`!!document.querySelector('[data-testid="map-screen"]')`, 8000);
      continue;
    }
    if (s === "boss-reward") {
      const picked = [];
      // 卡牌 / 遗物 / 铭文各点一次；已选卡牌仍留在 DOM 里（禁用但可能仍命中 :not([disabled])），不能反复点同一类。
      const groups = ['[data-testid^="boss-card-"]', '[data-testid^="boss-relic-"]', '[data-testid^="boss-inscription-"]'];
      for (const g of groups) {
        if ((await stage()) !== "boss-reward") break;
        if (!(await evalJs(`!!document.querySelector(${JSON.stringify(g)})`))) continue;
        const sel = await click(g, 600);
        if (sel) picked.push(g);
      }
      log({ step: "boss-reward-pick", iter, picked, stageAfter: await stage() });
      continue;
    }
    if (s === "rest") {
      let picked = await clickAny(['[data-testid="rest-heal"]'], 700);
      if ((await stage()) === "rest") picked += "," + (await clickAny(['[data-testid="rest-leave"]'], 500));
      log({ step: "rest", iter, picked, stageAfter: await stage() });
      continue;
    }
    if (s === "treasure") {
      const picked = [];
      // 先拿夹层中立牌（按钮 disabled 后不能再点），再点继续/打开诅咒宝箱；不要反复点同一个按钮。
      const takeEnabled = await evalJs(`(() => { const e = document.querySelector('[data-testid="treasure-take-neutral"]'); return !!e && !e.disabled; })()`);
      if (takeEnabled && (await click('[data-testid="treasure-take-neutral"]', 500))) picked.push("take-neutral");
      const b = await clickAny(['[data-testid="treasure-continue"]', '[data-testid="treasure-open-cursed"]'], 600);
      if (b) picked.push(b);
      log({ step: "treasure", iter, picked, stageAfter: await stage() });
      continue;
    }
    if (s === "shop") {
      const picked = await clickAny(['[data-testid="leave-shop"]'], 600);
      log({ step: "shop-leave", iter, picked, stageAfter: await stage() });
      continue;
    }
    if (s === "event") {
      const picked = [];
      for (let k = 0; k < 5; k++) {
        if ((await stage()) !== "event") break;
        let p = null;
        const confirmEnabled = await evalJs(`(() => { const b = document.querySelector('[data-testid="event-card-confirm"]'); return !!b && !b.disabled; })()`);
        if (confirmEnabled && (await click('[data-testid="event-card-confirm"]', 500))) p = "event-card-confirm";
        if (!p) {
          p = await clickAny([
            '[data-testid^="event-remove-card-"]',
            '[data-testid^="event-upgrade-card-"]',
            '[data-testid^="event-relic-"]:not([disabled])',
            '[data-testid^="event-option-"]:not([disabled])',
            '[data-testid="event-relic-cancel"]',
          ], 500);
        }
        if (!p) break;
        picked.push(p);
      }
      log({ step: "event", iter, picked, stageAfter: await stage() });
      if ((await stage()) === "event") { shot("s30-journey-event-stuck"); break; }
      continue;
    }
    if (s === "ending") {
      const picked = [];
      const a = await clickAny(['[data-testid="ending-option-rekindle"]', '[data-testid^="ending-option-"]'], 500);
      if (a) picked.push(a);
      const b = await clickAny(['[data-testid="ending-confirm"]'], 800);
      if (b) picked.push(b);
      log({ step: "ending", iter, picked, stageAfter: await stage() });
      continue;
    }
    if (s === "result") {
      ended = true;
      break;
    }
    log({ step: "unexpected-stage", iter, stage: s });
    shot("s30-journey-stuck");
    break;
  }
  report.stateCounts = stateCounts;
  report.ended = ended;
  report.finalStage = await stage();
  if (ended) {
    await sleep(600);
    report.result = await evalJs(`(() => ({ heading: document.querySelector('[data-testid="result-screen"] h1')?.textContent || '', text: (document.querySelector('[data-testid="result-screen"]')?.innerText || '').slice(0, 500) }))()`);
    report.history = await evalJs(`(() => { try { return JSON.parse(localStorage.getItem('ashen-oath-run-history-v1') || '[]'); } catch { return []; } })()`);
    shot("s30-07-result");
    await click('[data-testid="restart"]', 1000);
    await waitFor(`!!document.querySelector('[data-testid="title-screen"]')`, 10000);
    await click('[data-testid="open-stats"]', 800);
    const statsOpen = await waitFor(`!!document.querySelector('[data-testid="run-history"]')`, 8000);
    report.androidHistory = await evalJs(`(() => { const rows = document.querySelectorAll('[data-testid="history-row"]'); const first = rows[0]; return { visible: !!document.querySelector('[data-testid="run-history"]'), rows: rows.length, firstSeed: first?.getAttribute('data-seed') || null, firstResult: first?.getAttribute('data-result') || null, hasExport: !!document.querySelector('[data-testid="history-export"]'), hasCopySeed: !!document.querySelector('[data-testid="history-copy-seed"]'), text: (document.querySelector('[data-testid="run-history"]')?.innerText || '').slice(0, 300) }; })()`);
    shot("s30-08-stats-history");
    log({ step: "android-history", statsOpen, ...report.androidHistory });
    report.ok = ended && report.history.length >= 1 && report.androidHistory?.visible && report.androidHistory?.rows >= 1;
  } else {
    report.ok = false;
    report.error = "journey did not reach result screen";
  }
} catch (err) {
  report.ok = false;
  report.error = String(err?.stack || err);
  console.error("JOURNEY_FAILED", report.error);
  try { shot("s30-journey-error"); } catch {}
} finally {
  report.finishedAt = new Date().toISOString();
  writeFileSync(path.join(outDir, "journey-report.json"), JSON.stringify(report, null, 2));
  ws.close();
  if (!report.ok) process.exitCode = 1;
}
