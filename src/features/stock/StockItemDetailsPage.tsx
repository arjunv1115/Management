import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { Download } from 'lucide-react';
import { stockApi } from '@/api/stockApi';
import { PageHeader } from '@/components/common/PageHeader';
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton';
import { ErrorState } from '@/components/common/ErrorState';
import { StockMovementTable } from '@/components/tables/StockMovementTable';
import { exportToCsv } from '@/utils/export';
import { todayISO } from '@/utils/formatters';
import { useToast } from '@/hooks/useToast';

export function StockItemDetailsPage() {
  const { itemId } = useParams<{ itemId: string }>();
  const toast = useToast();

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['stock-item', itemId],
    queryFn: () => stockApi.getItemMovements(itemId!),
    enabled: Boolean(itemId),
  });

  if (isLoading) return <LoadingSkeleton variant="detail" />;
  if (isError || !data) {
    return (
      <ErrorState
        title="Unable to load item stock ledger"
        message={error instanceof Error ? error.message : 'Not found.'}
        onRetry={() => void refetch()}
      />
    );
  }

  const { summary, ledger, subcontractorHoldings } = data;

  const handleExportLedger = () => {
    exportToCsv(
      `stock-ledger-${summary.itemCode}-${todayISO()}.csv`,
      [
        'Date',
        'Movement Type',
        'Reference #',
        'Factory In',
        'Factory Out',
        'Subcontractor In',
        'Subcontractor Out',
        'Rejected',
        'Loss',
        'Running Factory Balance',
        'Running Subcontractor Balance',
      ],
      ledger.map((m) => [
        m.date,
        m.movementType,
        m.referenceNumber,
        m.factoryIn,
        m.factoryOut,
        m.subcontractorIn,
        m.subcontractorOut,
        m.rejectedQty,
        m.lossQty,
        m.runningFactoryBalance,
        m.runningSubcontractorBalance,
      ])
    );
    toast.success('Ledger exported', `Stock movements for ${summary.itemCode} downloaded.`);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Stock Ledger: ${summary.itemCode} — ${summary.itemName}`}
        description={`${summary.itemType} • Unit: ${summary.unit} • Read-only movement audit`}
        breadcrumbs={[
          { label: 'Stock Register', to: '/stock' },
          { label: summary.itemCode },
        ]}
        actions={
          <>
            <button
              type="button"
              onClick={handleExportLedger}
              disabled={ledger.length === 0}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <Download className="h-4 w-4" /> Export Ledger
            </button>
            <Link
              to={`/items/${summary.itemId}`}
              className="rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              View Item Master
            </Link>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4">
          <p className="text-xs font-medium text-emerald-700">Factory Stock</p>
          <p className="mt-1 text-xl font-semibold text-emerald-900">
            {summary.factoryStock} {summary.unit}
          </p>
        </div>
        <div className="rounded-lg border border-indigo-200 bg-indigo-50 p-4">
          <p className="text-xs font-medium text-indigo-700">With Subcontractors</p>
          <p className="mt-1 text-xl font-semibold text-indigo-900">
            {summary.subcontractorStock} {summary.unit}
          </p>
        </div>
        <div className="rounded-lg border border-red-200 bg-red-50 p-4">
          <p className="text-xs font-medium text-red-700">Rejected Stock</p>
          <p className="mt-1 text-xl font-semibold text-red-900">
            {summary.rejectedStock} {summary.unit}
          </p>
        </div>
        <div className="rounded-lg border border-orange-200 bg-orange-50 p-4">
          <p className="text-xs font-medium text-orange-700">Cumulative Loss</p>
          <p className="mt-1 text-xl font-semibold text-orange-900">
            {summary.lossStock} {summary.unit}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Total Accounted</p>
          <p className="mt-1 text-xl font-semibold text-slate-900">
            {summary.totalAccountedStock} {summary.unit}
          </p>
        </div>
      </div>

      {subcontractorHoldings.length > 0 && (
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-3 text-sm font-semibold text-slate-900">
            Subcontractor Holdings Breakdown
          </h2>
          <div className="divide-y divide-slate-100 text-sm">
            {subcontractorHoldings.map((h) => (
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

      <div>
        <h2 className="mb-3 text-sm font-semibold text-slate-900">
          Complete Movement Ledger ({ledger.length} entries)
        </h2>
        <StockMovementTable
          movements={[...ledger].reverse()}
          showItemColumn={false}
          showRunningBalance
          runningBalances={ledger}
        />
      </div>
    </div>
  );
}
