import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { RotateCcw, Printer } from 'lucide-react';
import { returnApi } from '@/api/returnApi';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton';
import { ErrorState } from '@/components/common/ErrorState';
import { Modal } from '@/components/dialogs/Modal';
import { useToast } from '@/hooks/useToast';
import { formatDate } from '@/utils/formatters';
import { printCurrentView } from '@/utils/export';

export function ReturnDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [reverseOpen, setReverseOpen] = useState(false);
  const [reverseReason, setReverseReason] = useState('');

  const { data: ret, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['return', id],
    queryFn: () => returnApi.getById(id!),
    enabled: Boolean(id),
  });

  const reverseMutation = useMutation({
    mutationFn: () => returnApi.reverse(id!, reverseReason),
    onSuccess: (rev) => {
      void queryClient.invalidateQueries({ queryKey: ['returns'] });
      void queryClient.invalidateQueries({ queryKey: ['return', id] });
      void queryClient.invalidateQueries({ queryKey: ['jobWorks'] });
      void queryClient.invalidateQueries({ queryKey: ['stock'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success('Return reversed', `Created reversal entry ${rev.returnNumber}.`);
      setReverseOpen(false);
      setReverseReason('');
    },
    onError: (err) => {
      toast.error('Cannot reverse return', err instanceof Error ? err.message : undefined);
    },
  });

  if (isLoading) return <LoadingSkeleton variant="detail" />;
  if (isError || !ret) {
    return (
      <ErrorState
        title="Unable to load return details"
        message={error instanceof Error ? error.message : 'Not found.'}
        onRetry={() => void refetch()}
      />
    );
  }

  const canReverse = !ret.isReversed && !ret.reversesReturnId;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Return: ${ret.returnNumber}`}
        description={`Challan ${ret.challanReference} • ${formatDate(ret.returnDate)}`}
        breadcrumbs={[{ label: 'Returns', to: '/returns' }, { label: ret.returnNumber }]}
        actions={
          <>
            <button
              type="button"
              onClick={printCurrentView}
              className="no-print inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <Printer className="h-4 w-4" /> Print GRN
            </button>
            {canReverse && (
              <button
                type="button"
                onClick={() => setReverseOpen(true)}
                className="no-print inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-white px-3.5 py-2 text-sm font-medium text-red-700 hover:bg-red-50"
              >
                <RotateCcw className="h-4 w-4" /> Reverse Return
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
              {ret.jobWork ? (
                <Link
                  to={`/job-work/${ret.jobWork.id}`}
                  className="text-blue-600 hover:underline"
                >
                  {ret.jobWork.jobWorkNumber}
                </Link>
              ) : (
                ret.jobWorkId
              )}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Output Item</dt>
            <dd className="mt-0.5 font-medium text-slate-900">
              {ret.outputItem ? `${ret.outputItem.code} - ${ret.outputItem.name}` : ret.outputItemId}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Subcontractor</dt>
            <dd className="mt-0.5 font-medium text-slate-900">
              {ret.subcontractor?.name ?? ret.subcontractorId}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Status</dt>
            <dd className="mt-0.5">
              {ret.isReversed ? (
                <StatusBadge status="Reversed" />
              ) : ret.reversesReturnId ? (
                <StatusBadge status="Reversal" />
              ) : (
                <StatusBadge status="Return" />
              )}
            </dd>
          </div>
        </dl>

        <div className="mt-5 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-4">
          <div className="rounded border border-emerald-200 bg-emerald-50 p-3">
            <p className="text-xs text-emerald-700">Accepted</p>
            <p className="text-lg font-semibold text-emerald-900">{ret.acceptedQuantity}</p>
          </div>
          <div className="rounded border border-red-200 bg-red-50 p-3">
            <p className="text-xs text-red-700">Rejected</p>
            <p className="text-lg font-semibold text-red-900">{ret.rejectedQuantity}</p>
          </div>
          <div className="rounded border border-orange-200 bg-orange-50 p-3">
            <p className="text-xs text-orange-700">Lost</p>
            <p className="text-lg font-semibold text-orange-900">{ret.lostQuantity}</p>
          </div>
          <div className="rounded border border-slate-200 bg-slate-50 p-3">
            <p className="text-xs text-slate-600">Variance</p>
            <p className="text-lg font-semibold text-slate-900">{ret.varianceQuantity}</p>
          </div>
        </div>

        {(ret.rejectionReason || ret.lossReason || ret.varianceReason || ret.remarks) && (
          <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-3 text-sm text-slate-700">
            {ret.rejectionReason && (
              <p>
                <strong>Rejection Reason:</strong> {ret.rejectionReason}
              </p>
            )}
            {ret.lossReason && (
              <p>
                <strong>Loss Reason:</strong> {ret.lossReason}
              </p>
            )}
            {ret.varianceReason && (
              <p>
                <strong>Variance Reason:</strong> {ret.varianceReason}
              </p>
            )}
            {ret.remarks && (
              <p>
                <strong>Remarks:</strong> {ret.remarks}
              </p>
            )}
          </div>
        )}
      </div>

      <Modal open={reverseOpen} onClose={() => setReverseOpen(false)} title="Reverse Return">
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Reversing <strong>{ret.returnNumber}</strong> will deduct accepted output from factory
            stock and restore consumed input materials to subcontractor holdings.
          </p>
          <div>
            <label htmlFor="ret-reverse-reason" className="block text-sm font-medium text-slate-700">
              Reason for Reversal <span className="text-red-600">*</span>
            </label>
            <textarea
              id="ret-reverse-reason"
              rows={3}
              value={reverseReason}
              onChange={(e) => setReverseReason(e.target.value)}
              placeholder="Explain why this return is being reversed..."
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
