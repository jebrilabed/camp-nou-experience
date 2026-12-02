import { expect, test } from '@playwright/test';
import { analyseCanvas, openApp, rig, sectionPoint, waitForCameraIdle, watchProblems } from './helpers';

const SHOTS = 'docs/test-results/screenshots';
const choose = (page: import('@playwright/test').Page, opponent: string) => page.getByText(new RegExp(opponent)).click();

test.describe('3D scene in a real browser (WebGL)', () => {
  test('loads with no console errors and builds all 36 section meshes', async ({ page }) => {
    const problems = watchProblems(page);
    await openApp(page);
    const ids = await page.evaluate(() => (window as any).__campNou.sectionIds());
    expect(ids).toHaveLength(36);
    expect(new Set(ids).size).toBe(36);
    expect([ids[0], ids[11], ids[12], ids[35]]).toEqual(['101', '112', '201', '312']);
    expect(problems).toEqual([]);
  });

  test('actually draws the stadium (not a blank canvas) with the Barça blue/garnet palette', async ({ page }) => {
    await openApp(page);
    const a = await analyseCanvas(page);
    console.log('overview pixels:', JSON.stringify(a));
    expect(a.distinctColours).toBeGreaterThan(60);
    expect(a.blue).toBeGreaterThan(0.01);
    expect(a.garnet).toBeGreaterThan(0.005);
    expect(a.green).toBeGreaterThan(0.002); // the pitch
    expect(a.background).toBeLessThan(0.9); // not just empty sky
    await page.screenshot({ path: `${SHOTS}/01-overview-desktop.png` });
  });

  test('intro fly-in ends on a slowly rotating overview', async ({ page }) => {
    await openApp(page);
    const r = await rig(page);
    expect(r.first).toBe(false);
    expect(r.auto).toBe(true);
    expect(r.fov).toBeCloseTo(50, 1);
    const [x, y, z] = r.pos;
    expect(Math.hypot(x, z)).toBeCloseTo(Math.hypot(0, 190), -1); // still ~190 m out
    expect(y).toBeCloseTo(135, 0);
  });

  test('dragging orbits the camera the right way, wheel zooms, and a drag never selects a section', async ({ page }) => {
    await openApp(page);
    await choose(page, 'Real Madrid');
    await waitForCameraIdle(page);
    const before = await rig(page);
    const angle = (r: typeof before) => Math.atan2(r.pos[0] - r.tgt[0], r.pos[2] - r.tgt[2]);
    const p = await sectionPoint(page, '203');

    await page.mouse.move(p.x, p.y);
    await page.mouse.down();
    await page.mouse.move(p.x + 90, p.y, { steps: 8 });
    await page.mouse.up();
    const after = await rig(page);
    expect(angle(after)).toBeLessThan(angle(before)); // drag right → camera orbits left (theta decreases)
    expect(after.auto).toBe(false);
    await expect(page.getByText(/Click a section on the 3D stadium/)).toBeVisible(); // drag did not pick

    const dist = (r: typeof before) => Math.hypot(r.pos[0] - r.tgt[0], r.pos[1] - r.tgt[1], r.pos[2] - r.tgt[2]);
    await page.mouse.wheel(0, -600);
    await page.waitForTimeout(100);
    expect(dist(await rig(page))).toBeLessThan(dist(after));
  });

  test('clicking a real section in 3D selects it, highlights it and flies the camera there', async ({ page }) => {
    await openApp(page);
    await choose(page, 'Real Madrid');
    await waitForCameraIdle(page);
    const before = await rig(page);
    const p = await sectionPoint(page, '103');
    await page.mouse.move(p.x, p.y);
    await expect(page.getByRole('tooltip')).toContainText('· 103'); // hover tooltip
    await page.mouse.click(p.x, p.y);
    await expect(page.getByText(/Lower ring · 103/).first()).toBeVisible();
    await expect(page.getByText(/13 of 192 seats free/)).toBeVisible(); // same number as v1.1
    await waitForCameraIdle(page);
    const after = await rig(page);
    expect(after.pos).not.toEqual(before.pos);
    const a = await analyseCanvas(page);
    expect(a.gold).toBeGreaterThan(0.001); // the selected section is painted gold
    await page.screenshot({ path: `${SHOTS}/02-section-selected-desktop.png` });
  });

  test('all 36 sections can be reached with the real mouse (rotating around the stadium)', async ({ page }) => {
    test.setTimeout(300_000);
    await openApp(page);
    await choose(page, 'Sevilla FC');
    await waitForCameraIdle(page);
    const ids: string[] = await page.evaluate(() => (window as any).__campNou.sectionIds());
    const verified = new Set<string>();
    for (let turn = 0; turn < 4 && verified.size < 36; turn++) {
      await page.evaluate(() => (window as any).__campNou.rig().setAutoRotate(false));
      for (const id of ids.filter((i) => !verified.has(i))) {
        const pt = await page.evaluate((sid) => (window as any).__campNou.pointForSection(sid), id);
        if (!pt) continue; // not visible / covered from this angle — try after rotating
        await page.mouse.move(pt.x, pt.y);
        const tip = page.getByRole('tooltip');
        if (await tip.isVisible().catch(() => false)) {
          const text = (await tip.textContent()) ?? '';
          if (text.includes(`· ${id}`)) verified.add(id);
        }
      }
      // rotate ~90 degrees by dragging on empty canvas area, then repeat
      await page.mouse.move(150, 420);
      await page.mouse.down();
      await page.mouse.move(150 + 262, 420, { steps: 10 });
      await page.mouse.up();
    }
    console.log(`sections reached with the real mouse: ${verified.size}/36`);
    expect([...verified].sort()).toEqual([...ids].sort());
  });

  test('view from seat: first-person camera at the seat, drag-to-look is the right way round', async ({ page }) => {
    await openApp(page);
    await choose(page, 'Real Madrid');
    await waitForCameraIdle(page);
    const p = await sectionPoint(page, '103');
    await page.mouse.click(p.x, p.y);
    await waitForCameraIdle(page);
    await page.getByTitle(/^Row/).and(page.locator('button:not([disabled])')).first().click();
    await expect(page.getByText(/1 seat \(max 6\)/)).toBeVisible();
    expect(await page.evaluate(() => (window as any).__campNou.countByName('seat-marker'))).toBe(1);

    await page.getByRole('button', { name: 'View from seat' }).click();
    await page.waitForFunction(() => (window as any).__campNou.rig().firstPerson());
    await waitForCameraIdle(page);
    const seat = await rig(page);
    expect(seat.first).toBe(true);
    expect(seat.fov).toBeCloseTo(62, 0);
    expect(seat.tgt).toEqual([expect.closeTo(0, 3), expect.closeTo(2, 3), expect.closeTo(0, 3)]); // looking at the pitch centre
    await page.screenshot({ path: `${SHOTS}/03-view-from-seat-desktop.png` });

    const fwd = (r: typeof seat) => r.tgt.map((v, i) => v - r.pos[i]);
    const f0 = fwd(seat);
    const right0 = [-f0[2], 0, f0[0]]; // forward x up(0,1,0) = screen right
    const norm = Math.hypot(...right0);
    await page.mouse.move(600, 400);
    await page.mouse.down();
    await page.mouse.move(690, 400, { steps: 6 }); // drag RIGHT
    await page.mouse.up();
    const f1 = fwd(await rig(page));
    const turned = (f1[0] * right0[0] + f1[1] * right0[1] + f1[2] * right0[2]) / norm / Math.hypot(...f1);
    expect(turned).toBeLessThan(0); // head turned LEFT

    await page.mouse.wheel(0, 300); // wheel zooms by field of view
    await page.waitForTimeout(100);
    expect((await rig(page)).fov).toBeGreaterThan(62);
  });

  test('quick-view buttons fly to the same places as v1.1 and the roof toggle works', async ({ page }) => {
    await openApp(page);
    const expected: Record<string, { first: boolean; pos?: number[] }> = {
      Pitchside: { first: true, pos: [-14, 1.8, 38] },
      'Behind goal': { first: true, pos: [-61, 4, 2] },
      Tribuna: { first: true },
      'Gol Sud': { first: true },
      'Upper tier': { first: true },
      Overview: { first: false, pos: [0, 135, 190] },
    };
    for (const [name, e] of Object.entries(expected)) {
      await page.getByRole('button', { name, exact: true }).click();
      await page.waitForTimeout(150);
      await waitForCameraIdle(page);
      const r = await rig(page);
      expect(r.first, name).toBe(e.first);
      if (e.pos) e.pos.forEach((v, i) => expect(r.pos[i], `${name}[${i}]`).toBeCloseTo(v, 0));
    }
    expect(await page.evaluate(() => (window as any).__campNou.meshByName('roof').visible)).toBe(true);
    await page.getByRole('button', { name: /Roof/ }).click();
    expect(await page.evaluate(() => (window as any).__campNou.meshByName('roof').visible)).toBe(false);
    await expect(page.getByRole('button', { name: 'Roof: off' })).toBeVisible();
  });

  test('complete booking in the browser: match → 3D section → 2 seats → pay → tickets', async ({ page }) => {
    const problems = watchProblems(page);
    await openApp(page);
    await choose(page, 'Real Madrid');
    await waitForCameraIdle(page);
    const p = await sectionPoint(page, '103');
    await page.mouse.click(p.x, p.y);
    const free = page.getByTestId('seat-grid').locator('button:not([disabled])');
    await free.nth(0).click();
    await free.nth(1).click();
    expect(await page.evaluate(() => (window as any).__campNou.countByName('seat-marker'))).toBe(2);
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.getByPlaceholder('Full name').fill('Leo Test');
    await page.getByPlaceholder('Email').fill('leo@example.com');
    await page.getByPlaceholder(/Card number/).fill('4242 4242 4242 4242');
    await page.screenshot({ path: `${SHOTS}/04-checkout-desktop.png` });
    await page.getByRole('button', { name: /^Pay/ }).click();
    await expect(page.getByText('Booking confirmed')).toBeVisible();
    await expect(page.getByText(/Row \d+ · Seat \d+/)).toHaveCount(2);
    expect(await page.evaluate(() => (window as any).__campNou.countByName('seat-marker'))).toBe(0);
    await page.screenshot({ path: `${SHOTS}/05-confirmation-desktop.png` });
    await page.getByRole('button', { name: 'Book another match' }).click();
    await expect(page.getByText('Choose a match')).toBeVisible();
    expect(problems).toEqual([]);
  });

  test('mobile layout (iPhone-size): no sideways scroll, panel and 3D both usable', async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    const problems = watchProblems(page);
    await openApp(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await expect(page.getByText('Choose a match')).toBeVisible();
    const box = await page.locator('aside').boundingBox();
    expect(box!.y).toBeGreaterThan(844 * 0.4); // bottom sheet, leaves the stadium visible
    await choose(page, 'Real Madrid');
    await waitForCameraIdle(page);
    await page.screenshot({ path: `${SHOTS}/06-overview-mobile.png` });
    expect(problems).toEqual([]);
    await ctx.close();
  });

  test('frame-rate sample (software rendering — informational only)', async ({ page }) => {
    await openApp(page);
    const fps = await page.evaluate(
      () => new Promise<number>((res) => { let n = 0; const t0 = performance.now(); const tick = () => { n++; performance.now() - t0 < 2000 ? requestAnimationFrame(tick) : res((n * 1000) / (performance.now() - t0)); }; tick(); }),
    );
    console.log('software-GL frame rate (NOT representative of real GPUs):', fps.toFixed(1), 'fps');
    expect(fps).toBeGreaterThan(1);
  });
});
