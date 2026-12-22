// Служебный снимок интерфейса для проверки вёрстки: node scripts/capture.mjs
import { chromium } from 'playwright-core';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const APP_URL = process.env.APP_URL || 'http://127.0.0.1:4173/';
const outDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../.preview/');
await mkdir(outDir, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true,
  args: ['--font-render-hinting=none']
});
const errors = [];
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ru-RU' });
const page = await context.newPage();
page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
page.on('pageerror', (error) => errors.push(error.message));
await page.goto(APP_URL, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(600);
await page.screenshot({ path: path.join(outDir, 'mobile-journal.png') });
console.log('errors', errors);
console.log('title', await page.title());
console.log('font', await page.locator('.brand-word').evaluate((el) => getComputedStyle(el).fontFamily));
console.log('scroll', await page.locator('.app-scroll').evaluate((el) => ({ scrollHeight: el.scrollHeight, clientHeight: el.clientHeight })));
await context.close();

const desktop = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, locale: 'ru-RU' });
const desktopPage = await desktop.newPage();
await desktopPage.goto(APP_URL, { waitUntil: 'networkidle' });
await desktopPage.evaluate(() => document.fonts.ready);
await desktopPage.waitForTimeout(600);
await desktopPage.screenshot({ path: path.join(outDir, 'desktop-journal.png') });
await browser.close();
