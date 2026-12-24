import { Page, expect } from "@playwright/test";
export class Store {
  constructor(readonly page: Page) {}
  button(name: string) {
    return this.page.getByRole("button", { name, exact: true });
  }
  async click(name: string) {
    await this.button(name).click();
  }
  async visit() {
    await this.page.goto("/");
    await expect(this.button("Explore look")).toBeEnabled();
  }
  async add(size: string) {
    await this.click("Add to bag");
    await this.click(size);
    await expect(this.page.getByRole("dialog")).toContainText("Shopping bag");
  }
}
