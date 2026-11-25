import { devices, expect, test } from '@playwright/test';
import type { Browser, BrowserContext, Page } from '@playwright/test';

const PERMS = ['clipboard-read', 'clipboard-write'];

async function newPlayer(browser: Browser, opts: Parameters<Browser['newContext']>[0] = {}): Promise<{ ctx: BrowserContext; page: Page }> {
  const ctx = await browser.newContext({ permissions: PERMS, ...opts });
  return { ctx, page: await ctx.newPage() };
}

async function createRoom(page: Page, nick: string): Promise<string> {
  await page.goto('/');
  await page.getByPlaceholder('Pseudonim').fill(nick);
  await page.getByRole('button', { name: 'Stwórz pokój' }).click();
  await page.getByRole('button', { name: 'Kopiuj link' }).click();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(link).toContain('?room=');
  return link;
}

async function joinByLink(page: Page, link: string, nick: string): Promise<void> {
  await page.goto(link);
  await page.getByPlaceholder('Pseudonim').fill(nick);
  await page.getByRole('button', { name: 'Dołącz', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Kopiuj link' })).toBeVisible();
}

/** Pierwszy gracz (gospodarz) tworzy pokój, reszta dołącza z linku, gospodarz startuje. */
async function startGame(browser: Browser, nicks: string[]): Promise<{ pages: Page[]; ctxs: BrowserContext[] }> {
  const players: { ctx: BrowserContext; page: Page }[] = [];
  for (let i = 0; i < nicks.length; i++) players.push(await newPlayer(browser));
  const link = await createRoom(players[0]!.page, nicks[0]!);
  for (let i = 1; i < nicks.length; i++) await joinByLink(players[i]!.page, link, nicks[i]!);
  await players[0]!.page.getByRole('button', { name: 'Start', exact: true }).click();
  return { pages: players.map(p => p.page), ctxs: players.map(p => p.ctx) };
}

const playerRow = (page: Page, nick: string) => page.locator('.players li').filter({ hasText: nick });
const timerSeconds = async (page: Page): Promise<number> => parseInt((await page.locator('.timer').textContent()) ?? '', 10);

test('main path: lobby, game, choice marker, ranking, rematch', async ({ browser }) => {
  const { pages: [a, b, c], ctxs } = await startGame(browser, ['Ala', 'Bob', 'Cez']);
  for (const p of [a!, b!, c!]) await expect(p.locator('.turn')).toHaveText('Tura 1/5');

  await a!.keyboard.press('ArrowUp'); // przyciski kierunków są tylko na ekranach dotykowych
  await expect(playerRow(b!, 'Ala')).toContainText('wybrał');

  // licznik u B maleje: liczy się tylko spadek zaobserwowany w obrębie jednej tury (przy zmianie tury baza jest ustalana od nowa)
  let base = { label: await b!.locator('.turn').textContent(), secs: await timerSeconds(b!) };
  await expect.poll(async () => {
    const label = await b!.locator('.turn').textContent();
    const secs = await timerSeconds(b!);
    if (label !== base.label) { base = { label, secs }; return false; }
    return secs < base.secs;
  }, { timeout: 8000 }).toBe(true);

  for (const p of [a!, b!, c!]) await expect(p.getByRole('heading', { name: 'Koniec gry' })).toBeVisible({ timeout: 30_000 });
  for (const p of [a!, b!, c!]) await expect(p.locator('table.results tbody tr')).toHaveCount(3);

  await a!.getByRole('button', { name: 'Rewanż' }).click();
  for (const p of [a!, b!, c!]) await expect(p.locator('.turn')).toHaveText('Tura 1/5');
  await Promise.all(ctxs.map(x => x.close()));
});

test('held key: stays connected and the choice is registered', async ({ browser }) => {
  const { pages: [a, b], ctxs } = await startGame(browser, ['Ala', 'Bob']);
  await expect(a!.locator('.turn')).toHaveText('Tura 1/5');
  // powtarzane keydown jak przy przytrzymanym klawiszu (tura trwa 2 s); liczymy zdarzenia z repeat=true
  await a!.evaluate(() => {
    const w = window as unknown as { __rep: number };
    w.__rep = 0;
    addEventListener('keydown', e => { if (e.repeat) w.__rep++; });
  });
  const seen = expect(playerRow(a!, 'Ala')).toContainText('wybrał');
  const end = Date.now() + 2000;
  while (Date.now() < end) { await a!.keyboard.down('ArrowUp'); await a!.waitForTimeout(30); }
  await a!.keyboard.up('ArrowUp');
  await seen;
  expect(await a!.evaluate(() => (window as unknown as { __rep: number }).__rep)).toBeGreaterThan(10);
  await expect(a!.getByText('Łączę ponownie…')).toHaveCount(0);
  await expect(playerRow(a!, 'Ala')).not.toContainText('rozłączony');
  await expect(playerRow(b!, 'Ala')).not.toContainText('rozłączony');
  // wybór nadal działa w kolejnej turze
  await expect(a!.locator('.turn')).toHaveText(/Tura [2-5]\/5/);
  await a!.keyboard.press('ArrowLeft');
  await expect(playerRow(b!, 'Ala')).toContainText('wybrał');
  await Promise.all(ctxs.map(x => x.close()));
});

test('cold start: waking message, then start screen without reload', async ({ page }) => {
  const t0 = Date.now();
  await page.route('**/health', route => (Date.now() - t0 < 5000 ? route.abort('connectionrefused') : route.continue()));
  await page.goto('/');
  await page.getByPlaceholder('Pseudonim').fill('Ala');
  await page.getByRole('button', { name: 'Stwórz pokój' }).click();
  await expect(page.getByText('Budzę serwer…')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Kopiuj link' })).toBeVisible({ timeout: 30_000 });
});

test('reconnect: reload keeps the same member in the same game', async ({ browser }) => {
  const { pages: [a, b], ctxs } = await startGame(browser, ['Ala', 'Bob']);
  await expect(b!.locator('.turn')).toHaveText('Tura 1/5');
  const storage = () => b!.evaluate(() => JSON.stringify(Object.entries(localStorage).sort()));
  const color = (p: Page) => playerRow(p, 'Bob').locator('.swatch').evaluate(e => (e as HTMLElement).style.background);
  const tokenBefore = await storage();
  const colorBefore = await color(a!);
  expect(tokenBefore).toContain('snake.token.');

  await b!.reload();
  await expect(b!.locator('.board')).toBeVisible();
  await expect(playerRow(b!, 'Bob')).toHaveCount(1);
  await expect(playerRow(b!, 'Bob')).not.toContainText('rozłączony');
  await expect(b!.locator('.players li')).toHaveCount(2);
  await expect(a!.locator('.players li')).toHaveCount(2);
  await expect(playerRow(a!, 'Bob')).toHaveCount(1);
  await expect(playerRow(a!, 'Bob')).not.toContainText('rozłączony');
  expect(await storage()).toBe(tokenBefore); // ten sam token => wznowienie, nie nowy członek
  expect(await color(a!)).toBe(colorBefore);
  expect(await color(b!)).toBe(colorBefore);
  await expect(b!.getByRole('heading', { name: 'Koniec gry' })).toBeVisible({ timeout: 30_000 });
  await Promise.all(ctxs.map(x => x.close()));
});

test('mobile: no page scroll and the up button works', async ({ browser }) => {
  const host = await newPlayer(browser);
  const link = await createRoom(host.page, 'Ala');
  const mobile = await newPlayer(browser, devices['Pixel 7']);
  await joinByLink(mobile.page, link, 'Bob');
  await host.page.getByRole('button', { name: 'Start', exact: true }).click();
  const p = mobile.page;
  await expect(p.locator('.turn')).toHaveText('Tura 1/5');
  expect(await p.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight)).toBe(true);
  await p.getByRole('button', { name: 'w górę' }).click();
  await expect(playerRow(p, 'Bob')).toContainText('wybrał');
  await host.ctx.close();
  await mobile.ctx.close();
});
