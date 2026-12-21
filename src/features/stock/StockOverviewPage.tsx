import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { Lock, Download } from 'lucide-react';
import { stockApi } from '@/api/stockApi';
import { subcontractorApi } from '@/api/subcontractorApi';
import { ITEM_TYPES, STOCK_MOVEMENT_TYPES } from '@/constants';
import type { StockSummary } from '@/types';
import { PageHeader } from '@/components/common/PageHeader';
import { SearchBar } from '@/components/common/SearchBar';
import { FilterBar } from '@/components/common/FilterBar';
import { DataTable, type Column } from '@/components/tables/DataTable';
import { StockMovementTable } from '@/components/tables/StockMovementTable';
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { formatDate, todayISO } from '@/utils/formatters';
import { exportToCsv } from '@/utils/export';
import { useToast } from '@/hooks/useToast';

type Tab = 'overview' | 'movements' | 'holdings';

export function StockOverviewPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [activeTab, setActiveTab] = useState<Tab>('overview');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');
  const [availability, setAvailability] = useState<'all' | 'in_stock' | 'out_of_stock' | 'with_subcontractor'>('all');
  const [subFilter, setSubFilter] = useState('All');
  const [movementType, setMovementType] = useState('All');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const subsQuery = useQuery({
    queryKey: ['subcontractors-filter'],
    queryFn: () => subcontractorApi.getAll(),
  });

  const summaryQuery = useQuery({
    queryKey: ['stock', 'summary', { search, typeFilter, availability, subFilter }],
    queryFn: () =>
      stockApi.getSummary({
        search,
        type: typeFilter,
        stockAvailability: availability,
        subcontractorId: subFilter,
      }),
    enabled: activeTab === 'overview',
  });

  const movementsQuery = useQuery({
    queryKey: ['stock', 'movements', { search, movementType, subFilter, dateFrom, dateTo }],
    queryFn: () =>
      stockApi.getAllMovements({
        search,
        type: movementType,
        subcontractorId: subFilter,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
      }),
    enabled: activeTab === 'movements',
  });

  const holdingsQuery = useQuery({
    queryKey: ['stock', 'holdings', subFilter],
    queryFn: () => stockApi.getSubcontractorHoldings(subFilter),
    enabled: activeTab === 'holdings',
  });

  const overviewColumns: Column<StockSummary>[] = [
    {
      key: 'code',
      header: 'Item Code',
      render: (row) => (
        <Link to={`/stock/${row.itemId}`} className="font-mono font-medium text-blue-600 hover:underline">
          {row.itemCode}
        </Link>
      ),
    },
    {
      key: 'name',
      header: 'Item Name',
      render: (row) => <span className="font-medium text-slate-900">{row.itemName}</span>,
    },
    { key: 'type', header: 'Type', render: (row) => row.itemType },
    { key: 'unit', header: 'Unit', render: (row) => row.unit },
    {
      key: 'factory',
      header: 'Factory Stock',
      align: 'right',
      render: (row) => (
        <span className="font-semibold text-emerald-700">{row.factoryStock}</span>
      ),
    },
    {
      key: 'subcontractor',
      header: 'With Subcontractors',
      align: 'right',
      render: (row) => (
        <span className="font-semibold text-indigo-700">{row.subcontractorStock}</span>
      ),
    },
    {
      key: 'rejected',
      header: 'Rejected Stock',
      align: 'right',
      render: (row) => (
        <span className={row.rejectedStock > 0 ? 'font-semibold text-red-700' : 'text-slate-400'}>
          {row.rejectedStock}
        </span>
      ),
    },
    {
      key: 'total',
      header: 'Total Accounted',
      align: 'right',
      render: (row) => (
        <span className="font-bold text-slate-900">{row.totalAccountedStock}</span>
      ),
    },
    {
      key: 'lastDate',
      header: 'Last Movement',
      render: (row) => formatDate(row.lastMovementDate),
    },
  ];

  const handleExportCsv = () => {
    if (activeTab === 'overview' && summaryQuery.data?.length) {
      exportToCsv(
        `stock-overview-${todayISO()}.csv`,
        ['Item Code', 'Item Name', 'Type', 'Unit', 'Factory Stock', 'With Subcontractors', 'Rejected', 'Total Accounted', 'Last Movement'],
        summaryQuery.data.map((s) => [
          s.itemCode,
          s.itemName,
          s.itemType,
          s.unit,
          s.factoryStock,
          s.subcontractorStock,
          s.rejectedStock,
          s.totalAccountedStock,
          s.lastMovementDate ?? '',
        ])
      );
      toast.success('Stock Overview exported', `${summaryQuery.data.length} rows downloaded.`);
    } else if (activeTab === 'movements' && movementsQuery.data?.length) {
      exportToCsv(
        `stock-movements-${todayISO()}.csv`,
        ['Date', 'Item', 'Movement Type', 'Reference #', 'Factory In', 'Factory Out', 'Subcontractor In', 'Subcontractor Out', 'Rejected', 'Loss'],
        movementsQuery.data.map((m) => [
          m.date,
          m.itemName ? `${m.itemCode} - ${m.itemName}` : m.itemId,
          m.movementType,
          m.referenceNumber,
          m.factoryIn,
          m.factoryOut,
          m.subcontractorIn,
          m.subcontractorOut,
          m.rejectedQty,
          m.lossQty,
        ])
      );
      toast.success('Movements exported', `${movementsQuery.data.length} movement rows downloaded.`);
    } else if (activeTab === 'holdings' && holdingsQuery.data?.length) {
      exportToCsv(
        `subcontractor-holdings-${todayISO()}.csv`,
        ['Subcontractor', 'Item Code', 'Item Name', 'Unit', 'Quantity Held'],
        holdingsQuery.data.map((h) => [
          h.subcontractorName,
          h.itemCode,
          h.itemName,
          h.unit,
          h.quantity,
        ])
      );
      toast.success('Holdings exported', `${holdingsQuery.data.length} holding rows downloaded.`);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Stock Register"
        description="Read-only inventory ledger calculated exclusively from immutable stock movements."
        breadcrumbs={[{ label: 'Stock Register' }]}
        actions={
          <>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" /> Export CSV
            </button>
            <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-600">
              <Lock className="h-3.5 w-3.5" /> Read-Only Ledger
            </span>
          </>
        }
      />

      {/* Tabs */}
      <div className="flex border-b border-slate-200">
        {[
          { id: 'overview', label: 'Stock Overview' },
          { id: 'movements', label: 'Movement History' },
          { id: 'holdings', label: 'Subcontractor Holdings' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id as Tab)}
            className={`border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
              activeTab === tab.id
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Filters */}
      <FilterBar
        hasActiveFilters={Boolean(
          search ||
            typeFilter !== 'All' ||
            availability !== 'all' ||
            subFilter !== 'All' ||
            movementType !== 'All' ||
            dateFrom ||
            dateTo
        )}
        onReset={() => {
          setSearch('');
          setTypeFilter('All');
          setAvailability('all');
          setSubFilter('All');
          setMovementType('All');
          setDateFrom('');
          setDateTo('');
        }}
      >
        {activeTab !== 'holdings' && (
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder={
              activeTab === 'overview'
                ? 'Search item code or name...'
                : 'Search reference, item, or job #...'
            }
            className="w-full sm:w-56"
          />
        )}
        {activeTab === 'overview' && (
          <>
            <select
              aria-label="Filter by item type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
            >
              <option value="All">All Item Types</option>
              {ITEM_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by stock availability"
              value={availability}
              onChange={(e) =>
                setAvailability(
                  e.target.value as 'all' | 'in_stock' | 'out_of_stock' | 'with_subcontractor'
                )
              }
              className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
            >
              <option value="all">All Availability</option>
              <option value="in_stock">In Factory Stock</option>
              <option value="out_of_stock">Out of Factory Stock</option>
              <option value="with_subcontractor">With Subcontractor</option>
            </select>
          </>
        )}
        {activeTab === 'movements' && (
          <>
            <select
              aria-label="Filter by movement type"
              value={movementType}
              onChange={(e) => setMovementType(e.target.value)}
              className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
            >
              <option value="All">All Movement Types</option>
              {STOCK_MOVEMENT_TYPES.map((mt) => (
                <option key={mt} value={mt}>
                  {mt}
                </option>
              ))}
            </select>
            <input
              type="date"
              aria-label="From date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="rounded-md border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-700"
            />
            <input
              type="date"
              aria-label="To date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="rounded-md border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-700"
            />
          </>
        )}
        <select
          aria-label="Filter by subcontractor"
          value={subFilter}
          onChange={(e) => setSubFilter(e.target.value)}
          className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
        >
          <option value="All">All Subcontractors</option>
          {(subsQuery.data ?? []).map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </FilterBar>

      {/* Tab Content */}
      {activeTab === 'overview' && (
        <>
          {summaryQuery.isLoading ? (
            <LoadingSkeleton rows={6} />
          ) : summaryQuery.isError ? (
            <ErrorState
              title="Unable to load stock summary"
              message={summaryQuery.error instanceof Error ? summaryQuery.error.message : 'Retry.'}
              onRetry={() => void summaryQuery.refetch()}
            />
          ) : !summaryQuery.data || summaryQuery.data.length === 0 ? (
            <EmptyState title="No stock records match your filters." />
          ) : (
            <DataTable
              columns={overviewColumns}
              data={summaryQuery.data}
              keyExtractor={(r) => r.itemId}
              onRowClick={(r) => navigate(`/stock/${r.itemId}`)}
            />
          )}
        </>
      )}

      {activeTab === 'movements' && (
        <>
          {movementsQuery.isLoading ? (
            <LoadingSkeleton rows={8} />
          ) : movementsQuery.isError ? (
            <ErrorState
              title="Unable to load movement ledger"
              message={
                movementsQuery.error instanceof Error ? movementsQuery.error.message : 'Retry.'
              }
              onRetry={() => void movementsQuery.refetch()}
            />
          ) : !movementsQuery.data || movementsQuery.data.length === 0 ? (
            <EmptyState title="No stock movements match your filters." />
          ) : (
            <StockMovementTable movements={movementsQuery.data} showItemColumn />
          )}
        </>
      )}

      {activeTab === 'holdings' && (
        <>
          {holdingsQuery.isLoading ? (
            <LoadingSkeleton rows={5} />
          ) : holdingsQuery.isError ? (
            <ErrorState
              title="Unable to load subcontractor holdings"
              message={
                holdingsQuery.error instanceof Error ? holdingsQuery.error.message : 'Retry.'
              }
              onRetry={() => void holdingsQuery.refetch()}
            />
          ) : !holdingsQuery.data || holdingsQuery.data.length === 0 ? (
            <EmptyState title="No materials currently held by subcontractors." />
          ) : (
            <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-sm">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                      Subcontractor
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                      Item
                    </th>
                    <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-slate-500">
                      Quantity Held
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {holdingsQuery.data.map((h) => (
                    <tr key={`${h.subcontractorId}-${h.itemId}`}>
                      <td className="px-4 py-3">
                        <Link
                          to={`/subcontractors/${h.subcontractorId}`}
                          className="font-medium text-blue-600 hover:underline"
                        >
                          {h.subcontractorName}
                        </Link>
                      </td>
                      <td className="px-4 py-3">
                        <Link
                          to={`/stock/${h.itemId}`}
                          className="text-slate-800 hover:underline"
                        >
                          {h.itemCode} — {h.itemName}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums text-indigo-700">
                        {h.quantity} {h.unit}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
