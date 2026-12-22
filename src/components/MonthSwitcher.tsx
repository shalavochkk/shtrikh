import { ChevronLeft, ChevronRight } from 'lucide-react';
import { monthFromKey, monthName } from '../lib/format';

interface MonthSwitcherProps {
  monthKey: string;
  onChange: (nextKey: string) => void;
  canNext: boolean;
  className?: string;
}

export function MonthSwitcher({ monthKey, onChange, canNext, className = '' }: MonthSwitcherProps) {
  const date = monthFromKey(monthKey);
  const label = `${monthName(monthKey, true)} ${date.getFullYear()}`;

  return (
    <div className={`month-switcher ${className}`.trim()} role="group" aria-label="Выбор месяца">
      <button
        type="button"
        className="month-switcher__arrow"
        onClick={() => onChange(`${date.getFullYear() - (date.getMonth() === 0 ? 1 : 0)}-${String(
          date.getMonth() === 0 ? 12 : date.getMonth()
        ).padStart(2, '0')}`)}
        aria-label="Предыдущий месяц"
      >
        <ChevronLeft size={16} strokeWidth={2.4} />
      </button>
      <span className="month-switcher__label" aria-live="polite">
        {label}
      </span>
      <button
        type="button"
        className="month-switcher__arrow"
        disabled={!canNext}
        onClick={() => onChange(`${date.getFullYear() + (date.getMonth() === 11 ? 1 : 0)}-${String(
          date.getMonth() === 11 ? 1 : date.getMonth() + 2
        ).padStart(2, '0')}`)}
        aria-label="Следующий месяц"
      >
        <ChevronRight size={16} strokeWidth={2.4} />
      </button>
    </div>
  );
}
