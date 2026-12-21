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
  RefreshCw,
  Download,
  AlertTriangle,
  Clock,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import { dashboardApi } from '@/api/dashboardApi';
import { PageHeader } from '@/components/common/PageHeader';
import { SummaryCard } from '@/components/common/SummaryCard';
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton';
import { ErrorState } from '@/components/common/ErrorState';
import { StatusBadge } from '@/components/common/StatusBadge';
import { formatDate, formatDateTime, todayISO } from '@/utils/formatters';
import { exportToCsv } from '@/utils/export';
import { useToast } from '@/hooks/useToast';

export function DashboardPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { data, isLoading, isError, error, refetch, isFetching, dataUpdatedAt } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => dashboardApi.getSummary(),
  });

  const handleExportSummary = () => {
    if (!data) return;
    const rows = [
      ['Total Items', data.totalItems],
      ['Active Items', data.activeItems],
      ['Total Subcontractors', data.totalSubcontractors],
      ['Active Subcontractors', data.activeSubcontractors],
      ['Active Job Works', data.activeJobWorks],
      ['Completed Job Works', data.completedJobWorks],
      ['Pending Returns', data.pendingReturnsCount],
      ['Factory Stock Units', data.totalFactoryStockUnits],
      ['Subcontractor Stock Units', data.totalSubcontractorStockUnits],
      ['Quality Acceptance Rate (%)', data.qualityMetrics.acceptanceRate],
      ['Quality Rejection Rate (%)', data.qualityMetrics.rejectionRate],
      ['Quality Loss Rate (%)', data.qualityMetrics.lossRate],
      ['Overdue Job Works', data.overdueJobWorks.length],
      ['Low/Out-of-Stock Active Items', data.lowStockItems.length],
    ];
    exportToCsv(`dashboard-summary-${todayISO()}.csv`, ['Metric', 'Value'], rows);
    toast.success('Dashboard exported', 'Executive summary downloaded as CSV.');
  };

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

  const totalJobWorks = data.statusDistribution.reduce((sum, s) => sum + s.count, 0);
  const maxCategoryStock = Math.max(
    1,
    ...data.stockByCategory.map((c) => c.factoryStock + c.subcontractorStock)
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Manufacturing Dashboard"
        description={`Real-time overview of factory stock, job works, and subcontractor holdings.${
          dataUpdatedAt ? ` Updated ${formatDateTime(new Date(dataUpdatedAt).toISOString())}.` : ''
        }`}
        actions={
          <>
            <button
              type="button"
              onClick={() => void refetch()}
              disabled={isFetching}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              type="button"
              onClick={handleExportSummary}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              Export Summary
            </button>
          </>
        }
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

      {/* Quality & Operational Health Strip */}
      <section
        aria-label="Quality and Operational Health"
        className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-3 lg:grid-cols-5"
      >
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-emerald-50 text-emerald-600">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
              Acceptance Yield
            </p>
            <p className="text-base font-bold tabular-nums text-emerald-700">
              {data.qualityMetrics.acceptanceRate}%
            </p>
          </div>
        </div>
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
            Rejection Rate
          </p>
          <p className="text-base font-bold tabular-nums text-red-700">
            {data.qualityMetrics.rejectionRate}%
          </p>
          <p className="text-[11px] text-slate-400">{data.qualityMetrics.rejected} units rejected</p>
        </div>
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
            Process Loss Rate
          </p>
          <p className="text-base font-bold tabular-nums text-orange-700">
            {data.qualityMetrics.lossRate}%
          </p>
          <p className="text-[11px] text-slate-400">{data.qualityMetrics.lost} units lost</p>
        </div>
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
            Overdue Job Works
          </p>
          <p
            className={`text-base font-bold tabular-nums ${
              data.overdueJobWorks.length > 0 ? 'text-red-600' : 'text-slate-800'
            }`}
          >
            {data.overdueJobWorks.length}
          </p>
          <p className="text-[11px] text-slate-400">Past expected return</p>
        </div>
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
            Low Stock Alerts
          </p>
          <p
            className={`text-base font-bold tabular-nums ${
              data.lowStockItems.length > 0 ? 'text-amber-600' : 'text-slate-800'
            }`}
          >
            {data.lowStockItems.length}
          </p>
          <p className="text-[11px] text-slate-400">Active items ≤ 5 units</p>
        </div>
      </section>

      {/* Operational Alerts (Overdue & Low Stock) */}
      {(data.overdueJobWorks.length > 0 || data.lowStockItems.length > 0) && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {data.overdueJobWorks.length > 0 && (
            <div className="rounded-lg border border-red-200 bg-red-50/40 p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-red-600" />
                  <h2 className="text-sm font-semibold text-red-900">
                    Overdue Job Works ({data.overdueJobWorks.length})
                  </h2>
                </div>
                <Link
                  to="/job-work"
                  className="inline-flex items-center gap-1 text-xs font-medium text-red-700 hover:underline"
                >
                  View All <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
              <div className="mt-3 divide-y divide-red-100">
                {data.overdueJobWorks.slice(0, 5).map((item) => (
                  <div key={item.jobWork.id} className="flex items-center justify-between py-2 text-sm">
                    <div>
                      <Link
                        to={`/job-work/${item.jobWork.id}`}
                        className="font-mono font-medium text-red-700 hover:underline"
                      >
                        {item.jobWork.jobWorkNumber}
                      </Link>
                      <p className="text-xs text-slate-600">
                        {item.jobWork.bomSnapshot.outputItemName} • Due{' '}
                        {formatDate(item.jobWork.expectedReturnDate)}
                      </p>
                    </div>
                    <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-800">
                      {item.daysOverdue}d overdue
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {data.lowStockItems.length > 0 && (
            <div className="rounded-lg border border-amber-200 bg-amber-50/40 p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-amber-600" />
                  <h2 className="text-sm font-semibold text-amber-900">
                    Low / Out-of-Stock Items ({data.lowStockItems.length})
                  </h2>
                </div>
                <Link
                  to="/stock"
                  className="inline-flex items-center gap-1 text-xs font-medium text-amber-800 hover:underline"
                >
                  Stock Register <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
              <div className="mt-3 divide-y divide-amber-100">
                {data.lowStockItems.slice(0, 5).map((item) => (
                  <div key={item.itemId} className="flex items-center justify-between py-2 text-sm">
                    <div>
                      <Link
                        to={`/stock/${item.itemId}`}
                        className="font-mono font-medium text-amber-800 hover:underline"
                      >
                        {item.itemCode}
                      </Link>
                      <span className="ml-2 text-xs text-slate-700">{item.itemName}</span>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums ${
                        item.factoryStock === 0
                          ? 'bg-red-100 text-red-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {item.factoryStock} {item.unit}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Distribution, Stock by Category & Process Workload */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-900">Job Work Status Distribution</h2>
          <div className="mt-4 space-y-3">
            {data.statusDistribution.map((row) => {
              const pct = totalJobWorks > 0 ? Math.round((row.count / totalJobWorks) * 100) : 0;
              return (
                <div key={row.status} className="space-y-1">
                  <div className="flex items-center justify-between text-sm">
                    <StatusBadge status={row.status} />
                    <span className="font-semibold tabular-nums text-slate-800">
                      {row.count}{' '}
                      <span className="text-xs font-normal text-slate-400">({pct}%)</span>
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-blue-500 transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-900">Stock by Item Category</h2>
          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead>
                <tr className="text-left text-xs uppercase text-slate-500">
                  <th className="py-2">Category</th>
                  <th className="py-2 text-right">Factory</th>
                  <th className="py-2 text-right">Subcon</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.stockByCategory.map((cat) => {
                  const facPct = Math.round((cat.factoryStock / maxCategoryStock) * 100);
                  const subPct = Math.round((cat.subcontractorStock / maxCategoryStock) * 100);
                  return (
                    <tr key={cat.category}>
                      <td className="py-2.5">
                        <div className="font-medium text-slate-800">{cat.category}</div>
                        <div className="mt-1 flex h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full bg-emerald-500"
                            style={{ width: `${facPct}%` }}
                            title={`Factory: ${cat.factoryStock}`}
                          />
                          <div
                            className="h-full bg-indigo-500"
                            style={{ width: `${subPct}%` }}
                            title={`Subcontractors: ${cat.subcontractorStock}`}
                          />
                        </div>
                      </td>
                      <td className="py-2.5 text-right tabular-nums text-emerald-700">
                        {cat.factoryStock}
                      </td>
                      <td className="py-2.5 text-right tabular-nums text-indigo-700">
                        {cat.subcontractorStock}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2">
            <Wrench className="h-4 w-4 text-slate-500" />
            <h2 className="text-sm font-semibold text-slate-900">Process Workload</h2>
          </div>
          {data.processWorkload.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">No job work processes recorded yet.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {data.processWorkload.map((proc) => (
                <div
                  key={proc.process}
                  className="flex items-center justify-between rounded-md border border-slate-100 bg-slate-50/70 px-3 py-2 text-sm"
                >
                  <span className="font-medium text-slate-800">{proc.process}</span>
                  <div className="flex items-center gap-2 text-xs tabular-nums">
                    <span className="rounded bg-blue-100 px-2 py-0.5 font-semibold text-blue-800">
                      {proc.activeCount} active
                    </span>
                    <span className="rounded bg-slate-200 px-2 py-0.5 font-medium text-slate-700">
                      {proc.completedCount} done
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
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
