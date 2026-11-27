'use client';
/**
 * Drawer / Modal / Toast host. Same markup as the Ocean Glass Overlay and the
 * prototype's `.ov` portal (fixed full-screen), plus focus trap, Escape to
 * close and focus return to the opener.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Button, Icon } from '@/components/og';
import { useI18n } from '@/core/prefs';
import { onRealmReset } from '@/api/events';

const FOCUSABLE = 'button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),a[href],[tabindex]:not([tabindex="-1"])';

export interface DialogProps {
  open: boolean;
  onClose: () => void;
  kind?: 'drawer' | 'modal';
  title: string;
  wide?: boolean;
  footer?: ReactNode;
  children?: ReactNode;
  /** Prevent closing (e.g. while a submit is in flight). */
  busy?: boolean;
}

export function Dialog({ open, onClose, kind = 'drawer', title, wide, footer, children, busy }: DialogProps) {
  const { t } = useI18n();
  const ref = useRef<HTMLElement>(null);
  const opener = useRef<Element | null>(null);
  const close = useCallback(() => {
    if (!busy) onClose();
  }, [busy, onClose]);

  useEffect(() => {
    if (!open) return;
    opener.current = document.activeElement;
    const first = ref.current?.querySelector<HTMLElement>(`.col.f1 ${FOCUSABLE}`) ?? ref.current?.querySelector<HTMLElement>(FOCUSABLE);
    first?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        close();
      } else if (e.key === 'Tab' && ref.current) {
        const f = [...ref.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
        if (!f.length) return;
        const a = f[0];
        const z = f[f.length - 1];
        if (e.shiftKey && document.activeElement === a) {
          e.preventDefault();
          z.focus();
        } else if (!e.shiftKey && document.activeElement === z) {
          e.preventDefault();
          a.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      const o = opener.current as HTMLElement | null;
      if (o && typeof o.focus === 'function' && document.contains(o)) o.focus();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open || typeof document === 'undefined') return null;
  return createPortal(
    <div className="ov">
      <button className="scrim" type="button" aria-label={t('Close')} onClick={close} />
      <aside ref={ref} className={`${kind}${wide ? ' wide' : ''}`} role="dialog" aria-modal="true" aria-label={title} style={{ display: 'flex', flexDirection: 'column' }}>
        <div className="row" style={{ padding: '16px 18px', borderBottom: '1px solid var(--line)', gap: 10 }}>
          <b className="f1">{title}</b>
          <Button variant="ghost" size="sm" iconOnly icon="x" aria-label={t('Close')} onClick={close} disabled={busy} />
        </div>
        <div className="col f1" style={{ padding: 18, gap: 14, overflowY: 'auto' }}>
          {children}
        </div>
        {footer ? (
          <div className="row wrap" style={{ gap: 8, padding: '14px 18px', borderTop: '1px solid var(--line)', justifyContent: 'flex-end' }}>
            {footer}
          </div>
        ) : null}
      </aside>
    </div>,
    document.body,
  );
}

/* ---------------- Toasts (one at a time, ~3.6s, per Patterns) ---------------- */
export type ToastTone = 'success' | 'info' | 'danger';
interface ToastState {
  id: number;
  msg: ReactNode;
  tone: ToastTone;
  onUndo?: () => void;
}
interface ToastApi {
  toast: (msg: ReactNode, tone?: ToastTone, onUndo?: () => void) => void;
}
const ToastCtx = createContext<ToastApi>({ toast: () => undefined });

export function ToastProvider({ children }: { children: ReactNode }) {
  const [cur, setCur] = useState<ToastState | null>(null);
  useEffect(() => onRealmReset(() => setCur(null)), []);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const toast = useCallback<ToastApi['toast']>((msg, tone = 'success', onUndo) => {
    clearTimeout(timer.current);
    setCur({ id: Date.now(), msg, tone, onUndo });
    timer.current = setTimeout(() => setCur(null), 3600);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);
  const api = useMemo(() => ({ toast }), [toast]);
  return (
    <ToastCtx.Provider value={api}>
      {children}
      <ToastHost cur={cur} onDone={() => setCur(null)} />
    </ToastCtx.Provider>
  );
}

function ToastHost({ cur, onDone }: { cur: ToastState | null; onDone: () => void }) {
  const { t } = useI18n();
  return (
    <div className="toasts" aria-live="polite">
      {cur ? (
        <div className="toast" role="status" key={cur.id}>
          <Icon
            name={cur.tone === 'danger' ? 'alert' : cur.tone === 'info' ? 'clock' : 'checkc'}
            size="sm"
            style={{ color: cur.tone === 'danger' ? '#F7938A' : cur.tone === 'info' ? '#7CC3EE' : '#5DF2E6' }}
          />
          <span>{cur.msg}</span>
          {cur.onUndo ? (
            <button
              type="button"
              className="btn g sm"
              style={{ color: '#86F3E9' }}
              onClick={() => {
                cur.onUndo?.();
                onDone();
              }}
            >
              {t('Undo')}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export function useToast(): ToastApi['toast'] {
  return useContext(ToastCtx).toast;
}
