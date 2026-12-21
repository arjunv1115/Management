import type { ReactNode } from 'react';

interface FilterBarProps {
  children: ReactNode;
  onReset?: () => void;
  hasActiveFilters?: boolean;
}

export function FilterBar({ children, onReset, hasActiveFilters }: FilterBarProps) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-white p-3">
      {children}
      {hasActiveFilters && onReset && (
        <button
          type="button"
          onClick={onReset}
          className="ml-auto text-xs font-medium text-blue-600 hover:text-blue-800"
        >
          Reset Filters
        </button>
      )}
    </div>
  );
}
