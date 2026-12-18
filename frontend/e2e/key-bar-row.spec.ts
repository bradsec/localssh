import { expect, test, type Page } from "@playwright/test";

// The sliding key row on a phone (docs/keybar-scroll/05b, section 4). Drags are
// real touch gestures sent through the Chrome DevTools Protocol, so Chromium's
// own gesture handling decides whether a touch pans the row. Chromium emulation
// does not reproduce iOS momentum or Safari's gesture arbitration.
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

const DEFAULT_NAMES = [
  "ctrl",
  "Escape",
  "Tab",
  "Enter",
  "Up arrow",
  "Down arrow",
  "Left arrow",
  "Right arrow",
  "Backspace",
  "Shift Tab",
  "alt",
  "Control C, interrupt",
  "Control D, end of input",
  "Control Z, suspend",
  "Home",
  "End",
  "Pipe",
  "Slash",
  "Tilde",
  "Hyphen",
  "Text smaller",
  "Text larger",
];

type InputWindow = Window & { sentInput: string[] };

async function captureSessionInput(page: Page) {
  await page.addInitScript(() => {
    const sent: string[] = [];
    (window as unknown as InputWindow).sentInput = sent;
    let connector: typeof window.sshConnect;
    Object.defineProperty(window, "sshConnect", {
      configurable: true,
      get: () => connector,
      set(value: typeof window.sshConnect) {
        connector = async (...args) => {
          const session = await value(...args);
          const write = session.write.bind(session);
          session.write = (chunk) => {
            sent.push(new TextDecoder().decode(chunk));
            return write(chunk);
          };
          return session;
        };
      },
    });
  });
}

const sentInput = (page: Page) =>
  page.evaluate(() => (window as unknown as InputWindow).sentInput.join(""));

async function clearSentInput(page: Page) {
  await page.evaluate(() => {
    (window as unknown as InputWindow).sentInput.length = 0;
  });
}

async function connect(page: Page, settings?: Record<string, unknown>) {
  if (settings) {
    await page.addInitScript(
      (value) => localStorage.setItem("terminalSettings", value),
      JSON.stringify(settings),
    );
  }
  const address = process.env.E2E_SSHD_ADDR!;
  const split = address.lastIndexOf(":");
  await page.goto("/");
  await page.getByLabel(/^Host$/i).fill(address.slice(0, split));
  await page.getByLabel(/^Port$/i).fill(address.slice(split + 1));
  await page.getByLabel(/^Username$/i).fill("tester");
  await page.getByLabel(/^Password$/i).fill("s3cret");
  await page.getByRole("button", { name: /^Connect to server$/i }).tap();
  await page.getByRole("button", { name: /trust and connect/i }).tap();
  await expect(page.getByText("Connected", { exact: true })).toBeVisible();
  const bar = page.getByRole("toolbar", { name: "Terminal keys" });
  await expect(bar).toBeVisible();
  return { bar, row: page.getByTestId("key-bar-row") };
}

/**
 * A one-finger touch drag through CDP. It holds still at the end before
 * lifting, so the release carries no fling and the row stops where it is.
 */
async function touchDrag(
  page: Page,
  from: { x: number; y: number },
  delta: { x: number; y: number },
  steps = 12,
) {
  const cdp = await page.context().newCDPSession(page);
  const point = (i: number) => ({
    x: from.x + (delta.x * i) / steps,
    y: from.y + (delta.y * i) / steps,
  });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point(0)] });
  for (let i = 1; i <= steps; i++) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [point(i)] });
  }
  await page.waitForTimeout(150);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [point(steps)] });
  await page.waitForTimeout(50);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await cdp.detach();
  await settle(page);
}

/** Waits out the row's scroll and the 100ms in which a press stops a fling. */
const settle = (page: Page) =>
  page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 150))),
      ),
  );

/**
 * Taps a key. Playwright scrolls a part-hidden key into view before tapping,
 * and a press that soon after the row moved counts as stopping it, so the row
 * is brought round and left to settle first, as a person would.
 */
async function tapKey(page: Page, name: string) {
  const key = page.getByRole("button", { name, exact: true });
  await key.scrollIntoViewIfNeeded();
  await settle(page);
  await key.tap();
}

