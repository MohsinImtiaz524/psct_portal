import { expect, test } from "@playwright/test";

for (const width of [360, 860, 1024, 1440]) {
  test(`landing reading scale preserves quiz dimensions at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await expect(page.locator("#page-loader")).toBeHidden();
    const quiz = page.locator("#sample-quiz .qz-card");
    const button = page.locator(".hero-copy .button");
    const actualQuiz = (await quiz.boundingBox())!;
    const actualButton = (await button.boundingBox())!;
    const baseline = await page.addStyleTag({ content: "body>header,main>section:not(#sample-quiz),body>footer{zoom:1!important}" });
    const originalQuiz = (await quiz.boundingBox())!;
    const originalButton = (await button.boundingBox())!;
    expect(actualQuiz.width).toBeCloseTo(originalQuiz.width, 0);
    expect(actualQuiz.height).toBeCloseTo(originalQuiz.height, 0);
    if (width >= 861) expect(actualButton.height).toBeGreaterThan(originalButton.height * 1.1);
    else expect(actualButton.height).toBeCloseTo(originalButton.height, 0);
    await baseline.evaluate(element => element.parentNode?.removeChild(element));
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: `test-results/landing-scale-${width}.png`, fullPage: true });
    await expect(page.locator(".navcta")).toHaveAttribute("href", "/login");
    await page.locator("#qzStage .qz-choice").first().click();
    await expect(page.locator("#qzNext")).toBeEnabled();
  });
}
