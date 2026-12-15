import { expect, test } from "@playwright/test";

test("preview stays closed in production without the explicit development-test flag", async ({ page }) => {
  await page.goto("http://127.0.0.1:3101/design-system");
  await expect(page.getByRole("heading", { name: "404" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Simple, clear, consistent." })).toHaveCount(0);
});

test("validation preserves input, describes errors and confirms valid input", async ({ page }) => {
  await page.goto("/design-system");
  const email = page.getByLabel("Example email", { exact: false });
  await email.fill("not-an-email");
  await page.getByRole("button", { name: "Validate example" }).click();
  await expect(email).toHaveValue("not-an-email");
  await expect(email).toHaveAttribute("aria-invalid", "true");
  await expect(email).toHaveAccessibleDescription(/Enter a valid email address/);
  await email.fill("student@example.invalid");
  await page.getByRole("button", { name: "Validate example" }).click();
  await expect(email).toHaveAttribute("aria-invalid", "false");
  await expect(page.getByText("Example validated", { exact: true })).toBeVisible();
});

test("search has separate no-match recovery and pending disables only its own action", async ({ page }) => {
  await page.goto("/design-system");
  const search = page.getByRole("searchbox", { name: "Search example states" });
  await search.fill("unmatched text");
  await expect(page.getByRole("heading", { name: "No matches" })).toBeVisible();
  await page.getByRole("button", { name: "Clear search example states" }).click();
  await expect(search).toBeFocused();
  await expect(search).toHaveValue("");
  await expect(page.getByRole("list", { name: "Example states" }).getByRole("listitem")).toHaveCount(3);
  await page.getByRole("button", { name: "Toggle pending example" }).click();
  await expect(page.getByRole("button", { name: "Saving example..." })).toBeDisabled();
  await expect(search).toBeEnabled();
  await page.getByRole("button", { name: "Toggle pending example" }).click();
  await expect(page.getByRole("button", { name: "Save example", exact: true })).toBeEnabled();
  await page.getByRole("button", { name: "Offline", exact: true }).click();
  await expect(page.getByText("You are offline", { exact: true })).toBeVisible();
});

test("dialog starts on cancel, preserves failure, retries and restores focus", async ({ page }) => {
  await page.goto("/design-system");
  const trigger = page.getByRole("button", { name: "Review preview action" });
  await trigger.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Confirm preview action" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
  await dialog.getByRole("button", { name: "Confirm example" }).click();
  await expect(dialog.getByRole("alert")).toContainText("Please try again");
  await expect(dialog).not.toContainText("Synthetic failure");
  await dialog.getByRole("button", { name: "Confirm example" }).click();
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  await expect(page.getByText("Preview action confirmed.", { exact: true })).toBeVisible();
  await trigger.click();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

for (const theme of ["light", "dark"] as const) {
  test(`${theme} theme has readable text/status tokens and visible control boundaries`, async ({ page }) => {
    await page.addInitScript((value) => localStorage.setItem("theme", value), theme);
    await page.goto("/design-system");
    await expect(page.locator("html")).toHaveClass(new RegExp(theme));
    const ratios = await page.evaluate(() => {
      const canvas = document.createElement("canvas"); canvas.width = canvas.height = 1;
      const ctx = canvas.getContext("2d")!;
      const style = getComputedStyle(document.documentElement);
      function luminance(token: string) {
        ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = style.getPropertyValue(token).trim(); ctx.fillRect(0, 0, 1, 1);
        const rgb = Array.from(ctx.getImageData(0, 0, 1, 1).data).slice(0, 3).map((v) => { const n = v / 255; return n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4; });
        return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
      }
      return [
        ["--foreground", "--background", 4.5], ["--muted-foreground", "--background", 4.5],
        ["--primary-foreground", "--primary", 4.5], ["--success", "--success-surface", 4.5],
        ["--warning", "--warning-surface", 4.5], ["--info", "--info-surface", 4.5],
        ["--destructive", "--destructive-surface", 4.5], ["--input", "--background", 3], ["--ring", "--background", 3],
        ["--chart-1", "--background", 3], ["--chart-2", "--background", 3], ["--chart-3", "--background", 3],
        ["--chart-4", "--background", 3], ["--chart-5", "--background", 3],
      ].map(([a, b, minimum]) => {
        const x = luminance(String(a)); const y = luminance(String(b));
        return { pair: `${a}/${b}`, ratio: (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05), minimum: Number(minimum) };
      });
    });
    for (const check of ratios) expect(check.ratio, check.pair).toBeGreaterThanOrEqual(check.minimum);
    await page.screenshot({ path: `test-results/design-${theme}.png`, fullPage: true });
    await page.getByRole("button", { name: "Toggle color theme" }).click();
    await expect(page.locator("html")).toHaveClass(new RegExp(theme === "light" ? "dark" : "light"));
  });
}

for (const width of [360, 768, 1440]) {
  test(`preview fits ${width}px with reduced motion and reachable primary controls`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "light" });
    await page.goto("/design-system");
    await expect(page.getByRole("heading", { name: "Simple, clear, consistent." })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    const box = await page.getByRole("button", { name: "Primary action" }).boundingBox();
    expect(box?.height).toBeGreaterThanOrEqual(44);
    const duration = await page.locator('[data-slot="skeleton"]').first().evaluate((element) => getComputedStyle(element).animationDuration);
    expect(parseFloat(duration)).toBeLessThanOrEqual(0.01);
    await page.screenshot({ path: `test-results/design-light-${width}.png`, fullPage: true });
  });
}
