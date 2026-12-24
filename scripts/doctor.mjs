// 项目自检 doctor：静态检查关键文件、版本一致性、主题层顺序、i18n 键配对、文档链接与测试夹具。
// 用法：node scripts/doctor.mjs（或 npm run doctor）；不改任何文件。
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const failures = [];
const warnings = [];
const infos = [];
const ok = (name, detail = "") => console.log(`[PASS] ${name}${detail ? " — " + detail : ""}`);
const fail = (name, detail = "") => {
  failures.push(`${name}${detail ? " — " + detail : ""}`);
  console.log(`[FAIL] ${name}${detail ? " — " + detail : ""}`);
};
const warn = (name, detail = "") => {
  warnings.push(`${name}${detail ? " — " + detail : ""}`);
  console.log(`[WARN] ${name}${detail ? " — " + detail : ""}`);
};
const info = (name, detail = "") => {
  infos.push(`${name}${detail ? " — " + detail : ""}`);
  console.log(`[INFO] ${name}${detail ? " — " + detail : ""}`);
};
const read = (rel) => readFileSync(path.join(root, rel), "utf8");
const exists = (rel) => existsSync(path.join(root, rel));

// 1. 关键文件
const required = [
  "package.json",
  "index.html",
  "vite.config.ts",
  "tsconfig.json",
  "START_HERE.md",
  "CHANGELOG.md",
  "src/main.tsx",
  "src/App.tsx",
  "src/engine/engine.ts",
  "src/engine/map.ts",
  "src/i18n/ui.ts",
  "src/styles.css",
  "src/theme-inscryption.css",
  "src/theme-polish.css",
  "scripts/e2e.mjs",
  "scripts/e2e-map-run.mjs",
  "scripts/self-check.mjs",
  "scripts/ui-polish-check.mjs",
  "scripts/doctor.mjs",
  "scripts/verify.mjs",
  "scripts/clean-artifacts.mjs",
  "scripts/release-manifest.mjs",
  ".github/workflows/ci.yml",
  ".github/ISSUE_TEMPLATE/bug_report.yml",
  ".github/ISSUE_TEMPLATE/playtest.yml",
  ".github/pull_request_template.md",
  "README.md",
  "docs/README.md",
  "docs/项目未来规划.md",
  "docs/平衡复核-A19-A20-48种子.md",
  "docs/开发指南.md",
  "docs/维护与发布.md",
  "docs/项目结构.md",
  "CONTRIBUTING.md",
  "artifacts/README.md",
  "release/README.md",
  "artifacts/fixtures/boss-save.json",
  "artifacts/fixtures/floater-save.json",
  "artifacts/fixtures/keyboard-save.json",
  "artifacts/fixtures/shop-save.json",
  "artifacts/fixtures/treasure-save.json",
];
const missingRequired = required.filter((rel) => !exists(rel));
if (missingRequired.length === 0) ok("关键源码/脚本/文档/夹具文件齐全", `${required.length} 项`);
else fail("关键文件缺失", missingRequired.join(", "));

// 2. 版本一致性（S 号分布在 package / SW / 标题脚注 / Electron 冒烟 / README）
const pkg = JSON.parse(read("package.json"));
const sMatch = /Ashen-Oath-(S\d+)-/.exec(pkg.build?.win?.artifactName ?? "");
const sNumber = sMatch ? Number(sMatch[1].slice(1)) : null;
const sLabel = sMatch?.[1] ?? null;
if (!sLabel) fail("无法从 package.json electron-builder.build.artifactName 读取当前 S 号");
else {
  const checks = [];
  const add = (name, pass, detail) => {
    checks.push({ name, pass, detail });
    if (pass) ok(name, detail);
    else fail(name, detail);
  };
  add("package.json 描述含当前版本", String(pkg.description ?? "").includes(sLabel), sLabel);
  for (const platform of ["win", "mac", "linux"]) {
    const target = pkg.build?.[platform]?.artifactName ?? "";
    add(`package.json ${platform} artifactName 版本`, target.includes(`Ashen-Oath-${sLabel}-`), target);
  }

  if (exists("public/sw.js")) {
    const swVersion = /const VERSION\s*=\s*"(v\d+)"/.exec(read("public/sw.js"))?.[1] ?? null;
    const expected = sNumber !== null ? `v${sNumber - 2}` : null;
    add("PWA SW 版本与 S 号匹配（Sxx → v(xx-2)）", swVersion === expected, `${swVersion} vs ${expected}`);
  }
  if (exists("src/i18n/ui.ts")) {
    const ui = read("src/i18n/ui.ts");
    const noteMatches = [...ui.matchAll(/"title\.noteProto":\s*"([^"]+)"/g)].map((m) => m[1]);
    add("i18n title.noteProto 中/英均含当前版本", noteMatches.length >= 2 && noteMatches.every((text) => text.includes(sLabel)), noteMatches.join(" | "));
  }
  if (exists("scripts/electron-smoke-test.mjs")) {
    const smoke = read("scripts/electron-smoke-test.mjs");
    add("electron-smoke-test 输出目录匹配版本", smoke.includes(`"electron-s${sNumber}"`), `artifacts/electron-s${sNumber}/`);
    add("electron-smoke-test 注释示例匹配版本", smoke.includes(`Ashen-Oath-${sLabel}-`), sLabel);
  }
  if (exists("README.md")) {
    const readme = read("README.md");
    add("README 当前阶段提及 S 号", readme.includes(`S${sNumber}`), `S${sNumber}`);
    add("README 试玩包链接指向当前版本", readme.includes(`ashen-oath-s${sNumber}-playtest-windows-portable.zip`), `s${sNumber}`);
  }
}

