export type StoreTint =
  | 'lime'
  | 'tangerine'
  | 'lilac'
  | 'mint'
  | 'sky'
  | 'butter'
  | 'rose'
  | 'cloud';

export interface Store {
  id: string;
  name: string;
  emoji: string;
  tint: StoreTint;
  createdAt: string;
}

export interface Expense {
  id: string;
  storeId: string;
  /** Сумма, которую пользователь ввёл в рублях. */
  amountRub: number;
  /** Сумма в евро, зафиксированная по курсу на момент записи. */
  amountEur: number;
  /** Курс рубля к евро на момент записи: 1 € = rate ₽. */
  rate: number;
  note: string;
  /** Локальное время покупки в ISO-формате. */
  spentAt: string;
  createdAt: string;
}

export type RateSource = 'live' | 'manual' | 'fallback';

export interface RateInfo {
  /** Сколько рублей стоит 1 евро. */
  value: number;
  updatedAt: string;
  source: RateSource;
  autoUpdate: boolean;
}

export interface FinanceState {
  version: 1;
  stores: Store[];
  expenses: Expense[];
  rate: RateInfo;
  /** true, пока в приложении есть стартовый набор примеров. */
  demo: boolean;
}

export type StoreDraft = Pick<Store, 'name' | 'emoji' | 'tint'>;
export type ExpenseDraft = Pick<Expense, 'storeId' | 'amountRub' | 'note' | 'spentAt'>;
export type TabId = 'journal' | 'stores' | 'insights' | 'settings';
export type ToastTone = 'success' | 'info' | 'error';

export interface ToastMessage {
  id: number;
  message: string;
  tone: ToastTone;
}
