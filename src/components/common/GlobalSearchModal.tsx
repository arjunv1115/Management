import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  Package,
  GitFork,
  Factory,
  ClipboardList,
  Truck,
  PackageCheck,
  Warehouse,
  LayoutDashboard,
  X,
  ArrowRight,
} from 'lucide-react';
import { loadDatabase } from '@/api/mock/storage';

interface GlobalSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface SearchResult {
  id: string;
  category: 'Navigation' | 'Item' | 'BOM' | 'Subcontractor' | 'Job Work';
  title: string;
  subtitle: string;
  to: string;
}

const STATIC_ACTIONS: SearchResult[] = [
  { id: 'nav-dash', category: 'Navigation', title: 'Dashboard', subtitle: 'Manufacturing overview & analytics', to: '/' },
  { id: 'nav-items', category: 'Navigation', title: 'Item Master', subtitle: 'View all raw materials & products', to: '/items' },
  { id: 'nav-item-new', category: 'Navigation', title: 'Create New Item', subtitle: 'Register a new item in Item Master', to: '/items/new' },
  { id: 'nav-boms', category: 'Navigation', title: 'Bill of Materials', subtitle: 'Manage recipes & versions', to: '/boms' },
  { id: 'nav-bom-new', category: 'Navigation', title: 'Create New BOM', subtitle: 'Define a new bill of materials', to: '/boms/new' },
  { id: 'nav-where-used', category: 'Navigation', title: 'Where-Used Analysis', subtitle: 'Trace component usage across BOMs', to: '/boms/where-used' },
  { id: 'nav-subs', category: 'Navigation', title: 'Subcontractors', subtitle: 'Manage external manufacturing vendors', to: '/subcontractors' },
  { id: 'nav-jw', category: 'Navigation', title: 'Job Work Orders', subtitle: 'Track manufacturing job works', to: '/job-work' },
  { id: 'nav-jw-new', category: 'Navigation', title: 'Create Job Work', subtitle: 'Issue a new job work order', to: '/job-work/new' },
  { id: 'nav-dispatch', category: 'Navigation', title: 'Dispatch Material', subtitle: 'Create material delivery challan', to: '/dispatch/new' },
  { id: 'nav-returns', category: 'Navigation', title: 'Receive Material', subtitle: 'Record returns, rejections & losses', to: '/returns/new' },
  { id: 'nav-stock', category: 'Navigation', title: 'Stock Register', subtitle: 'Factory & subcontractor ledger', to: '/stock' },
];

export function GlobalSearchModal({ isOpen, onClose }: GlobalSearchModalProps) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
    }
  }, [isOpen]);

  const results = useMemo(() => {
    if (!isOpen) return [];
    const q = query.trim().toLowerCase();
    const db = loadDatabase();

    const dynamicResults: SearchResult[] = [
      ...db.items.map((item) => ({
        id: `item-${item.id}`,
        category: 'Item' as const,
        title: `${item.code} — ${item.name}`,
        subtitle: `${item.type} • ${item.unit} • ${item.status}`,
        to: `/items/${item.id}`,
      })),
      ...db.boms.map((bom) => ({
        id: `bom-${bom.id}`,
        category: 'BOM' as const,
        title: `${bom.code} (v${bom.versionNumber})`,
        subtitle: `${bom.requiredProcess} • ${bom.inputs.length} inputs • ${bom.status}`,
        to: `/boms/${bom.id}`,
      })),
      ...db.subcontractors.map((sub) => ({
        id: `sub-${sub.id}`,
        category: 'Subcontractor' as const,
        title: sub.name,
        subtitle: `${sub.contactPerson} • ${sub.processes.join(', ')}`,
        to: `/subcontractors/${sub.id}`,
      })),
      ...db.jobWorks.map((jw) => ({
        id: `jw-${jw.id}`,
        category: 'Job Work' as const,
        title: `${jw.jobWorkNumber} — ${jw.bomSnapshot.outputItemName}`,
        subtitle: `${jw.outputQuantity} ${jw.bomSnapshot.outputUnit} • ${jw.status}`,
        to: `/job-work/${jw.id}`,
      })),
    ];

    const pool = q ? [...dynamicResults, ...STATIC_ACTIONS] : STATIC_ACTIONS.slice(0, 8);
    const filtered = q
      ? pool.filter(
          (r) =>
            r.title.toLowerCase().includes(q) ||
            r.subtitle.toLowerCase().includes(q) ||
            r.category.toLowerCase().includes(q)
        )
      : pool;

    return filtered.slice(0, 12);
  }, [isOpen, query]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [results.length]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => (results.length > 0 ? (prev + 1) % results.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) =>
          results.length > 0 ? (prev - 1 + results.length) % results.length : 0
        );
      } else if (e.key === 'Enter' && results[selectedIndex]) {
        e.preventDefault();
        navigate(results[selectedIndex].to);
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, navigate, onClose, results, selectedIndex]);

  if (!isOpen) return null;

  const getIcon = (category: SearchResult['category'], to: string) => {
    if (category === 'Item') return <Package className="h-4 w-4 text-blue-600" />;
    if (category === 'BOM') return <GitFork className="h-4 w-4 text-purple-600" />;
    if (category === 'Subcontractor') return <Factory className="h-4 w-4 text-indigo-600" />;
    if (category === 'Job Work') return <ClipboardList className="h-4 w-4 text-amber-600" />;
    if (to.includes('dispatch')) return <Truck className="h-4 w-4 text-slate-500" />;
    if (to.includes('returns')) return <PackageCheck className="h-4 w-4 text-slate-500" />;
    if (to.includes('stock')) return <Warehouse className="h-4 w-4 text-slate-500" />;
    return <LayoutDashboard className="h-4 w-4 text-slate-500" />;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-900/50 px-4 pt-16 sm:pt-24"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Global quick search"
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center border-b border-slate-200 px-4 py-3">
          <Search className="mr-3 h-4 w-4 shrink-0 text-slate-400" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search items, BOMs, job works, subcontractors, or pages..."
            className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {results.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-500">
              No matching records or pages found for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            <ul className="space-y-0.5">
              {results.map((item, idx) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => {
                      navigate(item.to);
                      onClose();
                    }}
                    onMouseEnter={() => setSelectedIndex(idx)}
                    className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left transition-colors ${
                      idx === selectedIndex ? 'bg-blue-50 text-blue-900' : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-3 overflow-hidden">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-white shadow-sm ring-1 ring-slate-200">
                        {getIcon(item.category, item.to)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{item.title}</p>
                        <p className="truncate text-xs text-slate-500">{item.subtitle}</p>
                      </div>
                    </div>
                    <div className="ml-2 flex shrink-0 items-center gap-2">
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium uppercase text-slate-600">
                        {item.category}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-4 py-2 text-[11px] text-slate-500">
          <span>Use ↑↓ to navigate, Enter to open</span>
          <span>Esc to close</span>
        </div>
      </div>
    </div>
  );
}
