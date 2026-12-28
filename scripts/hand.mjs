
import { chromium } from "playwright-core";
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--use-gl=angle", "--ignore-gpu-blocklist", "--enable-webgl"] });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
await page.goto("http://127.0.0.1:4178/rumah-wayang/", { waitUntil: "networkidle" });
await page.waitForTimeout(800);
await page.click("#start");
await page.waitForTimeout(1200);
const yaw = Number(process.argv[3] || "3.14159");
await page.evaluate((y) => { const g = window.__rw.game; g.yaw = y; g.camYaw = y; g.camera.position.set(g.px - Math.sin(y)*6.2, 3.15, g.pz - Math.cos(y)*6.2); }, yaw);
await page.waitForTimeout(300);
const r = await page.evaluate(() => {
  const g = window.__rw.game;
  const pr = (o, lx, ly, lz) => { const p = o.localToWorld(new o.position.constructor(lx, ly, lz)); const s = p.clone().project(g.camera); return [Math.round((s.x+1)/2*780), Math.round((1-s.y)/2*1688)]; };
  const h = g.lanternHand;
  return { hand: pr(h, 0, 0, 0), handBottom: pr(h, 0, -0.06, 0), handleTop: pr(g.lantern, 0, 0, 0), lanternChildren: g.lantern.children.map(c => pr(c, 0, 0, 0)) };
});
await page.screenshot({ path: process.argv[2] });
console.log(JSON.stringify(r));
await browser.close();