async function centre(page: Page, name: string) {
  const box = (await page.getByRole("button", { name, exact: true }).boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

const scrollLeft = (page: Page) =>
  page.getByTestId("key-bar-row").evaluate((row) => row.scrollLeft);

/** Keys whose box lies wholly inside the row's box, as the row stands. */
const keysInView = (page: Page) =>
  page.getByTestId("key-bar-row").evaluate((row) => {
    const rect = row.getBoundingClientRect();
    return [...row.querySelectorAll("button")]
      .filter((key) => {
        const box = key.getBoundingClientRect();
        return box.left >= rect.left - 0.5 && box.right <= rect.right + 0.5;
      })
      .map((key) => key.getAttribute("aria-label") ?? key.textContent);
  });

const fades = (page: Page) =>
  page.getByTestId("key-bar-row").evaluate((row) => ({
    before: row.hasAttribute("data-more-before"),
    after: row.hasAttribute("data-more-after"),
    mask: getComputedStyle(row).maskImage,
  }));

for (const [width, height, inView] of [
  [320, 700, 5],
  [375, 667, 6],
  [390, 844, 6],
  [430, 932, 7],
] as const) {
  test(`A-01/A-02/A-04: every key on one sliding row at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const { bar, row } = await connect(page);

    const names = await bar
      .getByRole("button")
      .evaluateAll((buttons) =>
        buttons.map((button) => button.getAttribute("aria-label") ?? button.textContent),
      );
    expect(names).toEqual([expect.stringMatching(/^(Show|Hide) keyboard$/), ...DEFAULT_NAMES]);
    await expect(page.getByRole("button", { name: "More keys" })).toHaveCount(0);

    const layout = await page.evaluate(() => {
      const row = document.querySelector<HTMLElement>('[data-testid="key-bar-row"]')!;
      return {
        overflows: row.scrollWidth > row.clientWidth,
        pageFits: document.documentElement.scrollWidth <= window.innerWidth,
        barHeight: document.querySelector(".key-bar")!.getBoundingClientRect().height,
        keySizes: [...row.querySelectorAll("button")].map((key) => {
          const box = key.getBoundingClientRect();
          return [box.width, box.height];
        }),
      };
    });
    expect(layout.overflows).toBe(true);
    expect(layout.pageFits).toBe(true);
    expect(layout.barHeight).toBe(57);
    for (const size of layout.keySizes) expect(size).toEqual([44, 44]);

    expect(await keysInView(page)).toEqual(DEFAULT_NAMES.slice(0, inView));
    expect(await fades(page)).toMatchObject({ before: false, after: true });
    expect((await fades(page)).mask).toContain("linear-gradient");

    // A-04: at the end the left fade replaces the right one, and the last key
    // is in full view and works.
    await row.evaluate((element) => {
      element.scrollLeft = element.scrollWidth;
    });
    await settle(page);
    expect(await fades(page)).toMatchObject({ before: true, after: false });
    expect((await keysInView(page)).at(-1)).toBe("Text larger");
    await tapKey(page, "Text larger");
    await expect(page.getByText("Text size 15 px.")).toBeAttached();
  });
}

test("A-03: short landscape keeps target, Keyboard and Actions fixed while the row slides", async ({
  page,
}) => {
  for (const [width, height] of [
    [844, 390],
    // A 932x430 phone is under 400px tall only once the keyboard is up, which
    // emulation has no keyboard for, so its keyboard-shortened height stands in.
    [932, 390],
  ] as const) {
    await page.setViewportSize({ width, height });
    if (width === 844) await connect(page);
    await settle(page);
    const header = page.locator(".app-toolbar--combined");
    await expect(header).toBeVisible();
    const parts = async () => ({
      header: (await header.boundingBox())!,
      target: (await page.getByRole("button", { name: /Open terminals.*tester@/ }).boundingBox())!,
      keyboard: (await page.getByRole("button", { name: /(Show|Hide) keyboard/ }).boundingBox())!,
      row: (await page.getByTestId("key-bar-row").boundingBox())!,
      actions: (await page.getByRole("button", { name: "Actions" }).boundingBox())!,
    });
    const before = await parts();
    expect(before.header.height).toBe(57);
    expect(before.target.x).toBeLessThan(before.keyboard.x);
    expect(before.keyboard.x).toBeLessThan(before.row.x);
    expect(before.row.x + before.row.width).toBeLessThanOrEqual(before.actions.x);
    expect(
      await page.getByTestId("key-bar-row").evaluate((row) => row.scrollWidth > row.clientWidth),
    ).toBe(true);

    const start = await centre(page, "Tab");
    await touchDrag(page, start, { x: -120, y: 0 });
    expect(await scrollLeft(page)).toBeGreaterThan(60);
    await page.getByTestId("key-bar-row").evaluate((row) => {
      row.scrollLeft = row.scrollWidth;
    });
    await settle(page);
    const after = await parts();
    expect(after.keyboard.x).toBe(before.keyboard.x);
    expect(after.actions.x).toBe(before.actions.x);
    expect(after.target.x).toBe(before.target.x);
    expect((await keysInView(page)).at(-1)).toBe("Text larger");
    await page.getByTestId("key-bar-row").evaluate((row) => {
      row.scrollLeft = 0;
    });
  }
});

test("A-05 to A-07: arrows and Enter send, with the keyboard up or down", async ({ page }) => {
  await captureSessionInput(page);
  await connect(page);
  const terminalInput = page.locator(".terminal-touch-text");

  // A-05: keyboard up.
  await page.locator(".xterm-screen").tap();
  await expect(terminalInput).toBeFocused();
  await clearSentInput(page);
  await page.getByRole("button", { name: "Up arrow" }).tap();
  await page.getByRole("button", { name: "Enter" }).tap();
  expect(await sentInput(page)).toBe("\x1b[A\r");
  await expect(terminalInput).toBeFocused();

  // A-06: slide Right arrow clear of the fade (about 100px), then tap it; the
  // tap does not move the row. The drag runs longer than 100px because the
  // touch slop is not scrolled.
  await touchDrag(page, await centre(page, "Tab"), { x: -125, y: 0 });
  const slid = await scrollLeft(page);
  expect(slid).toBeGreaterThanOrEqual(100);
  await expect(terminalInput).toBeFocused();
  await clearSentInput(page);
  await page.getByRole("button", { name: "Right arrow" }).tap();
  expect(await sentInput(page)).toBe("\x1b[C");
  expect(await scrollLeft(page)).toBe(slid);

  // A-07: keyboard down.
  await page.getByRole("button", { name: "Hide keyboard" }).tap();
  await expect(terminalInput).not.toBeFocused();
  await clearSentInput(page);
  await page.getByRole("button", { name: "Down arrow" }).tap();
  expect(await sentInput(page)).toBe("\x1b[B");
  await expect(terminalInput).not.toBeFocused();
});

test("A-08: arrows follow application cursor mode", async ({ page }) => {
  await captureSessionInput(page);
  await connect(page);
  await page.locator(".xterm-screen").tap();
  // The test server echoes input, so ESC [ ? 1 h typed here reaches xterm and
  // turns on application cursor keys.
  await page.getByRole("button", { name: "Escape" }).tap();
  await page.keyboard.type("[?1h");
  await expect
    .poll(() =>
      page.evaluate(() => {
        const probe = document.querySelector(".xterm-rows")?.textContent ?? "";
        return probe.includes("[?1h");
      }),
    )
    .toBe(false);
  await page.waitForTimeout(300);
  await clearSentInput(page);
  await tapKey(page, "Left arrow");
  expect(await sentInput(page)).toBe("\x1bOD");
});

test("A-09/A-10: armed modifiers apply to arrows", async ({ page }) => {
  await captureSessionInput(page);
  await connect(page, { keyBarKeys: ["ctrl", "alt", "left", "right"] });
  const ctrl = page.getByRole("button", { name: "ctrl", exact: true });
  const alt = page.getByRole("button", { name: "alt", exact: true });

  await clearSentInput(page);
  await ctrl.tap();
  await page.getByRole("button", { name: "Right arrow" }).tap();
  expect(await sentInput(page)).toBe("\x1b[C");
  await expect(ctrl).toHaveAttribute("aria-pressed", "false");

  await clearSentInput(page);
  await alt.tap();
  await page.getByRole("button", { name: "Left arrow" }).tap();
  expect(await sentInput(page)).toBe("\x1b\x1b[D");
  await expect(alt).toHaveAttribute("aria-pressed", "false");

  await alt.tap();
  await alt.tap();
  await expect(alt).toHaveClass(/key-bar__key--locked/);
  await clearSentInput(page);
  await page.getByRole("button", { name: "Left arrow" }).tap();
  await page.getByRole("button", { name: "Left arrow" }).tap();
  expect(await sentInput(page)).toBe("\x1b\x1b[D\x1b\x1b[D");
  await expect(alt).toHaveClass(/key-bar__key--locked/);
});

test("A-11 to A-14: a drag slides the row and sends nothing; a small tap sends", async ({
  page,
}) => {
  await captureSessionInput(page);
  await connect(page);
  const terminalInput = page.locator(".terminal-touch-text");
  await page.locator(".xterm-screen").tap();
  await expect(terminalInput).toBeFocused();
  const pageOffset = () =>
    page.evaluate(() => [
      window.scrollX,
      window.scrollY,
      window.visualViewport?.offsetLeft ?? 0,
      window.visualViewport?.offsetTop ?? 0,
    ]);
  const pageBefore = await pageOffset();

  // A-11: a sideways drag that starts on Escape.
  await clearSentInput(page);
  await touchDrag(page, await centre(page, "Escape"), { x: -60, y: 0 });
  const moved = await scrollLeft(page);
  expect(moved).toBeGreaterThan(30);
  expect(moved).toBeLessThan(90);
  expect(await sentInput(page)).toBe("");
  await expect(terminalInput).toBeFocused();

  // A-12: a drag that starts on ctrl does not arm it.
  await page.getByTestId("key-bar-row").evaluate((row) => {
    row.scrollLeft = 0;
  });
  await settle(page);
  await touchDrag(page, await centre(page, "ctrl"), { x: -60, y: 0 });
  await expect(page.getByRole("button", { name: "ctrl", exact: true })).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  expect(await scrollLeft(page)).toBeGreaterThan(30);

  // A-13: a vertical move on Tab sends nothing and moves neither row nor page.
  const rowBefore = await scrollLeft(page);
  await touchDrag(page, await centre(page, "Tab"), { x: 0, y: -20 }, 4);
  expect(await sentInput(page)).toBe("");
  expect(await scrollLeft(page)).toBe(rowBefore);
  expect(await pageOffset()).toEqual(pageBefore);

  // A-14: a press that wanders 6px is still a tap.
  await touchDrag(page, await centre(page, "Tab"), { x: 6, y: 0 }, 2);
  expect(await sentInput(page)).toBe("\t");
});

test("A-16: a hardware keyboard tabs to Right arrow, which scrolls into view", async ({ page }) => {
  await captureSessionInput(page);
  await connect(page);
  await page.getByRole("button", { name: /^(Show|Hide) keyboard$/ }).focus();
  for (let i = 0; i < 8; i++) await page.keyboard.press("Tab");
  const right = page.getByRole("button", { name: "Right arrow" });
  await expect(right).toBeFocused();
  await settle(page);
  const boxes = await right.evaluate((key) => {
    const row = key.parentElement!.getBoundingClientRect();
    const box = key.getBoundingClientRect();
    return {
      clearOfRightFade: row.right - box.right,
      top: box.top - row.top,
      bottom: row.bottom - box.bottom,
      outline: getComputedStyle(key).outlineWidth,
    };
  });
  // Clear of the 40px fade, and room inside the scroll box for a 3px outline
  // drawn 2px out.
  expect(boxes.clearOfRightFade).toBeGreaterThanOrEqual(39.5);
  expect(boxes.top).toBeGreaterThanOrEqual(5);
  expect(boxes.bottom).toBeGreaterThanOrEqual(5);
  await clearSentInput(page);
  await page.keyboard.press("Enter");
  expect(await sentInput(page)).toBe("\x1b[C");
});

test("A-19: a stored copy of the old default loads as the new default", async ({ page }) => {
  const { bar } = await connect(page, {
    keyBarKeys: [
      "ctrl",
      "esc",
      "tab",
      "enter",
      "up",
      "down",
      "backspace",
      "shift-tab",
      "alt",
      "ctrl-c",
      "left",
      "right",
      "ctrl-d",
      "ctrl-z",
      "home",
      "end",
      "pipe",
      "slash",
      "tilde",
      "dash",
      "text-smaller",
      "text-larger",
    ],
  });
  const names = await bar
    .getByTestId("key-bar-row")
    .getByRole("button")
    .evaluateAll((buttons) =>
      buttons.map((button) => button.getAttribute("aria-label") ?? button.textContent),
    );
  expect(names).toEqual(DEFAULT_NAMES);
});

test("A-20: a short custom order fits, has no fade, and a drag on it moves nothing", async ({
  page,
}) => {
  await captureSessionInput(page);
  const { row } = await connect(page, { keyBarKeys: ["tilde", "ctrl", "up", "enter", "esc"] });
  const names = await row
    .getByRole("button")
    .evaluateAll((buttons) =>
      buttons.map((button) => button.getAttribute("aria-label") ?? button.textContent),
    );
  expect(names).toEqual(["Tilde", "ctrl", "Up arrow", "Enter", "Escape"]);
  expect(await row.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
  expect(await fades(page)).toEqual({ before: false, after: false, mask: "none" });

  const pageBefore = await page.evaluate(() => [
    window.scrollX,
    window.visualViewport?.offsetLeft ?? 0,
  ]);
  await clearSentInput(page);
  await touchDrag(page, await centre(page, "Up arrow"), { x: -60, y: 0 });
  expect(await scrollLeft(page)).toBe(0);
  expect(await sentInput(page)).toBe("");
  expect(
    await page.evaluate(() => [window.scrollX, window.visualViewport?.offsetLeft ?? 0]),
  ).toEqual(pageBefore);
});

test("A-21: the key bar editor marks the keys in view without sliding", async ({ page }) => {
  await connect(page);
  await page.getByRole("button", { name: "Actions" }).tap();
  await page
    .getByRole("group", { name: "Actions" })
    .getByRole("button", { name: "Settings" })
    .tap();
  await page.getByRole("button", { name: "Edit key bar" }).tap();
  await expect(
    page.getByText("The row shows keys in this order. Slide it sideways to reach the rest."),
  ).toBeVisible();
  const items = await page
    .locator(".key-editor__list > li")
    .evaluateAll((list) => list.map((item) => item.textContent ?? ""));
  expect(items.findIndex((text) => text.includes("Below this line: slide the key bar"))).toBe(6);
  await expect(page.getByText(/More keys/)).toHaveCount(0);
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`A-22: fades sit over the bar with no scrollbar (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    const { bar, row } = await connect(page);
    const scrollbar = await row.evaluate((element) => element.offsetHeight - element.clientHeight);
    expect(scrollbar).toBe(0);
    await bar.screenshot({
      path: `${process.env.KEYBAR_SHOTS ?? test.info().outputDir}/row-${colorScheme}-rest.png`,
    });
    await row.evaluate((element) => {
      element.scrollLeft = 150;
    });
    await settle(page);
    expect(await fades(page)).toMatchObject({ before: true, after: true });
    await bar.screenshot({
      path: `${process.env.KEYBAR_SHOTS ?? test.info().outputDir}/row-${colorScheme}-slid.png`,
    });
  });
}

test("Actions fits at 320px and a single tap switches from Clipboard to About", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 520 });
  await connect(page);
  await page.getByRole("button", { name: "Actions" }).tap();
  const menu = page.getByRole("group", { name: "Actions" });
  await menu.getByRole("button", { name: "Clipboard" }).tap();
  await expect(menu.getByLabel("Paste here")).toBeVisible();
  expect.soft(await menu.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
  const files = (await menu.getByRole("button", { name: "Files" }).boundingBox())!;
  await touchDrag(page, { x: files.x + 40, y: files.y + 40 }, { x: 0, y: -75 });
  expect(await menu.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  await expect(menu.getByLabel("Paste here")).toBeVisible();
  await menu.getByRole("button", { name: "About" }).tap();
  await expect(menu.getByText("Version", { exact: true })).toBeVisible();
  await expect(menu.getByLabel("Paste here")).toBeHidden();
  await menu.getByRole("button", { name: "Clipboard" }).tap();
  await expect(menu.getByLabel("Paste here")).toBeVisible();
  await expect(menu.getByText("Version", { exact: true })).toBeHidden();
});
