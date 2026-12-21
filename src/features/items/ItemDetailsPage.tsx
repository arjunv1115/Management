import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { Edit, GitFork, Warehouse } from 'lucide-react';
import { itemApi } from '@/api/itemApi';
import { bomApi } from '@/api/bomApi';
import { stockApi } from '@/api/stockApi';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton';
import { ErrorState } from '@/components/common/ErrorState';
import { StockMovementTable } from '@/components/tables/StockMovementTable';
import { formatDateTime } from '@/utils/formatters';

export function ItemDetailsPage() {
  const { id } = useParams<{ id: string }>();

  const itemQuery = useQuery({
    queryKey: ['item', id],
    queryFn: () => itemApi.getById(id!),
    enabled: Boolean(id),
  });

  const activeBomQuery = useQuery({
    queryKey: ['bom-by-output', id],
    queryFn: () => bomApi.getByOutputItem(id!),
    enabled: Boolean(id),
  });

  const whereUsedQuery = useQuery({
    queryKey: ['bom-where-used', id],
    queryFn: () => bomApi.getWhereUsed(id!),
    enabled: Boolean(id),
  });

  const stockDetailsQuery = useQuery({
    queryKey: ['stock-item', id],
    queryFn: () => stockApi.getItemMovements(id!),
    enabled: Boolean(id),
  });

  if (itemQuery.isLoading) {
    return <LoadingSkeleton variant="detail" />;
  }

  if (itemQuery.isError || !itemQuery.data) {
    return (
      <ErrorState
        title="Unable to load item details"
        message={itemQuery.error instanceof Error ? itemQuery.error.message : 'Item not found.'}
        onRetry={() => void itemQuery.refetch()}
      />
    );
  }

  const item = itemQuery.data;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${item.code} — ${item.name}`}
        description={item.description || 'No description provided.'}
        breadcrumbs={[{ label: 'Item Master', to: '/items' }, { label: item.code }]}
        actions={
          <>
            <Link
              to={`/stock/${item.id}`}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <Warehouse className="h-4 w-4" /> Stock Ledger
            </Link>
            <Link
              to={`/items/${item.id}/edit`}
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              <Edit className="h-4 w-4" /> Edit Item
            </Link>
          </>
        }
      />

      {/* Item Info & Stock Snapshot */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
          <h2 className="text-sm font-semibold text-slate-900">Item Specifications</h2>
          <dl className="mt-4 grid grid-cols-2 gap-4 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs text-slate-500">Item Code</dt>
              <dd className="mt-0.5 font-mono font-semibold text-slate-900">{item.code}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Item Type</dt>
              <dd className="mt-0.5 font-medium text-slate-900">{item.type}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Unit of Measure</dt>
              <dd className="mt-0.5 font-medium text-slate-900">{item.unit}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Status</dt>
              <dd className="mt-0.5">
                <StatusBadge status={item.status} />
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Created Date</dt>
              <dd className="mt-0.5 text-slate-700">{formatDateTime(item.createdAt)}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Updated Date</dt>
              <dd className="mt-0.5 text-slate-700">{formatDateTime(item.updatedAt)}</dd>
            </div>
          </dl>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-900">Current Stock Balances</h2>
          <div className="mt-4 space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-600">Factory Stock (Usable)</span>
              <span className="font-semibold text-emerald-700">
                {item.factoryStock} {item.unit}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">With Subcontractors</span>
              <span className="font-semibold text-indigo-700">
                {item.subcontractorStock} {item.unit}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Rejected Stock</span>
              <span className="font-semibold text-red-700">
                {item.rejectedStock} {item.unit}
              </span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-2">
              <span className="font-medium text-slate-800">Total Accounted</span>
              <span className="font-bold text-slate-900">
                {item.totalAccountedStock} {item.unit}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Associated BOM & Where Used */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Active BOM (As Output)</h2>
            <GitFork className="h-4 w-4 text-slate-400" />
          </div>
          {activeBomQuery.data ? (
            <div className="mt-3 text-sm">
              <Link
                to={`/boms/${activeBomQuery.data.id}`}
                className="font-medium text-blue-600 hover:underline"
              >
                {activeBomQuery.data.code} (v{activeBomQuery.data.versionNumber})
              </Link>
              <p className="mt-1 text-xs text-slate-500">
                Process: {activeBomQuery.data.requiredProcess} •{' '}
                {activeBomQuery.data.inputs.length} input materials
              </p>
            </div>
          ) : (
            <p className="mt-3 text-sm text-slate-500">No active BOM defined for this item.</p>
          )}
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-900">Where Used (As Input)</h2>
          {whereUsedQuery.data && whereUsedQuery.data.length > 0 ? (
            <ul className="mt-3 divide-y divide-slate-100 text-sm">
              {whereUsedQuery.data.map((b) => (
                <li key={b.id} className="flex items-center justify-between py-2">
                  <Link to={`/boms/${b.id}`} className="font-medium text-blue-600 hover:underline">
                    {b.code} (v{b.versionNumber}) → {b.outputItem?.name}
                  </Link>
                  <StatusBadge status={b.status} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-slate-500">Not used as an input in any BOM.</p>
          )}
        </div>
      </div>

      {/* Subcontractor Holdings for this Item */}
      {stockDetailsQuery.data && stockDetailsQuery.data.subcontractorHoldings.length > 0 && (
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-3 text-sm font-semibold text-slate-900">
            Holdings by Subcontractor
          </h2>
          <div className="divide-y divide-slate-100 text-sm">
            {stockDetailsQuery.data.subcontractorHoldings.map((h) => (
              <div key={h.subcontractorId} className="flex items-center justify-between py-2">
                <Link
                  to={`/subcontractors/${h.subcontractorId}`}
                  className="font-medium text-blue-600 hover:underline"
                >
                  {h.subcontractorName}
                </Link>
                <span className="font-semibold text-indigo-700">
                  {h.quantity} {h.unit}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Stock Movement History */}
      <div>
        <h2 className="mb-3 text-sm font-semibold text-slate-900">Stock Movement History</h2>
        {stockDetailsQuery.data && stockDetailsQuery.data.ledger.length > 0 ? (
          <StockMovementTable
            movements={[...stockDetailsQuery.data.ledger].reverse()}
            showItemColumn={false}
            showRunningBalance
            runningBalances={stockDetailsQuery.data.ledger}
          />
        ) : (
          <p className="rounded-lg border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
            No stock movements recorded for this item yet.
          </p>
        )}
      </div>
    </div>
  );
}
