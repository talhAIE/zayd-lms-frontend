import { test, expect } from "@playwright/test";
import fs from "node:fs";
const png = process.env.STEP_CHART_PNG
  ? "data:image/png;base64," +
    fs.readFileSync(process.env.STEP_CHART_PNG).toString("base64")
  : "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAEElEQVR4nGNgaPj/H4xhDABS0gn5PEa22gAAAABJRU5ErkJggg==";
for (const width of [390, 1440])
  test(`Reading chart placement and navigation at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.addInitScript(
      (png) => sessionStorage.setItem("step-qa-chart", png),
      png,
    );
    await page.goto("/dev/step/layout.html?kind=reading&chart=1");
    if (width < 1024)
      await page.getByText("Read passage", { exact: true }).click();
    const img = page
      .getByRole("img", { name: "Monthly Average Temperature" })
      .filter({ visible: true });
    await expect(img).toBeVisible();
    await expect
      .poll(() => img.evaluate((i) => (i as HTMLImageElement).naturalWidth))
      .toBeGreaterThan(0);
    expect(await img.evaluate((i) => i.previousElementSibling?.tagName)).toBe(
      "P",
    );
    expect(await img.evaluate((i) => i.nextElementSibling?.tagName)).toBe("P");
    const size = await img.boundingBox();
    expect(size!.width).toBeLessThanOrEqual(width);
    await expect(img).toHaveAttribute("src", png);
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await expect(img).toBeVisible();
    await expect(img).toHaveAttribute("src", png);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: `dev/.step-qa/passage-chart-${width}.png`,
      fullPage: true,
    });
  });
