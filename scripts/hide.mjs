
import { chromium } from "playwright-core";
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--use-gl=angle", "--ignore-gpu-blocklist", "--enable-webgl"] });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
await page.goto("http://127.0.0.1:4178/rumah-wayang/", { waitUntil: "networkidle" });
await page.waitForTimeout(800);
await page.click("#start");
await page.waitForTimeout(1000);
const mode = process.argv[3];
await page.evaluate((mode) => {
  const g = window.__rw.game;
  if (mode === "noplayer") g.player.visible = false;
  if (mode === "pause") { g.state = "pause"; }
  const list = [];
  g.scene.traverse((o) => { if (o.isMesh) list.push(o); });
  if (mode.startsWith("hide:")) { const i = +mode.slice(5); list[i].visible = false; }
  window.__list = list.map((o, i) => i + ":" + o.geometry.type + ":" + (o.material.color?.getHexString()));
}, mode);
await page.waitForTimeout(200);
await page.screenshot({ path: process.argv[2] });
const l = await page.evaluate(() => window.__list);
if (mode === "list") console.log(l.join("\n"));
await browser.close();
