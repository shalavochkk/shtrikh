import { AlertCircle, Check, Trash2, X } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { EMOJI_CHOICES, TINT_KEYS, TINT_META } from '../data';
import { plural } from '../lib/format';
import type { Expense, Store, StoreDraft, StoreTint } from '../types';
import { Sheet } from './Sheet';

interface StoreSheetProps {
  store?: Store | null;
  stores: Store[];
  expenses: Expense[];
  /** true, если форма открыта поверх формы расхода. */
  nested?: boolean;
  onClose: () => void;
  onSave: (draft: StoreDraft) => void;
  onDelete: (id: string) => void;
}

function collapseSpaces(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

export function StoreSheet({ store, stores, expenses, nested = false, onClose, onSave, onDelete }: StoreSheetProps) {
  const editing = Boolean(store);
  const [name, setName] = useState(store?.name ?? '');
  const [emoji, setEmoji] = useState(store?.emoji ?? '🛒');
  const [tint, setTint] = useState<StoreTint>(store?.tint ?? TINT_KEYS[stores.length % TINT_KEYS.length]);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const usedCount = useMemo(
    () => (store ? expenses.filter((expense) => expense.storeId === store.id).length : 0),
    [store, expenses]
  );
  const previewName = collapseSpaces(name) || 'Название магазина';
  const previewHex = TINT_META[tint].hex;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalized = collapseSpaces(name);
    if (!normalized) {
      setError('Введите название магазина');
      return;
    }
    const duplicate = stores.some(
      (item) =>
        item.id !== store?.id &&
        collapseSpaces(item.name).toLocaleLowerCase('ru-RU') === normalized.toLocaleLowerCase('ru-RU')
    );
    if (duplicate) {
      setError('Магазин с таким названием уже есть');
      return;
    }
    onSave({ name: normalized, emoji, tint });
  };

  return (
    <Sheet onClose={onClose} labelledBy="store-sheet-title" nested={nested}>
      <div className="sheet-header">
        <div>
          <span className="eyebrow">{editing ? 'Настройки магазина' : 'Новое место для покупок'}</span>
          <h2 id="store-sheet-title">{editing ? 'Изменить магазин' : 'Новый магазин'}</h2>
        </div>
        <button type="button" className="sheet-close" onClick={onClose} aria-label="Закрыть">
          <X size={20} strokeWidth={2.2} />
        </button>
      </div>

      <form className="sheet-form" onSubmit={handleSubmit} noValidate>
        <div className="store-preview" style={{ backgroundColor: previewHex }}>
          <span className="store-preview__emoji" aria-hidden="true">
            {emoji}
          </span>
          <div className="store-preview__copy">
            <span>Предпросмотр</span>
            <strong>{previewName}</strong>
          </div>
          <span className="store-preview__stamp" aria-hidden="true">
            штрих
          </span>
        </div>

        <div className="field">
          <label htmlFor="store-name">Название</label>
          <input
            id="store-name"
            name="store-name"
            className={`text-input${error ? ' has-error' : ''}`}
            type="text"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              if (error) setError(null);
            }}
            placeholder="Например, Кофейня у дома"
            maxLength={32}
            autoComplete="off"
            enterKeyHint="done"
            data-autofocus
            aria-invalid={Boolean(error)}
            aria-describedby={error ? 'store-name-error' : undefined}
          />
          {error && (
            <p className="field-error" id="store-name-error" role="alert">
              <AlertCircle size={14} /> {error}
            </p>
          )}
        </div>

        <fieldset className="field fieldset">
          <legend>Эмодзи</legend>
          <div className="emoji-grid">
            {EMOJI_CHOICES.map((item) => (
              <button
                type="button"
                key={item}
                className={`emoji-button${emoji === item ? ' is-selected' : ''}`}
                onClick={() => setEmoji(item)}
                aria-label={`Эмодзи ${item}`}
                aria-pressed={emoji === item}
              >
                {item}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="field fieldset">
          <legend>Цвет магазина</legend>
          <div className="tint-grid">
            {TINT_KEYS.map((key) => {
              const meta = TINT_META[key];
              const selected = tint === key;
              return (
                <button
                  type="button"
                  key={key}
                  className={`tint-button${selected ? ' is-selected' : ''}`}
                  onClick={() => setTint(key)}
                  aria-label={`${meta.label} цвет`}
                  title={meta.label}
                  aria-pressed={selected}
                >
                  <span className="tint-button__swatch" style={{ backgroundColor: meta.hex }}>
                    {selected && <Check size={17} strokeWidth={3} color="#151815" />}
                  </span>
                </button>
              );
            })}
          </div>
        </fieldset>

        <button type="submit" className="button btn-save-store">
          <Check size={18} strokeWidth={2.6} />
          {editing ? 'Сохранить изменения' : 'Создать магазин'}
        </button>
      </form>

      {editing && store && (
        <div className="danger-zone">
          {usedCount > 0 ? (
            <p className="danger-hint">
              В магазине {usedCount} {plural(usedCount, ['запись', 'записи', 'записей'])}. Чтобы
              удалить его, сначала удалите или перенесите эти расходы — история покупок сохранится.
            </p>
          ) : !confirmDelete ? (
            <button type="button" className="text-button text-button--danger" onClick={() => setConfirmDelete(true)}>
              <Trash2 size={16} /> Удалить магазин
            </button>
          ) : (
            <div className="inline-confirm" role="alert">
              <p>Удалить магазин «{store.name}»? Восстановить его не получится.</p>
              <div className="inline-confirm__actions">
                <button type="button" className="button button--ghost button--sm" onClick={() => setConfirmDelete(false)}>
                  Оставить
                </button>
                <button type="button" className="button button--danger button--sm" onClick={() => onDelete(store.id)}>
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
