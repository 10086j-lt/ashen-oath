// 清理 artifacts/ 里各版本重复的“已解压试玩目录”（zip 才是归档产物），默认只预览。
// 用法：
//   node scripts/clean-artifacts.mjs              # dry-run，只列出将删除的目录和体积
//   node scripts/clean-artifacts.mjs --apply      # 真正删除（保留当前版本的解压目录）
// 绝不触碰：*.zip、fixtures/、release/、audit/ui-polish 截图、报告与日志。
import { existsSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const artifactsDir = path.join(root, "artifacts");
const pkg = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8"));
const current = /Ashen-Oath-(S\d+)-/.exec(pkg.build?.win?.artifactName ?? "")?.[1] ?? null;
if (!current) {
  console.error("无法从 package.json 的 electron-builder.build.win.artifactName 读取当前 S 版本号，已中止。");
  process.exit(1);
}
const apply = process.argv.includes("--apply");
const includeCurrent = process.argv.includes("--include-current");
const candidates = [];
const portableDirPattern = /^ashen-oath-s(\d+)-playtest-portable$/;
const zipCheckPattern = /^\.s\d+-zip-check$/;

function dirSize(dir) {
  let bytes = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) bytes += dirSize(full);
    else if (entry.isFile()) bytes += statSync(full).size;
  }
  return bytes;
}

if (existsSync(artifactsDir)) {
  for (const entry of readdirSync(artifactsDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const match = portableDirPattern.exec(entry.name);
    if (match) {
      const version = `S${match[1]}`;
      // 只清理低版本（数字小于当前版本）；--include-current 时才包含当前版本。
      const currentNumber = Number(current.slice(1));
      const candidateNumber = Number(match[1]);
      if (version === current && !includeCurrent) continue;
      if (candidateNumber > currentNumber) continue; // 不删“未来版本”目录，防止误伤
      candidates.push({ name: entry.name, reason: "已解压试玩目录（zip 已保留）", size: dirSize(path.join(artifactsDir, entry.name)) });
    } else if (zipCheckPattern.test(entry.name)) {
      candidates.push({ name: entry.name, reason: "解压冒烟临时目录", size: dirSize(path.join(artifactsDir, entry.name)) });
    }
  }
}

const totalBytes = candidates.reduce((sum, item) => sum + item.size, 0);
const mb = (n) => `${(n / 1024 / 1024).toFixed(1)} MB`;
console.log(`当前版本: ${current}（解压目录默认保留：${includeCurrent ? "否，--include-current" : "是"}）`);
console.log(`模式: ${apply ? "APPLY（删除）" : "DRY-RUN（仅预览；加 --apply 才删除）"}`);
if (candidates.length === 0) {
  console.log("没有需要清理的旧解压目录。");
  process.exit(0);
}
for (const item of candidates) {
  console.log(`  ${apply ? "-" : "·"} ${item.name}  ${mb(item.size)}  — ${item.reason}`);
}
console.log(`共 ${candidates.length} 项，约 ${mb(totalBytes)}。`);
if (!apply) {
  console.log("确认后运行：npm run clean:artifacts -- --apply");
  process.exit(0);
}
let removed = 0;
for (const item of candidates) {
  const full = path.join(artifactsDir, item.name);
  // 安全边界：目标必须直接位于 artifacts/ 下，且符合已知命名模式/临时目录模式。
  if (path.dirname(path.resolve(full)) !== artifactsDir) throw new Error(`拒绝清理越界路径: ${full}`);
  if (!portableDirPattern.test(item.name) && !zipCheckPattern.test(item.name)) throw new Error(`拒绝清理未知目录: ${full}`);
  rmSync(full, { recursive: true, force: true });
  removed += item.size;
  console.log(` 已删除 ${item.name}`);
}
console.log(`清理完成：删除 ${candidates.length} 个目录，释放约 ${mb(removed)}。`);
