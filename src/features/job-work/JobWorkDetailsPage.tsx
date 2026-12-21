import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { Edit, Truck, PackageCheck, XCircle, Printer } from 'lucide-react';
import { jobWorkApi } from '@/api/jobWorkApi';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton';
import { ErrorState } from '@/components/common/ErrorState';
import { JobWorkProgress } from '@/components/common/JobWorkProgress';
import { QuantitySummary } from '@/components/common/QuantitySummary';
import { ConfirmationDialog } from '@/components/dialogs/ConfirmationDialog';
import { useToast } from '@/hooks/useToast';
import { formatDate } from '@/utils/formatters';
import { printCurrentView } from '@/utils/export';

export function JobWorkDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [confirmCancel, setConfirmCancel] = useState(false);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['jobWork', id],
    queryFn: () => jobWorkApi.getById(id!),
    enabled: Boolean(id),
  });

  const cancelMutation = useMutation({
    mutationFn: () => jobWorkApi.cancel(id!),
    onSuccess: (cancelled) => {
      void queryClient.invalidateQueries({ queryKey: ['jobWork', id] });
      void queryClient.invalidateQueries({ queryKey: ['jobWorks'] });
      toast.success('Job Work cancelled', `${cancelled.jobWorkNumber} is now Cancelled.`);
      setConfirmCancel(false);
    },
    onError: (err) => {
      toast.error('Cannot cancel job work', err instanceof Error ? err.message : undefined);
      setConfirmCancel(false);
    },
  });

  if (isLoading) return <LoadingSkeleton variant="detail" />;
  if (isError || !data) {
    return (
      <ErrorState
        title="Unable to load job work"
        message={error instanceof Error ? error.message : 'Job work not found.'}
        onRetry={() => void refetch()}
      />
    );
  }

  const { jobWork, subcontractor, progress, dispatches, returns, reversals } = data;
  const canEditOrCancel =
    !progress.hasActiveDispatches && ['Draft', 'Ready for Dispatch'].includes(jobWork.status);
  const canDispatch = ['Draft', 'Ready for Dispatch', 'Dispatched', 'Partially Returned'].includes(
    jobWork.status
  );
  const canReturn = ['Dispatched', 'Partially Returned'].includes(jobWork.status);

  return (
    <div className="space-y-6">
      <PageHeader
        title={jobWork.jobWorkNumber}
        description={`${jobWork.bomSnapshot.outputItemCode} — ${jobWork.bomSnapshot.outputItemName} (${jobWork.requiredProcess})`}
        breadcrumbs={[{ label: 'Job Work', to: '/job-work' }, { label: jobWork.jobWorkNumber }]}
        actions={
          <>
            <button
              type="button"
              onClick={printCurrentView}
              className="no-print inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <Printer className="h-4 w-4" /> Print Order
            </button>
            {canEditOrCancel && (
              <>
                <button
                  type="button"
                  onClick={() => setConfirmCancel(true)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-white px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50"
                >
                  <XCircle className="h-4 w-4" /> Cancel
                </button>
                <Link
                  to={`/job-work/${jobWork.id}/edit`}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Edit className="h-4 w-4" /> Edit
                </Link>
              </>
            )}
            {canDispatch && (
              <Link
                to={`/dispatch/new?jobWorkId=${jobWork.id}`}
                className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-blue-700"
              >
                <Truck className="h-4 w-4" /> Dispatch Material
              </Link>
            )}
            {canReturn && (
              <Link
                to={`/returns/new?jobWorkId=${jobWork.id}`}
                className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-emerald-700"
              >
                <PackageCheck className="h-4 w-4" /> Receive Output
              </Link>
            )}
          </>
        }
      />

      {/* Metadata & Progress */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Job Work Information</h2>
            <StatusBadge status={jobWork.status} />
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-4 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs text-slate-500">Output Item</dt>
              <dd className="mt-0.5 font-medium text-slate-900">
                <Link to={`/items/${jobWork.outputItemId}`} className="text-blue-600 hover:underline">
                  {jobWork.bomSnapshot.outputItemCode} - {jobWork.bomSnapshot.outputItemName}
                </Link>
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">BOM Snapshot</dt>
              <dd className="mt-0.5 font-mono text-slate-800">
                {jobWork.bomSnapshot.bomCode} (v{jobWork.bomVersion})
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Required Process</dt>
              <dd className="mt-0.5 font-medium text-slate-900">{jobWork.requiredProcess}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Subcontractor</dt>
              <dd className="mt-0.5 font-medium text-slate-900">
                {subcontractor ? (
                  <Link
                    to={`/subcontractors/${subcontractor.id}`}
                    className="text-blue-600 hover:underline"
                  >
                    {subcontractor.name}
                  </Link>
                ) : (
                  jobWork.subcontractorId
                )}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Job Date</dt>
              <dd className="mt-0.5 text-slate-700">{formatDate(jobWork.jobDate)}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Expected Return</dt>
              <dd className="mt-0.5 text-slate-700">{formatDate(jobWork.expectedReturnDate)}</dd>
            </div>
          </dl>
          {jobWork.remarks && (
            <p className="mt-4 border-t border-slate-100 pt-3 text-sm text-slate-600">
              {jobWork.remarks}
            </p>
          )}
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-3 text-sm font-semibold text-slate-900">Production Progress</h2>
          <JobWorkProgress metrics={progress} unit={jobWork.bomSnapshot.outputUnit} />
        </div>
      </div>

      {/* Output Quantity Summary */}
      <QuantitySummary
        planned={progress.plannedOutput}
        accepted={progress.acceptedOutput}
        rejected={progress.rejectedOutput}
        lost={progress.lostOutput}
        pending={progress.pendingOutput}
        unit={jobWork.bomSnapshot.outputUnit}
      />

      {/* Input Materials Reconciliation Table */}
      <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-3 text-sm font-semibold text-slate-900">
          Input Materials (BOM Snapshot v{jobWork.bomVersion})
        </h2>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-3 py-2 text-left text-xs font-semibold uppercase text-slate-500">
                  Input Item
                </th>
                <th className="px-3 py-2 text-right text-xs font-semibold uppercase text-slate-500">
                  Qty / Unit
                </th>
                <th className="px-3 py-2 text-right text-xs font-semibold uppercase text-slate-500">
                  Required
                </th>
                <th className="px-3 py-2 text-right text-xs font-semibold uppercase text-slate-500">
                  Dispatched
                </th>
                <th className="px-3 py-2 text-right text-xs font-semibold uppercase text-slate-500">
                  Consumed
                </th>
                <th className="px-3 py-2 text-right text-xs font-semibold uppercase text-slate-500">
                  Remaining to Dispatch
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {jobWork.bomSnapshot.inputs.map((inp) => {
                const dispatched = progress.dispatchedByItem[inp.itemId] ?? 0;
                const consumed = progress.consumedByItem[inp.itemId] ?? 0;
                const remaining = progress.remainingDispatchByItem[inp.itemId] ?? 0;
                return (
                  <tr key={inp.itemId}>
                    <td className="px-3 py-2 font-medium text-slate-900">
                      {inp.itemCode} — {inp.itemName}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums text-slate-600">
                      {inp.quantityPerUnit} {inp.unit}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums font-medium">
                      {inp.requiredQuantity} {inp.unit}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums text-indigo-700">
                      {dispatched} {inp.unit}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums text-blue-700">
                      {consumed} {inp.unit}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums font-semibold text-slate-800">
                      {remaining} {inp.unit}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Dispatch, Return & Reversal History */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-3 text-sm font-semibold text-slate-900">
            Dispatch History ({dispatches.length})
          </h2>
          {dispatches.length === 0 ? (
            <p className="text-sm text-slate-500">No materials dispatched yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100 text-sm">
              {dispatches.map((d) => (
                <li key={d.id} className="flex items-center justify-between py-2">
                  <div>
                    <Link
                      to={`/dispatch/${d.id}`}
                      className="font-mono font-medium text-blue-600 hover:underline"
                    >
                      {d.dispatchNumber}
                    </Link>
                    <p className="text-xs text-slate-500">
                      Challan: {d.challanNumber} • {formatDate(d.dispatchDate)}
                    </p>
                  </div>
                  {d.isReversed && <StatusBadge status="Reversed" />}
                  {d.reversesDispatchId && <StatusBadge status="Reversal" />}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-3 text-sm font-semibold text-slate-900">
            Return History ({returns.length})
          </h2>
          {returns.length === 0 ? (
            <p className="text-sm text-slate-500">No returns recorded yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100 text-sm">
              {returns.map((r) => (
                <li key={r.id} className="flex items-center justify-between py-2">
                  <div>
                    <Link
                      to={`/returns/${r.id}`}
                      className="font-mono font-medium text-blue-600 hover:underline"
                    >
                      {r.returnNumber}
                    </Link>
                    <p className="text-xs text-slate-500">
                      {formatDate(r.returnDate)} • Acc: {r.acceptedQuantity}, Rej:{' '}
                      {r.rejectedQuantity}, Lost: {r.lostQuantity}
                    </p>
                  </div>
                  {r.isReversed && <StatusBadge status="Reversed" />}
                  {r.reversesReturnId && <StatusBadge status="Reversal" />}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {reversals.length > 0 && (
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-3 text-sm font-semibold text-slate-900">Reversal Audit Log</h2>
          <ul className="divide-y divide-slate-100 text-sm">
            {reversals.map((rev) => (
              <li key={rev.id} className="py-2">
                <span className="font-medium text-purple-700">{rev.entityType} Reversal</span> —{' '}
                {rev.reason} <span className="text-xs text-slate-500">({formatDate(rev.createdAt)})</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <ConfirmationDialog
        open={confirmCancel}
        onClose={() => setConfirmCancel(false)}
        onConfirm={() => cancelMutation.mutate()}
        title="Cancel Job Work"
        variant="danger"
        confirmLabel="Cancel Job Work"
        isSubmitting={cancelMutation.isPending}
        message={`Cancel job work "${jobWork.jobWorkNumber}"?`}
      />
    </div>
  );
}
