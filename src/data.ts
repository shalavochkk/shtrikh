import type { Expense, FinanceState, Store, StoreTint } from './types';

export const TINT_META: Record<StoreTint, { hex: string; label: string }> = {
  lime: { hex: '#D9FF58', label: 'Лаймовый' },
  tangerine: { hex: '#FFB58A', label: 'Персиковый' },
  lilac: { hex: '#D9CCFF', label: 'Сиреневый' },
  mint: { hex: '#B8EDD6', label: 'Мятный' },
  sky: { hex: '#B9DFFF', label: 'Голубой' },
  butter: { hex: '#FFE38F', label: 'Медовый' },
  rose: { hex: '#FFC5D3', label: 'Розовый' },
  cloud: { hex: '#E4E0D7', label: 'Облачный' }
};

export const TINT_KEYS = Object.keys(TINT_META) as StoreTint[];

export const EMOJI_CHOICES = [
  '🛒',
  '🥬',
  '☕',
  '🥐',
  '🍔',
  '🍕',
  '🍣',
  '📦',
  '💊',
  '🚕',
  '⛽',
  '🎬',
  '🎁',
  '💻',
  '📚',
  '🏋️',
  '💅',
  '🐾',
  '✈️',
  '🏠',
  '👕',
  '🌷',
  '🍷',
  '🎧'
];

export const FALLBACK_RATE = 88.93;

export const SEED_STORES: Store[] = [
  { id: 'store-vkusvill', name: 'ВкусВилл', emoji: '🥬', tint: 'lime', createdAt: '2026-01-01T09:00:00.000Z' },
  { id: 'store-coffee', name: 'Кофейня', emoji: '☕', tint: 'tangerine', createdAt: '2026-01-01T09:01:00.000Z' },
  { id: 'store-ozon', name: 'Ozon', emoji: '📦', tint: 'lilac', createdAt: '2026-01-01T09:02:00.000Z' },
  { id: 'store-pharmacy', name: 'Аптека', emoji: '💊', tint: 'mint', createdAt: '2026-01-01T09:03:00.000Z' },
  { id: 'store-taxi', name: 'Такси', emoji: '🚕', tint: 'sky', createdAt: '2026-01-01T09:04:00.000Z' }
];

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function rubToEur(amountRub: number, rate: number): number {
  return roundMoney(amountRub / rate);
}

interface DemoSpec {
  storeId: string;
  rub: number;
  note: string;
  /** Для свежих записей — сколько минут назад они сделаны. */
  minutesAgo?: number;
  /** Для остальных — сколько дней назад и во сколько. */
  daysAgo?: number;
  hour?: number;
  minute?: number;
}

const DEMO_SPECS: DemoSpec[] = [
  { storeId: 'store-vkusvill', rub: 1961.4, note: 'Продукты на ужин: паста, томаты, сыр', minutesAgo: 38 },
  { storeId: 'store-coffee', rub: 420, note: 'Флэт уайт с собой', minutesAgo: 245 },
  { storeId: 'store-ozon', rub: 2349, note: 'Книга и чехол для телефона', daysAgo: 1, hour: 18, minute: 40 },
  { storeId: 'store-pharmacy', rub: 890, note: 'Витамин D и пластырь', daysAgo: 2, hour: 10, minute: 20 },
  { storeId: 'store-taxi', rub: 760, note: 'Домой после ужина с друзьями', daysAgo: 3, hour: 23, minute: 15 },
  { storeId: 'store-vkusvill', rub: 2740.6, note: 'Полная корзина на неделю', daysAgo: 4, hour: 20, minute: 5 },
  { storeId: 'store-coffee', rub: 560, note: 'Круассан и капучино', daysAgo: 5, hour: 9, minute: 35 },
  { storeId: 'store-ozon', rub: 1590, note: 'Подарок маме', daysAgo: 6, hour: 14, minute: 10 },
  { storeId: 'store-pharmacy', rub: 640, note: 'Для аптечки в дорогу', daysAgo: 7, hour: 19, minute: 5 },
  { storeId: 'store-vkusvill', rub: 3185.2, note: 'Продукты и цветы к выходным', daysAgo: 8, hour: 18, minute: 30 },
  { storeId: 'store-taxi', rub: 540, note: 'С вокзала', daysAgo: 8, hour: 22, minute: 40 }
];

function pastDate(now: Date, daysAgo: number, hour: number, minute: number): Date {
  const result = new Date(now);
  result.setDate(now.getDate() - daysAgo);
  result.setHours(hour, minute, 0, 0);

  // Если сегодня ещё не наступило указанное время, запись всё равно не должна быть из будущего.
  if (result.getTime() > now.getTime()) {
    result.setDate(result.getDate() - 1);
  }
  return result;
}

function buildDemoExpenses(now: Date): Expense[] {
  return DEMO_SPECS.map((spec, index) => {
    const spentAt =
      spec.minutesAgo !== undefined
        ? new Date(now.getTime() - spec.minutesAgo * 60_000)
        : pastDate(now, spec.daysAgo ?? 0, spec.hour ?? 12, spec.minute ?? 0);

    return {
      id: `demo-${index + 1}`,
      storeId: spec.storeId,
      amountRub: spec.rub,
      amountEur: rubToEur(spec.rub, FALLBACK_RATE),
      rate: FALLBACK_RATE,
      note: spec.note,
      spentAt: spentAt.toISOString(),
      createdAt: spentAt.toISOString()
    };
  });
}

export function createDemoState(now = new Date()): FinanceState {
  return {
    version: 1,
    stores: SEED_STORES.map((store) => ({
      ...store,
      createdAt: now.toISOString()
    })),
    expenses: buildDemoExpenses(now),
    rate: {
      value: FALLBACK_RATE,
      updatedAt: now.toISOString(),
      source: 'fallback',
      autoUpdate: true
    },
    demo: true
  };
}

export function createEmptyState(now = new Date(), rate = FALLBACK_RATE): FinanceState {
  return {
    version: 1,
    stores: [],
    expenses: [],
    rate: {
      value: rate,
      updatedAt: now.toISOString(),
      source: 'fallback',
      autoUpdate: true
    },
    demo: false
  };
}
