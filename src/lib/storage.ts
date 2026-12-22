import { TINT_KEYS } from '../data';
import type { Expense, FinanceState, RateInfo, RateSource, Store, StoreTint } from '../types';

export const STORAGE_KEY = 'shtrikh.finance.v1';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFinitePositive(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

function cleanStore(raw: unknown): Store | null {
  if (!isRecord(raw)) return null;
  const { id, name, emoji, tint, createdAt } = raw;
  if (typeof id !== 'string' || !id.trim()) return null;
  if (typeof name !== 'string' || !name.trim()) return null;
  if (typeof emoji !== 'string' || !emoji.trim()) return null;
  if (typeof tint !== 'string' || !TINT_KEYS.includes(tint as StoreTint)) return null;
  return {
    id,
    name: name.trim().slice(0, 40),
    emoji: emoji.trim().slice(0, 12),
    tint: tint as StoreTint,
    createdAt: typeof createdAt === 'string' ? createdAt : new Date().toISOString()
  };
}

function cleanExpense(raw: unknown, storeIds: Set<string>): Expense | null {
  if (!isRecord(raw)) return null;
  const { id, storeId, amountRub, amountEur, rate, note, spentAt, createdAt } = raw;
  if (typeof id !== 'string' || !id.trim()) return null;
  if (typeof storeId !== 'string' || !storeIds.has(storeId)) return null;
  if (!isFinitePositive(amountRub) || !isFinitePositive(amountEur) || !isFinitePositive(rate)) return null;
  const date = new Date(typeof spentAt === 'string' ? spentAt : '');
  if (Number.isNaN(date.getTime())) return null;
  return {
    id,
    storeId,
    amountRub,
    amountEur,
    rate,
    note: typeof note === 'string' ? note.slice(0, 300) : '',
    spentAt: date.toISOString(),
    createdAt: typeof createdAt === 'string' ? createdAt : date.toISOString()
  };
}

function cleanRate(raw: unknown): RateInfo | null {
  if (!isRecord(raw)) return null;
  const { value, updatedAt, source, autoUpdate } = raw;
  if (!isFinitePositive(value)) return null;
  const allowedSources: RateSource[] = ['live', 'manual', 'fallback'];
  if (typeof source !== 'string' || !allowedSources.includes(source as RateSource)) return null;
  const date = new Date(typeof updatedAt === 'string' ? updatedAt : '');
  return {
    value,
    updatedAt: Number.isNaN(date.getTime()) ? new Date().toISOString() : date.toISOString(),
    source: source as RateSource,
    autoUpdate: typeof autoUpdate === 'boolean' ? autoUpdate : true
  };
}

/** Мягко проверяет и нормализует состояние из localStorage или из резервной копии. */
export function sanitizeState(raw: unknown): FinanceState | null {
  if (!isRecord(raw)) return null;
  if (raw.version !== undefined && raw.version !== 1) return null;
  if (!Array.isArray(raw.stores) || !Array.isArray(raw.expenses)) return null;
  const rate = cleanRate(raw.rate);
  if (!rate) return null;

  const stores: Store[] = [];
  const storeIds = new Set<string>();
  for (const item of raw.stores) {
    const store = cleanStore(item);
    if (!store || storeIds.has(store.id)) continue;
    storeIds.add(store.id);
    stores.push(store);
  }

  const expenses: Expense[] = [];
  const expenseIds = new Set<string>();
  for (const item of raw.expenses) {
    const expense = cleanExpense(item, storeIds);
    if (!expense || expenseIds.has(expense.id)) continue;
    expenseIds.add(expense.id);
    expenses.push(expense);
  }

  return { version: 1, stores, expenses, rate, demo: raw.demo === true };
}

export function loadFinance(): FinanceState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return sanitizeState(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function saveFinance(state: FinanceState): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}