// 3. 主题加载顺序（覆盖层必须最后加载）
if (exists("src/main.tsx")) {
  const entry = read("src/main.tsx");
  const pos = (file) => entry.indexOf(`import "./${file}";`);
  const order = ["styles.css", "theme-inscryption.css", "theme-polish.css"].map(pos);
  if (order.every((x) => x >= 0) && order[0] < order[1] && order[1] < order[2]) {
    ok("主题加载顺序", "styles.css → theme-inscryption.css → theme-polish.css");
  } else {
    fail("主题加载顺序异常", `import 位置=${order.join(",")}`);
  }
}

// 4. i18n 界面文案键配对
if (exists("src/i18n/ui.ts")) {
  const ui = read("src/i18n/ui.ts");
  const zhStart = ui.indexOf("const zh = {");
  const enStart = ui.indexOf("const en: Record<MessageKey, string> = {");
  const messagesAt = ui.indexOf("export const MESSAGES");
  if (zhStart >= 0 && enStart > zhStart && messagesAt > enStart) {
    const keysOf = (block) => new Set([...block.matchAll(/^\s*"([^"]+)":/gm)].map((m) => m[1]));
    const zhKeys = keysOf(ui.slice(zhStart, enStart));
    const enKeys = keysOf(ui.slice(enStart, messagesAt));
    const missingEn = [...zhKeys].filter((k) => !enKeys.has(k));
    const missingZh = [...enKeys].filter((k) => !zhKeys.has(k));
    if (missingEn.length === 0 && missingZh.length === 0 && zhKeys.size > 100) ok("i18n 界面文案键中英配对", `${zhKeys.size} keys`);
    else fail("i18n 键缺失", `zh 缺 ${missingZh.slice(0, 5).join(",") || "-"}; en 缺 ${missingEn.slice(0, 5).join(",") || "-"}`);
  } else {
    fail("i18n ui.ts 结构无法解析（zh/en 分界）");
  }
}

// 5. 必需测试夹具可解析
for (const rel of ["boss-save.json", "floater-save.json", "keyboard-save.json", "shop-save.json", "treasure-save.json"]) {
  try {
    const json = JSON.parse(read(`artifacts/fixtures/${rel}`));
    if (json.run && json.version) ok(`夹具 ${rel}`, `version=${json.version} phase=${json.run.phase}`);
    else fail(`夹具 ${rel} 缺少 run/version`);
  } catch (e) {
    fail(`夹具 ${rel} 解析失败`, String(e.message));
  }
}

// 6. 文档本地链接有效性（README、CONTRIBUTING、docs/*.md；跳过 http/#/代码块）
const markdownFiles = ["START_HERE.md", "README.md", "CONTRIBUTING.md", "CHANGELOG.md", "artifacts/README.md", "release/README.md"].filter(exists);
/** 递归收集 docs/ 下全部 Markdown（含 docs/progress/ 历史进度）。 */
function collectDocs(dirRel) {
  for (const entry of readdirSync(path.join(root, dirRel), { withFileTypes: true })) {
    const rel = `${dirRel}/${entry.name}`;
    if (entry.isDirectory()) collectDocs(rel);
    else if (entry.isFile() && entry.name.endsWith(".md")) markdownFiles.push(rel);
  }
}
if (existsSync(path.join(root, "docs"))) collectDocs("docs");
const broken = [];
let linkCount = 0;
let skippedGeneratedLinks = 0;
// 干净 checkout（CI）里没有入库的试玩包/安装包/截图/日志：这些链接指向本地产物，CI 记为跳过；
// 本地（非 CI）仍严格校验全部链接；文档/代码等非生成物在 CI 里缺失仍算失败。
const ciMode = process.env.CI === "true" || process.env.GITHUB_ACTIONS === "true";
const generatedRel = (rel) => rel === "dist" || rel.startsWith("dist/") || rel === "artifacts" ||
  (rel.startsWith("artifacts/") && !rel.startsWith("artifacts/fixtures/")) ||
  (rel.startsWith("release/") && rel !== "release/README.md");
for (const file of markdownFiles) {
  let text = read(file);
  text = text.replace(/```[\s\S]*?```/g, "");
  const linkPattern = /!?\[[^\]]*\]\(\s*(?:<([^>]+)>|([^)\s]+))(?:\s+["'][^"']*["'])?\s*\)/g;
  for (const match of text.matchAll(linkPattern)) {
    let target = (match[1] ?? match[2] ?? "").trim();
    if (!target || /^(?:https?:|mailto:|data:|#|\/\/)/i.test(target)) continue;
    target = target.split("#")[0];
    if (!target) continue;
    target = target.replace(/^<|>$/g, "");
    try {
      target = decodeURIComponent(target);
    } catch {
      // 保留原样
    }
    const resolved = path.resolve(path.dirname(path.join(root, file)), target);
    linkCount++;
    if (!existsSync(resolved)) {
      const rel = path.relative(root, resolved).replace(/\\/g, "/");
      if (ciMode && generatedRel(rel)) {
        skippedGeneratedLinks++;
        continue;
      }
      broken.push(`${file} → ${target}`);
    }
  }
}
if (broken.length === 0) {
  ok(
    "Markdown 本地链接",
    `${markdownFiles.length} 个文档 / ${linkCount} 条本地链接` +
      (skippedGeneratedLinks > 0 ? `（CI 跳过 ${skippedGeneratedLinks} 条未入库的生成物/本地产物链接）` : ""),
  );
}
else fail("Markdown 链接失效", broken.slice(0, 12).join(" | ") + (broken.length > 12 ? ` …共 ${broken.length}` : ""));

// 7. .gitignore 是否覆盖生成物并保留 fixtures
if (exists(".gitignore")) {
  const gi = read(".gitignore");
  const wanted = ["node_modules/", "dist/", "release/*", "!release/README.md", "artifacts/*", "!artifacts/README.md", "!artifacts/fixtures/"];
  const missing = wanted.filter((p) => !gi.includes(p));
  if (missing.length === 0) ok(".gitignore 清理策略", "忽略构建/产物，保留 README 与 fixtures");
  else warn(".gitignore 缺少生成物规则", missing.join(", "));
} else warn(".gitignore 不存在");

// 8. package scripts 是否包含统一入口
if (pkg.scripts) {
  const wanted = ["doctor", "verify", "verify:full", "check:ui", "clean:artifacts", "release:manifest"];
  const missing = wanted.filter((name) => !pkg.scripts[name]);
  if (missing.length === 0) ok("npm 开发脚本入口齐全", wanted.join(", "));
  else fail("npm 脚本缺失", missing.join(", "));
}

// 9. 信息：旧解压目录/当前产物状态（不阻断开发中的 verify）
if (existsSync(path.join(root, "artifacts"))) {
  const extracted = readdirSync(path.join(root, "artifacts")).filter((name) => /^ashen-oath-s\d+-playtest-portable$/.test(name));
  const old = extracted.filter((name) => sNumber !== null && Number(/s(\d+)/.exec(name)[1]) < sNumber);
  if (old.length > 0) info("仍有旧版已解压目录", `${old.length} 个；可运行 npm run clean:artifacts -- --apply 清理`);
  else ok("无旧版解压目录堆积", `当前版本解压目录 ${extracted.length} 个`);
}
if (sNumber !== null) {
  const assets = [
    `artifacts/ashen-oath-s${sNumber}-playtest-windows-portable.zip`,
    `release/Ashen-Oath-S${sNumber}-0.1.0-win-x64-portable.exe`,
    `release/Ashen-Oath-S${sNumber}-android-debug.apk`,
  ];
  const absent = assets.filter((rel) => !exists(rel));
  if (absent.length === 0) ok("当前版本发布产物存在", assets.map((x) => path.basename(x)).join(", "));
  else info("当前版本发布产物尚未全部生成", absent.map((x) => path.basename(x)).join(", "));
}
info("Node", process.version);

// 汇总
console.log("");
console.log(`doctor 汇总: ${failures.length} failed · ${warnings.length} warnings · ${infos.length} info`);
if (failures.length > 0) {
  console.log("失败项:");
  for (const item of failures) console.log("  - " + item);
  process.exit(1);
}
