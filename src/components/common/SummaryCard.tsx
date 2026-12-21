import type { ReactNode } from 'react';
import { clsx } from 'clsx';

interface SummaryCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: ReactNode;
  accentColor?: 'blue' | 'emerald' | 'amber' | 'indigo' | 'slate';
  onClick?: () => void;
}

const ACCENT_MAP = {
  blue: 'bg-blue-50 text-blue-700',
  emerald: 'bg-emerald-50 text-emerald-700',
  amber: 'bg-amber-50 text-amber-700',
  indigo: 'bg-indigo-50 text-indigo-700',
  slate: 'bg-slate-100 text-slate-700',
};

export function SummaryCard({
  title,
  value,
  subtitle,
  icon,
  accentColor = 'blue',
  onClick,
}: SummaryCardProps) {
  const Wrapper = onClick ? 'button' : 'div';
  return (
    <Wrapper
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={clsx(
        'flex items-start justify-between rounded-lg border border-slate-200 bg-white p-4 text-left shadow-sm',
        onClick && 'transition-colors hover:border-blue-300 hover:bg-slate-50/50'
      )}
    >
      <div className="min-w-0">
        <p className="text-xs font-medium uppercase tracking-wider text-slate-500">{title}</p>
        <p className="mt-1.5 text-2xl font-semibold text-slate-900 tabular-nums">{value}</p>
        {subtitle && <p className="mt-1 text-xs text-slate-500">{subtitle}</p>}
      </div>
      <div className={clsx('rounded-lg p-2.5 shrink-0', ACCENT_MAP[accentColor])}>{icon}</div>
    </Wrapper>
  );
}
