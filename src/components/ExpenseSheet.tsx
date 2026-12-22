import { AlertCircle, Check, Info, Plus, Trash2, X } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { TINT_META, roundMoney, rubToEur } from '../data';
import {
  formatEur,
  formatRate,
  formatUpdatedAt,
  normalizeAmountInput,
  parseAmount,
  toDateTimeLocalValue
} from '../lib/format';
import type { Expense, ExpenseDraft, RateInfo, Store } from '../types';
import { Sheet } from './Sheet';

interface ExpenseSheetProps {
  expense?: Expense | null;
  stores: Store[];
  rate: RateInfo;
  initialStoreId?: string | null;
  onClose: () => void;
  onSave: (draft: ExpenseDraft) => void;
  onDelete: (id: string) => void;
  onCreateStore: () => void;
}

interface FieldErrors {
  amount?: string;
  store?: string;
  date?: string;
}

function expenseAmountToInput(amount: number): string {
  return String(roundMoney(amount)).replace('.', ',');
}

export function ExpenseSheet({
  expense,
  stores,
  rate,
  initialStoreId,
  onClose,
  onSave,
  onDelete,
  onCreateStore
}: ExpenseSheetProps) {
  const editing = Boolean(expense);
  const effectiveRate = expense ? expense.rate : rate.value;
  const [amountInput, setAmountInput] = useState(() =>
    expense ? expenseAmountToInput(expense.amountRub) : ''
  );
  const [storeId, setStoreId] = useState(() => {
    if (expense) return expense.storeId;
    if (initialStoreId && stores.some((store) => store.id === initialStoreId)) return initialStoreId;
    return stores[0]?.id ?? '';
  });
  const [spentAt, setSpentAt] = useState(() =>
    toDateTimeLocalValue(expense ? new Date(expense.spentAt) : new Date())
  );
  const [note, setNote] = useState(expense?.note ?? '');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Если магазин создан прямо из этой формы или форма открыта из карточки магазина.
  useEffect(() => {
    if (initialStoreId && stores.some((store) => store.id === initialStoreId)) {
      setStoreId(initialStoreId);
      setErrors((previous) => ({ ...previous, store: undefined }));
    }
  }, [initialStoreId, stores]);

  const parsedAmount = parseAmount(amountInput);
  const amountIsValid = parsedAmount !== null && parsedAmount > 0 && parsedAmount <= 999_999_999.99;
  const previewEur = amountIsValid ? rubToEur(parsedAmount, effectiveRate) : null;

  const rateNote = useMemo(() => {
    if (editing) return 'Курс сохранён при покупке — исправление суммы не изменит курс этой записи.';
    if (rate.source === 'live') {
      return `Курс обновлён ${formatUpdatedAt(rate.updatedAt)}. Сумма в евро зафиксируется при сохранении.`;
    }
    if (rate.source === 'manual') {
      return 'Курс установлен вручную в настройках. Сумма в евро зафиксируется при сохранении.';
    }
    return 'Стартовый ориентир, пока нет связи. Сумма в евро зафиксируется по этому курсу.';
  }, [editing, rate]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextErrors: FieldErrors = {};
    if (!storeId || !stores.some((store) => store.id === storeId)) {
      nextErrors.store = 'Выберите магазин';
    }
    if (parsedAmount === null || parsedAmount <= 0) {
      nextErrors.amount = 'Введите сумму больше нуля';
    } else if (parsedAmount > 999_999_999.99) {
      nextErrors.amount = 'Слишком большая сумма';
    }
    const date = new Date(spentAt);
    if (!spentAt || Number.isNaN(date.getTime())) {
      nextErrors.date = 'Укажите дату и время покупки';
    } else if (date.getTime() > Date.now() + 60_000) {
      nextErrors.date = 'Дата и время не могут быть в будущем';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      window.setTimeout(() => {
        const panel = document.getElementById(editing && expense ? `expense-amount-${expense.id}` : 'expense-amount');
        panel?.focus();
      }, 0);
      return;
    }

    onSave({
      storeId,
      amountRub: parsedAmount as number,
      note: note.trim(),
      spentAt: date.toISOString()
    });
  };

  const amountInputId = editing && expense ? `expense-amount-${expense.id}` : 'expense-amount';
  const titleId = editing && expense ? `expense-sheet-title-${expense.id}` : 'expense-sheet-title';

  return (
    <Sheet onClose={onClose} labelledBy={titleId}>
      <div className="sheet-header">
        <div>
          <span className="eyebrow">{editing ? 'Редактирование записи' : 'Новая запись в дневнике'}</span>
          <h2 id={titleId}>{editing ? 'Изменить расход' : 'Добавить расход'}</h2>
        </div>
        <button type="button" className="sheet-close" onClick={onClose} aria-label="Закрыть форму расхода">
          <X size={20} strokeWidth={2.2} />
        </button>
      </div>

      <form className="sheet-form expense-form" onSubmit={handleSubmit} noValidate>
        <div className={`amount-card${errors.amount ? ' has-error' : ''}`}>
          <div className="amount-card__glow" aria-hidden="true" />
          <div className="amount-card__top">
            <label htmlFor={amountInputId}>Сумма в рублях</label>
            <span className="amount-card__currency-tag">₽ RUB</span>
          </div>
          <div className="amount-field">
            <input
              id={amountInputId}
              name="amount"
              type="text"
              inputMode="decimal"
              enterKeyHint="done"
              autoComplete="off"
              value={amountInput}
              onChange={(event) => {
                setAmountInput(normalizeAmountInput(event.target.value));
                if (errors.amount) setErrors((previous) => ({ ...previous, amount: undefined }));
              }}
              placeholder="0"
              aria-invalid={Boolean(errors.amount)}
              aria-describedby={errors.amount ? 'expense-amount-error' : undefined}
              data-autofocus
            />
            <span className="amount-field__symbol" aria-hidden="true">
              ₽
            </span>
          </div>

          <div className="amount-conversion">
            <span className="amount-conversion__arrow" aria-hidden="true">
              ↓
            </span>
            <div className="amount-conversion__result">
              <span>Получается</span>
              <strong aria-live="polite">{previewEur !== null ? formatEur(previewEur) : '0,00 €'}</strong>
            </div>
            <span className="amount-card__rate">1 € = {formatRate(effectiveRate)} ₽</span>
          </div>

          <p className="amount-card__hint">
            <Info size={14} aria-hidden="true" />
            <span>{rateNote}</span>
          </p>
        </div>
        {errors.amount && (
          <p className="field-error field-error--under-card" id="expense-amount-error" role="alert">
            <AlertCircle size={14} /> {errors.amount}
          </p>
        )}

        <fieldset className="field fieldset">
          <legend>Магазин</legend>
          <div className="store-chip-grid">
            {stores.map((store) => {
              const selected = storeId === store.id;
              return (
                <button
                  type="button"
                  key={store.id}
                  className={`store-chip${selected ? ' is-selected' : ''}`}
                  onClick={() => {
                    setStoreId(store.id);
                    if (errors.store) setErrors((previous) => ({ ...previous, store: undefined }));
                  }}
                  aria-pressed={selected}
                  title={store.name}
                >
                  <span
                    className="store-chip__emoji"
                    style={{ backgroundColor: TINT_META[store.tint].hex }}
                    aria-hidden="true"
                  >
                    {store.emoji}
                  </span>
                  <span className="store-chip__name">{store.name}</span>
                </button>
              );
            })}
            <button type="button" className="store-chip store-chip--new" onClick={onCreateStore}>
              <span className="store-chip__plus" aria-hidden="true">
                <Plus size={17} strokeWidth={2.4} />
              </span>
              <span className="store-chip__name">Новый магазин</span>
            </button>
          </div>
          {stores.length === 0 && (
            <p className="field-hint">Создайте первый магазин — потом его можно будет выбрать здесь в один тап.</p>
          )}
          {errors.store && (
            <p className="field-error" role="alert">
              <AlertCircle size={14} /> {errors.store}
            </p>
          )}
        </fieldset>

        <div className="field">
          <label htmlFor="expense-date">Дата и время покупки</label>
          <input
            id="expense-date"
            name="spentAt"
            className={`text-input date-input${errors.date ? ' has-error' : ''}`}
            type="datetime-local"
            value={spentAt}
            onChange={(event) => {
              setSpentAt(event.target.value);
              if (errors.date) setErrors((previous) => ({ ...previous, date: undefined }));
            }}
            aria-invalid={Boolean(errors.date)}
            aria-describedby={errors.date ? 'expense-date-error' : undefined}
          />
          {errors.date && (
            <p className="field-error" id="expense-date-error" role="alert">
              <AlertCircle size={14} /> {errors.date}
            </p>
          )}
        </div>

        <div className="field">
          <div className="field-label-row">
            <label htmlFor="expense-note">
              Заметка <span className="label-optional">необязательно</span>
            </label>
            <span className="char-count" aria-hidden="true">
              {note.length}/300
            </span>
          </div>
          <textarea
            id="expense-note"
            name="note"
            className="text-input textarea"
            rows={3}
            maxLength={300}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Что купили? Пара слов для памяти…"
          />
        </div>

        <button type="submit" className="button btn-save-expense">
          <Check size={19} strokeWidth={2.7} />
          {editing ? 'Сохранить изменения' : 'Записать расход'}
        </button>
      </form>

      {editing && expense && (
        <div className="danger-zone">
          {!confirmDelete ? (
            <button type="button" className="text-button text-button--danger" onClick={() => setConfirmDelete(true)}>
              <Trash2 size={16} /> Удалить запись
            </button>
          ) : (
            <div className="inline-confirm" role="alert">
              <p>Удалить этот расход? Его нельзя будет восстановить.</p>
              <div className="inline-confirm__actions">
                <button type="button" className="button button--ghost button--sm" onClick={() => setConfirmDelete(false)}>
                  Оставить
                </button>
                <button type="button" className="button button--danger button--sm" onClick={() => onDelete(expense.id)}>
                  Удалить
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </Sheet>
  );
}
