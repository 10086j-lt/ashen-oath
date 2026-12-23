import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

const url = process.argv[2] ?? "http://127.0.0.1:5188/preview/";
const out = process.argv[3] ?? "artifacts/screenshots/assets-preview.png";
const width = Number(process.argv[4] ?? 1280);
const height = Number(process.argv[5] ?? 900);
const fullPage = process.argv[6] === "full";
mkdirSync(dirname(out), { recursive: true });

const browser = await chromium.launch({
  channel: "msedge",
  headless: true,
  args: ["--disable-gpu-sandbox", "--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
const errors = [];
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
page.on("pageerror", (e) => errors.push(String(e)));
page.on("requestfailed", (r) => errors.push(`requestfailed ${r.url()}`));
await page.goto(url, { waitUntil: "networkidle" });
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(600);
await page.screenshot({ path: out, fullPage });
await browser.close();
console.log(JSON.stringify({ out, width, height, errors }, null, 2));
if (errors.length) process.exit(1);
