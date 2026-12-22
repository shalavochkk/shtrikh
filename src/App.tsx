import { Coins, NotebookPen, ShieldCheck } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BottomNav } from './components/BottomNav';
import { ExpenseSheet } from './components/ExpenseSheet';
import { InsightsView } from './components/InsightsView';
import { JournalView } from './components/JournalView';
import { LogoMark } from './components/LogoMark';
import { SettingsView } from './components/SettingsView';
import { StoreDetailSheet } from './components/StoreDetailSheet';
import { StoreSheet } from './components/StoreSheet';
import { StoresView } from './components/StoresView';
import { Toast } from './components/Toast';
import { useFinance } from './hooks/useFinance';
import { formatEur, formatRub, monthKeyOf } from './lib/format';
import type { Expense, ExpenseDraft, Store, StoreDraft, TabId, ToastMessage, ToastTone } from './types';

interface ExpenseFormState {
  mode: 'new' | 'edit';
  expenseId?: string;
  initialStoreId?: string;
}

interface StoreFormState {
  mode: 'new' | 'edit';
  storeId?: string;
  fromExpense?: boolean;
}

function DesktopStory() {
  return (
    <aside className="desktop-story" aria-label="О приложении «Штрих»">
      <div className="story-brand">
        <LogoMark size={38} />
        <span>
          штрих<span className="brand-dot">.</span>
        </span>
      </div>
      <p className="story-kicker">
        <span aria-hidden="true" /> дневник расходов
      </p>
      <h1>
        Каждая трата
        <br />
        оставляет
        <br />
        <em>
          штрих<span>.</span>
        </em>
      </h1>
      <p className="story-lead">
        Записывайте покупки в рублях — «Штрих» сам переведёт их в евро и аккуратно разложит по
        магазинам.
      </p>

      <div className="story-features">
        <div className="story-feature">
          <span className="story-feature__icon">
            <Coins size={21} strokeWidth={2} />
          </span>
          <strong>Рубли внутри, евро на виду</strong>
          <p>Курс подтягивается автоматически, а сумма в евро сохраняется за каждой покупкой.</p>
          <span className="story-feature__tag">₽ → €</span>
        </div>
        <div className="story-feature">
          <span className="story-feature__icon">
            <NotebookPen size={21} strokeWidth={2} />
          </span>
          <strong>Личный дневник трат</strong>
          <p>Магазины, заметки и итоги по месяцам — чтобы понимать, куда уходят деньги.</p>
          <span className="story-feature__tag">по полочкам</span>
        </div>
      </div>

      <div className="story-footer">
        <span>
          <ShieldCheck size={17} /> Данные остаются на вашем устройстве
        </span>
        <span className="story-footer__dot" aria-hidden="true" />
        <span>PWA для iPhone</span>
      </div>
    </aside>
  );
}

