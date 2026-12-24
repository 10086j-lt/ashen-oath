// 生成当前版本的发布清单（release manifest）：产物大小/SHA-256、构建入口、测试与平台冒烟摘要、git 信息。
// 用法：npm run release:manifest   （输出 artifacts/release-manifest.json；不修改任何产物）
// 说明：本脚本只读当前版本（package.json artifactName 的 S 号）；S29 起用于发布/归档核对。
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => readFileSync(path.join(root, rel), "utf8");
/** 日志可能由 Windows PowerShell 5 重定向为 UTF-16LE（带 BOM）；按 BOM/空字节自动解码。 */
const readText = (rel) => {
  const buf = readFileSync(path.join(root, rel));
  if (buf.length >= 2 && buf[0] === 0xff && buf[1] === 0xfe) return buf.subarray(2).toString("utf16le");
  if (buf.length >= 2 && buf[0] === 0xfe && buf[1] === 0xff) {
    const swapped = Buffer.from(buf.subarray(2));
    swapped.swap16();
    return swapped.toString("utf16le");
  }
  return buf.toString("utf8").replace(/^\ufeff/, "");
};
const exists = (rel) => existsSync(path.join(root, rel));
const sha256 = (rel) => createHash("sha256").update(readFileSync(path.join(root, rel))).digest("hex");
const size = (rel) => statSync(path.join(root, rel)).size;
const stripAnsi = (text) => text.replace(/\u001b\[[0-9;]*m/g, "");
const git = (args) => {
  try {
    return execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return null;
  }
};
const optional = (fn, fallback = null) => {
  try {
    return fn();
  } catch {
    return fallback;
  }
};

const pkg = JSON.parse(read("package.json"));
const sLabel = /Ashen-Oath-(S\d+)-/.exec(pkg.build?.win?.artifactName ?? "")?.[1] ?? null;
const sNumber = sLabel ? Number(sLabel.slice(1)) : null;
if (!sLabel || !sNumber) {
  console.error("无法从 package.json 的 build.win.artifactName 读取当前 S 号");
  process.exit(1);
}
const swVersion = optional(() => /const VERSION\s*=\s*"(v\d+)"/.exec(read("public/sw.js"))?.[1], null);

const artifactRows = [
  { id: "windows-portable-zip", label: "Windows 便携试玩 ZIP", path: `artifacts/ashen-oath-s${sNumber}-playtest-windows-portable.zip` },
  { id: "electron-portable-exe", label: "Electron Windows x64 便携版", path: `release/Ashen-Oath-${sLabel}-${pkg.version}-win-x64-portable.exe` },
  { id: "android-debug-apk", label: "Android debug APK", path: `release/Ashen-Oath-${sLabel}-android-debug.apk` },
];
const deliverables = artifactRows.map((row) => ({
  ...row,
  exists: exists(row.path),
  size: exists(row.path) ? size(row.path) : null,
  sha256: exists(row.path) ? sha256(row.path) : null,
}));

const distAssets = exists("dist/assets")
  ? readdirSync(path.join(root, "dist/assets"))
      .filter((name) => /^index-.*\.(js|css)$/.test(name))
      .map((name) => ({ file: `dist/assets/${name}`, size: size(`dist/assets/${name}`), sha256: sha256(`dist/assets/${name}`) }))
  : [];

const ui = optional(() => {
  const data = JSON.parse(read("artifacts/ui-polish-check.json"));
  return { ok: Boolean(data.ok), totalChecks: data.totalChecks ?? null, failed: data.failed ?? [], errors: data.errors ?? [] };
}, null);

const unitTests = optional(() => {
  const text = stripAnsi(readText(`artifacts/logs/tests-s${sNumber}.log`));
  const files = /Test Files\s+(\d+) passed \((\d+)\)/.exec(text);
  const tests = /Tests\s+(\d+) passed \((\d+)\)/.exec(text);
  return files && tests ? { filesPassed: Number(files[1]), filesTotal: Number(files[2]), testsPassed: Number(tests[1]), testsTotal: Number(tests[2]) } : null;
}, null);

const doctor = optional(() => {
  const text = stripAnsi(readText(`artifacts/logs/doctor-s${sNumber}.log`));
  const m = /doctor 汇总:\s*(\d+) failed · (\d+) warnings · (\d+) info/.exec(text);
  return m ? { failed: Number(m[1]), warnings: Number(m[2]), info: Number(m[3]) } : null;
}, null);

const pwa = optional(() => {
  const raw = readText(`artifacts/logs/pwa-s${sNumber}.log`);
  const start = raw.indexOf("{");
  if (start < 0) return null;
  const data = JSON.parse(raw.slice(start));
  return { ok: Boolean(data.ok), swVersion: data.swVersion ?? null, checks: data.checks ?? null };
}, null);

const readSmoke = (file) => optional(() => {
  const data = JSON.parse(read(file));
  const checks = data.checks ?? {};
  const values = Object.values(checks);
  return { ok: Boolean(data.ok), passed: values.filter((c) => c && c.ok).length, total: values.length };
}, null);
const electron = {
  unpacked: readSmoke(`artifacts/electron-s${sNumber}/smoke-unpacked.json`),
  portable: readSmoke(`artifacts/electron-s${sNumber}/smoke-portable.json`),
};

const android = optional(() => {
  const appJson = read("android/app/build/outputs/apk/debug/output-metadata.json");
  const meta = JSON.parse(appJson);
  const element = meta.elements?.[0];
  return {
    supported: element?.versionCode != null,
    versionCode: element?.versionCode ?? null,
    versionName: element?.versionName ?? null,
  };
}, null);
const androidSigningV2 = optional(() => /Verified using v2 scheme[\s\S]*?:\s*true/.test(readText(`artifacts/android-s${sNumber}/apksigner-verify.log`)), null);

const dirty = git(["status", "--porcelain"]);
const manifest = {
  schemaVersion: 1,
  generatedAt: new Date().toISOString(),
  project: { name: pkg.name, productName: pkg.build?.productName ?? "Ashen Oath", version: pkg.version, release: sLabel, swVersion },
  git: {
    commit: git(["rev-parse", "--short", "HEAD"]),
    tag: git(["describe", "--tags", "--exact-match", "HEAD"]),
    branch: git(["rev-parse", "--abbrev-ref", "HEAD"]),
    dirtyWorkingTree: dirty === null ? null : dirty.length > 0,
  },
  build: { assets: distAssets },
  deliverables,
  evidence: {
    doctor,
    unitTests,
    ui,
    pwa,
    electronSmoke: electron,
    android: { ...(android ?? { versionCode: null, versionName: null }), signedWithV2: androidSigningV2 },
  },
  notes: [
    "本清单由 scripts/release-manifest.mjs 生成；发布后可在 commit/tag 后重跑以写入最终 commit/tag。",
    "evidence 为可选佐证（对应版本日志/JSON 存在时读取）；主产物缺失会使脚本以非零退出。",
    "历史版本 ZIP 在 artifacts/archive/releases/，历史原生包在 release/archive/；不在本清单内。",
  ],
};

const missing = deliverables.filter((d) => !d.exists);
const outRel = "artifacts/release-manifest.json";
mkdirSync(path.join(root, "artifacts"), { recursive: true });
writeFileSync(path.join(root, outRel), `${JSON.stringify(manifest, null, 2)}\n`, "utf8");

console.log(`发布清单: ${outRel}`);
console.log(`版本: ${sLabel} / ${pkg.version} / SW ${swVersion} / git ${manifest.git.commit ?? "n/a"}${manifest.git.tag ? ` (${manifest.git.tag})` : ""}${manifest.git.dirtyWorkingTree ? " [dirty]" : ""}`);
for (const d of deliverables) console.log(`  ${d.exists ? "OK " : "MISSING"} ${d.label}: ${d.path}${d.exists ? ` (${d.size} B, ${d.sha256})` : ""}`);
if (ui) console.log(`  UI: ok=${ui.ok} checks=${ui.totalChecks} failed=${ui.failed.length} errors=${ui.errors.length}`);
if (unitTests) console.log(`  单测: ${unitTests.filesPassed}/${unitTests.filesTotal} files, ${unitTests.testsPassed}/${unitTests.testsTotal} tests`);
if (doctor) console.log(`  doctor: ${doctor.failed} failed / ${doctor.warnings} warnings`);
if (missing.length > 0) {
  console.error(`缺少 ${missing.length} 个当前交付物；请先按 docs/维护与发布.md 构建/打包。`);
  process.exit(1);
}
