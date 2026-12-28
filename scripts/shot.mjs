import { chromium } from "playwright-core";

const base = process.env.RW_URL || "http://127.0.0.1:4178/rumah-wayang/";
const out = process.argv[2] || "/workspace/rumah-wayang/previews/dev-title.png";
const action = process.argv[3] || "title";

const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--use-gl=angle", "--ignore-gpu-blocklist", "--enable-webgl"],
});
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const errors = [];
page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });
page.on("pageerror", (e) => errors.push("page: " + e.message));
page.on("requestfailed", (r) => errors.push("req: " + r.url() + " " + (r.failure()?.errorText || "")));
page.on("response", (r) => { if (r.status() >= 400) errors.push("http " + r.status() + " " + r.url()); });

await page.goto(base, { waitUntil: "networkidle" });
await page.waitForTimeout(1200);

if (action === "play" || action === "books" || action === "loss" || action === "win") {
  await page.click("#start");
  await page.waitForTimeout(900);
}
if (action === "books") {
  await page.evaluate(() => {
    const w = window;
    w.__rw.unlockAll();
    w.__rw.books();
  });
  await page.waitForTimeout(800);
}
if (action === "loss") {
  await page.evaluate(() => {
    const g = window.__rw.game;
    g.hearts = 1;
    const p = g.puppets[0];
    p.x = g.px + 0.2;
    p.z = g.pz + 0.2;
    p.frozen = false;
    g.invuln = 0;
  });
  await page.waitForTimeout(1500);
}
if (action === "win") {
  await page.evaluate(() => {
    const g = window.__rw.game;
    for (const s of g.scrolls) {
      g.teleport(s.x, s.z);
    }
  });
}

await page.screenshot({ path: out });
const info = await page.evaluate(() => {
  const w = window;
  return w.__rw ? w.__rw.debug() : null;
});
console.log(JSON.stringify({ errors, state: info?.state, collected: info?.collected, puppets: info?.puppets, px: info?.px, pz: info?.pz, yaw: info?.yaw }, null, 2));
await browser.close();
