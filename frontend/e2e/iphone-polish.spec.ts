import { expect, test } from "@playwright/test";

const OLD_TEAL = [
  "#245d6b",
  "#1b4a55",
  "#75c1d1",
  "#95d2de",
  "#151c1e",
  "#1d2729",
  "#263235",
  "#f6f8f7",
  "#ecf1f0",
  "#342326",
];

test.describe("Home Screen app and palette", () => {
  test("links a valid manifest and Home Screen head tags", async ({ page, request }) => {
    await page.goto("/");

    const manifestHref = await page.locator('link[rel="manifest"]').getAttribute("href");
    expect(manifestHref).toBe("/manifest.webmanifest");
    await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute(
      "href",
      "/apple-touch-icon.png",
    );
    for (const [name, content] of [
      ["apple-mobile-web-app-capable", "yes"],
      ["apple-mobile-web-app-title", "localssh"],
      ["apple-mobile-web-app-status-bar-style", "default"],
    ]) {
      await expect(page.locator(`meta[name="${name}"]`)).toHaveAttribute("content", content!);
    }
    await expect(page.locator('meta[name="theme-color"][media*="light"]')).toHaveAttribute(
      "content",
      "#ffffff",
    );
    await expect(page.locator('meta[name="theme-color"][media*="dark"]')).toHaveAttribute(
      "content",
      "#141a17",
    );

    const response = await request.get(manifestHref!);
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toMatch(/manifest\+json|application\/json/);
    const manifest = await response.json();
    expect(manifest).toMatchObject({
      name: "localssh",
      start_url: "/",
      scope: "/",
      display: "standalone",
    });
    expect(manifest.icons.map((icon: { sizes: string }) => icon.sizes).sort()).toEqual([
      "192x192",
      "512x512",
      "512x512",
    ]);
    expect(manifest.icons.some((icon: { purpose?: string }) => icon.purpose === "maskable")).toBe(
      true,
    );

    const icons = [
      ...manifest.icons.map((icon: { src: string }) => icon.src),
      "/apple-touch-icon.png",
    ];
    for (const src of icons) {
      const icon = await request.get(src);
      expect(icon.status(), src).toBe(200);
      expect(icon.headers()["content-type"], src).toBe("image/png");
    }
  });

  test("built CSS carries no teal accent or surface values", async ({ page, request }) => {
    await page.goto("/");
    const sheets = await page
      .locator('link[rel="stylesheet"]')
      .evaluateAll((links) => links.map((link) => (link as HTMLLinkElement).href));
    expect(sheets.length).toBeGreaterThan(0);

    let css = "";
    for (const href of sheets) css += (await (await request.get(href)).text()).toLowerCase();

    for (const hex of OLD_TEAL) expect(css, hex).not.toContain(hex);
    for (const hex of ["#08643b", "#75ed99", "#141a17", "#0c100e"]) {
      expect(css, hex).toContain(hex);
    }
  });
});
