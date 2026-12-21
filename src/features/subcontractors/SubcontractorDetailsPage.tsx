import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { Edit, Printer } from 'lucide-react';
import { subcontractorApi } from '@/api/subcontractorApi';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton';
import { ErrorState } from '@/components/common/ErrorState';
import { formatDate, todayISO } from '@/utils/formatters';
import { printCurrentView } from '@/utils/export';

export function SubcontractorDetailsPage() {
  const { id } = useParams<{ id: string }>();

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['subcontractor', id],
    queryFn: () => subcontractorApi.getById(id!),
    enabled: Boolean(id),
  });

  if (isLoading) return <LoadingSkeleton variant="detail" />;
  if (isError || !data) {
    return (
      <ErrorState
        title="Unable to load subcontractor"
        message={error instanceof Error ? error.message : 'Not found.'}
        onRetry={() => void refetch()}
      />
    );
  }

  const { subcontractor: sub, jobWorks, activeJobWorks, holdings, dispatches, returns } = data;

  const validReturns = returns.filter((r) => !r.isReversed && !r.reversesReturnId);
  const totalAccepted = validReturns.reduce((sum, r) => sum + r.acceptedQuantity, 0);
  const totalRejected = validReturns.reduce((sum, r) => sum + r.rejectedQuantity, 0);
  const totalLost = validReturns.reduce((sum, r) => sum + r.lostQuantity, 0);
  const totalReturned = totalAccepted + totalRejected + totalLost;
  const acceptanceRate =
    totalReturned > 0 ? Math.round((totalAccepted / totalReturned) * 1000) / 10 : 100;
  const today = todayISO();
  const overdueCount = activeJobWorks.filter((j) => j.expectedReturnDate < today).length;
  const completedCount = jobWorks.filter((j) =>
    ['Completed', 'Completed with Variance'].includes(j.status)
  ).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title={sub.name}
        description={`${sub.contactPerson} • ${sub.phone} • ${sub.email}`}
        breadcrumbs={[{ label: 'Subcontractors', to: '/subcontractors' }, { label: sub.name }]}
        actions={
          <>
            <button
              type="button"
              onClick={printCurrentView}
              className="no-print inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <Printer className="h-4 w-4" /> Print Statement
            </button>
            <Link
              to={`/subcontractors/${sub.id}/edit`}
              className="no-print inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              <Edit className="h-4 w-4" /> Edit Subcontractor
            </Link>
          </>
        }
      />

      {/* Vendor Performance Scorecard */}
      <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-5">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
            Total Job Works
          </p>
          <p className="mt-0.5 text-lg font-bold tabular-nums text-slate-900">{jobWorks.length}</p>
        </div>
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
            Completed
          </p>
          <p className="mt-0.5 text-lg font-bold tabular-nums text-emerald-700">{completedCount}</p>
        </div>
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
            Overdue Active
          </p>
          <p
            className={`mt-0.5 text-lg font-bold tabular-nums ${
              overdueCount > 0 ? 'text-red-600' : 'text-slate-800'
            }`}
          >
            {overdueCount}
          </p>
        </div>
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
            Acceptance Yield
          </p>
          <p className="mt-0.5 text-lg font-bold tabular-nums text-blue-700">{acceptanceRate}%</p>
        </div>
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
            Rejected / Lost
          </p>
          <p className="mt-0.5 text-lg font-bold tabular-nums text-amber-700">
            {totalRejected} / {totalLost}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
          <h2 className="text-sm font-semibold text-slate-900">Vendor Profile</h2>
          <dl className="mt-4 grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-slate-500">Status</dt>
              <dd className="mt-0.5">
                <StatusBadge status={sub.status} />
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">GST Number</dt>
              <dd className="mt-0.5 font-mono text-slate-800">{sub.gstNumber || '—'}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs text-slate-500">Address</dt>
              <dd className="mt-0.5 text-slate-700">{sub.address}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs text-slate-500">Processes Offered</dt>
              <dd className="mt-1.5 flex flex-wrap gap-1.5">
                {sub.processes.map((p) => (
                  <span
                    key={p}
                    className="rounded-md bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-800"
                  >
                    {p}
                  </span>
                ))}
              </dd>
            </div>
          </dl>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-900">
            Materials Currently Held ({holdings.length})
          </h2>
          {holdings.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">No materials currently held.</p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100 text-sm">
              {holdings.map((h) => (
                <li key={h.itemId} className="flex items-center justify-between py-2">
                  <Link to={`/stock/${h.itemId}`} className="text-blue-600 hover:underline">
                    {h.itemCode} - {h.itemName}
                  </Link>
                  <span className="font-semibold tabular-nums text-indigo-700">
                    {h.quantity} {h.unit}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Active & Associated Job Works */}
      <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-3 text-sm font-semibold text-slate-900">
          Job Works ({jobWorks.length} total, {activeJobWorks.length} active)
        </h2>
        {jobWorks.length === 0 ? (
          <p className="text-sm text-slate-500">No job works assigned to this subcontractor.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-3 py-2 text-left text-xs font-semibold uppercase text-slate-500">
                    Job Work #
                  </th>
                  <th className="px-3 py-2 text-left text-xs font-semibold uppercase text-slate-500">
                    Output Item
                  </th>
                  <th className="px-3 py-2 text-right text-xs font-semibold uppercase text-slate-500">
                    Quantity
                  </th>
                  <th className="px-3 py-2 text-left text-xs font-semibold uppercase text-slate-500">
                    Job Date
                  </th>
                  <th className="px-3 py-2 text-left text-xs font-semibold uppercase text-slate-500">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {jobWorks.map((jw) => (
                  <tr key={jw.id}>
                    <td className="px-3 py-2">
                      <Link
                        to={`/job-work/${jw.id}`}
                        className="font-medium text-blue-600 hover:underline"
                      >
                        {jw.jobWorkNumber}
                      </Link>
                    </td>
                    <td className="px-3 py-2">{jw.bomSnapshot.outputItemName}</td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {jw.outputQuantity} {jw.bomSnapshot.outputUnit}
                    </td>
                    <td className="px-3 py-2 text-slate-600">{formatDate(jw.jobDate)}</td>
                    <td className="px-3 py-2">
                      <StatusBadge status={jw.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Dispatch & Return History */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-3 text-sm font-semibold text-slate-900">
            Dispatch History ({dispatches.length})
          </h2>
          {dispatches.length === 0 ? (
            <p className="text-sm text-slate-500">No dispatches recorded.</p>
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
            <p className="text-sm text-slate-500">No returns recorded.</p>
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
                      {formatDate(r.returnDate)} • Acc: {r.acceptedQuantity}, Rej: {r.rejectedQuantity}, Lost: {r.lostQuantity}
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
    </div>
  );
}
