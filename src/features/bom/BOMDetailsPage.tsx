import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { Edit, Archive, Printer, CheckCircle2, AlertTriangle } from 'lucide-react';
import { bomApi } from '@/api/bomApi';
import { stockApi } from '@/api/stockApi';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton';
import { ErrorState } from '@/components/common/ErrorState';
import { BOMCalculationTable } from '@/components/tables/BOMCalculationTable';
import { ConfirmationDialog } from '@/components/dialogs/ConfirmationDialog';
import { useToast } from '@/hooks/useToast';
import { formatDateTime } from '@/utils/formatters';
import { printCurrentView } from '@/utils/export';
import { roundQty } from '@/utils/calculations';

export function BOMDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [sampleQty, setSampleQty] = useState(100);
  const [confirmArchive, setConfirmArchive] = useState(false);

  const { data: bom, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['bom', id],
    queryFn: () => bomApi.getById(id!),
    enabled: Boolean(id),
  });

  const stockQuery = useQuery({
    queryKey: ['stock', 'summary-for-bom'],
    queryFn: () => stockApi.getSummary(),
  });

  const archiveMutation = useMutation({
    mutationFn: () => bomApi.archive(id!),
    onSuccess: (archived) => {
      void queryClient.invalidateQueries({ queryKey: ['boms'] });
      void queryClient.invalidateQueries({ queryKey: ['bom', id] });
      toast.success('BOM archived', `${archived.code} v${archived.versionNumber} is now Archived.`);
      setConfirmArchive(false);
    },
    onError: (err) => {
      toast.error('Failed to archive BOM', err instanceof Error ? err.message : undefined);
    },
  });

  if (isLoading) return <LoadingSkeleton variant="detail" />;
  if (isError || !bom) {
    return (
      <ErrorState
        title="Unable to load BOM"
        message={error instanceof Error ? error.message : 'BOM not found.'}
        onRetry={() => void refetch()}
      />
    );
  }

  const rows = bom.inputDetails.map((d) => ({
    itemId: d.itemId,
    itemCode: d.item?.code ?? '—',
    itemName: d.item?.name ?? 'Unknown',
    unit: d.item?.unit ?? 'Nos',
    quantityPerUnit: d.quantityPerUnit,
  }));

  const stockMap = new Map((stockQuery.data ?? []).map((s) => [s.itemId, s.factoryStock]));

  const feasibilityRows = rows.map((r) => {
    const required = roundQty(r.quantityPerUnit * sampleQty);
    const available = stockMap.get(r.itemId) ?? 0;
    const shortage = Math.max(0, roundQty(required - available));
    const maxUnitsForInput = r.quantityPerUnit > 0 ? Math.floor(available / r.quantityPerUnit) : 0;
    return { ...r, required, available, shortage, maxUnitsForInput };
  });

  const maxProducibleUnits =
    feasibilityRows.length > 0
      ? Math.min(...feasibilityRows.map((r) => r.maxUnitsForInput))
      : 0;
  const hasShortage = feasibilityRows.some((r) => r.shortage > 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${bom.code} (v${bom.versionNumber})`}
        description={`Output: ${bom.outputItem?.code ?? ''} — ${bom.outputItem?.name ?? ''}`}
        breadcrumbs={[{ label: 'Bill of Materials', to: '/boms' }, { label: bom.code }]}
        actions={
          <>
            <button
              type="button"
              onClick={printCurrentView}
              className="no-print inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <Printer className="h-4 w-4" /> Print BOM
            </button>
            {bom.status === 'Active' && (
              <>
                <button
                  type="button"
                  onClick={() => setConfirmArchive(true)}
                  className="no-print inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Archive className="h-4 w-4" /> Archive
                </button>
                <Link
                  to={`/boms/${bom.id}/edit`}
                  className="no-print inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-blue-700"
                >
                  <Edit className="h-4 w-4" /> Edit (New Version)
                </Link>
              </>
            )}
          </>
        }
      />

      <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <dl className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
          <div>
            <dt className="text-xs text-slate-500">Output Item</dt>
            <dd className="mt-0.5 font-medium text-slate-900">
              {bom.outputItem ? (
                <Link to={`/items/${bom.outputItem.id}`} className="text-blue-600 hover:underline">
                  {bom.outputItem.code} - {bom.outputItem.name}
                </Link>
              ) : (
                bom.outputItemId
              )}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Required Process</dt>
            <dd className="mt-0.5 font-medium text-slate-900">{bom.requiredProcess}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Version & Status</dt>
            <dd className="mt-0.5 flex items-center gap-2">
              <span className="font-mono font-medium">v{bom.versionNumber}</span>
              <StatusBadge status={bom.status} />
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Last Updated</dt>
            <dd className="mt-0.5 text-slate-700">{formatDateTime(bom.updatedAt)}</dd>
          </div>
        </dl>
        {bom.notes && (
          <p className="mt-4 border-t border-slate-100 pt-3 text-sm text-slate-600">{bom.notes}</p>
        )}
      </div>

      <div className="space-y-3 rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900">Input Materials & Batch Calculator</h2>
          <div className="flex items-center gap-2 text-xs">
            <label htmlFor="calc-qty" className="font-medium text-slate-600">
              Simulate Output Quantity:
            </label>
            <input
              id="calc-qty"
              type="number"
              min={1}
              value={sampleQty}
              onChange={(e) => setSampleQty(Math.max(1, Number(e.target.value)))}
              className="w-24 rounded border border-slate-300 px-2 py-1 text-sm"
            />
          </div>
        </div>
        <BOMCalculationTable rows={rows} outputQuantity={sampleQty} />
      </div>

      {/* MRP / Production Capacity & Stock Feasibility */}
      <div className="space-y-3 rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Factory Stock Feasibility & Max Producible Capacity
            </h2>
            <p className="text-xs text-slate-500">
              Compares simulated batch requirements ({sampleQty}{' '}
              {bom.outputItem?.unit ?? 'units'}) against current factory stock.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                hasShortage
                  ? 'bg-amber-100 text-amber-800'
                  : 'bg-emerald-100 text-emerald-800'
              }`}
            >
              {hasShortage ? (
                <AlertTriangle className="h-3.5 w-3.5" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5" />
              )}
              Max Producible Now: {maxProducibleUnits} {bom.outputItem?.unit ?? 'units'}
            </span>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-3 py-2 text-left text-xs font-semibold uppercase text-slate-500">
                  Input Material
                </th>
                <th className="px-3 py-2 text-right text-xs font-semibold uppercase text-slate-500">
                  Required
                </th>
                <th className="px-3 py-2 text-right text-xs font-semibold uppercase text-slate-500">
                  Factory Available
                </th>
                <th className="px-3 py-2 text-right text-xs font-semibold uppercase text-slate-500">
                  Shortage
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {feasibilityRows.map((r) => (
                <tr key={r.itemId}>
                  <td className="px-3 py-2">
                    <Link to={`/stock/${r.itemId}`} className="font-medium text-blue-600 hover:underline">
                      {r.itemCode}
                    </Link>{' '}
                    <span className="text-slate-700">{r.itemName}</span>
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {r.required} {r.unit}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums text-emerald-700">
                    {r.available} {r.unit}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {r.shortage > 0 ? (
                      <span className="font-semibold text-red-600">
                        -{r.shortage} {r.unit}
                      </span>
                    ) : (
                      <span className="text-emerald-600">Sufficient</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmationDialog
        open={confirmArchive}
        onClose={() => setConfirmArchive(false)}
        onConfirm={() => archiveMutation.mutate()}
        title="Archive BOM"
        variant="danger"
        confirmLabel="Archive"
        isSubmitting={archiveMutation.isPending}
        message={`Archive "${bom.code} v${bom.versionNumber}"? It will no longer be selected for new job works.`}
      />
    </div>
  );
}
