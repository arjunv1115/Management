import { clsx } from 'clsx';

interface StatusBadgeProps {
  status: string;
  className?: string;
}

const STATUS_STYLES: Record<string, string> = {
  Active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Inactive: 'bg-slate-100 text-slate-600 border-slate-200',
  Archived: 'bg-slate-100 text-slate-600 border-slate-200',
  Draft: 'bg-slate-100 text-slate-700 border-slate-300',
  'Ready for Dispatch': 'bg-blue-50 text-blue-700 border-blue-200',
  Dispatched: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  'Partially Returned': 'bg-amber-50 text-amber-800 border-amber-200',
  Completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Completed with Variance': 'bg-orange-50 text-orange-800 border-orange-200',
  Cancelled: 'bg-red-50 text-red-700 border-red-200',
  Reversed: 'bg-red-50 text-red-700 border-red-200',
  Reversal: 'bg-purple-50 text-purple-700 border-purple-200',
  'Opening Balance': 'bg-slate-100 text-slate-700 border-slate-200',
  Dispatch: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Return: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Material Consumption': 'bg-blue-50 text-blue-700 border-blue-200',
  'Rejected Return': 'bg-red-50 text-red-700 border-red-200',
  'Material Loss': 'bg-orange-50 text-orange-700 border-orange-200',
  'Dispatch Reversal': 'bg-purple-50 text-purple-700 border-purple-200',
  'Return Reversal': 'bg-purple-50 text-purple-700 border-purple-200',
};

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const style = STATUS_STYLES[status] ?? 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span
      className={clsx(
        'inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap',
        style,
        className
      )}
    >
      {status}
    </span>
  );
}
