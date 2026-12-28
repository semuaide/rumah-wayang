
import { chromium } from "playwright-core";
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--use-gl=angle", "--ignore-gpu-blocklist", "--enable-webgl"] });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
await page.goto("http://127.0.0.1:4178/rumah-wayang/", { waitUntil: "networkidle" });
await page.waitForTimeout(800);
await page.click("#start");
await page.waitForTimeout(1000);
const info = await page.evaluate(() => {
  const g = window.__rw.game;
  const out = [];
  g.scene.traverse((o) => {
    if (!o.isMesh) return;
    const p = o.getWorldPosition(new o.position.constructor());
    const d = Math.hypot(p.x - g.px, p.z - g.pz);
    if (d < 2.5) {
      const m = o.material;
      out.push({ type: o.geometry.type, color: m.color?.getHexString(), emissive: m.emissive?.getHexString(), transparent: m.transparent, opacity: m.opacity, pos: [p.x, p.y, p.z].map(v => +v.toFixed(2)), parent: o.parent?.type, visible: o.visible });
    }
  });
  return out;
});
console.log(JSON.stringify(info, null, 0));
await browser.close();
