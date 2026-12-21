import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import {
  Package,
  CheckCircle2,
  Factory,
  ClipboardList,
  PackageCheck,
  Warehouse,
  Truck,
  Plus,
  GitFork,
  ArrowRight,
} from 'lucide-react';
import { dashboardApi } from '@/api/dashboardApi';
import { PageHeader } from '@/components/common/PageHeader';
import { SummaryCard } from '@/components/common/SummaryCard';
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton';
import { ErrorState } from '@/components/common/ErrorState';
import { StatusBadge } from '@/components/common/StatusBadge';
import { formatDate } from '@/utils/formatters';

export function DashboardPage() {
  const navigate = useNavigate();
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => dashboardApi.getSummary(),
  });

  if (isLoading) {
    return (
      <div>
        <PageHeader
          title="Manufacturing Dashboard"
          description="Real-time overview of factory stock, job works, and subcontractor holdings."
        />
        <LoadingSkeleton variant="cards" rows={8} />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div>
        <PageHeader title="Manufacturing Dashboard" />
        <ErrorState
          title="Unable to load dashboard"
          message={error instanceof Error ? error.message : 'An unexpected error occurred.'}
          onRetry={() => void refetch()}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Manufacturing Dashboard"
        description="Real-time overview of factory stock, job works, and subcontractor holdings."
      />

      {/* Quick Actions */}
      <section aria-label="Quick Actions" className="rounded-lg border border-slate-200 bg-white p-4">
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
          Quick Actions
        </h2>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/items/new"
            className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
          >
            <Plus className="h-3.5 w-3.5" /> Create Item
          </Link>
          <Link
            to="/boms/new"
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <GitFork className="h-3.5 w-3.5" /> Create BOM
          </Link>
          <Link
            to="/subcontractors/new"
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Factory className="h-3.5 w-3.5" /> Add Subcontractor
          </Link>
          <Link
            to="/job-work/new"
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <ClipboardList className="h-3.5 w-3.5" /> Create Job Work
          </Link>
          <Link
            to="/dispatch/new"
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Truck className="h-3.5 w-3.5" /> Dispatch Material
          </Link>
          <Link
            to="/returns/new"
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <PackageCheck className="h-3.5 w-3.5" /> Receive Material
          </Link>
          <Link
            to="/stock"
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Warehouse className="h-3.5 w-3.5" /> View Stock
          </Link>
        </div>
      </section>

      {/* 8 Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryCard
          title="Total Items"
          value={data.totalItems}
          subtitle="Registered in Item Master"
          icon={<Package className="h-5 w-5" />}
          accentColor="blue"
          onClick={() => navigate('/items')}
        />
        <SummaryCard
          title="Active Items"
          value={data.activeItems}
          subtitle="Available for BOMs & Job Work"
          icon={<CheckCircle2 className="h-5 w-5" />}
          accentColor="emerald"
          onClick={() => navigate('/items')}
        />
        <SummaryCard
          title="Total Subcontractors"
          value={data.totalSubcontractors}
          subtitle={`${data.activeSubcontractors} active vendors`}
          icon={<Factory className="h-5 w-5" />}
          accentColor="indigo"
          onClick={() => navigate('/subcontractors')}
        />
        <SummaryCard
          title="Active Job Works"
          value={data.activeJobWorks}
          subtitle="Draft, Ready, Dispatched, Partial"
          icon={<ClipboardList className="h-5 w-5" />}
          accentColor="blue"
          onClick={() => navigate('/job-work')}
        />
        <SummaryCard
          title="Pending Returns"
          value={data.pendingReturnsCount}
          subtitle="Job works awaiting output"
          icon={<PackageCheck className="h-5 w-5" />}
          accentColor="amber"
          onClick={() => navigate('/returns/new')}
        />
        <SummaryCard
          title="Factory Stock Overview"
          value={data.totalFactoryStockUnits}
          subtitle="Total usable units in factory"
          icon={<Warehouse className="h-5 w-5" />}
          accentColor="emerald"
          onClick={() => navigate('/stock')}
        />
        <SummaryCard
          title="Materials with Subcontractors"
          value={data.totalSubcontractorStockUnits}
          subtitle="Units currently held externally"
          icon={<Truck className="h-5 w-5" />}
          accentColor="indigo"
          onClick={() => navigate('/stock')}
        />
        <SummaryCard
          title="Completed Job Works"
          value={data.completedJobWorks}
          subtitle="Completed & variance-closed"
          icon={<CheckCircle2 className="h-5 w-5" />}
          accentColor="slate"
          onClick={() => navigate('/job-work')}
        />
      </div>

      {/* Distribution & Stock by Category */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-900">Job Work Status Distribution</h2>
          <div className="mt-4 space-y-2.5">
            {data.statusDistribution.map((row) => (
              <div key={row.status} className="flex items-center justify-between text-sm">
                <StatusBadge status={row.status} />
                <span className="font-semibold tabular-nums text-slate-800">{row.count}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-900">Stock by Item Category</h2>
          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead>
                <tr className="text-left text-xs uppercase text-slate-500">
                  <th className="py-2">Category</th>
                  <th className="py-2 text-right">Factory Stock</th>
                  <th className="py-2 text-right">With Subcontractors</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.stockByCategory.map((cat) => (
                  <tr key={cat.category}>
                    <td className="py-2.5 font-medium text-slate-800">{cat.category}</td>
                    <td className="py-2.5 text-right tabular-nums text-emerald-700">
                      {cat.factoryStock}
                    </td>
                    <td className="py-2.5 text-right tabular-nums text-indigo-700">
                      {cat.subcontractorStock}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Pending Returns & Subcontractor Holdings */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Pending Material Returns</h2>
            <Link
              to="/returns/new"
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline"
            >
              Receive <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          {data.pendingReturnJobWorks.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">No pending material returns.</p>
          ) : (
            <div className="mt-3 divide-y divide-slate-100">
              {data.pendingReturnJobWorks.map((item) => (
                <div key={item.jobWork.id} className="flex items-center justify-between py-2.5 text-sm">
                  <div>
                    <Link
                      to={`/job-work/${item.jobWork.id}`}
                      className="font-medium text-blue-600 hover:underline"
                    >
                      {item.jobWork.jobWorkNumber}
                    </Link>
                    <p className="text-xs text-slate-500">
                      {item.jobWork.bomSnapshot.outputItemName}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold tabular-nums text-amber-700">
                      {item.pendingQty} {item.jobWork.bomSnapshot.outputUnit} pending
                    </p>
                    <p className="text-xs text-slate-500">
                      {item.acceptedQty} accepted / {item.plannedQty} planned
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Subcontractor Material Holdings</h2>
            <Link
              to="/stock"
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline"
            >
              View Register <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          {data.subcontractorHoldingsSummary.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">
              No materials currently held by subcontractors.
            </p>
          ) : (
            <div className="mt-3 divide-y divide-slate-100">
              {data.subcontractorHoldingsSummary.map((sub) => (
                <div key={sub.subcontractorId} className="flex items-center justify-between py-2.5 text-sm">
                  <div>
                    <Link
                      to={`/subcontractors/${sub.subcontractorId}`}
                      className="font-medium text-blue-600 hover:underline"
                    >
                      {sub.subcontractorName}
                    </Link>
                    <p className="text-xs text-slate-500">{sub.itemCount} distinct items held</p>
                  </div>
                  <span className="font-semibold tabular-nums text-indigo-700">
                    {sub.totalQuantity} units
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Job Works & Recent Stock Movements */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Recent Job Works</h2>
            <Link
              to="/job-work"
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline"
            >
              All Job Works <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="mt-3 divide-y divide-slate-100">
            {data.recentJobWorks.map((jw) => (
              <div key={jw.id} className="flex items-center justify-between py-2.5 text-sm">
                <div>
                  <Link
                    to={`/job-work/${jw.id}`}
                    className="font-medium text-blue-600 hover:underline"
                  >
                    {jw.jobWorkNumber}
                  </Link>
                  <p className="text-xs text-slate-500">
                    {jw.bomSnapshot.outputItemName} ({jw.outputQuantity} {jw.bomSnapshot.outputUnit})
                  </p>
                </div>
                <StatusBadge status={jw.status} />
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Recent Stock Movements</h2>
            <Link
              to="/stock"
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline"
            >
              Full Ledger <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="mt-3 divide-y divide-slate-100">
            {data.recentMovements.map((m) => (
              <div key={m.id} className="flex items-center justify-between py-2.5 text-sm">
                <div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={m.movementType} />
                    <span className="font-mono text-xs text-slate-700">{m.referenceNumber}</span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">{formatDate(m.date)}</p>
                </div>
                <div className="text-right text-xs font-medium tabular-nums">
                  {m.factoryIn > 0 && <span className="text-emerald-700">Fac +{m.factoryIn}</span>}
                  {m.factoryOut > 0 && <span className="text-red-700">Fac -{m.factoryOut}</span>}
                  {m.subcontractorOut > 0 && m.factoryIn === 0 && (
                    <span className="text-blue-700">Consumed {m.subcontractorOut}</span>
                  )}
                  {m.rejectedQty > 0 && <span className="text-red-700">Rej {m.rejectedQty}</span>}
                  {m.lossQty > 0 && <span className="text-orange-700">Loss {m.lossQty}</span>}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
