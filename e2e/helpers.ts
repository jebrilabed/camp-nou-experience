import { expect, type Page } from '@playwright/test';

export interface Bridge {
  sectionMeshCount(): number;
  sectionIds(): string[];
  meshByName(n: string): { visible: boolean } | null;
  countByName(n: string): number;
  pointForSection(id: string): { x: number; y: number } | null;
  rig(): { position(): number[]; target(): number[]; fov(): number; firstPerson(): boolean; isTweening(): boolean; isAutoRotating(): boolean; setAutoRotate(on: boolean): void } | null;
}

/** Collects anything that looks like a bug: console errors, uncaught exceptions, failed requests. */
export function watchProblems(page: Page) {
  const problems: string[] = [];
  page.on('console', (m) => {
    // "Failed to load resource" has no URL; real failed requests are reported (with URL) below.
    if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) problems.push('console.error: ' + m.text());
  });
  page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
  page.on('requestfailed', (r) => {
    // Google Fonts may be unreachable on offline machines/CI; that is cosmetic only.
    if (!/fonts\.(googleapis|gstatic)\.com/.test(r.url())) problems.push('requestfailed: ' + r.url());
  });
  return problems;
}

export async function openApp(page: Page) {
  await page.goto('/');
  await page.waitForFunction(() => (window as any).__campNou?.sectionMeshCount() === 36, null, { timeout: 30_000 });
  await waitForCameraIdle(page);
}

export async function waitForCameraIdle(page: Page) {
  await page.waitForFunction(() => {
    const r = (window as any).__campNou?.rig();
    return !!r && !r.isTweening();
  }, null, { timeout: 30_000 });
}

export const rig = (page: Page) =>
  page.evaluate(() => {
    const r = (window as any).__campNou.rig();
    return { pos: r.position() as number[], tgt: r.target() as number[], fov: r.fov() as number, first: r.firstPerson() as boolean, auto: r.isAutoRotating() as boolean };
  });

/** Where on screen (client pixels) a click would hit the given section. */
export async function sectionPoint(page: Page, id: string) {
  await page.evaluate(() => (window as any).__campNou.rig().setAutoRotate(false));
  const p = await page.evaluate((sid) => (window as any).__campNou.pointForSection(sid), id);
  expect(p, `section ${id} should be visible on screen`).not.toBeNull();
  return p as { x: number; y: number };
}

/** Looks at the real pixels of the 3D canvas and reports what colours are on screen. */
export async function analyseCanvas(page: Page) {
  const buf = await page.getByTestId('stadium-canvas').screenshot();
  return page.evaluate(async (b64) => {
    const img = new Image();
    img.src = 'data:image/png;base64,' + b64;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const g = c.getContext('2d')!;
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    let blue = 0, garnet = 0, green = 0, gold = 0, bg = 0, n = 0;
    const seen = new Set<number>();
    for (let i = 0; i < d.length; i += 16) {
      const r = d[i], gr = d[i + 1], b = d[i + 2];
      n++;
      seen.add(((r >> 4) << 8) | ((gr >> 4) << 4) | (b >> 4));
      if (r < 24 && gr < 28 && b < 45) bg++;
      else if (b > r + 50 && b > gr + 20) blue++;
      else if (r > gr + 60 && r > b + 30 && b > 30) garnet++;
      else if (gr > r + 25 && gr > b + 25) green++;
      else if (r > 180 && gr > 140 && b < 80) gold++;
    }
    return { samples: n, distinctColours: seen.size, blue: blue / n, garnet: garnet / n, green: green / n, gold: gold / n, background: bg / n };
  }, buf.toString('base64'));
}
