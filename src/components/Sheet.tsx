import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

let bodyLocks = 0;
const sheetStack: symbol[] = [];

function lockBody() {
  bodyLocks += 1;
  document.body.classList.add('sheet-open');
}

function unlockBody() {
  bodyLocks = Math.max(0, bodyLocks - 1);
  if (bodyLocks === 0) document.body.classList.remove('sheet-open');
}

interface SheetProps {
  children: ReactNode;
  onClose: () => void;
  labelledBy?: string;
  nested?: boolean;
  className?: string;
}

export function Sheet({ children, onClose, labelledBy, nested = false, className = '' }: SheetProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const token = Symbol('sheet');
    sheetStack.push(token);
    lockBody();
    const onKeyDown = (event: KeyboardEvent) => {
      // Escape закрывает только верхнюю шторку, даже если формы открыты одна поверх другой.
      if (event.key === 'Escape' && sheetStack[sheetStack.length - 1] === token) {
        event.preventDefault();
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    const focusTimer = window.setTimeout(() => {
      const panel = panelRef.current;
      if (!panel) return;
      const target = panel.querySelector<HTMLElement>('[data-autofocus]');
      target?.focus({ preventScroll: false });
    }, 280);

    return () => {
      const stackIndex = sheetStack.indexOf(token);
      if (stackIndex >= 0) sheetStack.splice(stackIndex, 1);
      unlockBody();
      window.removeEventListener('keydown', onKeyDown);
      window.clearTimeout(focusTimer);
    };
  }, []);

  return createPortal(
    <div className={`sheet-layer${nested ? ' sheet-layer--nested' : ''}`}>
      <button
        type="button"
        className="sheet-backdrop"
        aria-label="Закрыть окно"
        tabIndex={-1}
        onClick={onClose}
      />
      <div
        ref={panelRef}
        className={`sheet-panel ${className}`.trim()}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
      >
        <div className="sheet-grip" aria-hidden="true" />
        {children}
      </div>
    </div>,
    document.body
  );
}
