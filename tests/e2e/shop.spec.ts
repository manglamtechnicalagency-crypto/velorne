import { test, expect } from "@playwright/test";
import { Store } from "../pages/Store";

test("runway changes, manual rotation and automatic film, end and replay", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const shop = new Store(page);
  await shop.visit();
  const slider = page.getByRole("slider");
  await expect(slider).toBeVisible();
  await shop.click("Select The Ivoire Mini");
  await expect(shop.button("Product details")).toContainText("Ivoire");
  await shop.click("Previous look");
  await expect(shop.button("Product details")).toContainText("Roselle");
  await slider.press("ArrowLeft");
  await expect(slider).toHaveAttribute("aria-valuenow", "338");
  await slider.press("Home");
  await expect(slider).toHaveAttribute("aria-valuenow", "0");
  await shop.click("Explore look");
  await expect(page.getByRole("heading")).toContainText("Off the shoulder");
  await shop.click("Pause");
  await expect(shop.button("Resume")).toBeEnabled();
  await shop.click("Resume");
  for (const title of ["rose print", "buttoned", "fluted hem"])
    await expect(page.getByRole("heading")).toContainText(title);
  await expect(shop.button("Replay")).toBeVisible();
  await shop.click("Replay");
  await expect(shop.button("Pause")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(shop.button("Explore look")).toBeVisible();
  expect(errors).toEqual([]);
});

test("mobile reduced motion, products, saved items, bag persistence and checkout", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const shop = new Store(page);
  await shop.visit();
  await shop.click("Explore look");
  await expect(page.getByRole("heading")).toContainText("lace");
  await expect(shop.button("Resume")).toBeVisible();
  await shop.click("Next detail");
  await expect(page.getByRole("heading")).toContainText("rose print");
  await shop.click("Back to lineup");
  await shop.click("Product details");
  await shop.click("Save this look");
  await shop.click("Size guide");
  await expect(page.getByRole("table")).toBeVisible();
  await shop.click("Close");
  await shop.click("Saved looks (1)");
  await expect(page.getByRole("dialog")).toContainText("Roselle");
  await shop.click("Close");
  await shop.add("M");
  await shop.click("Increase quantity");
  await expect(page.getByRole("dialog")).toContainText("$850");
  await page.reload();
  await shop.click("Shopping bag (2)");
  await shop.click("Decrease quantity");
  await shop.click("Checkout");
  for (const [label, text] of Object.entries({
    Email: "test@example.com",
    "Full name": "Sample Shopper",
    "Delivery address": "10 Sample St",
    City: "London",
    "Postal code": "W1",
  })) {
    await page.getByLabel(label).fill(text);
  }
  await shop.click("Place demo order");
  await expect(page.getByRole("dialog")).toContainText("Order complete");
  await shop.click("Return to collection");
  await expect(shop.button("Shopping bag (0)")).toBeVisible();
});

test("non-WebGL catalog, stills, size selection and removal", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      kind: string,
      ...args: unknown[]
    ) {
      return kind === "webgl2"
        ? null
        : Reflect.apply(get, this, [kind, ...args]);
    } as typeof get;
  });
  const shop = new Store(page);
  await shop.visit();
  await expect(page.getByText("Still view")).toBeVisible();
  await shop.click("Next look");
  await expect(shop.button("Product details")).toContainText("Ivoire");
  await shop.click("Collection");
  await expect(
    page.getByRole("dialog").getByText("The Nuit Gown"),
  ).toBeVisible();
  await page.getByRole("dialog").getByText("The Nuit Gown").click();
  await shop.click("Select size");
  await shop.click("XS");
  await shop.click("Add to bag");
  await expect(page.getByRole("dialog")).toContainText("Size XS");
  await shop.click("Remove");
  await expect(page.getByRole("dialog")).toContainText("empty");
  await shop.click("Close");
  await expect
    .poll(() =>
      page
        .locator("img")
        .evaluateAll((imgs) =>
          imgs.every((img) => (img as HTMLImageElement).naturalWidth > 0),
        ),
    )
    .toBe(true);
});
