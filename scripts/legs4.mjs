
import { chromium } from "playwright-core";
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--use-gl=angle", "--ignore-gpu-blocklist", "--enable-webgl"] });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
await page.goto("http://127.0.0.1:4178/rumah-wayang/", { waitUntil: "networkidle" });
await page.waitForTimeout(800);
await page.click("#start");
await page.waitForTimeout(600);
await page.keyboard.down("w");
await page.waitForTimeout(650);
const r = await page.evaluate(() => {
  const g = window.__rw.game;
  const out = [];
  for (const [n, leg] of [["L", g.legL], ["R", g.legR]]) {
    const shin = leg.children[1];
    for (const ly of [-0.18, 0, 0.18]) {
      const p = shin.localToWorld(new shin.position.constructor(0, ly, 0));
      const s = p.clone().project(g.camera);
      out.push({ n, ly, sy: Math.round((1-s.y)/2*1688), sx: Math.round((s.x+1)/2*780) });
    }
    const shoe = leg.children[2];
    for (const ly of [-0.025, 0.025]) {
      const p = shoe.localToWorld(new shoe.position.constructor(0, ly, 0));
      const s = p.clone().project(g.camera);
      out.push({ n, shoe: ly, sy: Math.round((1-s.y)/2*1688), sx: Math.round((s.x+1)/2*780) });
    }
  }
  return out;
});
await page.screenshot({ path: "previews/dev-char6-walk.png" });
await page.keyboard.up("w");
console.log(JSON.stringify(r));
await browser.close();
