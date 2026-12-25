import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";

const args = process.argv.slice(2);
function getArg(name, fallback) {
  const idx = args.indexOf(name);
  return idx !== -1 && args[idx + 1] ? args[idx + 1] : fallback;
}

const baseUrl = getArg("--url", "http://localhost:3000").replace(/\/$/, "");
const outDir = getArg("--out", path.join(process.cwd(), ".qa-shots"));
const routePath = getArg("--path", "/landing");

fs.mkdirSync(outDir, { recursive: true });

async function launchBrowser() {
  for (const channel of ["chrome", "msedge"]) {
    try {
      return await chromium.launch({ channel, headless: true });
    } catch {
      // try next channel
    }
  }
  return await chromium.launch({ headless: true });
}

async function auditViewport(browser, name, opts) {
  const context = await browser.newContext({
    viewport: opts.viewport,
    deviceScaleFactor: opts.deviceScaleFactor ?? 1,
    reducedMotion: opts.reducedMotion ?? "no-preference",
  });
  const page = await context.newPage();

  const consoleErrors = [];
  const pageErrors = [];
  const failedRequests = [];

  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => pageErrors.push(err.message));
  page.on("response", (res) => {
    if (res.status() >= 400) {
      failedRequests.push(`${res.status()} ${res.url()}`);
    }
  });

  const targetUrl = `${baseUrl}${routePath}`;
  await page.goto(targetUrl, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);

  // Screenshot apertura (above the fold)
  const heroShot = path.join(outDir, `${name}-hero.png`);
  await page.screenshot({ path: heroShot, fullPage: false });

  // Métricas base
  const metrics = await page.evaluate(() => {
    const h1 = document.querySelector("h1");
    const bodyStyle = getComputedStyle(document.body);
    const h1Style = h1 ? getComputedStyle(h1) : null;
    const loadedFonts = Array.from(document.fonts)
      .filter((f) => f.status === "loaded")
      .map((f) => `${f.family}:${f.weight}`);
    const hasEmDash = (document.body.innerText || "").includes("\u2014");

    return {
      innerWidth: window.innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      overflowX: document.documentElement.scrollWidth > window.innerWidth,
      bodyBg: bodyStyle.backgroundColor,
      bodyColor: bodyStyle.color,
      bodyFont: bodyStyle.fontFamily,
      h1Font: h1Style?.fontFamily ?? null,
      h1Size: h1Style?.fontSize ?? null,
      loadedFonts: Array.from(new Set(loadedFonts)),
      hasEmDash,
    };
  });

  let interactiveOk = true;
  const extraShots = {};

  if (routePath === "/login") {
    const signupTab = page.getByRole("tab", { name: "Crear cuenta" });
    if (await signupTab.count()) {
      await signupTab.click();
      await page.waitForTimeout(150);
      interactiveOk = await page.locator("#login-name").isVisible();
      await page.getByRole("tab", { name: "Iniciar sesión" }).click();
    }
  } else if (routePath === "/landing") {
    // 1. Scroll a Cap. II Combustible (verificar trazo SVG)
    await page.locator("#combustible").scrollIntoViewIfNeeded();
    await page.waitForTimeout(250);
    const fuelShot = path.join(outDir, `${name}-combustible.png`);
    await page.screenshot({ path: fuelShot, fullPage: false });
    extraShots.combustible = fuelShot;

    // 2. Scroll a Cap. IV Pico interactivo y probar recalculo real
    await page.locator("#prueba").scrollIntoViewIfNeeded();
    await page.waitForTimeout(250);
    const beforeText = await page.locator("#prueba").innerText();
    await page.getByRole("button", { name: "+ Nafta ($ 58.000)" }).click();
    await page.waitForTimeout(150);
    const afterText = await page.locator("#prueba").innerText();
    const addedOk =
      afterText.includes("Shell V-Power (prueba)") && afterText !== beforeText;

    const peakShot = path.join(outDir, `${name}-peak.png`);
    await page.screenshot({ path: peakShot, fullPage: false });
    extraShots.peak = peakShot;

    // 3. Scroll a Cap. V Comprobantes y probar cambio de muestra
    await page.locator("#comprobantes").scrollIntoViewIfNeeded();
    await page.waitForTimeout(200);
    await page.getByRole("tab", { name: "Factura luz" }).click();
    await page.waitForTimeout(150);
    const specText = await page.locator("#comprobantes").innerText();
    const specOk = specText.includes("Edesur");

    // 4. Scroll al colofón final
    await page.locator("footer").scrollIntoViewIfNeeded();
    await page.waitForTimeout(200);
    const closeShot = path.join(outDir, `${name}-close.png`);
    await page.screenshot({ path: closeShot, fullPage: false });
    extraShots.close = closeShot;

    interactiveOk = addedOk && specOk;
  }

  // Foco por teclado
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  const focusedTag = await page.evaluate(
    () => document.activeElement?.tagName ?? null
  );

  await context.close();

  return {
    name,
    url: targetUrl,
    metrics,
    interactiveOk,
    focusedTag,
    consoleErrors,
    pageErrors,
    failedRequests,
    screenshots: {
      hero: heroShot,
      ...extraShots,
    },
  };
}

const browser = await launchBrowser();
try {
  const results = [];
  results.push(
    await auditViewport(browser, "desktop-1440", {
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 1,
    })
  );
  results.push(
    await auditViewport(browser, "mobile-390", {
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
    })
  );
  results.push(
    await auditViewport(browser, "reduced-motion", {
      viewport: { width: 1440, height: 900 },
      reducedMotion: "reduce",
    })
  );

  console.log(JSON.stringify(results, null, 2));

  const hasFailures = results.some(
    (r) =>
      r.metrics.overflowX ||
      r.metrics.hasEmDash ||
      !r.interactiveOk ||
      r.consoleErrors.length > 0 ||
      r.pageErrors.length > 0 ||
      r.failedRequests.length > 0
  );
  if (hasFailures) {
    process.exitCode = 1;
  }
} finally {
  await browser.close();
}
