'use client';
/** Form controls — React ports of prototype field/inp/sel/ta/sw/chk/radio/seg/chips/ltabs. */
import type { CSSProperties, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';
import { cx } from '@/components/og';
import { useI18n, type TKey } from '@/core/prefs';

export function Fld({
  label,
  children,
  req,
  opt,
  help,
  err,
  className,
  style,
  group,
}: {
  label: ReactNode;
  children: ReactNode;
  /** Radio/checkbox groups: a labelled group instead of a <label> wrapper. */
  group?: boolean;
  req?: boolean;
  opt?: boolean;
  help?: TKey;
  err?: TKey | null;
  className?: string;
  style?: CSSProperties;
}) {
  const { t } = useI18n();
  const Tag = group ? 'div' : 'label';
  return (
    <Tag className={cx('fl', className)} style={style} role={group ? 'group' : undefined} aria-label={group && typeof label === 'string' ? t(label) : undefined}>
      <span>
        {typeof label === 'string' ? t(label) : label}
        {req ? (
          <>
            {' '}
            <span className="dng-c" aria-hidden="true">
              *
            </span>
          </>
        ) : null}
        {opt ? (
          <>
            {' '}
            <span className="help">({t('optional')})</span>
          </>
        ) : null}
      </span>
      {children}
      {err ? (
        <span className="help" style={{ color: 'var(--dng)' }} role="alert">
          {t(err)}
        </span>
      ) : help ? (
        <span className="help">{t(help)}</span>
      ) : null}
    </Tag>
  );
}

type InpProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'placeholder'> & {
  mono?: boolean;
  ltr?: boolean;
  ph?: TKey;
  invalid?: boolean;
  onValue?: (v: string) => void;
};
export function Inp({ mono, ltr, ph, invalid, onValue, className, required, ...rest }: InpProps) {
  const { t } = useI18n();
  return (
    <input
      {...rest}
      className={cx('in', mono && 'mono', className)}
      type={rest.type ?? 'text'}
      placeholder={ph ? t(ph) : undefined}
      dir={mono || ltr ? 'ltr' : rest.dir}
      required={required}
      aria-required={required || undefined}
      aria-invalid={invalid || undefined}
      onChange={onValue ? (e) => onValue(e.target.value) : undefined}
    />
  );
}

export type SelOpt = string | [value: string, label: TKey];
type SelProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, 'onChange'> & { opts: SelOpt[]; label?: TKey; onValue?: (v: string) => void; raw?: boolean };
export function Sel({ opts, label, onValue, raw, className, ...rest }: SelProps) {
  const { t } = useI18n();
  return (
    <select {...rest} className={cx('in', className)} aria-label={label ? t(label) : rest['aria-label']} onChange={onValue ? (e) => onValue(e.target.value) : undefined}>
      {opts.map((o) => {
        const v = Array.isArray(o) ? o[0] : o;
        const l = Array.isArray(o) ? o[1] : o;
        return (
          <option key={v} value={v}>
            {raw ? l : t(l)}
          </option>
        );
      })}
    </select>
  );
}

type TaProps = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'onChange' | 'placeholder'> & { ph?: TKey; ltr?: boolean; invalid?: boolean; onValue?: (v: string) => void };
export function Ta({ ph, ltr, invalid, onValue, rows = 3, required, ...rest }: TaProps) {
  const { t } = useI18n();
  return (
    <textarea
      {...rest}
      className="in"
      rows={rows}
      placeholder={ph ? t(ph) : undefined}
      required={required}
      aria-required={required || undefined}
      aria-invalid={invalid || undefined}
      dir={ltr ? 'ltr' : 'auto'}
      onChange={onValue ? (e) => onValue(e.target.value) : undefined}
    />
  );
}

export function Sw({ label, on, onToggle, dis }: { label: TKey; on: boolean; onToggle?: (v: boolean) => void; dis?: boolean }) {
  const { t } = useI18n();
  return (
    <label className="row" style={{ gap: 8, fontSize: 13, cursor: 'pointer' }}>
      <input type="checkbox" className="sw" checked={on} disabled={dis} onChange={(e) => onToggle?.(e.target.checked)} readOnly={!onToggle} />
      <span>{t(label)}</span>
    </label>
  );
}

export function Chk({ label, on, onToggle, dis, name }: { label: ReactNode; on: boolean; onToggle?: (v: boolean) => void; dis?: boolean; name?: string }) {
  const { t } = useI18n();
  return (
    <label className="row" style={{ gap: 8, fontSize: 13, cursor: 'pointer', alignItems: 'flex-start' }}>
      <input type="checkbox" className="chk" style={{ marginTop: 2 }} name={name} checked={on} disabled={dis} onChange={(e) => onToggle?.(e.target.checked)} readOnly={!onToggle} />
      <span>{typeof label === 'string' ? t(label) : label}</span>
    </label>
  );
}

export function RadioCards({ name, opts, value, onValue }: { name: string; opts: Array<[string, TKey, TKey?]>; value: string; onValue: (v: string) => void }) {
  const { t } = useI18n();
  return (
    <div className="col" role="radiogroup" style={{ gap: 8 }}>
      {opts.map(([val, lb, help]) => (
        <label
          key={val}
          className="row"
          style={{
            gap: 10,
            alignItems: 'flex-start',
            padding: '10px 12px',
            border: `1px solid ${val === value ? 'var(--primaryLine)' : 'var(--border)'}`,
            background: val === value ? 'var(--primarySoft)' : 'transparent',
            borderRadius: 'var(--r-md)',
            cursor: 'pointer',
          }}
        >
          <input type="radio" name={name} value={val} checked={val === value} onChange={() => onValue(val)} style={{ marginTop: 3, accentColor: 'var(--primary)' }} />
          <span className="col">
            <b style={{ fontSize: 13 }}>{t(lb)}</b>
            {help ? <span className="sub">{t(help)}</span> : null}
          </span>
        </label>
      ))}
    </div>
  );
}

export function Seg({ opts, value, onValue, label }: { opts: SelOpt[]; value: string; onValue: (v: string) => void; label: TKey }) {
  const { t } = useI18n();
  return (
    <div className="seg" role="group" aria-label={t(label)}>
      {opts.map((o) => {
        const v = Array.isArray(o) ? o[0] : o;
        const l = Array.isArray(o) ? o[1] : o;
        return (
          <button key={v} type="button" aria-pressed={v === value} onClick={() => onValue(v)}>
            {t(l)}
          </button>
        );
      })}
    </div>
  );
}

export function Chips({ opts, values, onToggle }: { opts: SelOpt[]; values: string[]; onToggle: (v: string) => void }) {
  const { t } = useI18n();
  return (
    <div className="row wrap" style={{ gap: 6 }}>
      {opts.map((o) => {
        const v = Array.isArray(o) ? o[0] : o;
        const l = Array.isArray(o) ? o[1] : o;
        return (
          <button key={v} type="button" className="chip" aria-pressed={values.includes(v)} onClick={() => onToggle(v)}>
            {t(l)}
          </button>
        );
      })}
    </div>
  );
}

/** Local (in-page) tabs. */
export function LTabs({ opts, value, onValue }: { opts: Array<[string, TKey, ReactNode?]>; value: string; onValue: (v: string) => void }) {
  const { t } = useI18n();
  return (
    <div className="tabs" role="tablist">
      {opts.map(([v, l, cnt]) => (
        <button key={v} type="button" role="tab" aria-selected={v === value} onClick={() => onValue(v)}>
          {t(l)}
          {cnt != null ? (
            <span className="tag" style={{ padding: '0 7px', marginInlineStart: 6 }}>
              {cnt}
            </span>
          ) : null}
        </button>
      ))}
    </div>
  );
}

/** OTP digit boxes (always LTR). Value is a string of digits. */
export function Otp({ value, onValue, len = 6, label }: { value: string; onValue: (v: string) => void; len?: number; label?: TKey }) {
  const { t } = useI18n();
  const digits = Array.from({ length: len }, (_, i) => value[i] ?? '');
  const focusAt = (el: HTMLElement | null, i: number) => (el?.parentElement?.children[i] as HTMLInputElement | undefined)?.focus();
  return (
    <div className="otp" role="group" aria-label={label ? t(label) : undefined}>
      {digits.map((d, i) => (
        <input
          key={i}
          className="in"
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          maxLength={len}
          aria-label={t('Digit')}
          value={d}
          onChange={(e) => {
            const raw = e.target.value.replace(/\D/g, '');
            if (raw.length > 1) {
              onValue((value.slice(0, i) + raw).slice(0, len));
              focusAt(e.target, Math.min(len - 1, i + raw.length));
              return;
            }
            const arr = digits.slice();
            arr[i] = raw;
            onValue(arr.join('').slice(0, len));
            if (raw) focusAt(e.target, i + 1);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Backspace' && !d && i > 0) focusAt(e.currentTarget, i - 1);
          }}
        />
      ))}
    </div>
  );
}
