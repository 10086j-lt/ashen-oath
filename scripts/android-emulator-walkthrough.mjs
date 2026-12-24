// S30 Android 模拟器走查：通过 adb forward 的 WebView DevTools page WebSocket 驱动真实 APK。
// 前置：emulator-5554 已启动、S33 APK 已安装并启动、adb forward tcp:9222 localabstract:webview_devtools_remote_<pid> 已设置。
// 用法：node scripts/android-emulator-walkthrough.mjs
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";

const serial = process.env.ANDROID_SERIAL || "emulator-5554";
const devtoolsPort = Number(process.env.ANDROID_DEVTOOLS_PORT || 9222);
const adb = path.join(process.env.LOCALAPPDATA || "", "AshenOathTools", "android-sdk", "platform-tools", "adb.exe");
const outDir = path.resolve("artifacts", "android-s30-emulator");
mkdirSync(outDir, { recursive: true });
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const report = { serial, startedAt: new Date().toISOString(), steps: [], consoleErrors: [], pageErrors: [] };

function adbRun(args, opts = {}) {
  return execFileSync(adb, ["-s", serial, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], ...opts }).trim();
}
function shot(name) {
  adbRun(["shell", "screencap", "-p", `/sdcard/${name}.png`]);
  adbRun(["pull", `/sdcard/${name}.png`, path.join(outDir, `${name}.png`)]);
  return `${name}.png`;
}
function log(step, extra = {}) {
  const entry = { step, at: new Date().toISOString(), ...extra };
  report.steps.push(entry);
  console.log(JSON.stringify(entry));
}

