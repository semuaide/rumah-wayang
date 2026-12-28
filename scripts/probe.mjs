
import { chromium } from "playwright-core";
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--use-gl=angle", "--ignore-gpu-blocklist", "--enable-webgl"] });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
await page.goto("http://127.0.0.1:4178/rumah-wayang/", { waitUntil: "networkidle" });
await page.waitForTimeout(800);
await page.click("#start");
await page.waitForTimeout(1000);
const r = await page.evaluate(() => {
  const g = window.__rw.game;
  const cam = g.camera;
  const THREE_V = g.player.position.constructor;
  const res = [];
  g.player.traverse((o) => {
    if (!o.isMesh) return;
    const p = o.getWorldPosition(new THREE_V());
    const v = p.clone().project(cam);
    res.push({ geo: o.geometry.type, color: o.material.color?.getHexString(), sx: Math.round((v.x + 1) / 2 * 780), sy: Math.round((1 - v.y) / 2 * 1688), wy: +p.y.toFixed(2) });
  });
  return res;
});
console.log(JSON.stringify(r));
await browser.close();
