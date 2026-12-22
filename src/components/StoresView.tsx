import { ChevronRight, Plus, Sparkles } from 'lucide-react';
import { useMemo } from 'react';
import { TINT_META } from '../data';
import { dateKeyOf, dayMonth, formatEur, formatRub, plural } from '../lib/format';
import type { Expense, Store } from '../types';

interface StoresViewProps {
  stores: Store[];
  expenses: Expense[];
  onOpenStore: (store: Store) => void;
  onAddStore: () => void;
}

export function StoresView({ stores, expenses, onOpenStore, onAddStore }: StoresViewProps) {
  const summaries = useMemo(() => {
    const stats = new Map<string, { count: number; totalEur: number; totalRub: number; lastSpentAt: string | null }>();
    for (const store of stores) {
      stats.set(store.id, { count: 0, totalEur: 0, totalRub: 0, lastSpentAt: null });
    }
    for (const expense of expenses) {
      const entry = stats.get(expense.storeId);
      if (!entry) continue;
      entry.count += 1;
      entry.totalEur += expense.amountEur;
      entry.totalRub += expense.amountRub;
      if (!entry.lastSpentAt || expense.spentAt > entry.lastSpentAt) entry.lastSpentAt = expense.spentAt;
    }
    return stats;
  }, [stores, expenses]);

  const grandTotal = expenses.reduce((sum, expense) => sum + expense.amountEur, 0);
  const todayKey = dateKeyOf(new Date());

  return (
    <div className="view stores-view">
      <header className="topbar">
        <div className="page-title-small">
          <span className="brand-word brand-word--sm">
            штрих<span className="brand-dot">.</span>
          </span>
        </div>
        <button type="button" className="button button--dark button--sm" onClick={onAddStore}>
          <Plus size={16} strokeWidth={2.5} /> Магазин
        </button>
      </header>

      <section className="page-intro">
        <span className="eyebrow">Ваши места</span>
        <h1>Магазины</h1>
        <p>
          Создайте магазин один раз — и выбирайте его в один тап при каждой записи расхода.
        </p>
      </section>

      {stores.length === 0 ? (
        <section className="empty-stores">
          <div className="empty-stores__art" aria-hidden="true">
            <span className="empty-emoji empty-emoji--one">🥬</span>
            <span className="empty-emoji empty-emoji--two">☕</span>
            <span className="empty-emoji empty-emoji--three">🛍️</span>
          </div>
          <h2>Здесь появятся ваши магазины</h2>
          <p>
            Например, любимая кофейня, супермаркет или маркетплейс. У каждого будет свой
            эмодзи и цвет.
          </p>
          <button type="button" className="button button--accent button--wide" onClick={onAddStore}>
            <Plus size={18} /> Создать первый магазин
          </button>
        </section>
      ) : (
        <>
          <section className="stores-summary" aria-label="Сводка по магазинам">
            <div className="stores-summary__cell">
              <span className="stores-summary__value">{stores.length}</span>
              <span className="stores-summary__label">
                {plural(stores.length, ['магазин', 'магазина', 'магазинов'])}
              </span>
            </div>
            <div className="stores-summary__cell">
              <span className="stores-summary__value">{formatEur(grandTotal)}</span>
              <span className="stores-summary__label">всего потрачено</span>
            </div>
          </section>

          <div className="section-heading section-heading--stores">
            <h2>Все магазины</h2>
            <span className="section-note">нажмите, чтобы открыть</span>
          </div>

          <div className="stores-list">
            {stores.map((store, index) => {
              const tint = TINT_META[store.tint];
              const summary = summaries.get(store.id) ?? { count: 0, totalEur: 0, totalRub: 0, lastSpentAt: null };
              const share = grandTotal > 0 ? (summary.totalEur / grandTotal) * 100 : 0;
              const lastDate = summary.lastSpentAt ? new Date(summary.lastSpentAt) : null;
              const lastLabel = lastDate
                ? dateKeyOf(lastDate) === todayKey
                  ? 'сегодня'
                  : dayMonth(lastDate)
                : null;
              return (
                <button
                  type="button"
                  className="store-card"
                  style={{ animationDelay: `${Math.min(index, 8) * 35}ms` }}
                  key={store.id}
                  onClick={() => onOpenStore(store)}
                  aria-label={`${store.name}: ${formatEur(summary.totalEur)}, ${summary.count} ${plural(summary.count, ['покупка', 'покупки', 'покупок'])}. Открыть магазин`}
                >
                  <span
                    className="store-avatar store-avatar--lg"
                    style={{ backgroundColor: tint.hex }}
                    aria-hidden="true"
                  >
                    {store.emoji}
                  </span>
                  <span className="store-card__body">
                    <span className="store-card__row">
                      <span className="store-card__name">{store.name}</span>
                      <span className="store-card__amount">{formatEur(summary.totalEur)}</span>
                    </span>
                    <span className="store-card__row store-card__row--meta">
                      <span className="store-card__meta">
                        {summary.count > 0
                          ? `${summary.count} ${plural(summary.count, ['покупка', 'покупки', 'покупок'])}${lastLabel ? ` · последняя ${lastLabel}` : ''}`
                          : 'Ещё нет покупок'}
                      </span>
                      <span className="store-card__rub">{formatRub(summary.totalRub)}</span>
                    </span>
                    <span className="store-card__bar" aria-hidden="true">
                      <span
                        className="store-card__bar-fill"
                        style={{ width: `${Math.max(share > 0 ? 5 : 0, share)}%`, backgroundColor: tint.hex }}
                      />
                    </span>
                  </span>
                  <ChevronRight className="store-card__chevron" size={18} aria-hidden="true" />
                </button>
              );
            })}
          </div>

          <button type="button" className="add-store-tile" onClick={onAddStore}>
            <span className="add-store-tile__icon">
              <Plus size={20} />
            </span>
            <span>
              <strong>Добавить магазин</strong>
              <small>Свой эмодзи, цвет и название</small>
            </span>
          </button>

          <div className="tip-card">
            <Sparkles size={18} strokeWidth={2} aria-hidden="true" />
            <p>Суммы в магазинах считаются за всё время. Внутри карточки видно все покупки.</p>
          </div>
        </>
      )}
    </div>
  );
}
