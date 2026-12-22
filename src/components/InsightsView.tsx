import { ArrowRight, PieChart, ReceiptText } from 'lucide-react';
import { useMemo } from 'react';
import { TINT_META } from '../data';
import {
  dateKeyOfIso,
  dayMonth,
  formatEur,
  formatPercent,
  formatRub,
  monthKeyOf,
  monthName,
  plural
} from '../lib/format';
import type { Expense, Store } from '../types';
import { LogoMark } from './LogoMark';
import { MonthSwitcher } from './MonthSwitcher';

interface InsightsViewProps {
  expenses: Expense[];
  stores: Store[];
  monthKey: string;
  onMonthChange: (monthKey: string) => void;
  canNextMonth: boolean;
  onGoJournal: () => void;
}

const RING_RADIUS = 52;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export function InsightsView({
  expenses,
  stores,
  monthKey,
  onMonthChange,
  canNextMonth,
  onGoJournal
}: InsightsViewProps) {
  const storeById = useMemo(() => new Map(stores.map((store) => [store.id, store])), [stores]);

  const monthExpenses = useMemo(
    () => expenses.filter((expense) => monthKeyOf(new Date(expense.spentAt)) === monthKey),
    [expenses, monthKey]
  );

  const rows = useMemo(() => {
    const byStore = new Map<string, { storeId: string; totalEur: number; count: number }>();
    for (const expense of monthExpenses) {
      const entry = byStore.get(expense.storeId);
      if (entry) {
        entry.totalEur += expense.amountEur;
        entry.count += 1;
      } else {
        byStore.set(expense.storeId, {
          storeId: expense.storeId,
          totalEur: expense.amountEur,
          count: 1
        });
      }
    }
    return [...byStore.values()].sort((a, b) => b.totalEur - a.totalEur);
  }, [monthExpenses]);

  const totalEur = monthExpenses.reduce((sum, expense) => sum + expense.amountEur, 0);
  const totalRub = monthExpenses.reduce((sum, expense) => sum + expense.amountRub, 0);
  const averageEur = monthExpenses.length > 0 ? totalEur / monthExpenses.length : 0;
  const biggest = [...monthExpenses].sort((a, b) => b.amountEur - a.amountEur)[0];
  const daysWithPurchases = new Set(monthExpenses.map((expense) => dateKeyOfIso(expense.spentAt))).size;

  let accumulated = 0;
  const segments = rows.map((row) => {
    const share = totalEur > 0 ? row.totalEur / totalEur : 0;
    const length = share * RING_CIRCUMFERENCE;
    const store = storeById.get(row.storeId);
    const segment = {
      id: row.storeId,
      color: store ? TINT_META[store.tint].hex : '#DAD5C9',
      dash: Math.max(length - (rows.length > 1 ? 3 : 0), 0.01),
      offset: -accumulated
    };
    accumulated += length;
    return segment;
  });

  const monthLabel = `${monthName(monthKey, true)}`;

  return (
    <div className="view insights-view">
      <header className="topbar">
        <div className="brand-lockup" aria-label="Штрих — итоги расходов">
          <LogoMark size={31} />
          <span className="brand-word">
            штрих<span className="brand-dot">.</span>
          </span>
        </div>
        <MonthSwitcher monthKey={monthKey} onChange={onMonthChange} canNext={canNextMonth} />
      </header>

      <section className="page-intro page-intro--insights">
        <span className="eyebrow">Куда уходят деньги</span>
        <h1>Итоги</h1>
        <p>{monthLabel}: расходы в евро по магазинам — коротко и наглядно.</p>
      </section>

      {monthExpenses.length === 0 ? (
        <section className="empty-insights">
          <div className="empty-insights__icon">
            <PieChart size={30} strokeWidth={1.7} />
          </div>
          <h2>Пока нечего считать</h2>
          <p>
            В {monthName(monthKey).toLowerCase()} ещё нет расходов. Добавьте покупки — и здесь
            появится карта трат по магазинам.
          </p>
          <button type="button" className="button button--dark" onClick={onGoJournal}>
            Открыть дневник <ArrowRight size={17} />
          </button>
        </section>
      ) : (
        <>
          <section className="insights-hero" aria-label="Расходы за выбранный месяц">
            <div className="insights-hero__chart">
              <svg viewBox="0 0 140 140" role="img" aria-label={`Диаграмма расходов по магазинам за ${monthName(monthKey)}`}>
                <circle cx="70" cy="70" r={RING_RADIUS} fill="none" stroke="rgba(21,24,21,0.06)" strokeWidth="19" />
                {segments.map((segment) => (
                  <circle
                    key={segment.id}
                    cx="70"
                    cy="70"
                    r={RING_RADIUS}
                    fill="none"
                    stroke={segment.color}
                    strokeWidth="19"
                    strokeDasharray={`${segment.dash} ${RING_CIRCUMFERENCE - segment.dash}`}
                    strokeDashoffset={segment.offset}
                    transform="rotate(-90 70 70)"
                  />
                ))}
              </svg>
              <div className="insights-hero__center">
                <strong>{monthExpenses.length}</strong>
                <span>{plural(monthExpenses.length, ['покупка', 'покупки', 'покупок'])}</span>
              </div>
            </div>
            <div className="insights-hero__copy">
              <span className="eyebrow">Потрачено за месяц</span>
              <div className="insights-hero__total">{formatEur(totalEur)}</div>
              <div className="insights-hero__rub">≈ {formatRub(totalRub)}</div>
              <div className="insights-hero__facts">
                <div>
                  <span>Средний чек</span>
                  <strong>{formatEur(averageEur)}</strong>
                </div>
                <div>
                  <span>Дней с покупками</span>
                  <strong>{daysWithPurchases}</strong>
                </div>
              </div>
            </div>
          </section>

          {rows.length > 0 && (
            <section className="insight-block" aria-labelledby="by-store-title">
              <div className="section-heading">
                <h2 id="by-store-title">По магазинам</h2>
                <span className="section-note">{rows.length} {plural(rows.length, ['место', 'места', 'мест'])}</span>
              </div>
              <div className="category-card">
                {rows.map((row) => {
                  const store = storeById.get(row.storeId);
                  const tint = store ? TINT_META[store.tint] : null;
                  const share = totalEur > 0 ? (row.totalEur / totalEur) * 100 : 0;
                  return (
                    <div className="category-row" key={row.storeId}>
                      <span
                        className="store-avatar store-avatar--md"
                        style={{ backgroundColor: tint?.hex ?? '#E9E5DB' }}
                        aria-hidden="true"
                      >
                        {store?.emoji ?? '🧾'}
                      </span>
                      <div className="category-row__body">
                        <div className="category-row__top">
                          <span className="category-row__name">{store?.name ?? 'Без магазина'}</span>
                          <span className="category-row__amount">{formatEur(row.totalEur)}</span>
                        </div>
                        <div className="category-row__meta">
                          <span>
                            {row.count} {plural(row.count, ['покупка', 'покупки', 'покупок'])}
                          </span>
                          <span>{formatPercent(share)}</span>
                        </div>
                        <div className="category-row__track" aria-hidden="true">
                          <span
                            className="category-row__fill"
                            style={{ width: `${Math.max(share > 0 ? 4 : 0, share)}%`, backgroundColor: tint?.hex ?? '#DAD5C9' }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          <section className="insight-highlights" aria-label="Главное за месяц">
            {rows[0] && (() => {
              const topStore = storeById.get(rows[0].storeId);
              const share = totalEur > 0 ? (rows[0].totalEur / totalEur) * 100 : 0;
              return (
                <article className="highlight-card highlight-card--lime">
                  <span className="highlight-card__label">Больше всего трат</span>
                  <div className="highlight-card__store">
                    <span className="highlight-card__emoji">{topStore?.emoji ?? '🧾'}</span>
                    <strong>{topStore?.name ?? 'Без магазина'}</strong>
                  </div>
                  <div className="highlight-card__value">{formatEur(rows[0].totalEur)}</div>
                  <span className="highlight-card__meta">{formatPercent(share)} всех расходов месяца</span>
                </article>
              );
            })()}
            {biggest && (() => {
              const store = storeById.get(biggest.storeId);
              return (
                <article className="highlight-card highlight-card--paper">
                  <span className="highlight-card__label">
                    <ReceiptText size={14} /> Самая крупная покупка
                  </span>
                  <div className="highlight-card__value">{formatEur(biggest.amountEur)}</div>
                  <span className="highlight-card__meta">
                    {store?.name ?? 'Без магазина'} · {dayMonth(new Date(biggest.spentAt))}
                  </span>
                  {biggest.note && <p className="highlight-card__note">«{biggest.note}»</p>}
                </article>
              );
            })()}
          </section>
        </>
      )}
    </div>
  );
}
