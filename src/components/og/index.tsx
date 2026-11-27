'use client';
/**
 * Ocean Glass components — typed port of design-system/ocean-glass/components/bundle.js.
 * Markup and class names are identical to the approved bundle; styles come
 * unchanged from bundle.css. Props follow components/index.d.ts.
 */
import {
  Children,
  cloneElement,
  Fragment,
  isValidElement,
  useId,
  type ButtonHTMLAttributes,
  type CSSProperties,
  type HTMLAttributes,
  type InputHTMLAttributes,
  type ReactElement,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';

export const cx = (...a: Array<string | false | null | undefined>) => a.filter(Boolean).join(' ');

export type IconName = string;
export type Tone = 'neutral' | 'success' | 'warning' | 'danger' | 'info' | 'ai';

export interface IconProps extends Omit<HTMLAttributes<HTMLSpanElement>, 'children'> {
  name: IconName;
  size?: 'sm' | 'lg';
  label?: string;
}
export function Icon({ name, size, label, className, ...rest }: IconProps) {
  return (
    <span
      {...rest}
      className={cx('ic', 'i-' + name, size === 'sm' ? 's' : size === 'lg' ? 'l' : '', className)}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    />
  );
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'lg';
  icon?: IconName;
  iconOnly?: boolean;
  loading?: boolean;
}
export function Button({ variant, size, icon, iconOnly, loading, className, children, type, disabled, ...rest }: ButtonProps) {
  const v = { primary: 'p', ghost: 'g', danger: 'd', secondary: '' }[variant ?? 'secondary'];
  return (
    <button
      {...rest}
      type={type ?? 'button'}
      className={cx('btn', v, size === 'sm' ? 'sm' : size === 'lg' ? 'lg' : '', iconOnly && 'ic-only', className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
    >
      {icon ? <Icon name={loading ? 'refresh' : icon} size={size === 'sm' ? 'sm' : undefined} /> : null}
      {iconOnly ? null : children}
    </button>
  );
}

type Opt = string | { value: string; label: ReactNode };
const optValue = (o: Opt) => (typeof o === 'string' ? o : o.value);
const optLabel = (o: Opt) => (typeof o === 'string' ? o : o.label);

export interface SegmentedControlProps {
  label: string;
  value: string;
  onChange?: (v: string) => void;
  options: Opt[];
  className?: string;
}
export function SegmentedControl({ label, value, onChange, options, className }: SegmentedControlProps) {
  return (
    <div className={cx('seg', className)} role="group" aria-label={label}>
      {options.map((o) => {
        const val = optValue(o);
        return (
          <button key={val} type="button" aria-pressed={value === val ? 'true' : 'false'} onClick={() => onChange?.(val)}>
            {optLabel(o)}
          </button>
        );
      })}
    </div>
  );
}

export interface TabsProps {
  label?: string;
  value: string;
  onChange?: (v: string) => void;
  tabs: Array<{ value: string; label: ReactNode; count?: number | string }>;
  className?: string;
}
export function Tabs({ label, value, onChange, tabs, className }: TabsProps) {
  return (
    <div className={cx('tabs', className)} role="tablist" aria-label={label}>
      {tabs.map((t) => (
        <button key={t.value} type="button" role="tab" aria-selected={value === t.value ? 'true' : 'false'} onClick={() => onChange?.(t.value)}>
          {t.label}
          {t.count != null ? (
            <span className="tag" style={{ padding: '0 7px', marginInlineStart: 6 }}>
              {t.count}
            </span>
          ) : null}
        </button>
      ))}
    </div>
  );
}

export interface ChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  selected?: boolean;
}
export function Chip({ selected, className, children, ...rest }: ChipProps) {
  return (
    <button {...rest} type="button" className={cx('chip', className)} aria-pressed={selected ? 'true' : 'false'}>
      {children}
    </button>
  );
}

export interface FieldProps {
  label: ReactNode;
  help?: ReactNode;
  error?: ReactNode;
  id?: string;
  className?: string;
  children: ReactElement<Record<string, unknown>>;
}
export function Field({ label, help, error, id: idProp, className, children }: FieldProps) {
  const auto = useId();
  const id = idProp ?? 'og-f-' + auto;
  const child = Children.only(children);
  return (
    <div className={cx('fl', className)}>
      <label htmlFor={id}>{label}</label>
      {isValidElement(child)
        ? cloneElement(child, {
            id,
            'aria-invalid': error ? 'true' : undefined,
            'aria-describedby': help || error ? id + '-h' : undefined,
          })
        : child}
      {error || help ? (
        <span id={id + '-h'} className="help" style={error ? { color: 'var(--dng)' } : undefined}>
          {error || help}
        </span>
      ) : null}
    </div>
  );
}

export type InputProps = InputHTMLAttributes<HTMLInputElement> & { mono?: boolean; multiline?: false };
export type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & { mono?: boolean; multiline: true };
export function Input(p: InputProps | TextareaProps) {
  if (p.multiline) {
    const { mono, multiline, className, dir, ...rest } = p;
    void multiline;
    return <textarea {...rest} className={cx('in', mono && 'mono', className)} dir={dir ?? (mono ? 'ltr' : undefined)} />;
  }
  const { mono, multiline, className, dir, ...rest } = p;
  void multiline;
  return <input {...rest} className={cx('in', mono && 'mono', className)} dir={dir ?? (mono ? 'ltr' : undefined)} />;
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  options: Array<string | { value: string; label: string }>;
}
export function Select({ options, className, ...rest }: SelectProps) {
  return (
    <select {...rest} className={cx('in', className)}>
      {options.map((o) => {
        const v = typeof o === 'string' ? o : o.value;
        return (
          <option key={v} value={v}>
            {typeof o === 'string' ? o : o.label}
          </option>
        );
      })}
    </select>
  );
}

export interface SwitchProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: string;
  showLabel?: boolean;
}
export function Switch({ label, showLabel, className, ...rest }: SwitchProps) {
  return (
    <label className="row" style={{ gap: 8, fontSize: 13, cursor: 'pointer' }}>
      <input {...rest} type="checkbox" className={cx('sw', className)} aria-label={showLabel ? undefined : label} />
      {showLabel ? <span>{label}</span> : null}
    </label>
  );
}

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: ReactNode;
}
export function Checkbox({ label, className, ...rest }: CheckboxProps) {
  return (
    <label className="row" style={{ gap: 8, fontSize: 13, cursor: 'pointer' }}>
      <input {...rest} type="checkbox" className={cx('chk', className)} />
      {label}
    </label>
  );
}

