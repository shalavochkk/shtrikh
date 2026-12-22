import {
  AlertCircle,
  Check,
  Copy,
  Download,
  Lock,
  RefreshCw,
  Smartphone,
  Sparkles,
  Trash2,
  Upload
} from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import type { FinanceApi } from '../hooks/useFinance';
import { dateKeyOf, formatRate, formatUpdatedAt, parseAmount, plural } from '../lib/format';
import type { ToastTone } from '../types';
import { LogoMark } from './LogoMark';

interface SettingsViewProps {
  api: FinanceApi;
  onNotify: (message: string, tone?: ToastTone) => void;
}

function rateToInput(value: number): string {
  return String(Math.round(value * 10000) / 10000).replace('.', ',');
}

function isLocalAddress(hostname: string): boolean {
  if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]' || hostname === '::1') return true;
  if (hostname.startsWith('192.168.') || hostname.startsWith('10.') || hostname.startsWith('169.254.')) return true;
  const private172 = /^172\.(\d+)\./.exec(hostname);
  return Boolean(private172 && Number(private172[1]) >= 16 && Number(private172[1]) <= 31);
}

export function SettingsView({ api, onNotify }: SettingsViewProps) {
  const { state, rateStatus } = api;
  const rate = state.rate;
  const [rateInput, setRateInput] = useState(() => rateToInput(rate.value));
  const [rateDirty, setRateDirty] = useState(false);
  const [rateError, setRateError] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [copied, setCopied] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!rateDirty) setRateInput(rateToInput(rate.value));
  }, [rate.value, rateDirty]);

  const appUrl = `${window.location.origin}${window.location.pathname}`;
  const localOnly = isLocalAddress(window.location.hostname);
  const loading = rateStatus === 'loading';
  const sourceLabel = rate.source === 'live' ? 'Онлайн' : rate.source === 'manual' ? 'Вручную' : 'Стартовый';
  const sourceClass = rate.source === 'live' ? 'is-live' : rate.source === 'manual' ? 'is-manual' : 'is-fallback';

  const handleRefresh = async () => {
    const ok = await api.refreshRate();
    if (ok) onNotify('Курс обновлён', 'success');
    else onNotify('Не удалось обновить курс. Проверьте подключение к интернету.', 'error');
  };

  const handleManualRate = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = parseAmount(rateInput);
    if (value === null || value <= 0 || value > 100000) {
      setRateError('Введите курс больше нуля, например 92,50');
      return;
    }
    api.setManualRate(value);
    setRateDirty(false);
    setRateError(null);
    setRateInput(rateToInput(Math.round(value * 10000) / 10000));
    onNotify('Ручной курс сохранён. Автообновление выключено.', 'success');
  };

  const handleExport = () => {
    try {
      const payload = { ...state, exportedAt: new Date().toISOString(), app: 'shtrikh' };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `shtrikh-backup-${dateKeyOf(new Date())}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 2000);
      onNotify('Резервная копия сохранена в загрузки', 'success');
    } catch {
      onNotify('Не удалось создать резервную копию', 'error');
    }
  };

  const handleImport = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const raw: unknown = JSON.parse(await file.text());
      if (api.importBackup(raw)) onNotify('Резервная копия загружена', 'success');
      else onNotify('Этот файл не похож на резервную копию «Штриха»', 'error');
    } catch {
      onNotify('Не удалось прочитать файл. Нужен корректный JSON из резервной копии.', 'error');
    }
  };

  const handleClear = () => {
    api.clearAllData();
    setConfirmClear(false);
    onNotify('Все магазины и расходы удалены', 'info');
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(appUrl);
      setCopied(true);
      onNotify('Адрес приложения скопирован', 'success');
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      onNotify('Не удалось скопировать адрес — выделите его вручную', 'error');
    }
  };

  return (
    <div className="view settings-view">
      <header className="topbar">
        <div className="brand-lockup" aria-label="Штрих — настройки">
          <LogoMark size={31} />
          <span className="brand-word">
            штрих<span className="brand-dot">.</span>
          </span>
        </div>
        <span className="version-pill">версия 1.0</span>
      </header>

      <section className="page-intro page-intro--settings">
        <span className="eyebrow">Всё под контролем</span>
        <h1>Настройки</h1>
        <p>Курс евро, резервная копия и установка на iPhone — в одном месте.</p>
      </section>

      {api.persistFailed && (
        <div className="warning-banner" role="alert">
          <AlertCircle size={19} />
          <div>
            <strong>Браузер не сохраняет данные</strong>
            <p>Возможно, закончилось место или хранилище отключено. Скачайте резервную копию, чтобы не потерять записи.</p>
          </div>
        </div>
      )}

      <section className="rate-card" aria-labelledby="rate-card-title">
        <div className="rate-card__glow" aria-hidden="true" />
        <div className="rate-card__head">
          <div>
            <span className="rate-card__eyebrow">Курс для новых записей</span>
            <h2 id="rate-card-title">Евро сегодня</h2>
          </div>
          <span className={`source-chip ${sourceClass}`}>
            <span className="source-chip__dot" />
            {sourceLabel}
          </span>
        </div>

        <div className="rate-card__value">
          <span className="rate-card__number">{formatRate(rate.value)}</span>
          <span className="rate-card__unit">₽ за 1 €</span>
        </div>
        <p className="rate-card__updated">
          {rate.source === 'fallback' ? 'Стартовый ориентир · ' : rate.source === 'manual' ? 'Установлен вручную · ' : 'Обновлён · '}
          {formatUpdatedAt(rate.updatedAt)}
        </p>

        <div className="rate-card__controls">
          <button
            type="button"
            className="button button--lime button--sm rate-refresh"
            onClick={() => void handleRefresh()}
            disabled={loading}
          >
            <RefreshCw size={16} className={loading ? 'is-spinning' : ''} />
            {loading ? 'Обновляем…' : 'Обновить курс'}
          </button>
          <div className="auto-update">
            <div className="auto-update__copy">
              <span>Автообновление</span>
              <small>при запуске и раз в 6 часов</small>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={rate.autoUpdate}
              aria-label="Автоматически обновлять курс"
              className={`switch${rate.autoUpdate ? ' is-on' : ''}`}
              onClick={() => {
                api.setAutoUpdate(!rate.autoUpdate);
              }}
            >
              <span className="switch__thumb" />
            </button>
          </div>
        </div>

        {rateStatus === 'error' && (
          <div className="rate-card__error" role="alert">
            <AlertCircle size={16} />
            <span>Не удалось получить онлайн-курс. Проверьте интернет или укажите курс вручную ниже.</span>
          </div>
        )}

        <div className="rate-card__divider" />

        <form className="manual-rate" onSubmit={handleManualRate} noValidate>
          <label htmlFor="manual-rate-input">Свой курс · рублей за 1 евро</label>
          <div className="manual-rate__row">
            <div className={`manual-rate__field${rateError ? ' has-error' : ''}`}>
              <input
                id="manual-rate-input"
                name="manual-rate"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={rateInput}
                onChange={(event) => {
                  setRateInput(event.target.value);
                  setRateDirty(true);
                  if (rateError) setRateError(null);
                }}
                placeholder="92,50"
                aria-invalid={Boolean(rateError)}
                aria-describedby={rateError ? 'manual-rate-error' : 'manual-rate-hint'}
              />
              <span>₽</span>
            </div>
            <button type="submit" className="button button--on-dark button--sm">
              Применить
            </button>
          </div>
          {rateError ? (
            <p className="rate-card__error" id="manual-rate-error" role="alert">
              <AlertCircle size={15} /> {rateError}
            </p>
          ) : (
            <p className="manual-rate__hint" id="manual-rate-hint">
              Ручной курс отключает автообновление. Уже записанные расходы не пересчитываются.
            </p>
          )}
        </form>
      </section>

      <section className="settings-section" aria-labelledby="data-title">
        <div className="section-heading section-heading--settings">
          <h2 id="data-title">Ваши данные</h2>
          {state.demo && (
            <span className="demo-chip">
              <Sparkles size={13} /> демо
            </span>
          )}
        </div>

        {state.demo && (
          <div className="demo-note">
            <strong>Сейчас внутри примеры</strong>
            <p>
              {state.stores.length} {plural(state.stores.length, ['магазин', 'магазина', 'магазинов'])} и {state.expenses.length}{' '}
              {plural(state.expenses.length, ['запись', 'записи', 'записей'])} — чтобы показать, как всё выглядит.
              Начните вести дневник: очистите примеры и добавьте свои покупки.
            </p>
            <button type="button" className="text-button" onClick={handleClear}>
              Очистить примеры <span aria-hidden="true">→</span>
            </button>
          </div>
        )}

        <div className="data-card">
          <div className="data-card__intro">
            <div className="data-card__icon">
              <Lock size={19} strokeWidth={2} />
            </div>
            <p>
              Записи хранятся только на этом устройстве, в памяти браузера. Ничего не отправляется в облако.
              <strong> Резервная копия — ваш способ сохранить историю.</strong>
            </p>
          </div>

          <div className="data-actions">
            <button type="button" className="data-action" onClick={handleExport}>
              <span className="data-action__icon">
                <Download size={19} />
              </span>
              <span className="data-action__copy">
                <strong>Скачать резервную копию</strong>
                <small>Все магазины, расходы и курс в одном JSON-файле</small>
              </span>
              <span className="data-action__chevron" aria-hidden="true">↓</span>
            </button>
            <button type="button" className="data-action" onClick={() => fileInputRef.current?.click()}>
              <span className="data-action__icon">
                <Upload size={19} />
              </span>
              <span className="data-action__copy">
                <strong>Загрузить из резервной копии</strong>
                <small>Восстановить или перенести дневник из JSON-файла</small>
              </span>
              <span className="data-action__chevron" aria-hidden="true">↑</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="visually-hidden"
              tabIndex={-1}
              aria-label="Выбрать файл резервной копии"
              onChange={(event) => void handleImport(event)}
            />
          </div>

          <div className="data-danger">
            {!confirmClear ? (
              <button
                type="button"
                className="text-button text-button--danger"
                onClick={() => setConfirmClear(true)}
              >
                <Trash2 size={16} /> Очистить все данные
              </button>
            ) : (
              <div className="inline-confirm inline-confirm--light" role="alert">
                <p>
                  Удалить все магазины и записи расходов? Курс останется. Это действие нельзя отменить.
                </p>
                <div className="inline-confirm__actions">
                  <button type="button" className="button button--ghost button--sm" onClick={() => setConfirmClear(false)}>
                    Оставить
                  </button>
                  <button type="button" className="button button--danger button--sm" onClick={handleClear}>
                    Очистить всё
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="install-card" aria-labelledby="install-title">
        <div className="install-card__head">
          <span className="install-card__icon">
            <Smartphone size={23} strokeWidth={2} />
          </span>
          <div>
            <span className="eyebrow">Ярлык на экран «Домой»</span>
            <h2 id="install-title">«Штрих» на вашем iPhone</h2>
          </div>
        </div>
        <p className="install-card__lead">
          Приложение откроется без адресной строки, как отдельная программа. Интерфейс подстроен под экран
          телефона, а записи останутся на устройстве.
        </p>
        <ol className="install-steps">
          <li>
            <span className="install-steps__num">1</span>
            <p>
              Откройте этот адрес в <strong>Safari</strong> на iPhone.
            </p>
          </li>
          <li>
            <span className="install-steps__num">2</span>
            <p>
              Нажмите <strong>«Поделиться»</strong> — квадрат со стрелкой вверх.
            </p>
          </li>
          <li>
            <span className="install-steps__num">3</span>
            <p>
              Выберите <strong>«На экран „Домой“»</strong> и нажмите <strong>«Добавить»</strong>.
            </p>
          </li>
        </ol>
        <div className="install-url">
          <div>
            <span>Адрес приложения</span>
            <code>{appUrl}</code>
          </div>
          <button type="button" className="icon-button icon-button--light" onClick={() => void handleCopyUrl()} aria-label="Скопировать адрес приложения">
            {copied ? <Check size={18} /> : <Copy size={18} />}
          </button>
        </div>
        {localOnly && (
          <p className="install-card__note">
            <AlertCircle size={15} /> Сейчас открыт локальный адрес компьютера — с iPhone он недоступен. Для
            установки понадобится HTTPS-ссылка на опубликованное приложение.
          </p>
        )}
      </section>

      <footer className="settings-footer">
        <LogoMark size={27} />
        <div>
          <strong>штрих<span className="brand-dot">.</span></strong>
          <span>Дневник расходов · рубли внутри, евро на виду</span>
        </div>
      </footer>
    </div>
  );
}
