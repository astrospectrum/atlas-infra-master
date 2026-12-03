import { useEffect, useRef, type FormEvent, type ReactNode } from 'react';
import { X } from 'lucide-react';

interface DialogProps {
  title: string;
  description?: string;
  onClose: () => void;
  /** When set, the dialog is a form and the footer's submit button sends it. */
  onSubmit?: (e: FormEvent<HTMLFormElement>) => void;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
  children: ReactNode;
}

/** A centred modal: Esc or the backdrop closes it, and the first field gets focus. */
export function Dialog({ title, description, onClose, onSubmit, footer, size = 'md', children }: DialogProps) {
  const ref = useRef<HTMLFormElement & HTMLDivElement>(null);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const first = ref.current?.querySelector<HTMLElement>('input, select, textarea, button:not(.dlg-close)');
    first?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      previous?.focus?.();
    };
  }, [onClose]);

  const body = (
    <>
      <header className="dlg-head">
        <div>
          <h2 id="dlg-title">{title}</h2>
          {description && <p>{description}</p>}
        </div>
        <button type="button" className="dlg-close" onClick={onClose} aria-label="Close">
          <X size={16} />
        </button>
      </header>
      <div className="dlg-body">{children}</div>
      {footer && <footer className="dlg-foot">{footer}</footer>}
    </>
  );

  return (
    <div className="dlg-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      {onSubmit ? (
        <form ref={ref} className={`dlg dlg-${size}`} role="dialog" aria-modal="true" aria-labelledby="dlg-title" onSubmit={onSubmit} noValidate>
          {body}
        </form>
      ) : (
        <div ref={ref} className={`dlg dlg-${size}`} role="dialog" aria-modal="true" aria-labelledby="dlg-title">
          {body}
        </div>
      )}
    </div>
  );
}

interface FieldProps {
  label: string;
  hint?: string;
  span?: 1 | 2 | 3;
  children: ReactNode;
}

export function Field({ label, hint, span = 1, children }: FieldProps) {
  return (
    <label className={`field span-${span}`}>
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  );
}
