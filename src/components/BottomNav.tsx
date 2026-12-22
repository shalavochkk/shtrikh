import { BookOpen, PieChart, Plus, SlidersHorizontal, Store } from 'lucide-react';
import type { TabId } from '../types';

interface BottomNavProps {
  activeTab: TabId;
  onChange: (tab: TabId) => void;
  onAddExpense: () => void;
}

const NAV_ITEMS: Array<{ id: TabId; label: string; Icon: typeof BookOpen }> = [
  { id: 'journal', label: 'Дневник', Icon: BookOpen },
  { id: 'stores', label: 'Магазины', Icon: Store }
];

const RIGHT_ITEMS: Array<{ id: TabId; label: string; Icon: typeof BookOpen }> = [
  { id: 'insights', label: 'Итоги', Icon: PieChart },
  { id: 'settings', label: 'Настройки', Icon: SlidersHorizontal }
];

export function BottomNav({ activeTab, onChange, onAddExpense }: BottomNavProps) {
  const renderItem = (item: (typeof NAV_ITEMS)[number]) => {
    const { id, label, Icon } = item;
    const active = activeTab === id;
    return (
      <button
        key={id}
        type="button"
        className={`nav-item${active ? ' is-active' : ''}`}
        onClick={() => onChange(id)}
        aria-current={active ? 'page' : undefined}
      >
        <span className="nav-item__icon">
          <Icon size={19} strokeWidth={active ? 2.4 : 2} />
        </span>
        <span>{label}</span>
      </button>
    );
  };

  return (
    <nav className="bottom-nav" aria-label="Основная навигация">
      <div className="bottom-nav__inner">
        {NAV_ITEMS.map(renderItem)}
        <button type="button" className="nav-add" onClick={onAddExpense} aria-label="Добавить расход">
          <span className="nav-add__button">
            <Plus size={27} strokeWidth={2.5} />
          </span>
          <span className="nav-add__label">Добавить</span>
        </button>
        {RIGHT_ITEMS.map(renderItem)}
      </div>
    </nav>
  );
}
