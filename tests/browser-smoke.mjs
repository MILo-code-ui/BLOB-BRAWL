import { chromium } from "playwright";

const browser = await chromium.launch({
  headless: true,
  args: ["--no-sandbox", "--enable-webgl", "--use-gl=angle", "--use-angle=swiftshader", "--ignore-gpu-blocklist"]
});

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));

  await page.goto("http://127.0.0.1:4173/game.html?level=neon-run", { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#stage canvas", { timeout: 45000 });
  await page.waitForFunction(
    () => document.querySelector("#engine-status")?.textContent.includes("RAPIER"),
    null,
    { timeout: 60000 }
  );
  await page.waitForTimeout(1200);

  await page.keyboard.down("w");
  await page.waitForTimeout(1100);
  await page.keyboard.up("w");

  const result = await page.evaluate(() => ({
    engine: document.querySelector("#engine-status")?.textContent || "",
    course: document.querySelector("#course-name")?.textContent || "",
    canvasWidth: document.querySelector("#stage canvas")?.width || 0,
    canvasHeight: document.querySelector("#stage canvas")?.height || 0,
    progress: document.querySelector("#progress-label")?.textContent || "0%"
  }));

  if (!result.engine.includes("RAPIER")) throw new Error("Rapier.js did not initialize.");
  if (!result.canvasWidth || !result.canvasHeight) throw new Error("Three.js did not create a rendered canvas.");
  if (Number.parseInt(result.progress, 10) <= 0) throw new Error("The player did not move when keyboard input was sent.");
  if (pageErrors.length) throw new Error("Browser runtime errors: " + pageErrors.join(" | "));

  console.log("BLOB BRAWL browser smoke test passed:", JSON.stringify(result));
} finally {
  await browser.close();
}
