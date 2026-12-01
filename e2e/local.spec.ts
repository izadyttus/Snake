import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

// Build testowy (maxTurns 3) robi globalSetup z playwright.local.config.ts.
const FILE = pathToFileURL(path.resolve(__dirname, '..', 'client/dist-local-test/snake.html')).href;
const MAX_TURNS = 3;

const curtain = (page: Page) => page.locator('.curtain');
const confirmBtn = (page: Page) => page.getByRole('button', { name: 'Zatwierdź' });

async function start(page: Page, nicks: string[] = []): Promise<void> {
  await page.goto(FILE);
  if (nicks.length === 3) await page.getByRole('button', { name: '3', exact: true }).click();
  for (const [i, n] of nicks.entries()) await page.locator(`#nick${i + 1}`).fill(n);
  await page.getByRole('button', { name: 'Graj' }).click();
}

/** Czeka na zasłonę danego gracza i tury, potem ją zdejmuje (po blokadzie przed przypadkowym kliknięciem). */
async function reveal(page: Page, nick: string, turn: number): Promise<void> {
  await expect(curtain(page)).toBeVisible();
  await expect(curtain(page).locator('.nick')).toHaveText(nick);
  await expect(curtain(page)).toContainText(`Tura ${turn}/${MAX_TURNS}`);
  await expect(async () => {
    await page.getByRole('button', { name: 'Pokaż planszę' }).click();
    await expect(curtain(page)).toBeHidden({ timeout: 300 });
  }).toPass();
  await expect(page.locator('.players li.me')).toContainText(nick);
}

/** Pełna tura: każdy gracz po kolei — zasłona, wybór (opcjonalnie), zatwierdzenie. */
async function playTurn(page: Page, nicks: string[], turn: number, key?: string): Promise<void> {
  for (const [i, nick] of nicks.entries()) {
    await reveal(page, nick, turn);
    if (key) await page.keyboard.press(key);
    if (i % 2 === 0) await confirmBtn(page).click(); else await page.keyboard.press('Enter');
  }
}

test('no network requests', async ({ page }) => {
  const urls: string[] = [];
  page.on('request', r => urls.push(r.url()));
  await start(page);
  await playTurn(page, ['Gracz 1', 'Gracz 2'], 1);
  await reveal(page, 'Gracz 1', 2);
  expect(urls.length).toBeGreaterThan(0);
  expect(urls.filter(u => !u.startsWith('file:') && !u.startsWith('data:'))).toEqual([]);
});

test('2 players play to the end', async ({ page }) => {
  const nicks = ['Gracz 1', 'Gracz 2'];
  await start(page);
  await expect(page.locator('.countdown')).toBeVisible();
  for (let turn = 1; turn <= MAX_TURNS; turn++) await playTurn(page, nicks, turn, turn === 1 ? 'ArrowUp' : undefined);
  await expect(page.getByRole('heading', { name: 'Koniec gry' })).toBeVisible();
  await expect(page.locator('.results tbody tr')).toHaveCount(2);
  await page.getByRole('button', { name: 'Zagraj jeszcze raz' }).click();
  await expect(page.locator('.countdown')).toBeVisible();
  await reveal(page, 'Gracz 1', 1);
  await page.getByRole('button', { name: 'Zakończ partię' }).click();
  await page.getByRole('button', { name: 'Tak' }).click();
  await expect(page.getByRole('button', { name: 'Graj' })).toBeVisible();
});

test('3 players: curtain order', async ({ page }) => {
  const nicks = ['Ania', 'Bartek', 'Celina'];
  await start(page, nicks);
  await playTurn(page, nicks, 1);
  await reveal(page, 'Ania', 2);
});

test('chosen direction of the previous player is not shown to the next one', async ({ page }) => {
  await start(page);
  await reveal(page, 'Gracz 1', 1);
  await page.keyboard.press('ArrowUp');
  await expect(page.locator('.controls .dir.on')).toHaveCount(1);
  await confirmBtn(page).click();
  await reveal(page, 'Gracz 2', 1);
  await expect(page.locator('.controls .dir.on')).toHaveCount(0);
});

test('double click on Zatwierdź does not reveal next player', async ({ page }) => {
  await start(page);
  await reveal(page, 'Gracz 1', 1);
  await confirmBtn(page).dblclick();
  await expect(curtain(page).locator('.nick')).toHaveText('Gracz 2');
  await page.waitForTimeout(600);
  await expect(curtain(page)).toBeVisible();
  await expect(curtain(page).locator('.nick')).toHaveText('Gracz 2');
});

