import { ArrowUpRight, NotebookPen, Plus, ReceiptText } from 'lucide-react';
import { useMemo } from 'react';
import { TINT_META } from '../data';
import {
  dateKeyOf,
  dateKeyOfIso,
  dayMonth,
  formatEur,
  formatNumber,
  formatRub,
  monthKeyOf,
  monthName,
  plural,
  timeLabel,
  weekdayName
} from '../lib/format';
import type { Expense, Store } from '../types';
import { LogoMark } from './LogoMark';
import { MonthSwitcher } from './MonthSwitcher';

interface JournalViewProps {
  expenses: Expense[];
  allExpenseCount: number;
  isDemo: boolean;
  stores: Store[];
  monthKey: string;
  onMonthChange: (monthKey: string) => void;
  canNextMonth: boolean;
  onAddExpense: () => void;
  onEditExpense: (expense: Expense) => void;
  onOpenStores: () => void;
}

interface DayGroup {
  key: string;
  expenses: Expense[];
  totalEur: number;
}

function dayTitle(date: Date, todayKey: string, yesterdayKey: string): string {
  const key = dateKeyOf(date);
  if (key === todayKey) return 'Сегодня';
  if (key === yesterdayKey) return 'Вчера';
  const label = dayMonth(date);
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function formattedLengthClass(totalEur: number): string {
  const formatted = formatNumber(totalEur);
  if (formatted.length > 10) return ' is-long';
  if (formatted.length > 8) return ' is-medium';
  return '';
}

export function JournalView({
  expenses,
  allExpenseCount,
  isDemo,
  stores,
  monthKey,
  onMonthChange,
  canNextMonth,
  onAddExpense,
  onEditExpense,
  onOpenStores
}: JournalViewProps) {
  const storeById = useMemo(() => new Map(stores.map((store) => [store.id, store])), [stores]);

  const monthExpenses = useMemo(
    () => expenses.filter((expense) => monthKeyOf(new Date(expense.spentAt)) === monthKey),
    [expenses, monthKey]
  );

  const groups = useMemo<DayGroup[]>(() => {
    const byDay = new Map<string, Expense[]>();
    for (const expense of monthExpenses) {
      const key = dateKeyOfIso(expense.spentAt);
      const list = byDay.get(key);
      if (list) list.push(expense);
      else byDay.set(key, [expense]);
    }
    return [...byDay.entries()]
      .map(([key, dayExpenses]) => {
        const sorted = [...dayExpenses].sort((a, b) => b.spentAt.localeCompare(a.spentAt));
        return {
          key,
          expenses: sorted,
          totalEur: sorted.reduce((sum, expense) => sum + expense.amountEur, 0)
        };
      })
      .sort((a, b) => b.key.localeCompare(a.key));
  }, [monthExpenses]);

  const totalEur = monthExpenses.reduce((sum, expense) => sum + expense.amountEur, 0);
  const totalRub = monthExpenses.reduce((sum, expense) => sum + expense.amountRub, 0);
  const averageEur = monthExpenses.length > 0 ? totalEur / monthExpenses.length : 0;

  const now = new Date();
  const todayKey = dateKeyOf(now);
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const yesterdayKey = dateKeyOf(yesterday);
  const isCurrentMonth = monthKey === monthKeyOf(now);
  const emptyAll = allExpenseCount === 0;
  const monthLabel = monthName(monthKey).toLowerCase();

  return (
    <div className="view journal-view">
      <header className="topbar">
        <div className="brand-lockup" aria-label="Штрих — дневник расходов">
          <LogoMark size={31} />
          <span className="brand-word">
            штрих<span className="brand-dot">.</span>
          </span>
        </div>
        <MonthSwitcher monthKey={monthKey} onChange={onMonthChange} canNext={canNextMonth} />
      </header>

      <section className={`hero journal-hero${emptyAll ? ' journal-hero--empty' : ''}`}>
        <div className="hero-orbit hero-orbit--one" aria-hidden="true" />
        <div className="hero-orbit hero-orbit--two" aria-hidden="true" />
        <div className="journal-hero__top">
          <span className="hero-eyebrow">Расходы за месяц</span>
          <span className="hero-badge">
            <span className="hero-badge__dot" />
            {isDemo ? 'демо-записи' : isCurrentMonth ? 'сейчас' : 'архив'}
          </span>
        </div>
        <div className={`hero-amount${emptyAll ? '' : formattedLengthClass(totalEur)}`}>
          {emptyAll ? '0,00' : formatNumber(totalEur)}
          <span className="hero-amount__currency">€</span>
        </div>
        <div className="hero-subline">
          {emptyAll ? 'Пока без трат' : `≈ ${formatRub(totalRub)}`}
        </div>
        <div className="hero-stats">
          <div>
            <span className="hero-stats__value">{emptyAll ? 0 : monthExpenses.length}</span>
            <span className="hero-stats__label">
              {plural(emptyAll ? 0 : monthExpenses.length, ['запись', 'записи', 'записей'])}
            </span>
          </div>
          <span className="hero-stats__divider" />
          <div>
            <span className="hero-stats__value">{formatEur(averageEur)}</span>
            <span className="hero-stats__label">средний чек</span>
          </div>
          <button type="button" className="hero-add" onClick={onAddExpense} aria-label="Записать новый расход">
            <Plus size={20} strokeWidth={2.5} />
          </button>
        </div>
      </section>

      {emptyAll ? (
        <section className="empty-journal">
          <div className="empty-journal__icon">
            <NotebookPen size={28} strokeWidth={1.8} />
          </div>
          <h2>Первая страница дневника</h2>
          <p>
            Запишите покупку в рублях — «Штрих» сразу покажет её в евро. Заметки помогут
            вспомнить, на что ушли деньги.
          </p>
          <button type="button" className="button button--dark button--wide" onClick={onAddExpense}>
            <Plus size={18} /> Добавить первый расход
          </button>
          {stores.length === 0 && (
            <button type="button" className="text-link" onClick={onOpenStores}>
              Сначала создать магазин <ArrowUpRight size={15} />
            </button>
          )}
        </section>
      ) : monthExpenses.length === 0 ? (
        <section className="empty-month">
          <div className="empty-month__icon">
            <ReceiptText size={25} strokeWidth={1.8} />
          </div>
          <h2>За {monthLabel} записей нет</h2>
          <p>Этот месяц пока чистый. Самое время что-нибудь записать.</p>
          <button type="button" className="button button--dark" onClick={onAddExpense}>
            <Plus size={17} /> Добавить расход
          </button>
        </section>
      ) : (
        <section className="journal-list" aria-label="Записи расходов">
          <div className="section-heading">
            <h2>Дневник</h2>
            <span className="count-chip">
              {monthExpenses.length} {plural(monthExpenses.length, ['запись', 'записи', 'записей'])}
            </span>
          </div>

          {groups.map((group) => {
            const groupDate = new Date(group.expenses[0].spentAt);
            const title = dayTitle(groupDate, todayKey, yesterdayKey);
            return (
              <section className="day-group" key={group.key} aria-label={title}>
                <div className="day-heading">
                  <div className="day-heading__title">
                    <h3>{title}</h3>
                    <span>
                      {weekdayName(groupDate)}, {dayMonth(groupDate)}
                    </span>
                  </div>
                  <div className="day-heading__rule" aria-hidden="true" />
                  <span className="day-heading__total">{formatEur(group.totalEur)}</span>
                </div>
                <div className="expense-list">
                  {group.expenses.map((expense) => {
                    const store = storeById.get(expense.storeId);
                    const tint = store ? TINT_META[store.tint] : null;
                    return (
                      <button
                        type="button"
                        className="expense-item"
                        key={expense.id}
                        onClick={() => onEditExpense(expense)}
                        aria-label={`${store?.name ?? 'Без магазина'}: ${formatRub(expense.amountRub)}, ${formatEur(expense.amountEur)}. Открыть запись`}
                      >
                        <span
                          className="store-avatar store-avatar--sm"
                          style={{ backgroundColor: tint?.hex ?? '#E9E5DB' }}
                          aria-hidden="true"
                        >
                          {store?.emoji ?? '🧾'}
                        </span>
                        <span className="expense-item__main">
                          <span className="expense-item__top">
                            <span className="expense-item__store">{store?.name ?? 'Без магазина'}</span>
                            <span className="expense-item__time">{timeLabel(new Date(expense.spentAt))}</span>
                          </span>
                          <span className={`expense-item__note${expense.note ? '' : ' is-muted'}`}>
                            {expense.note || 'Без заметки'}
                          </span>
                        </span>
                        <span className="expense-item__money">
                          <span className="expense-item__eur">{formatEur(expense.amountEur)}</span>
                          <span className="expense-item__rub">{formatRub(expense.amountRub)}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}

          <p className="journal-footnote">
            Нажмите на запись, чтобы открыть заметку или исправить сумму.
          </p>
        </section>
      )}
    </div>
  );
}
