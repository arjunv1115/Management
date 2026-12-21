import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { Edit, Archive } from 'lucide-react';
import { bomApi } from '@/api/bomApi';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton';
import { ErrorState } from '@/components/common/ErrorState';
import { BOMCalculationTable } from '@/components/tables/BOMCalculationTable';
import { ConfirmationDialog } from '@/components/dialogs/ConfirmationDialog';
import { useToast } from '@/hooks/useToast';
import { formatDateTime } from '@/utils/formatters';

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

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${bom.code} (v${bom.versionNumber})`}
        description={`Output: ${bom.outputItem?.code ?? ''} — ${bom.outputItem?.name ?? ''}`}
        breadcrumbs={[{ label: 'Bill of Materials', to: '/boms' }, { label: bom.code }]}
        actions={
          bom.status === 'Active' ? (
            <>
              <button
                type="button"
                onClick={() => setConfirmArchive(true)}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <Archive className="h-4 w-4" /> Archive
              </button>
              <Link
                to={`/boms/${bom.id}/edit`}
                className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-blue-700"
              >
                <Edit className="h-4 w-4" /> Edit (New Version)
              </Link>
            </>
          ) : undefined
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