test('curtain keeps keyboard focus away from the board', async ({ page }) => {
  await start(page);
  await expect(curtain(page)).toBeVisible();
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => !!document.activeElement?.closest('.game'))).toBe(false);
  }
});

test('quit dialog: no stacking, Escape closes, Tak goes to start', async ({ page }) => {
  await start(page);
  await reveal(page, 'Gracz 1', 1);
  const quit = page.getByRole('button', { name: 'Zakończ partię' });
  await quit.click();
  await quit.dispatchEvent('click');   // drugie kliknięcie wprost w przycisk (pod nakładką)
  await expect(page.locator('.modal')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(page.locator('.modal')).toHaveCount(0);
  await expect(curtain(page)).toBeHidden();
  await quit.click();
  await page.getByRole('button', { name: 'Tak' }).click();
  await expect(page.getByRole('button', { name: 'Graj' })).toBeVisible();
  await expect(curtain(page)).toBeHidden();
});

test('turn result stays on screen before the next curtain; HUD names the chooser', async ({ page }) => {
  await start(page, ['Ania', 'Bartek']);
  await reveal(page, 'Ania', 1);
  await expect(page.locator('.hud .chooser')).toHaveText('Wybiera: Ania');
  await confirmBtn(page).click();
  await reveal(page, 'Bartek', 1);
  await expect(page.locator('.hud .chooser')).toHaveText('Wybiera: Bartek');
  await confirmBtn(page).click();
  await page.waitForTimeout(700);
  await expect(curtain(page)).toBeHidden();
  await expect(page.locator('.hud .chooser')).toBeHidden();
  await expect(curtain(page).locator('.nick')).toHaveText('Ania');
  await expect(curtain(page)).toBeVisible();
});

test('curtain: Zakończ partię quits without revealing the board', async ({ page }) => {
  await start(page);
  await expect(curtain(page)).toBeVisible();
  await curtain(page).getByRole('button', { name: 'Zakończ partię' }).click();
  await page.getByRole('button', { name: 'Nie' }).click();
  await expect(curtain(page)).toBeVisible();
  await curtain(page).getByRole('button', { name: 'Zakończ partię' }).click();
  await page.getByRole('button', { name: 'Tak' }).click();
  await expect(page.getByRole('button', { name: 'Graj' })).toBeVisible();
  await expect(curtain(page)).toBeHidden();
});

test('quit dialog pauses the countdown clock', async ({ page }) => {
  await start(page);
  await expect(page.locator('.countdown')).toHaveText('3');
  await page.getByRole('button', { name: 'Zakończ partię' }).click();
  await page.waitForTimeout(3500);
  await page.getByRole('button', { name: 'Nie' }).click();
  await expect(curtain(page)).toBeHidden();
  await expect(page.locator('.countdown')).toBeVisible();
  await expect(page.locator('.countdown')).not.toHaveText('1');
  await expect(curtain(page)).toBeVisible();
});

test.describe('phone', () => {
  test.use({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true });

  test('phone 375px: no horizontal scroll, buttons visible', async ({ page }) => {
    const noHScroll = () => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
    await start(page);
    expect(await noHScroll()).toBe(true);
    await expect(page.getByRole('button', { name: 'Pokaż planszę' })).toBeInViewport();
    expect(await noHScroll()).toBe(true);
    await reveal(page, 'Gracz 1', 1);
    for (const name of ['w górę', 'w lewo', 'w dół', 'w prawo', 'Zatwierdź']) {
      await expect(page.getByRole('button', { name, exact: true })).toBeInViewport({ ratio: 1 });
    }
    expect(await noHScroll()).toBe(true);
    await page.getByRole('button', { name: 'w górę' }).tap();
    await expect(page.locator('.controls .dir.on')).toHaveCount(1);
    await confirmBtn(page).tap();
    await reveal(page, 'Gracz 2', 1);
  });
});

test('no console errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(e.message));
  await start(page);
  await playTurn(page, ['Gracz 1', 'Gracz 2'], 1, 'ArrowDown');
  await reveal(page, 'Gracz 1', 2);
  expect(errors).toEqual([]);
});
