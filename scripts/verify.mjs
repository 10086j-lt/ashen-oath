// 统一开发验证入口。
// 用法：
//   node scripts/verify.mjs          # doctor + tsc + 单测 + build
//   node scripts/verify.mjs --ui     # 以上 + 真实浏览器 UI 回归（预览不可达时自动启动 4173 并在结束时关闭）
//   npm run verify / npm run verify:full
// 完整 E2E / map-run / 打包冒烟仍按 docs/维护与发布.md 单独运行（耗时较长）。
import { spawn, spawnSync } from "node:child_process";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const isWin = process.platform === "win32";
const npmCmd = isWin ? "npm.cmd" : "npm";
const wantUi = process.argv.includes("--ui");
let previewChild = null;
let failedStep = null;

function run(label, command, args, options = {}) {
  console.log(`\n[verify] ${label} — ${command} ${args.join(" ")}`);
  const started = Date.now();
  const result = spawnSync(command, args, {
    cwd: root,
    stdio: "inherit",
    env: process.env,
    ...options,
  });
  const seconds = ((Date.now() - started) / 1000).toFixed(1);
  if (result.error) {
    console.error(`[verify] ${label} 启动失败:`, result.error.message);
    failedStep = label;
    return false;
  }
  const code = result.status ?? 1;
  if (code !== 0) {
    console.error(`[verify] ${label} 失败（exit ${code}, ${seconds}s）`);
    failedStep = label;
    return false;
  }
  console.log(`[verify] ${label} 通过（${seconds}s）`);
  return true;
}

function getStatus(target) {
  return new Promise((resolve) => {
    const req = http.get(target, (res) => {
      res.resume();
      resolve(res.statusCode ?? 0);
    });
    req.setTimeout(1500, () => req.destroy());
    req.on("error", () => resolve(0));
  });
}

async function ensurePreview() {
  const base = "http://127.0.0.1:4173/";
  if ((await getStatus(base)) === 200) return "existing";
  console.log("[verify] 预览 4173 不可达，启动临时 vite preview…");
  previewChild = spawn(npmCmd, ["run", "preview"], {
    cwd: root,
    shell: isWin,
    stdio: "ignore",
    env: process.env,
  });
  for (let i = 0; i < 50; i++) {
    await new Promise((resolve) => setTimeout(resolve, 500));
    if ((await getStatus(base)) === 200) return "spawned";
  }
  throw new Error("预览启动超时：http://127.0.0.1:4173/");
}

const startedAt = Date.now();
// 1) 静态检查
let ok = run("doctor", process.execPath, ["scripts/doctor.mjs"]);
if (ok) ok = run("typecheck", process.execPath, ["node_modules/typescript/bin/tsc", "--noEmit"]);
if (ok) ok = run("unit tests", npmCmd, ["test"], { shell: isWin });
if (ok) ok = run("production build", npmCmd, ["run", "build"], { shell: isWin });

// 2) 可选 UI 回归（真实浏览器）
if (ok && wantUi) {
  try {
    const mode = await ensurePreview();
    console.log(`[verify] 预览: ${mode}`);
    ok = run("ui-polish-check", process.execPath, ["scripts/ui-polish-check.mjs"], { env: { ...process.env } });
  } catch (error) {
    console.error(`[verify] UI 回归准备失败: ${String(error.message ?? error)}`);
    failedStep = "ui-polish-check(prepare)";
    ok = false;
  }
}
if (previewChild && !previewChild.killed) {
  try {
    if (isWin) spawnSync("taskkill", ["/PID", String(previewChild.pid), "/T", "/F"], { stdio: "ignore" });
    else previewChild.kill("SIGTERM");
    console.log("[verify] 已关闭临时启动的预览服务");
  } catch {
    // 忽略清理失败
  }
}

const seconds = ((Date.now() - startedAt) / 1000).toFixed(1);
if (ok) {
  console.log(`\n[verify] ${wantUi ? "verify:full" : "verify"} 全部通过（${seconds}s）`);
  process.exit(0);
}
console.error(`\n[verify] 失败步骤: ${failedStep}（总 ${seconds}s）`);
process.exit(1);
