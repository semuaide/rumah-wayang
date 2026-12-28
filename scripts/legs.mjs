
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
  const V = g.player.position.constructor;
  const out = [];
  for (const leg of [g.legL, g.legR]) {
    out.push({ rot: leg.rotation.x, kids: leg.children.map((c) => { const p = c.getWorldPosition(new V()); const s = p.clone().project(g.camera); return { geo: c.geometry.type, w: [p.x, p.y, p.z].map(v=>+v.toFixed(2)), sx: Math.round((s.x+1)/2*780), sy: Math.round((1-s.y)/2*1688) }; }) });
  }
  return out;
});
await page.screenshot({ path: "previews/dev-char4-walk.png" });
await page.keyboard.up("w");
console.log(JSON.stringify(r));
await browser.close();
