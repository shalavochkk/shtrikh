import { useCallback, useEffect, useRef, useState } from 'react';
import { createDemoState, roundMoney, rubToEur } from '../data';
import { fetchEuroRate } from '../lib/rates';
import { loadFinance, sanitizeState, saveFinance } from '../lib/storage';
import type {
  Expense,
  ExpenseDraft,
  FinanceState,
  Store,
  StoreDraft
} from '../types';

export type RateStatus = 'idle' | 'loading' | 'error';

function uid(prefix: string): string {
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${randomPart}`;
}

export function useFinance() {
  const [state, setState] = useState<FinanceState>(() => loadFinance() ?? createDemoState());
  const [rateStatus, setRateStatus] = useState<RateStatus>('idle');
  const [persistFailed, setPersistFailed] = useState(false);
  const rateRequestRef = useRef(0);

  useEffect(() => {
    const ok = saveFinance(state);
    setPersistFailed(!ok);
  }, [state]);

  const refreshRate = useCallback(async (): Promise<boolean> => {
    const ticket = ++rateRequestRef.current;
    setRateStatus('loading');
    try {
      const result = await fetchEuroRate();
      if (ticket !== rateRequestRef.current) return false;
      setState((previous) => ({
        ...previous,
        rate: {
          ...previous.rate,
          value: result.value,
          updatedAt: result.updatedAt,
          source: 'live'
        }
      }));
      setRateStatus('idle');
      return true;
    } catch {
      if (ticket === rateRequestRef.current) setRateStatus('error');
      return false;
    }
  }, []);

  // При включённом автообновлении курс запрашивается при запуске и раз в 6 часов.
  useEffect(() => {
    if (!state.rate.autoUpdate) return;
    void refreshRate();
    const interval = window.setInterval(() => {
      void refreshRate();
    }, 6 * 60 * 60 * 1000);
    return () => window.clearInterval(interval);
  }, [state.rate.autoUpdate, refreshRate]);

  const addStore = useCallback((draft: StoreDraft): Store => {
    const store: Store = {
      id: uid('store'),
      name: draft.name.trim(),
      emoji: draft.emoji,
      tint: draft.tint,
      createdAt: new Date().toISOString()
    };
    setState((previous) => ({ ...previous, stores: [...previous.stores, store] }));
    return store;
  }, []);

  const updateStore = useCallback((id: string, draft: StoreDraft) => {
    setState((previous) => ({
      ...previous,
      stores: previous.stores.map((store) =>
        store.id === id
          ? { ...store, name: draft.name.trim(), emoji: draft.emoji, tint: draft.tint }
          : store
      )
    }));
  }, []);

  // Удалять можно только магазин без записей — это проверяет интерфейс перед вызовом.
  const deleteStore = useCallback((id: string) => {
    setState((previous) => ({
      ...previous,
      stores: previous.stores.filter((store) => store.id !== id)
    }));
  }, []);

  const addExpense = useCallback(
    (draft: ExpenseDraft): Expense => {
      const rate = state.rate.value;
      const now = new Date().toISOString();
      const expense: Expense = {
        id: uid('expense'),
        storeId: draft.storeId,
        amountRub: roundMoney(draft.amountRub),
        amountEur: rubToEur(draft.amountRub, rate),
        rate,
        note: draft.note.trim(),
        spentAt: draft.spentAt,
        createdAt: now
      };
      setState((previous) => ({ ...previous, expenses: [...previous.expenses, expense] }));
      return expense;
    },
    [state.rate.value]
  );

  const updateExpense = useCallback((id: string, draft: ExpenseDraft): void => {
    setState((previous) => ({
      ...previous,
      expenses: previous.expenses.map((expense) => {
        if (expense.id !== id) return expense;
        // Исправление записи не пересчитывает её по новому курсу: сохраняем курс покупки.
        const rate = expense.rate;
        return {
          ...expense,
          storeId: draft.storeId,
          amountRub: roundMoney(draft.amountRub),
          amountEur: rubToEur(draft.amountRub, rate),
          note: draft.note.trim(),
          spentAt: draft.spentAt
        };
      })
    }));
  }, []);

  const deleteExpense = useCallback((id: string) => {
    setState((previous) => ({
      ...previous,
      expenses: previous.expenses.filter((expense) => expense.id !== id)
    }));
  }, []);

  const setManualRate = useCallback((value: number) => {
    rateRequestRef.current += 1;
    setRateStatus('idle');
    setState((previous) => ({
      ...previous,
      rate: {
        value: Math.round(value * 10000) / 10000,
        updatedAt: new Date().toISOString(),
        source: 'manual',
        autoUpdate: false
      }
    }));
  }, []);

  const setAutoUpdate = useCallback((enabled: boolean) => {
    if (!enabled) {
      rateRequestRef.current += 1;
      setRateStatus('idle');
    }
    setState((previous) => ({
      ...previous,
      rate: { ...previous.rate, autoUpdate: enabled }
    }));
  }, []);

  const clearAllData = useCallback(() => {
    setState((previous) => ({ ...previous, stores: [], expenses: [], demo: false }));
  }, []);

  const importBackup = useCallback((raw: unknown): boolean => {
    const parsed = sanitizeState(raw);
    if (!parsed) return false;
    rateRequestRef.current += 1;
    setRateStatus('idle');
    setState(parsed);
    return true;
  }, []);

  return {
    state,
    rateStatus,
    persistFailed,
    addStore,
    updateStore,
    deleteStore,
    addExpense,
    updateExpense,
    deleteExpense,
    refreshRate,
    setManualRate,
    setAutoUpdate,
    clearAllData,
    importBackup
  };
}

export type FinanceApi = ReturnType<typeof useFinance>;
