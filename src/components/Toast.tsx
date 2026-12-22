import { AlertCircle, Check, Info } from 'lucide-react';
import { createPortal } from 'react-dom';
import type { ToastMessage } from '../types';

interface ToastProps {
  toast: ToastMessage;
}

export function Toast({ toast }: ToastProps) {
  const Icon = toast.tone === 'success' ? Check : toast.tone === 'error' ? AlertCircle : Info;
  return createPortal(
    <div className={`toast toast--${toast.tone}`} role="status" aria-live="polite">
      <span className="toast__icon">
        <Icon size={16} strokeWidth={2.6} />
      </span>
      <span className="toast__text">{toast.message}</span>
    </div>,
    document.body
  );
}