const targets = await (await fetch(`http://127.0.0.1:${devtoolsPort}/json`)).json();
const target = targets.find((t) => t.type === "page" && String(t.url).startsWith("https://localhost"));
if (!target) throw new Error("WebView page target not found on devtools port " + devtoolsPort);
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
    return;
  }
  if (msg.method === "Runtime.exceptionThrown") {
    report.pageErrors.push(msg.params.exceptionDetails?.text || "exception");
  }
  if (msg.method === "Runtime.consoleAPICalled" && msg.params.type === "error") {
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
async function waitFor(selector, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await evalJs(`!!document.querySelector(${JSON.stringify(selector)})`)) return true;
    await sleep(300);
  }
  throw new Error("timeout waiting for " + selector);
}
async function click(selector, waitMs = 350) {
  const ok = await evalJs(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return false; el.click(); return true; })()`);
  if (!ok) throw new Error("click: missing " + selector);
  await sleep(waitMs);
}
async function stage() {
  return evalJs(`(() => ({ phase: document.querySelector('[data-testid="battle-screen"]') ? "battle" : document.querySelector('[data-testid="reward-screen"]') ? "reward" : document.querySelector('[data-testid="map-screen"]') ? "map" : document.querySelector('[data-testid="result-screen"]') ? "result" : document.querySelector('[data-testid="title-screen"]') ? "title" : "other", testids: Array.from(document.querySelectorAll('[data-testid]')).slice(0, 20).map((e) => e.getAttribute('data-testid')) }))()`);
}

await send("Runtime.enable");
await send("Log.enable");
try {
  await waitFor('[data-testid="title-screen"]');
  report.viewport = await evalJs(`({ innerWidth: window.innerWidth, innerHeight: window.innerHeight, dpr: window.devicePixelRatio, ua: navigator.userAgent, lang: document.documentElement.lang, title: document.title })`);
  await shot("s30-01-title");
  log("title", { ok: true, title: await evalJs("document.title") });

  await click('[data-testid="start-run"]', 800);
  await waitFor('[data-testid="map-screen"]');
  await sleep(400);
  report.runStart = await evalJs(`(() => { try { const s = JSON.parse(localStorage.getItem('ashen-oath-save-v11') || '{}'); return s.run ? { seed: s.run.seed, classId: s.run.classId, ascension: s.run.ascension, act: s.run.act, phase: s.run.phase } : null; } catch { return null; } })()`);
  await shot("s30-02-map");
  log("map", { ok: true, runStart: report.runStart });

  // 选一个可走战斗节点（优先下一层仍有战斗的；与 e2e 的 enterFirstMapNode 思路一致）
  const chosen = await evalJs(`(() => {
    const els = Array.from(document.querySelectorAll('[data-testid^="map-node-"][data-selectable="true"]'));
    const battles = els.filter((el) => el.getAttribute('data-node-type') === 'battle');
    let run = null;
    try { run = JSON.parse(localStorage.getItem('ashen-oath-save-v11') || '{}').run || null; } catch {}
    if (run && run.map) {
      for (const el of battles) {
        const id = el.getAttribute('data-testid')?.replace('map-node-', '');
        const node = id ? run.map.nodes[id] : null;
        if (node && node.next.some((nextId) => run.map.nodes[nextId]?.type === 'battle')) return el.getAttribute('data-testid');
      }
    }
    const fallback = battles[0] || els[0];
    return fallback ? fallback.getAttribute('data-testid') : null;
  })()`);
  if (!chosen) throw new Error("no selectable map node");
  await click(`[data-testid="${chosen}"]`, 900);
  await waitFor('[data-testid="battle-screen"]');
  await sleep(800);
  report.firstEncounter = await evalJs(`document.querySelector('.encounter-info h1')?.textContent || ''`);
  await shot("s30-03-battle");
  log("battle", { ok: true, chosen, encounter: report.firstEncounter });

  // 简易自动战斗：优先打敌人，否则出第一张可出的牌；无牌可出则结束回合（与 e2e autoPlayBattle 相同）。
  let battleResult = "timeout";
  let steps = 0;
  for (let i = 0; i < 160; i++) {
    steps = i;
    if (await evalJs(`!!document.querySelector('[data-testid="reward-screen"]')`)) { battleResult = "reward"; break; }
    if (await evalJs(`!!document.querySelector('[data-testid="result-screen"]')`)) { battleResult = "result"; break; }
    if (!(await evalJs(`!!document.querySelector('[data-testid="battle-screen"]')`))) { battleResult = "other"; break; }
    const cards = await evalJs(`Array.from(document.querySelectorAll('[data-testid^="hand-card-"]')).map((el) => ({ testid: el.getAttribute('data-testid'), target: el.getAttribute('data-target'), disabled: el.disabled }))`);
    const playable = cards.filter((c) => !c.disabled);
    if (playable.length === 0) {
      await click('[data-testid="end-turn"]', 500);
      continue;
    }
    const card = playable.find((c) => c.target === "enemy") ?? playable[0];
    await click(`[data-testid="${card.testid}"]`, 250);
    if (card.target === "enemy" && await evalJs(`!!document.querySelector('[data-testid^="enemy-"]')`)) {
      await evalJs(`(() => { const el = document.querySelector('[data-testid^="enemy-"]'); if (el) el.click(); return !!el; })()`);
      await sleep(300);
    }
  }
  report.battle = { result: battleResult, loopSteps: steps };
  log("battle-auto", { ok: battleResult !== "timeout" && battleResult !== "other", result: battleResult, loopSteps: steps });
  await shot("s30-04-after-battle");

  if (battleResult === "reward") {
    await click('[data-testid="reward-card-0"]', 600).catch(async () => {
      await click('[data-testid="skip-reward"]', 600);
    });
    await waitFor('[data-testid="map-screen"]');
    await sleep(500);
    report.backToMap = true;
    await shot("s30-05-map-after-reward");
  } else {
    report.backToMap = false;
  }
  log("post-battle", { ok: report.backToMap, backToMap: report.backToMap });

  // 后台/恢复：Home → 1.5s → 从 Recents 重新启动 Activity；应恢复在地图，存档 v11 仍在。
  try {
    adbRun(["shell", "input", "keyevent", "KEYCODE_HOME"]);
    await sleep(1500);
    adbRun(["shell", "am", "start", "-n", "com.ashenoath.game/.MainActivity"]);
    await sleep(2500);
    report.afterResume = await stage();
    report.saveAfterResume = await evalJs(`(() => { try { const s = JSON.parse(localStorage.getItem('ashen-oath-save-v11') || '{}'); return s.run ? { seed: s.run.seed, phase: s.run.phase, act: s.run.act, currentNodeId: s.run.currentNodeId } : null; } catch { return null; } })()`);
    await shot("s30-06-resumed");
    log("background-resume", { ok: report.afterResume.phase === "map" && !!report.saveAfterResume, phase: report.afterResume.phase, save: report.saveAfterResume });
  } catch (err) {
    report.resumeError = String(err);
    log("background-resume", { ok: false, error: String(err) });
  }

  // 标题页/统计入口可见性：仅回退到标题需要重启；这里记录当前阶段与历史 key（若已结束）
  report.finalStage = await stage();
  report.finalRunPhase = await evalJs(`document.querySelector('[data-testid="result-screen"]') ? "result" : "in-run"`);
  report.localStorageKeys = await evalJs(`Object.keys(localStorage).sort()`);
  report.ok = battleResult === "reward" && report.backToMap === true && report.afterResume?.phase === "map";
} catch (err) {
  report.error = String(err?.stack || err);
  console.error("WALKTHROUGH_FAILED", report.error);
  try { await shot("s30-error"); } catch {}
} finally {
  report.finishedAt = new Date().toISOString();
  writeFileSync(path.join(outDir, "walkthrough-report.json"), JSON.stringify(report, null, 2));
  ws.close();
  if (!report.ok) process.exitCode = 1;
}
