import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { RotateCcw, Printer } from 'lucide-react';
import { dispatchApi } from '@/api/dispatchApi';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton';
import { ErrorState } from '@/components/common/ErrorState';
import { Modal } from '@/components/dialogs/Modal';
import { useToast } from '@/hooks/useToast';
import { formatDate } from '@/utils/formatters';
import { printCurrentView } from '@/utils/export';

export function DispatchDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [reverseOpen, setReverseOpen] = useState(false);
  const [reverseReason, setReverseReason] = useState('');

  const { data: dispatch, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['dispatch', id],
    queryFn: () => dispatchApi.getById(id!),
    enabled: Boolean(id),
  });

  const reverseMutation = useMutation({
    mutationFn: () => dispatchApi.reverse(id!, reverseReason),
    onSuccess: (rev) => {
      void queryClient.invalidateQueries({ queryKey: ['dispatches'] });
      void queryClient.invalidateQueries({ queryKey: ['dispatch', id] });
      void queryClient.invalidateQueries({ queryKey: ['jobWorks'] });
      void queryClient.invalidateQueries({ queryKey: ['stock'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success('Dispatch reversed', `Created reversal entry ${rev.dispatchNumber}.`);
      setReverseOpen(false);
      setReverseReason('');
    },
    onError: (err) => {
      toast.error('Cannot reverse dispatch', err instanceof Error ? err.message : undefined);
    },
  });

  if (isLoading) return <LoadingSkeleton variant="detail" />;
  if (isError || !dispatch) {
    return (
      <ErrorState
        title="Unable to load dispatch details"
        message={error instanceof Error ? error.message : 'Not found.'}
        onRetry={() => void refetch()}
      />
    );
  }

  const canReverse = !dispatch.isReversed && !dispatch.reversesDispatchId;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Dispatch: ${dispatch.dispatchNumber}`}
        description={`Challan ${dispatch.challanNumber} • ${formatDate(dispatch.dispatchDate)}`}
        breadcrumbs={[
          { label: 'Dispatch', to: '/dispatch' },
          { label: dispatch.dispatchNumber },
        ]}
        actions={
          <>
            <button
              type="button"
              onClick={printCurrentView}
              className="no-print inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <Printer className="h-4 w-4" /> Print Challan
            </button>
            {canReverse && (
              <button
                type="button"
                onClick={() => setReverseOpen(true)}
                className="no-print inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-white px-3.5 py-2 text-sm font-medium text-red-700 hover:bg-red-50"
              >
                <RotateCcw className="h-4 w-4" /> Reverse Dispatch
              </button>
            )}
          </>
        }
      />

      <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <dl className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
          <div>
            <dt className="text-xs text-slate-500">Job Work</dt>
            <dd className="mt-0.5 font-mono font-medium">
              {dispatch.jobWork ? (
                <Link
                  to={`/job-work/${dispatch.jobWork.id}`}
                  className="text-blue-600 hover:underline"
                >
                  {dispatch.jobWork.jobWorkNumber}
                </Link>
              ) : (
                dispatch.jobWorkId
              )}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Subcontractor</dt>
            <dd className="mt-0.5 font-medium text-slate-900">
              {dispatch.subcontractor ? (
                <Link
                  to={`/subcontractors/${dispatch.subcontractor.id}`}
                  className="text-blue-600 hover:underline"
                >
                  {dispatch.subcontractor.name}
                </Link>
              ) : (
                dispatch.subcontractorId
              )}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Challan Number</dt>
            <dd className="mt-0.5 font-mono">{dispatch.challanNumber}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Status</dt>
            <dd className="mt-0.5">
              {dispatch.isReversed ? (
                <StatusBadge status="Reversed" />
              ) : dispatch.reversesDispatchId ? (
                <StatusBadge status="Reversal" />
              ) : (
                <StatusBadge status="Dispatched" />
              )}
            </dd>
          </div>
        </dl>
        {dispatch.remarks && (
          <p className="mt-4 border-t border-slate-100 pt-3 text-sm text-slate-600">
            {dispatch.remarks}
          </p>
        )}
      </div>

      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-sm">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50">
            <tr>
              <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase text-slate-500">
                Item
              </th>
              <th className="px-4 py-2.5 text-right text-xs font-semibold uppercase text-slate-500">
                Dispatched Quantity
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {dispatch.items.map((item) => {
              const snap = dispatch.jobWork?.bomSnapshot.inputs.find(
                (i) => i.itemId === item.itemId
              );
              return (
                <tr key={item.itemId}>
                  <td className="px-4 py-2.5 font-medium text-slate-900">
                    {snap ? `${snap.itemCode} — ${snap.itemName}` : item.itemId}
                  </td>
                  <td className="px-4 py-2.5 text-right font-semibold tabular-nums">
                    {item.quantity} {snap?.unit ?? ''}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <Modal open={reverseOpen} onClose={() => setReverseOpen(false)} title="Reverse Dispatch">
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Reversing <strong>{dispatch.dispatchNumber}</strong> will create an immutable reversal
            entry restoring factory stock and reducing subcontractor holdings.
          </p>
          <div>
            <label htmlFor="reverse-reason" className="block text-sm font-medium text-slate-700">
              Reason for Reversal <span className="text-red-600">*</span>
            </label>
            <textarea
              id="reverse-reason"
              rows={3}
              value={reverseReason}
              onChange={(e) => setReverseReason(e.target.value)}
              placeholder="Explain why this dispatch is being reversed..."
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setReverseOpen(false)}
              className="rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!reverseReason.trim() || reverseMutation.isPending}
              onClick={() => reverseMutation.mutate()}
              className="rounded-md bg-red-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
            >
              {reverseMutation.isPending ? 'Reversing...' : 'Confirm Reversal'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
