
import { chromium } from "playwright-core";
const out = process.argv[2];
const walk = process.argv[3] === "walk";
const yaw = process.argv[4] ? Number(process.argv[4]) : null;
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--use-gl=angle", "--ignore-gpu-blocklist", "--enable-webgl"] });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const errors = [];
page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });
page.on("pageerror", (e) => errors.push("page: " + e.message));
page.on("requestfailed", (r) => errors.push("req: " + r.url()));
page.on("response", (r) => { if (r.status() >= 400) errors.push("http " + r.status() + " " + r.url()); });
await page.goto("http://127.0.0.1:4178/rumah-wayang/", { waitUntil: "networkidle" });
await page.waitForTimeout(1000);
await page.click("#start");
await page.waitForTimeout(800);
if (yaw !== null) await page.evaluate((y) => { const g = window.__rw.game; g.yaw = y; g.camYaw = y; }, yaw);
if (walk) { await page.keyboard.down("w"); await page.waitForTimeout(700); }
await page.waitForTimeout(300);
const info = await page.evaluate(() => {
  const g = window.__rw.game;
  const lp = g.lantern.position;
  return { lantern: [lp.x, lp.y, lp.z].map(v => +v.toFixed(3)), legL: +g.legL.rotation.x.toFixed(3), legR: +g.legR.rotation.x.toFixed(3), armR: +g.armRShoulder.rotation.x.toFixed(3), walking: +g.walking.toFixed(2), moving: g.moving, px: g.px, pz: g.pz };
});
await page.screenshot({ path: out });
if (walk) await page.keyboard.up("w");
console.log(JSON.stringify({ errors, ...info }));
await browser.close();
