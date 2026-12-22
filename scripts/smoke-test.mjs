// Полный сценарий «как пользователь»: запускайте при работающем `npm run preview`.
// По умолчанию используется http://127.0.0.1:4173/ ; адрес можно задать через APP_URL.
import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const BASE_URL = process.env.APP_URL || 'http://127.0.0.1:4173/';
const BASE_PATH = new URL(BASE_URL).pathname.endsWith('/')
  ? new URL(BASE_URL).pathname
  : `${new URL(BASE_URL).pathname}/`;
const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const ARTIFACTS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../.preview');
const STORAGE_KEY = 'shtrikh.finance.v1';
await mkdir(ARTIFACTS, { recursive: true });

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'ru-RU',
  timezoneId: 'Europe/Kaliningrad'
});
const page = await context.newPage();
const consoleErrors = [];
page.on('console', (message) => {
  if (message.type() === 'error') consoleErrors.push(message.text());
});
page.on('pageerror', (error) => consoleErrors.push(`pageerror: ${error.message}`));

const norm = (text) => text.replace(/\u00a0|\u202f/g, ' ').replace(/\s+/g, ' ').trim();
let passed = 0;

async function step(title, run) {
  try {
    await run();
    passed += 1;
    console.log(`  ✓ ${title}`);
  } catch (error) {
    console.error(`  ✗ ${title}\n${error.stack}`);
    try {
      await page.screenshot({ path: path.join(ARTIFACTS, 'e2e-failure.png') });
      console.error('Состояние:', await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY));
    } catch {
      // Браузер мог уже закрыться.
    }
    throw error;
  }
}

async function expectText(locator, expected, label = '') {
  await locator.waitFor({ state: 'visible' });
  const actual = norm(await locator.innerText());
  const target = norm(expected);
  assert.ok(actual.includes(target), `${label || 'Текст'} — ожидалось «${target}», получено «${actual}»`);
}

function shownDialogs() {
  return page.locator('.sheet-panel');
}

async function navTo(name) {
  const button = page.getByRole('navigation', { name: 'Основная навигация' }).getByRole('button', { name, exact: true });
  await button.click();
}

async function readState() {
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
}

async function waitForState(predicateSource) {
  await page.waitForFunction(
    ({ key, src }) => {
      const raw = localStorage.getItem(key);
      if (!raw) return false;
      try {
        return new Function('state', `return (${src});`)(JSON.parse(raw));
      } catch {
        return false;
      }
    },
    { key: STORAGE_KEY, src: predicateSource }
  );
  return readState();
}