export interface BadgeProps {
  tone?: Tone;
  dot?: boolean;
  className?: string;
  title?: string;
  children: ReactNode;
}
export const TONE_CLASS: Record<Tone, string> = { success: 'ok', warning: 'warn', danger: 'dng', info: 'info', ai: 'ai', neutral: '' };
export function Badge({ tone, dot, className, title, children }: BadgeProps) {
  return (
    <span className={cx('tag', TONE_CLASS[tone ?? 'neutral'], className)} title={title}>
      {dot ? <span className="dot" /> : null}
      {children}
    </span>
  );
}

export interface CardProps extends Omit<HTMLAttributes<HTMLElement>, 'title'> {
  title?: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  padding?: number;
}
export function Card({ title, subtitle, actions, padding, className, style, children, ...rest }: CardProps) {
  return (
    <section {...rest} className={cx('card', 'col', className)} style={{ padding: padding ?? 18, gap: 12, ...style }}>
      {title || actions ? (
        <div className="row sb wrap" style={{ gap: 8 }}>
          <div className="col">
            {title ? (
              <b className="h2" style={{ fontSize: 15 }}>
                {title}
              </b>
            ) : null}
            {subtitle ? <span className="sub">{subtitle}</span> : null}
          </div>
          {actions ? (
            <div className="row" style={{ gap: 6 }}>
              {actions}
            </div>
          ) : null}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export interface StatCardProps {
  value: ReactNode;
  label: ReactNode;
  delta?: string;
  trend?: 'up' | 'down' | 'flat';
  icon?: IconName;
  className?: string;
}
export function StatCard({ value, label, delta, trend, icon, className }: StatCardProps) {
  const tone = trend === 'down' ? 'dng' : trend === 'flat' ? '' : 'ok';
  return (
    <div className={cx('card kpi', className)} style={{ minWidth: 180 }}>
      {icon ? (
        <span className="ib">
          <Icon name={icon} />
        </span>
      ) : null}
      <div className="col">
        <span className="v num">{value}</span>
        <span className="sub">{label}</span>
        {delta ? (
          <span className={cx('tag', tone)} style={{ alignSelf: 'flex-start', marginTop: 4 }} dir="ltr">
            {delta}
          </span>
        ) : null}
      </div>
    </div>
  );
}

export interface DataTableColumn<R> {
  key: string;
  label: ReactNode;
  numeric?: boolean;
  render?: (row: R) => ReactNode;
}
export interface DataTableProps<R> {
  columns: DataTableColumn<R>[];
  rows: R[];
  selectedId?: string | number;
  onRowClick?: (row: R) => void;
  emptyTitle?: string;
  emptyText?: string;
  className?: string;
}
export function DataTable<R extends { id?: string | number }>({ columns, rows, selectedId, onRowClick, emptyTitle, emptyText, className }: DataTableProps<R>) {
  return (
    <div className={cx('card tw', className)}>
      <table className="tbl">
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.key} className={c.numeric ? 'r' : undefined}>
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr
              key={r.id ?? i}
              className={selectedId != null && selectedId === r.id ? 'sel' : undefined}
              onClick={onRowClick ? () => onRowClick(r) : undefined}
              style={onRowClick ? { cursor: 'pointer' } : undefined}
            >
              {columns.map((c) => (
                <td key={c.key} className={c.numeric ? 'r num' : undefined}>
                  {c.render ? c.render(r) : String((r as Record<string, unknown>)[c.key] ?? '')}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length === 0 ? <EmptyState icon="inbox" title={emptyTitle || 'Nothing here yet'} description={emptyText} /> : null}
    </div>
  );
}

export interface ProgressBarProps {
  value: number;
  tone?: 'warning' | 'danger';
  label?: string;
  style?: CSSProperties;
  className?: string;
}
export function ProgressBar({ value, tone, label, style, className }: ProgressBarProps) {
  const v = Math.max(0, Math.min(100, value || 0));
  const col = tone === 'danger' ? 'var(--dng)' : tone === 'warning' ? 'var(--warn)' : undefined;
  return (
    <span className={cx('bar', className)} role="progressbar" aria-valuenow={v} aria-valuemin={0} aria-valuemax={100} aria-label={label} style={{ display: 'block', ...style }}>
      <i style={{ width: v + '%', background: col }} />
    </span>
  );
}

export function Avatar({ name, className }: { name: string; className?: string }) {
  const ini = (name || '?')
    .split(/\s+/)
    .map((s) => s.charAt(0))
    .join('')
    .slice(0, 2)
    .toUpperCase();
  return (
    <span className={cx('avatar', className)} title={name} aria-label={name} role="img">
      {ini}
    </span>
  );
}

export interface EmptyStateProps {
  icon?: IconName;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}
export function EmptyState({ icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div className={cx('empty', className)}>
      <Icon name={icon || 'inbox'} size="lg" className="mut" />
      <b>{title}</b>
      {description ? (
        <span className="sub" style={{ maxWidth: 420 }}>
          {description}
        </span>
      ) : null}
      {action || null}
    </div>
  );
}

export function Skeleton({ height, width, className }: { height?: number | string; width?: number | string; className?: string }) {
  return <div className={cx('skel', className)} aria-hidden style={{ height: height || 16, width: width || '100%' }} />;
}

export interface AlertProps {
  tone?: 'info' | 'success' | 'warning' | 'danger';
  icon?: IconName;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}
const ALERT: Record<NonNullable<AlertProps['tone']>, [string, string, string]> = {
  success: ['okSoft', 'ok', 'checkc'],
  warning: ['warnSoft', 'warn', 'alert'],
  danger: ['dngSoft', 'dng', 'alert'],
  info: ['infoSoft', 'info', 'info'],
};
export function Alert({ tone, icon, action, className, children }: AlertProps) {
  const t = ALERT[tone ?? 'info'];
  return (
    <div
      className={cx('row wrap', className)}
      role={tone === 'danger' ? 'alert' : 'status'}
      style={{ gap: 10, padding: '12px 14px', borderRadius: 14, background: 'var(--' + t[0] + ')', color: 'var(--' + t[1] + ')', fontSize: 13 }}
    >
      <Icon name={icon || t[2]} size="sm" />
      <span className="f1" style={{ minWidth: 220 }}>
        {children}
      </span>
      {action || null}
    </div>
  );
}

export interface ToastProps {
  tone?: 'danger' | 'info';
  inline?: boolean;
  onUndo?: () => void;
  undoLabel?: string;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}
export function Toast({ tone, inline, onUndo, undoLabel, className, style, children }: ToastProps) {
  return (
    <div className={cx('toast', className)} role="status" style={{ position: inline ? 'static' : undefined, transform: inline ? 'none' : undefined, ...style }}>
      <Icon
        name={tone === 'danger' ? 'alert' : tone === 'info' ? 'clock' : 'checkc'}
        size="sm"
        style={{ color: tone === 'danger' ? '#F7938A' : tone === 'info' ? '#7CC3EE' : '#5DF2E6' }}
      />
      <span>{children}</span>
      {onUndo ? (
        <button type="button" className="btn g sm" onClick={onUndo} style={{ color: '#86F3E9' }}>
          {undoLabel ?? 'Undo'}
        </button>
      ) : null}
    </div>
  );
}

export interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  footer?: ReactNode;
  children?: ReactNode;
  closeLabel?: string;
}
function Overlay(kind: 'drawer' | 'modal', p: DrawerProps) {
  if (!p.open) return null;
  return (
    <Fragment>
      <button className="scrim" type="button" aria-label={p.closeLabel ?? 'Close'} onClick={p.onClose} />
      <aside className={kind} role="dialog" aria-modal="true" aria-label={p.title} style={{ display: 'flex', flexDirection: 'column' }}>
        <div className="row" style={{ padding: '16px 18px', borderBottom: '1px solid var(--line)', gap: 10 }}>
          <b className="f1">{p.title}</b>
          <Button variant="ghost" size="sm" iconOnly icon="x" aria-label={p.closeLabel ?? 'Close'} onClick={p.onClose} />
        </div>
        <div className="col f1" style={{ padding: 18, gap: 14, overflowY: 'auto' }}>
          {p.children}
        </div>
        {p.footer ? (
          <div className="row" style={{ gap: 8, padding: '14px 18px', borderTop: '1px solid var(--line)', justifyContent: 'flex-end' }}>
            {p.footer}
          </div>
        ) : null}
      </aside>
    </Fragment>
  );
}
export function Drawer(p: DrawerProps) {
  return Overlay('drawer', p);
}
export function Modal(p: DrawerProps) {
  return Overlay('modal', p);
}

export interface SidebarProps {
  groups: Array<{ label?: string; items: Array<{ value: string; label: string; icon?: IconName; badge?: string }> }>;
  active?: string;
  onNavigate?: (v: string) => void;
  collapsed?: boolean;
  header?: ReactNode;
  footer?: ReactNode;
  label?: string;
  className?: string;
}
export function Sidebar({ groups, active, onNavigate, collapsed, header, footer, label, className }: SidebarProps) {
  return (
    <nav className={cx('side', collapsed && 'mini', className)} aria-label={label || 'Main'}>
      {header || null}
      {groups.map((g) => (
        <Fragment key={g.label ?? ''}>
          {g.label && !collapsed ? <span className="gl">{g.label}</span> : null}
          {g.items.map((it) => {
            const on = active === it.value;
            return (
              <button
                key={it.value}
                type="button"
                className={cx('nav', on && 'on')}
                aria-current={on ? 'page' : undefined}
                title={collapsed ? it.label : undefined}
                onClick={() => onNavigate?.(it.value)}
              >
                <Icon name={it.icon || 'doc'} />
                {collapsed ? null : <span className="f1">{it.label}</span>}
                {it.badge && !collapsed ? (
                  <span className="tag warn" style={{ padding: '0 7px' }}>
                    {it.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </Fragment>
      ))}
      {footer || null}
    </nav>
  );
}

export interface PageHeaderProps {
  title: ReactNode;
  breadcrumb?: ReactNode;
  actions?: ReactNode;
  className?: string;
}
export function PageHeader({ title, breadcrumb, actions, className }: PageHeaderProps) {
  return (
    <header className={cx('row wrap', className)} style={{ gap: 10 }}>
      <div className="col f1" style={{ minWidth: 220, gap: 2 }}>
        {breadcrumb ? <span className="sub">{breadcrumb}</span> : null}
        <h1 className="h1">{title}</h1>
      </div>
      {actions || null}
    </header>
  );
}
