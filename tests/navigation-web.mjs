import assert from "node:assert/strict";

// Sample rendered styles from the intercepted web export. Wait for the new
// page to settle independently of lazy route loading and the pill animation.
export async function checkMotion(page, language) {
  async function sample(target, interrupt) {
    return page.evaluate(
      async ({ target, interrupt }) => {
        const tabs = [...document.querySelectorAll('[role="tab"]')];
        const pill = document.querySelector('[data-testid="bottom-pill"]');
        const body = () =>
          document.querySelector('[data-testid="workspace-page"]');
        const before = body();
        const tab = tabs[interrupt ?? target];
        const [active, inactive] = tab.firstElementChild.children;
        const frame = () => {
          const { x, width } = pill.getBoundingClientRect();
          const page = body();
          const rect = tab.getBoundingClientRect();
          return {
            x: x + width / 2,
            width,
            tabWidth: rect.width,
            center: rect.x + rect.width / 2,
            opacity:
              page && page !== before
                ? Number(getComputedStyle(page).opacity)
                : null,
            active: Number(getComputedStyle(active).opacity),
            inactive: Number(getComputedStyle(inactive).opacity),
          };
        };
        const frames = [frame()];
        const start = performance.now();
        let retargeted = false;
        tabs[target].click();
        while (performance.now() - start < 4000) {
          await new Promise(requestAnimationFrame);
          const f = frame();
          frames.push(f);
          if (
            interrupt !== undefined &&
            !retargeted &&
            Math.abs(f.x - frames[0].x) > 1
          ) {
            tabs[interrupt].click();
            retargeted = true;
          }
          if (f.opacity === 1 && f.active === 1 && Math.abs(f.x - f.center) < 1)
            break;
        }
        return frames;
      },
      { target, interrupt },
    );
  }

  const settled = (frames) => {
    const end = frames.at(-1);
    assert.ok(Math.abs(end.x - end.center) < 1, "pill lands on destination");
    assert.equal(end.opacity, 1);
    assert.equal(end.active, 1);
    assert.equal(end.inactive, 0);
  };
  const fullSlide = (frames) => {
    settled(frames);
    const start = frames[0],
      end = frames.at(-1);
    assert.ok(start.x < end.x);
    assert.ok(
      frames.some((f) => f.width > Math.max(start.width, end.width)),
      "pill stretches",
    );
    assert.ok(
      frames.some(
        (f) => f.tabWidth > start.tabWidth && f.tabWidth < end.tabWidth,
      ),
      "tab expands",
    );
    assert.ok(
      frames.some(
        (f) =>
          f.active > 0 &&
          f.active < 1 &&
          Math.abs(f.active + f.inactive - 1) < 0.001,
      ),
      "icon and label crossfade",
    );
    assert.ok(
      frames.some((f) => f.opacity > 0 && f.opacity < 1),
      "destination fades in",
    );
  };
  await page.waitForTimeout(300);
  fullSlide(await sample(4)); // LTR Home to Account
  await page.waitForURL(/\/account$/);
  await language("fa-IR");
  await page.getByRole("tab", { name: "خانه", exact: true }).waitFor();
  await page.waitForTimeout(250);
  fullSlide(await sample(0)); // RTL Account to Home
  await page.waitForURL(/\/support$/);
  await language("en-US");
  await page.getByRole("tab", { name: "Home", exact: true }).waitFor();
  await page.waitForTimeout(250);
  settled(await sample(3, 1)); // Interrupt Tickets with Orders
  await page.waitForURL(/tab=orders/);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.waitForTimeout(150);
  const reduced = await sample(0);
  settled(reduced);
  assert.ok(reduced.every((f) => f.opacity === null || f.opacity === 1));
  assert.ok(reduced.every((f) => f.active === 0 || f.active === 1));
  assert.ok(
    reduced.every((f) =>
      [reduced[0].x, reduced.at(-1).x].some((x) => Math.abs(f.x - x) < 1),
    ),
  );
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.waitForTimeout(150);
  console.log(
    "Page fade, sliding pill, icon crossfade, RTL, interruption and reduced motion passed",
  );
}
