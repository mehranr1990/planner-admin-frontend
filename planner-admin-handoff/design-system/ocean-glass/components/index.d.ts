// Ocean Glass — component props (documentation; window.OceanGlass)
import * as React from 'react';
type IconName = string;
type Tone = 'neutral' | 'success' | 'warning' | 'danger' | 'info' | 'ai';
export interface IconProps { name: IconName; size?: 'sm' | 'lg'; label?: string; className?: string }
export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> { variant?: 'primary' | 'secondary' | 'ghost' | 'danger'; size?: 'sm' | 'lg'; icon?: IconName; iconOnly?: boolean; loading?: boolean }
export interface SegmentedControlProps { label: string; value: string; onChange?: (v: string) => void; options: Array<string | { value: string; label: React.ReactNode }> }
export interface TabsProps { label?: string; value: string; onChange?: (v: string) => void; tabs: Array<{ value: string; label: React.ReactNode; count?: number | string }> }
export interface ChipProps extends React.ButtonHTMLAttributes<HTMLButtonElement> { selected?: boolean }
export interface FieldProps { label: React.ReactNode; help?: React.ReactNode; error?: React.ReactNode; id?: string; children: React.ReactElement }
export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> { mono?: boolean; multiline?: boolean; rows?: number }
export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> { options: Array<string | { value: string; label: string }> }
export interface SwitchProps extends React.InputHTMLAttributes<HTMLInputElement> { label: string; showLabel?: boolean }
export interface CheckboxProps extends React.InputHTMLAttributes<HTMLInputElement> { label: React.ReactNode }
export interface BadgeProps { tone?: Tone; dot?: boolean; children: React.ReactNode }
export interface CardProps extends React.HTMLAttributes<HTMLElement> { title?: React.ReactNode; subtitle?: React.ReactNode; actions?: React.ReactNode; padding?: number }
export interface StatCardProps { value: React.ReactNode; label: React.ReactNode; delta?: string; trend?: 'up' | 'down' | 'flat'; icon?: IconName }
export interface DataTableColumn<R> { key: string; label: React.ReactNode; numeric?: boolean; render?: (row: R) => React.ReactNode }
export interface DataTableProps<R = any> { columns: DataTableColumn<R>[]; rows: R[]; selectedId?: string | number; onRowClick?: (row: R) => void; emptyTitle?: string; emptyText?: string }
export interface ProgressBarProps { value: number; tone?: 'warning' | 'danger'; label?: string; style?: React.CSSProperties }
export interface AvatarProps { name: string }
export interface EmptyStateProps { icon?: IconName; title: React.ReactNode; description?: React.ReactNode; action?: React.ReactNode }
export interface SkeletonProps { height?: number | string; width?: number | string }
export interface AlertProps { tone?: 'info' | 'success' | 'warning' | 'danger'; icon?: IconName; action?: React.ReactNode; children: React.ReactNode }
export interface ToastProps { tone?: 'danger'; inline?: boolean; onUndo?: () => void; children: React.ReactNode }
export interface DrawerProps { open: boolean; onClose: () => void; title: string; footer?: React.ReactNode; children?: React.ReactNode }
export interface ModalProps extends DrawerProps {}
export interface SidebarProps { groups: Array<{ label?: string; items: Array<{ value: string; label: string; icon?: IconName; badge?: string }> }>; active?: string; onNavigate?: (v: string) => void; collapsed?: boolean; header?: React.ReactNode; footer?: React.ReactNode; label?: string }
export interface PageHeaderProps { title: React.ReactNode; breadcrumb?: React.ReactNode; actions?: React.ReactNode }