export default function App() {
  const api = useFinance();
  const { state } = api;
  const [tab, setTab] = useState<TabId>('journal');
  const [monthKey, setMonthKey] = useState(() => monthKeyOf(new Date()));
  const [expenseForm, setExpenseForm] = useState<ExpenseFormState | null>(null);
  const [storeForm, setStoreForm] = useState<StoreFormState | null>(null);
  const [storeDetailId, setStoreDetailId] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const toastIdRef = useRef(0);
  const scrollRef = useRef<HTMLDivElement>(null);

  const notify = useCallback((message: string, tone: ToastTone = 'info') => {
    toastIdRef.current += 1;
    setToast({ id: toastIdRef.current, message, tone });
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3600);
  }, []);

  useEffect(
    () => () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    },
    []
  );

  useEffect(() => {
    scrollRef.current?.scrollTo(0, 0);
  }, [tab]);

  const now = new Date();
  const currentMonthKey = monthKeyOf(now);
  const canNextMonth = monthKey < currentMonthKey;

  const openNewExpense = (initialStoreId?: string) => {
    setStoreDetailId(null);
    setExpenseForm({ mode: 'new', initialStoreId });
  };

  const openEditExpense = (expense: Expense) => {
    setStoreDetailId(null);
    setExpenseForm({ mode: 'edit', expenseId: expense.id, initialStoreId: expense.storeId });
  };

  const openNewStore = () => setStoreForm({ mode: 'new' });

  const openEditStore = (store: Store) => {
    setStoreForm({ mode: 'edit', storeId: store.id });
  };

  const openStoreDetail = (store: Store) => setStoreDetailId(store.id);

  const handleSaveExpense = (draft: ExpenseDraft) => {
    if (!expenseForm) return;
    if (expenseForm.mode === 'edit' && expenseForm.expenseId) {
      api.updateExpense(expenseForm.expenseId, draft);
      notify('Запись обновлена', 'success');
    } else {
      const created = api.addExpense(draft);
      notify(`Расход записан: ${formatRub(draft.amountRub)} → ${formatEur(created.amountEur)}`, 'success');
    }
    setExpenseForm(null);
    setStoreForm(null);
    setTab('journal');
    setMonthKey(monthKeyOf(new Date(draft.spentAt)));
  };

  const handleDeleteExpense = (id: string) => {
    api.deleteExpense(id);
    setExpenseForm(null);
    notify('Запись удалена', 'success');
  };

  const handleCreateStoreFromExpense = () => {
    setStoreForm({ mode: 'new', fromExpense: true });
  };

  const handleSaveStore = (draft: StoreDraft) => {
    if (!storeForm) return;
    if (storeForm.mode === 'edit' && storeForm.storeId) {
      api.updateStore(storeForm.storeId, draft);
      notify('Магазин обновлён', 'success');
    } else {
      const created = api.addStore(draft);
      notify('Магазин создан', 'success');
      if (storeForm.fromExpense) {
        setExpenseForm((previous) =>
          previous ? { ...previous, initialStoreId: created.id } : previous
        );
      }
    }
    setStoreForm(null);
  };

  const handleDeleteStore = (id: string) => {
    api.deleteStore(id);
    setStoreForm(null);
    setStoreDetailId(null);
    notify('Магазин удалён', 'success');
  };

  const editingExpense =
    expenseForm?.mode === 'edit'
      ? state.expenses.find((expense) => expense.id === expenseForm.expenseId) ?? null
      : null;
  const editingStore =
    storeForm?.mode === 'edit'
      ? state.stores.find((store) => store.id === storeForm.storeId) ?? null
      : null;
  const detailStore = storeDetailId
    ? state.stores.find((store) => store.id === storeDetailId) ?? null
    : null;

  return (
    <div className="stage">
      <DesktopStory />

      <div className="device">
        <div className="app-scroll" ref={scrollRef}>
          <main className="app-main" key={tab}>
            {tab === 'journal' && (
              <JournalView
                expenses={state.expenses}
                allExpenseCount={state.expenses.length}
                isDemo={state.demo}
                stores={state.stores}
                monthKey={monthKey}
                onMonthChange={setMonthKey}
                canNextMonth={canNextMonth}
                onAddExpense={() => openNewExpense()}
                onEditExpense={openEditExpense}
                onOpenStores={() => {
                  setTab('stores');
                }}
              />
            )}
            {tab === 'stores' && (
              <StoresView
                stores={state.stores}
                expenses={state.expenses}
                onOpenStore={openStoreDetail}
                onAddStore={openNewStore}
              />
            )}
            {tab === 'insights' && (
              <InsightsView
                expenses={state.expenses}
                stores={state.stores}
                monthKey={monthKey}
                onMonthChange={setMonthKey}
                canNextMonth={canNextMonth}
                onGoJournal={() => {
                  setTab('journal');
                }}
              />
            )}
            {tab === 'settings' && <SettingsView api={api} onNotify={notify} />}
          </main>
        </div>
        <BottomNav activeTab={tab} onChange={setTab} onAddExpense={() => openNewExpense()} />
      </div>

      {expenseForm && (expenseForm.mode === 'new' || editingExpense) && (
        <ExpenseSheet
          key={expenseForm.mode === 'edit' ? expenseForm.expenseId : 'new-expense'}
          expense={expenseForm.mode === 'edit' ? editingExpense : null}
          stores={state.stores}
          rate={state.rate}
          initialStoreId={expenseForm.initialStoreId}
          onClose={() => {
            setExpenseForm(null);
            setStoreForm(null);
          }}
          onSave={handleSaveExpense}
          onDelete={handleDeleteExpense}
          onCreateStore={handleCreateStoreFromExpense}
        />
      )}

      {storeDetailId && detailStore && !storeForm && (
        <StoreDetailSheet
          store={detailStore}
          expenses={state.expenses}
          onClose={() => setStoreDetailId(null)}
          onEdit={() => openEditStore(detailStore)}
          onAddExpense={() => openNewExpense(detailStore.id)}
          onOpenExpense={openEditExpense}
        />
      )}

      {storeForm && (storeForm.mode === 'new' || editingStore) && (
        <StoreSheet
          key={storeForm.mode === 'edit' ? storeForm.storeId : 'new-store'}
          store={storeForm.mode === 'edit' ? editingStore : null}
          stores={state.stores}
          expenses={state.expenses}
          nested={Boolean(storeForm.fromExpense)}
          onClose={() => setStoreForm(null)}
          onSave={handleSaveStore}
          onDelete={handleDeleteStore}
        />
      )}

      {toast && <Toast toast={toast} />}
    </div>
  );
}
