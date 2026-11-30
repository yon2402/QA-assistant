import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { Icon } from './Icons';
import type { IconName } from './Icons';

// Diálogo de confirmación propio (reemplaza window.confirm del navegador).
export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirmar',
  busy = false,
  tone = 'danger',
  icon = 'alert',
  children,
  onConfirm,
  onCancel,
}: {
  tone?: 'danger' | 'primary';
  icon?: IconName;
  children?: ReactNode;
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, busy, onCancel]);

  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={() => !busy && onCancel()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" onClick={(e) => e.stopPropagation()}>
        <div className={`modal-icon ${tone === 'primary' ? 'modal-icon-primary' : ''}`}>
          <Icon name={icon} size={22} />
        </div>
        <h3 id="modal-title">{title}</h3>
        <p>{message}</p>
        {children}
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={busy}>
            Cancelar
          </button>
          <button type="button" className={`btn ${tone === 'primary' ? 'btn-primary' : 'btn-danger'}`} onClick={onConfirm} disabled={busy}>
            {busy ? 'Procesando…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
