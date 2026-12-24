import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import sharp from "sharp";

const browser = await chromium.launch({
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1580, height: 1200 },
    reducedMotion: "reduce",
    deviceScaleFactor: 1.5,
  });
  await page.goto(process.env.BASE_URL || "http://127.0.0.1:3000");
  await page.getByRole("slider").waitFor();
  await page.addStyleTag({
    content: ".mast,footer,.rotate{visibility:hidden!important}",
  });
  await mkdir("public/stills", { recursive: true });
  for (const name of ["roselle", "ivoire", "terre", "nuit", "sable"]) {
    await page.evaluate(
      () =>
        new Promise((r) =>
          requestAnimationFrame(() =>
            requestAnimationFrame(() => requestAnimationFrame(() => r(true))),
          ),
        ),
    );
    const buffer = await page.screenshot({
      clip: { x: 560, y: 138, width: 460, height: 862 },
    });
    await sharp(buffer)
      .webp({ quality: 94 })
      .toFile("public/stills/" + name + ".webp");
    console.log(name);
    await page.keyboard.press("ArrowRight");
  }
} finally {
  await browser.close();
}
