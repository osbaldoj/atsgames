import { chromium, webkit } from "playwright";
const dir = "arcade-results/";
const browser = await (process.env.WK ? webkit : chromium).launch(
  process.env.WK ? {} : { channel: "chromium" },
);
const p = await browser.newPage({
  viewport: { width: 428, height: 926 },
  isMobile: true,
  hasTouch: true,
  locale: "es-MX",
});
await p.addInitScript(() =>
  document.addEventListener("securitypolicyviolation", (e) =>
    console.log(
      JSON.stringify([
        e.violatedDirective,
        e.sourceFile,
        e.lineNumber,
        e.sample,
        e.target?.outerHTML?.slice(0, 140),
      ]),
    ),
  ),
);
p.on("console", (m) => console.log(m.text().slice(0, 350)));
p.on("pageerror", console.error);
p.on("response", (r) => {
  if (r.status() >= 400) console.log("HTTP", r.url(), r.status());
});
await p.goto((process.env.BASE ?? "http://localhost:8792") + "/games/");
await p.waitForTimeout(600);
async function shot(file) {
  await p.screenshot({
    path: dir + file + ".jpg",
    quality: 87,
    caret: "initial",
  });
}
await shot("home");
await p.tap("#play", { timeout: 4000 });
await p.waitForTimeout(1900);
await shot("phone");
await p.setViewportSize({ width: 1366, height: 768 });
await p.waitForTimeout(1450);
await shot("desktop");
await browser.close();
