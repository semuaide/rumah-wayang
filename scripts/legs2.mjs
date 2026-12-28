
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
  g.player.traverse((o) => {
    if (o.isMesh && o.material.color && o.material.color.getHexString() === "ff2020") {
      const wp = new o.position.constructor();
      o.getWorldPosition(wp);
      out.push({ local: o.position.toArray(), parentIsLegR: o.parent === g.legR, parentIsLegL: o.parent === g.legL, parentRot: o.parent.rotation.x, parentParent: o.parent.parent === g.rig, world: wp.toArray().map(v=>+v.toFixed(3)), mw: o.matrixWorld.elements.map(v=>+v.toFixed(2)) });
    }
  });
  return { out, legRrot: g.legR.rotation.x, legLrot: g.legL.rotation.x, rigRot: [g.rig.rotation.x, g.rig.rotation.y, g.rig.rotation.z] };
});
await page.screenshot({ path: "previews/dev-char5-walk.png" });
await page.keyboard.up("w");
console.log(JSON.stringify(r));
await browser.close();
