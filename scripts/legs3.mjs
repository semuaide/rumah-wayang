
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
    for (const c of leg.children) {
      const wp = new c.position.constructor();
      c.getWorldPosition(wp);
      const s = wp.clone().project(g.camera);
      out.push({ n, geo: c.geometry.type, local: c.position.toArray(), world: wp.toArray().map(v=>+v.toFixed(3)), sy: Math.round((1-s.y)/2*1688), sx: Math.round((s.x+1)/2*780), visible: c.visible });
    }
  }
  return out;
});
await page.keyboard.up("w");
console.log(JSON.stringify(r, null, 1));
await browser.close();
