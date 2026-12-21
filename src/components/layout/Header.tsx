import { Menu, AlertTriangle, RotateCcw } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { resetDatabase } from '@/api/mock/storage';
import { useUIStore } from '@/store/uiStore';
import { useToast } from '@/hooks/useToast';

export function Header() {
  const setMobileMenuOpen = useUIStore((s) => s.setMobileMenuOpen);
  const simulateApiFailure = useUIStore((s) => s.simulateApiFailure);
  const toggleSimulateApiFailure = useUIStore((s) => s.toggleSimulateApiFailure);
  const queryClient = useQueryClient();
  const toast = useToast();

  const handleResetDemo = () => {
    resetDatabase();
    void queryClient.invalidateQueries();
    toast.info('Demo data reset', 'Restored initial seeded manufacturing inventory.');
  };

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          aria-label="Open navigation menu"
          className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>
        <span className="text-sm font-semibold text-slate-800 sm:text-base">
          Manufacturing Inventory Manager
        </span>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        {import.meta.env.DEV && (
          <button
            type="button"
            onClick={toggleSimulateApiFailure}
            title="Development option to test API error states and retry"
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
              simulateApiFailure
                ? 'border-red-300 bg-red-50 text-red-700'
                : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
            }`}
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">
              {simulateApiFailure ? 'API Failure: ON' : 'Simulate API Failure'}
            </span>
          </button>
        )}
        <button
          type="button"
          onClick={handleResetDemo}
          title="Reset LocalStorage to initial seed data"
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Reset Data</span>
        </button>
      </div>
    </header>
  );
}
