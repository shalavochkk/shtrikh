import { Pencil, Plus, ReceiptText, X } from 'lucide-react';
import { useMemo } from 'react';
import { TINT_META } from '../data';
import {
  dateKeyOfIso,
  formatEur,
  formatRub,
  plural,
  shortMonthName,
  timeLabel
} from '../lib/format';
import type { Expense, Store } from '../types';
import { Sheet } from './Sheet';

interface StoreDetailSheetProps {
  store: Store;
  expenses: Expense[];
  onClose: () => void;
  onEdit: () => void;
  onAddExpense: () => void;
  onOpenExpense: (expense: Expense) => void;
}

export function StoreDetailSheet({
  store,
  expenses,
  onClose,
  onEdit,
  onAddExpense,
  onOpenExpense
}: StoreDetailSheetProps) {
  const storeExpenses = useMemo(
    () =>
      expenses
        .filter((expense) => expense.storeId === store.id)
        .sort((a, b) => b.spentAt.localeCompare(a.spentAt)),
    [expenses, store.id]
  );
  const totalEur = storeExpenses.reduce((sum, expense) => sum + expense.amountEur, 0);
  const totalRub = storeExpenses.reduce((sum, expense) => sum + expense.amountRub, 0);
  const tint = TINT_META[store.tint];
  const todayKey = dateKeyOfIso(new Date().toISOString());

  return (
    <Sheet onClose={onClose} labelledBy="store-detail-title">
      <section className="store-detail-hero" style={{ backgroundColor: tint.hex }}>
        <button
          type="button"
          className="sheet-close sheet-close--on-tint"
          onClick={onClose}
          aria-label="Закрыть карточку магазина"
        >
          <X size={20} strokeWidth={2.2} />
        </button>
        <div className="store-detail-hero__art" aria-hidden="true">
          <span>{store.emoji}</span>
        </div>
        <span className="store-detail-hero__label">Магазин</span>
        <h2 id="store-detail-title">{store.name}</h2>
        <p>
          {storeExpenses.length > 0
            ? `${storeExpenses.length} ${plural(storeExpenses.length, ['покупка', 'покупки', 'покупок'])} в дневнике`
            : 'Ещё ни одной покупки'}
        </p>
        <div className="store-detail-hero__actions">
          <button type="button" className="button button--ink-outline button--sm" onClick={onEdit}>
            <Pencil size={15} /> Изменить
          </button>
          <button type="button" className="button button--dark button--sm" onClick={onAddExpense}>
            <Plus size={17} strokeWidth={2.5} /> Добавить расход
          </button>
        </div>
      </section>

      <div className="store-detail-stats">
        <div>
          <span>Всего в евро</span>
          <strong>{formatEur(totalEur)}</strong>
        </div>
        <div>
          <span>Всего в рублях</span>
          <strong>{formatRub(totalRub)}</strong>
        </div>
      </div>

      <div className="detail-section-head">
        <h3>История покупок</h3>
        {storeExpenses.length > 0 && <span>{storeExpenses.length}</span>}
      </div>

      {storeExpenses.length === 0 ? (
        <div className="detail-empty">
          <div className="detail-empty__icon">
            <ReceiptText size={25} strokeWidth={1.8} />
          </div>
          <p>Здесь появятся ваши покупки в этом магазине. Начните с первой записи.</p>
          <button type="button" className="text-button" onClick={onAddExpense}>
            <Plus size={16} /> Записать первый расход
          </button>
        </div>
      ) : (
        <div className="detail-history">
          {storeExpenses.map((expense) => {
            const date = new Date(expense.spentAt);
            const today = dateKeyOfIso(expense.spentAt) === todayKey;
            return (
              <button
                type="button"
                key={expense.id}
                className="history-row"
                onClick={() => onOpenExpense(expense)}
                aria-label={`${formatRub(expense.amountRub)}, ${formatEur(expense.amountEur)}. ${expense.note || 'Без заметки'}. Открыть запись`}
              >
                <span className="history-row__date" aria-hidden="true">
                  <strong>{date.getDate()}</strong>
                  <small>{today ? 'сегодня' : shortMonthName(date)}</small>
                </span>
                <span className="history-row__main">
                  <span className="history-row__note">{expense.note || 'Без заметки'}</span>
                  <small>{timeLabel(date)} · {formatRub(expense.amountRub)}</small>
                </span>
                <span className="history-row__money">{formatEur(expense.amountEur)}</span>
              </button>
            );
          })}
        </div>
      )}
    </Sheet>
  );
}