try {
  console.log('\nPWA и первый запуск');
  await step('Приложение открывается, шрифты загружены, демо-дневник на месте', async () => {
    const response = await page.goto(BASE_URL, { waitUntil: 'networkidle' });
    assert.equal(response.status(), 200);
    assert.equal(await page.title(), 'Штрих — дневник расходов');
    await page.evaluate(() => document.fonts.ready);
    assert.ok(await page.evaluate(() => document.fonts.check('700 24px "Unbounded Variable"')));
    await expectText(page.locator('.hero-badge'), 'демо-записи');
    await expectText(page.locator('.hero-amount'), '175,84');
    assert.equal(await page.locator('.expense-item').count(), 11);
    assert.equal(await page.locator('.error-boundary').count(), 0);
  });

  await step('Манифест PWA, иконки и Service Worker корректны', async () => {
    const href = await page.locator('link[rel="manifest"]').getAttribute('href');
    assert.ok(href, 'В документе нет ссылки на манифест');
    const manifest = await page.evaluate(async (url) => (await fetch(url)).json(), href);
    assert.equal(manifest.name, 'Штрих — дневник расходов');
    assert.equal(manifest.short_name, 'Штрих');
    assert.equal(manifest.display, 'standalone');
    assert.equal(manifest.start_url, BASE_PATH);
    assert.equal(manifest.scope, BASE_PATH);
    assert.equal(manifest.theme_color, '#F3F0E7');
    assert.equal(manifest.icons.length, 3);
    assert.ok(manifest.icons.some((icon) => icon.sizes === '512x512' && icon.purpose === 'maskable'));
    const assets = await page.evaluate(async (urls) => {
      const result = [];
      for (const url of urls) {
        const r = await fetch(url);
        const blob = await r.blob();
        result.push({ url, status: r.status, type: r.headers.get('content-type'), size: blob.size });
      }
      return result;
    }, [...manifest.icons.map((icon) => icon.src), `${BASE_PATH}apple-touch-icon.png`, `${BASE_PATH}favicon.svg`]);
    for (const asset of assets) {
      assert.equal(asset.status, 200, `${asset.url} не загрузился`);
      assert.ok(asset.size > 200, `${asset.url} пустой`);
      assert.ok(asset.type.includes(asset.url.endsWith('.svg') ? 'svg' : 'image'), `${asset.url}: тип ${asset.type}`);
    }
    const touch = await page.locator('link[rel="apple-touch-icon"]').getAttribute('href');
    assert.equal(touch, `${BASE_PATH}apple-touch-icon.png`);
    assert.equal(await page.locator('meta[name="apple-mobile-web-app-capable"]').getAttribute('content'), 'yes');
    assert.equal(await page.locator('meta[name="apple-mobile-web-app-title"]').getAttribute('content'), 'Штрих');
    // На холодном HTTPS-деплое установка Service Worker может занять секунды:
    // ready резолвится, когда появился active, но он ещё может быть в состоянии activating.
    await page.waitForFunction(async () => {
      const current = await navigator.serviceWorker.ready;
      return current.active?.state === 'activated';
    }, null, { timeout: 15000 });
    const registration = await page.evaluate(async () => {
      const ready = await navigator.serviceWorker.ready;
      return { scope: ready.scope, state: ready.active?.state };
    });
    assert.equal(registration.scope, new URL(BASE_PATH, new URL(BASE_URL).origin).href);
    assert.equal(registration.state, 'activated');
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), null, { timeout: 10000 });
    const cache = await page.evaluate(async () => {
      const names = await caches.keys();
      let total = 0;
      for (const name of names) total += (await (await caches.open(name)).keys()).length;
      return { names, total };
    });
    assert.ok(cache.total > 10, `Precache подозрительно мал: ${JSON.stringify(cache)}`);
  });

  console.log('\nНастройки курса и очистка примеров');
  await step('Ручной курс: валидация, сохранение 100 ₽ и отключение автообновления', async () => {
    await navTo('Настройки');
    await page.getByRole('heading', { level: 1, name: 'Настройки' }).waitFor();
    const input = page.locator('#manual-rate-input');
    await input.fill('0');
    await page.getByRole('button', { name: 'Применить' }).click();
    await expectText(page.locator('#manual-rate-error'), 'Введите курс больше нуля, например 92,50');
    await input.fill('100');
    await page.getByRole('button', { name: 'Применить' }).click();
    await expectText(page.locator('.toast'), 'Ручной курс сохранён. Автообновление выключено.');
    await expectText(page.locator('.rate-card__number'), '100,00');
    assert.equal(await page.getByRole('switch', { name: 'Автоматически обновлять курс' }).getAttribute('aria-checked'), 'false');
    await expectText(page.locator('.source-chip'), 'Вручную');
    const state = await waitForState("state.rate.value === 100 && state.rate.source === 'manual' && state.rate.autoUpdate === false");
    assert.equal(state.demo, true);
  });

  await step('Очистка примеров открывает пустые состояния дневника, итогов и магазинов', async () => {
    await page.getByRole('button', { name: /^Очистить примеры/ }).click();
    await expectText(page.locator('.toast'), 'Все магазины и расходы удалены');
    const state = await waitForState('state.stores.length === 0 && state.expenses.length === 0 && state.demo === false');
    assert.equal(state.rate.value, 100);
    await navTo('Дневник');
    await page.getByRole('heading', { level: 2, name: 'Первая страница дневника' }).waitFor();
    await expectText(page.locator('.hero-amount'), '0,00');
    await expectText(page.locator('.hero-subline'), 'Пока без трат');
    await expectText(page.locator('.hero-badge'), 'сейчас');
    await navTo('Итоги');
    await page.getByRole('heading', { level: 2, name: 'Пока нечего считать' }).waitFor();
    await navTo('Магазины');
    await page.getByRole('heading', { level: 2, name: 'Здесь появятся ваши магазины' }).waitFor();
  });

  console.log('\nМагазины');
  await step('Создание магазина: пустое название и дубль отклоняются', async () => {
    await page.getByRole('button', { name: 'Создать первый магазин' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('heading', { level: 2, name: 'Новый магазин' }).waitFor();
    await dialog.getByRole('button', { name: 'Создать магазин', exact: true }).click();
    await expectText(page.locator('#store-name-error'), 'Введите название магазина');
    await page.locator('#store-name').fill('Лавка');
    await dialog.getByRole('button', { name: 'Создать магазин', exact: true }).click();
    await expectText(page.locator('.toast'), 'Магазин создан');
    await page.locator('.sheet-panel').waitFor({ state: 'detached' });
    await page.getByRole('button', { name: /^Лавка: 0,00\s€, 0 покупок\. Открыть магазин$/ }).waitFor();
    await page.getByRole('button', { name: /^Добавить магазин/ }).click();
    await page.locator('#store-name').fill('  лавка  ');
    await page.getByRole('dialog').getByRole('button', { name: 'Создать магазин', exact: true }).click();
    await expectText(page.locator('#store-name-error'), 'Магазин с таким названием уже есть');
    assert.equal((await readState()).stores.length, 1);
  });

  await step('Второй магазин с эмодзи и цветом сохраняется', async () => {
    await page.locator('#store-name').fill('Кофейня');
    await page.getByRole('button', { name: 'Эмодзи ☕' }).click();
    await page.getByRole('button', { name: 'Мятный цвет' }).click();
    assert.equal(await page.getByRole('button', { name: 'Эмодзи ☕' }).getAttribute('aria-pressed'), 'true');
    await page.getByRole('dialog').getByRole('button', { name: 'Создать магазин', exact: true }).click();
    await expectText(page.locator('.toast'), 'Магазин создан');
    await page.locator('.sheet-panel').waitFor({ state: 'detached' });
    await page.getByRole('button', { name: /^Кофейня: 0,00\s€, 0 покупок\. Открыть магазин$/ }).waitFor();
    const state = await waitForState('state.stores.length === 2');
    const coffee = state.stores.find((store) => store.name === 'Кофейня');
    assert.equal(coffee.emoji, '☕');
    assert.equal(coffee.tint, 'mint');
    assert.equal(state.stores[0].name, 'Лавка');
    assert.equal(await page.locator('.store-card').count(), 2);
  });

  console.log('\nПервый расход и редактирование');
  await step('Форма расхода: валидация, нормализация суммы, живой пересчёт в евро', async () => {
    await navTo('Дневник');
    await page.getByRole('button', { name: 'Добавить первый расход' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('heading', { level: 2, name: 'Добавить расход' }).waitFor();
    assert.equal(await dialog.locator('.store-chip.is-selected .store-chip__name').innerText(), 'Лавка');
    await dialog.getByRole('button', { name: 'Записать расход', exact: true }).click();
    await expectText(page.locator('#expense-amount-error'), 'Введите сумму больше нуля');
    await page.waitForFunction(() => document.activeElement?.id === 'expense-amount');
    const amount = page.locator('#expense-amount');
    await amount.fill('abc12,345');
    assert.equal(await amount.inputValue(), '12,34');
    await expectText(page.locator('.amount-conversion__result strong'), '0,12 €');
    await expectText(page.locator('.amount-card__rate'), '1 € = 100,00 ₽');
    await amount.fill('1234,56');
    await expectText(page.locator('.amount-conversion__result strong'), '12,35 €');
    await dialog.getByRole('button', { name: 'Кофейня', exact: true }).click();
    assert.equal(await dialog.getByRole('button', { name: 'Кофейня', exact: true }).getAttribute('aria-pressed'), 'true');
    await page.locator('#expense-note').fill('Кофе с подругой: большой латте и круассан');
    await page.locator('#expense-date').fill('2099-01-01T12:00');
    await dialog.getByRole('button', { name: 'Записать расход', exact: true }).click();
    await expectText(page.locator('#expense-date-error'), 'Дата и время не могут быть в будущем');
    assert.equal((await readState()).expenses.length, 0);
    assert.equal(await page.locator('#expense-amount-error').count(), 0);
  });

  await step('Расход сохраняется в рублях и фиксируется в евро по курсу 100', async () => {
    const past = await page.evaluate(() => {
      const d = new Date(Date.now() - 7 * 60_000);
      const pad = (value) => String(value).padStart(2, '0');
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    });
    await page.locator('#expense-date').fill(past);
    await page.getByRole('dialog').getByRole('button', { name: 'Записать расход', exact: true }).click();
    await page.locator('.sheet-panel').waitFor({ state: 'detached' });
    await expectText(page.locator('.toast'), 'Расход записан: 1 234,56 ₽ → 12,35 €');
    await expectText(page.locator('.hero-amount'), '12,35');
    await expectText(page.locator('.hero-badge'), 'сейчас');
    assert.equal(await page.locator('.expense-item').count(), 1);
    const item = page.locator('.expense-item').first();
    for (const text of ['Кофейня', '12,35 €', '1 234,56 ₽', 'Кофе с подругой: большой латте и круассан']) {
      await expectText(item, text, 'Строка расхода');
    }
    const state = await waitForState('state.expenses.length === 1');
    const expense = state.expenses[0];
    const store = state.stores.find((entry) => entry.id === expense.storeId);
    assert.equal(store.name, 'Кофейня');
    assert.equal(expense.amountRub, 1234.56);
    assert.equal(expense.amountEur, 12.35);
    assert.equal(expense.rate, 100);
    assert.equal(expense.note, 'Кофе с подругой: большой латте и круассан');
    assert.ok(Date.parse(expense.spentAt) < Date.now());
  });

  await step('Редактирование суммы, заметки и магазина сохраняет исходный курс', async () => {
    await page.locator('.expense-item').first().click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('heading', { level: 2, name: 'Изменить расход' }).waitFor();
    const amount = dialog.locator('input[name="amount"]');
    assert.equal(await amount.inputValue(), '1234,56');
    assert.equal(await page.locator('#expense-note').inputValue(), 'Кофе с подругой: большой латте и круассан');
    await expectText(page.locator('.amount-card__rate'), '1 € = 100,00 ₽');
    await amount.fill('2000');
    await expectText(page.locator('.amount-conversion__result strong'), '20,00 €');
    await dialog.getByRole('button', { name: 'Лавка', exact: true }).click();
    await page.locator('#expense-note').fill('Ужин с подругой: паста и бокал вина');
    await dialog.getByRole('button', { name: 'Сохранить изменения', exact: true }).click();
    await page.locator('.sheet-panel').waitFor({ state: 'detached' });
    await expectText(page.locator('.toast'), 'Запись обновлена');
    await expectText(page.locator('.hero-amount'), '20,00');
    await expectText(page.locator('.expense-item').first(), 'Ужин с подругой: паста и бокал вина');
    await expectText(page.locator('.expense-item').first(), '2 000,00 ₽');
    const state = await waitForState('state.expenses.length === 1 && state.expenses[0].amountRub === 2000');
    const expense = state.expenses[0];
    assert.ok(expense.id.startsWith('expense-'));
    assert.equal(state.stores.find((entry) => entry.id === expense.storeId).name, 'Лавка');
    assert.equal(expense.amountEur, 20);
    assert.equal(expense.rate, 100);
    assert.equal(expense.note, 'Ужин с подругой: паста и бокал вина');
  });

  console.log('\nНовый курс, вложенная форма и исторические записи');
  await step('Курс 200 ₽ не пересчитывает старую запись', async () => {
    await navTo('Настройки');
    await page.locator('#manual-rate-input').fill('200');
    await page.getByRole('button', { name: 'Применить' }).click();
    await expectText(page.locator('.rate-card__number'), '200,00');
    await waitForState("state.rate.value === 200 && state.rate.autoUpdate === false");
    await navTo('Дневник');
    await expectText(page.locator('.hero-amount'), '20,00');
    assert.equal((await readState()).expenses[0].amountEur, 20);
  });

  await step('Новый магазин из формы расхода: Escape закрывает только верхнюю форму', async () => {
    await page.getByRole('button', { name: 'Записать новый расход' }).click();
    await page.getByRole('dialog').getByRole('heading', { level: 2, name: 'Добавить расход' }).waitFor();
    await page.locator('#expense-amount').fill('2000');
    await expectText(page.locator('.amount-card__rate'), '1 € = 200,00 ₽');
    await expectText(page.locator('.amount-conversion__result strong'), '10,00 €');
    await page.getByRole('dialog').getByRole('button', { name: 'Новый магазин' }).click();
    assert.equal(await shownDialogs().count(), 2, 'Должны быть открыты обе формы');
    await page.locator('.sheet-layer--nested').getByRole('heading', { level: 2, name: 'Новый магазин' }).waitFor();
    await page.keyboard.press('Escape');
    assert.equal(await shownDialogs().count(), 1, 'Escape должен закрыть только форму магазина');
    await page.getByRole('dialog').getByRole('heading', { level: 2, name: 'Добавить расход' }).waitFor();
    assert.equal(await page.locator('#expense-amount').inputValue(), '2000');
    assert.equal((await readState()).stores.length, 2);
  });

  await step('Созданный во вложенной форме магазин сразу выбран для расхода', async () => {
    await page.getByRole('dialog').getByRole('button', { name: 'Новый магазин' }).click();
    const storeDialog = page.locator('.sheet-layer--nested');
    await storeDialog.locator('#store-name').fill('Книжный');
    await storeDialog.getByRole('button', { name: 'Эмодзи 📚' }).click();
    await storeDialog.getByRole('button', { name: 'Медовый цвет' }).click();
    await storeDialog.getByRole('button', { name: 'Создать магазин', exact: true }).click();
    await storeDialog.waitFor({ state: 'detached' });
    await expectText(page.locator('.toast'), 'Магазин создан');
    const dialog = page.getByRole('dialog');
    await expectText(dialog.locator('.store-chip.is-selected .store-chip__name'), 'Книжный');
    assert.equal(await dialog.locator('.store-chip.is-selected').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('#expense-amount').inputValue(), '2000');
    const state = await waitForState("state.stores.length === 3 && state.stores.some((store) => store.name === 'Книжный')");
    const created = state.stores.find((store) => store.name === 'Книжный');
    assert.equal(created.emoji, '📚');
    assert.equal(created.tint, 'butter');
    await page.locator('#expense-note').fill('Роман в мягкой обложке');
    await dialog.getByRole('button', { name: 'Записать расход', exact: true }).click();
    await page.locator('.sheet-panel').waitFor({ state: 'detached' });
    await expectText(page.locator('.toast'), 'Расход записан: 2 000,00 ₽ → 10,00 €');
    await expectText(page.locator('.hero-amount'), '30,00');
    assert.equal(await page.locator('.expense-item').count(), 2);
    const after = await waitForState('state.expenses.length === 2');
    assert.equal(after.expenses[0].amountEur, 20, 'Старая запись не должна была измениться');
    const second = after.expenses[1];
    assert.equal(second.storeId, created.id);
    assert.equal(second.amountRub, 2000);
    assert.equal(second.amountEur, 10);
    assert.equal(second.rate, 200);
    assert.equal(second.note, 'Роман в мягкой обложке');
  });

  console.log('\nИтоги, карточки магазинов и защита данных');
  await step('Итоги месяца считают доли, лидеров и самую крупную покупку', async () => {
    await navTo('Итоги');
    await page.getByRole('heading', { level: 1, name: 'Итоги' }).waitFor();
    await expectText(page.locator('.insights-hero__total'), '30,00 €');
    // Рублёвая подпись итогов — сумма исходных рублей, а не пересчёт по новому курсу.
    await expectText(page.locator('.insights-hero__rub'), '≈ 4 000,00 ₽');
    assert.equal(await page.locator('.category-row').count(), 2);
    const lavka = page.locator('.category-row').filter({ hasText: 'Лавка' });
    const book = page.locator('.category-row').filter({ hasText: 'Книжный' });
    await expectText(lavka, '20,00 €');
    await expectText(lavka, '1 покупка');
    await expectText(lavka, '67%');
    await expectText(book, '10,00 €');
    await expectText(book, '33%');
    assert.deepEqual(await page.locator('.category-row__name').allInnerTexts(), ['Лавка', 'Книжный']);
    await expectText(page.locator('.highlight-card--lime'), 'Больше всего трат');
    await expectText(page.locator('.highlight-card--lime'), '20,00 €');
    await expectText(page.locator('.highlight-card--paper'), 'Самая крупная покупка');
    await expectText(page.locator('.highlight-card--paper'), 'Ужин с подругой: паста и бокал вина');
    const chartName = await page.locator('.insights-hero svg').getAttribute('aria-label');
    assert.match(chartName, /^Диаграмма расходов по магазинам за /);
  });

  await step('Магазины показывают общие суммы и число покупок', async () => {
    await navTo('Магазины');
    assert.equal(await page.locator('.store-card').count(), 3);
    for (const name of [
      /^Лавка: 20,00\s€, 1 покупка\. Открыть магазин$/,
      /^Кофейня: 0,00\s€, 0 покупок\. Открыть магазин$/,
      /^Книжный: 10,00\s€, 1 покупка\. Открыть магазин$/
    ]) {
      await page.getByRole('button', { name }).waitFor();
    }
    await expectText(page.locator('.stores-summary'), '30,00 €');
  });

  await step('Карточка магазина: история, защита от удаления и возврат по Escape', async () => {
    await page.getByRole('button', { name: /^Книжный: 10,00\s€, 1 покупка\. Открыть магазин$/ }).click();
    let dialog = page.getByRole('dialog');
    await dialog.getByRole('heading', { level: 2, name: 'Книжный' }).waitFor();
    await expectText(dialog.locator('.store-detail-stats'), '10,00 €');
    await expectText(dialog.locator('.store-detail-stats'), '2 000,00 ₽');
    await expectText(dialog.locator('.store-detail-hero p'), '1 покупка в дневнике');
    assert.equal(await dialog.locator('.history-row').count(), 1);
    await expectText(dialog.locator('.history-row'), 'Роман в мягкой обложке');
    await dialog.getByRole('button', { name: 'Изменить', exact: true }).click();
    dialog = page.getByRole('dialog');
    await dialog.getByRole('heading', { level: 2, name: 'Изменить магазин' }).waitFor();
    await expectText(dialog.locator('.danger-hint'), 'В магазине 1 запись');
    assert.equal(await dialog.getByRole('button', { name: 'Удалить магазин' }).count(), 0);
    await page.keyboard.press('Escape');
    await page.getByRole('dialog').getByRole('heading', { level: 2, name: 'Книжный' }).waitFor();
    await page.keyboard.press('Escape');
    await page.locator('.sheet-panel').waitFor({ state: 'detached' });
  });

  await step('Пустой магазин удаляется после подтверждения', async () => {
    await page.getByRole('button', { name: /^Кофейня: 0,00\s€, 0 покупок\. Открыть магазин$/ }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Изменить', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('button', { name: 'Удалить магазин' }).click();
    await expectText(dialog.locator('.inline-confirm'), 'Удалить магазин «Кофейня»?');
    await dialog.getByRole('button', { name: 'Удалить', exact: true }).click();
    await page.locator('.sheet-panel').waitFor({ state: 'detached' });
    await expectText(page.locator('.toast'), 'Магазин удалён');
    assert.equal(await page.locator('.store-card').count(), 2);
    assert.equal(await page.getByRole('button', { name: /^Кофейня:/ }).count(), 0);
    const state = await waitForState('state.stores.length === 2');
    assert.deepEqual(state.stores.map((store) => store.name), ['Лавка', 'Книжный']);
    assert.equal(state.expenses.length, 2, 'Удаление магазина не должно затрагивать расходы других магазинов');
  });

  await step('Переключение месяцев фильтрует дневник и итоги, прошлое не теряется', async () => {
    await navTo('Дневник');
    assert.equal(await page.locator('.expense-item').count(), 2);
    const currentLabel = norm(await page.locator('.hero-badge').innerText());
    assert.equal(currentLabel, 'сейчас');
    const next = page.getByRole('button', { name: 'Следующий месяц' });
    assert.equal(await next.isDisabled(), true);
    assert.equal(await page.locator('.month-switcher').count(), 1);
    await page.getByRole('button', { name: 'Предыдущий месяц' }).click();
    await page.locator('.empty-month').waitFor();
    await expectText(page.locator('.empty-month h2'), 'записей нет');
    await expectText(page.locator('.hero-badge'), 'архив');
    assert.equal(await page.locator('.expense-item').count(), 0);
    assert.equal(await next.isDisabled(), false);
    await navTo('Итоги');
    await page.getByRole('heading', { level: 2, name: 'Пока нечего считать' }).waitFor();
    await page.getByRole('button', { name: 'Следующий месяц' }).click();
    await expectText(page.locator('.insights-hero__total'), '30,00 €');
    assert.equal(await page.locator('.category-row').count(), 2);
    await navTo('Дневник');
    await expectText(page.locator('.hero-amount'), '30,00');
    assert.equal(await page.locator('.expense-item').count(), 2);
  });

  console.log('\nРезервные копии, перезапуск и офлайн');
  let backupJSON = '';
  await step('Экспорт создаёт корректный JSON со всеми данными', async () => {
    await navTo('Настройки');
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: /Скачать резервную копию/ }).click()
    ]);
    assert.match(download.suggestedFilename(), /^shtrikh-backup-\d{4}-\d{2}-\d{2}\.json$/);
    const downloadedPath = await download.path();
    backupJSON = await readFile(downloadedPath, 'utf8');
    const backup = JSON.parse(backupJSON);
    assert.equal(backup.app, 'shtrikh');
    assert.ok(Number.isFinite(Date.parse(backup.exportedAt)));
    assert.equal(backup.demo, false);
    assert.equal(backup.rate.value, 200);
    assert.equal(backup.rate.source, 'manual');
    assert.equal(backup.stores.length, 2);
    assert.equal(backup.expenses.length, 2);
    await expectText(page.locator('.toast'), 'Резервная копия сохранена в загрузки');
  });

  await step('Битый и чужой файл не затирают текущие записи', async () => {
    const input = page.locator('input[type="file"]');
    await input.setInputFiles({ name: 'foreign.json', mimeType: 'application/json', buffer: Buffer.from('{"hello":"world"}') });
    await expectText(page.locator('.toast'), 'Этот файл не похож на резервную копию «Штриха»');
    await input.setInputFiles({ name: 'broken.json', mimeType: 'application/json', buffer: Buffer.from('{oops') });
    await expectText(page.locator('.toast'), 'Не удалось прочитать файл. Нужен корректный JSON из резервной копии.');
    const state = await readState();
    assert.equal(state.stores.length, 2);
    assert.equal(state.expenses.length, 2);
  });

  await step('Очистка всех данных требует подтверждения и сохраняет курс', async () => {
    await page.getByRole('button', { name: /^Очистить все данные$/ }).click();
    await expectText(page.locator('.inline-confirm--light'), 'Удалить все магазины и записи расходов?');
    assert.equal((await readState()).expenses.length, 2, 'До подтверждения ничего не удаляется');
    await page.getByRole('button', { name: 'Оставить', exact: true }).click();
    assert.equal((await readState()).expenses.length, 2);
    await page.getByRole('button', { name: /^Очистить все данные$/ }).click();
    await page.getByRole('button', { name: 'Очистить всё', exact: true }).click();
    await expectText(page.locator('.toast'), 'Все магазины и расходы удалены');
    const state = await waitForState('state.stores.length === 0 && state.expenses.length === 0');
    assert.equal(state.rate.value, 200);
    await expectText(page.locator('.rate-card__number'), '200,00');
  });

  await step('Импорт резервной копии полностью восстанавливает дневник', async () => {
    await page.locator('input[type="file"]').setInputFiles({
      name: 'shtrikh-backup.json',
      mimeType: 'application/json',
      buffer: Buffer.from(backupJSON, 'utf8')
    });
    await expectText(page.locator('.toast'), 'Резервная копия загружена');
    const state = await waitForState('state.stores.length === 2 && state.expenses.length === 2');
    assert.equal(state.rate.value, 200);
    assert.equal(state.demo, false);
    assert.deepEqual(state.stores.map((store) => store.name), ['Лавка', 'Книжный']);
    await navTo('Дневник');
    await expectText(page.locator('.hero-amount'), '30,00');
    assert.equal(await page.locator('.expense-item').count(), 2);
    await expectText(page.locator('.expense-item').filter({ hasText: 'Роман в мягкой обложке' }), '10,00 €');
    await expectText(page.locator('.expense-item').filter({ hasText: 'Ужин с подругой' }), '20,00 €');
  });

  await step('После перезагрузки данные и ручной курс остаются на месте', async () => {
    await page.reload({ waitUntil: 'networkidle' });
    await expectText(page.locator('.hero-amount'), '30,00');
    assert.equal(await page.locator('.expense-item').count(), 2);
    const state = await readState();
    assert.equal(state.rate.value, 200);
    assert.equal(state.rate.autoUpdate, false);
    assert.equal(state.demo, false);
    assert.equal(state.expenses.length, 2);
  });

  await step('Приложение открывается офлайн из Service Worker, записи доступны', async () => {
    await context.setOffline(true);
    try {
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.locator('.hero-amount').waitFor({ state: 'visible', timeout: 15000 });
      await expectText(page.locator('.hero-amount'), '30,00');
      assert.equal(await page.locator('.expense-item').count(), 2);
      assert.equal(await page.title(), 'Штрих — дневник расходов');
    } finally {
      await context.setOffline(false);
    }
  });

  await step('В ходе сценария не было ошибок JavaScript или консоли', async () => {
    assert.deepEqual(consoleErrors, []);
  });

  // Даём закончиться анимации появления экрана после офлайн-перезагрузки.
  await page.waitForTimeout(1000);
  await page.screenshot({ path: path.join(ARTIFACTS, 'e2e-final.png') });
  console.log(`\nГотово: ${passed} проверок пройдено. Скриншот итогового состояния: .preview/e2e-final.png`);
} catch {
  console.error(`\nТест остановлен после ${passed} успешных проверок.`);
  process.exitCode = 1;
} finally {
  await browser.close();
}
