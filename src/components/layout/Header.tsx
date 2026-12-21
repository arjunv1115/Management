import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Menu, AlertTriangle, RotateCcw, Search, Bell, Clock, PackageX } from 'lucide-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { resetDatabase } from '@/api/mock/storage';
import { dashboardApi } from '@/api/dashboardApi';
import { stockApi } from '@/api/stockApi';
import { useUIStore } from '@/store/uiStore';
import { useToast } from '@/hooks/useToast';
import { GlobalSearchModal } from '@/components/common/GlobalSearchModal';
import { todayISO } from '@/utils/formatters';

export function Header() {
  const setMobileMenuOpen = useUIStore((s) => s.setMobileMenuOpen);
  const simulateApiFailure = useUIStore((s) => s.simulateApiFailure);
  const toggleSimulateApiFailure = useUIStore((s) => s.toggleSimulateApiFailure);
  const queryClient = useQueryClient();
  const toast = useToast();

  const [searchOpen, setSearchOpen] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const alertsRef = useRef<HTMLDivElement>(null);

  const dashboardQuery = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => dashboardApi.getSummary(),
  });

  const stockQuery = useQuery({
    queryKey: ['stock', 'header-alerts'],
    queryFn: () => stockApi.getSummary(),
  });

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    if (!alertsOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (alertsRef.current && !alertsRef.current.contains(e.target as Node)) {
        setAlertsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [alertsOpen]);

  const alerts = useMemo(() => {
    const today = todayISO();
    const list: Array<{ id: string; title: string; subtitle: string; to: string; tone: 'red' | 'amber' }> = [];

    const pendingJws = dashboardQuery.data?.pendingReturnJobWorks ?? [];
    for (const entry of pendingJws) {
      if (entry.jobWork.expectedReturnDate < today) {
        list.push({
          id: `overdue-${entry.jobWork.id}`,
          title: `Overdue: ${entry.jobWork.jobWorkNumber}`,
          subtitle: `Due ${entry.jobWork.expectedReturnDate} • ${entry.pendingQty} ${entry.jobWork.bomSnapshot.outputUnit} pending`,
          to: `/job-work/${entry.jobWork.id}`,
          tone: 'red',
        });
      }
    }

    const lowStockItems = (stockQuery.data ?? []).filter(
      (s) => s.status === 'Active' && s.factoryStock <= 5
    );
    for (const item of lowStockItems.slice(0, 5)) {
      list.push({
        id: `low-${item.itemId}`,
        title: item.factoryStock === 0 ? `Out of Stock: ${item.itemCode}` : `Low Stock: ${item.itemCode}`,
        subtitle: `${item.itemName} — ${item.factoryStock} ${item.unit} in factory`,
        to: `/stock/${item.itemId}`,
        tone: item.factoryStock === 0 ? 'red' : 'amber',
      });
    }

    return list;
  }, [dashboardQuery.data, stockQuery.data]);

  const handleResetDemo = () => {
    resetDatabase();
    void queryClient.invalidateQueries();
    toast.info('Demo data reset', 'Restored initial seeded manufacturing inventory.');
  };

  return (
    <>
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

        <div className="flex items-center gap-2 sm:gap-2.5">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            title="Quick search (Ctrl+K)"
            className="inline-flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
          >
            <Search className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Quick Search</span>
            <kbd className="hidden rounded border border-slate-300 bg-white px-1 text-[10px] text-slate-500 sm:inline">
              Ctrl+K
            </kbd>
          </button>

          {/* Operational Alerts Dropdown */}
          <div className="relative" ref={alertsRef}>
            <button
              type="button"
              onClick={() => setAlertsOpen((prev) => !prev)}
              aria-label="Operational alerts"
              title="Operational Alerts"
              className="relative rounded-md border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50"
            >
              <Bell className="h-4 w-4" />
              {alerts.length > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
                  {alerts.length}
                </span>
              )}
            </button>

            {alertsOpen && (
              <div className="absolute right-0 mt-2 w-80 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg">
                <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-3.5 py-2.5">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                    Operational Alerts ({alerts.length})
                  </span>
                </div>
                {alerts.length === 0 ? (
                  <div className="px-4 py-6 text-center text-xs text-slate-500">
                    All job works and stock levels are healthy.
                  </div>
                ) : (
                  <ul className="max-h-72 divide-y divide-slate-100 overflow-y-auto">
                    {alerts.map((alert) => (
                      <li key={alert.id}>
                        <Link
                          to={alert.to}
                          onClick={() => setAlertsOpen(false)}
                          className="flex items-start gap-2.5 px-3.5 py-2.5 hover:bg-slate-50"
                        >
                          {alert.id.startsWith('overdue') ? (
                            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                          ) : (
                            <PackageX
                              className={`mt-0.5 h-4 w-4 shrink-0 ${
                                alert.tone === 'red' ? 'text-red-600' : 'text-amber-600'
                              }`}
                            />
                          )}
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-slate-900">
                              {alert.title}
                            </p>
                            <p className="truncate text-[11px] text-slate-500">{alert.subtitle}</p>
                          </div>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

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

      <GlobalSearchModal isOpen={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  );
}
