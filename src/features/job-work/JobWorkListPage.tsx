import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Eye, Edit, XCircle, Download } from 'lucide-react';
import { jobWorkApi, type JobWorkWithDetails } from '@/api/jobWorkApi';
import { subcontractorApi } from '@/api/subcontractorApi';
import { DEFAULT_PAGE_SIZE, JOB_WORK_STATUSES } from '@/constants';
import { PageHeader } from '@/components/common/PageHeader';
import { SearchBar } from '@/components/common/SearchBar';
import { FilterBar } from '@/components/common/FilterBar';
import { DataTable, type Column } from '@/components/tables/DataTable';
import { Pagination } from '@/components/common/Pagination';
import { StatusBadge } from '@/components/common/StatusBadge';
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { ConfirmationDialog } from '@/components/dialogs/ConfirmationDialog';
import { useToast } from '@/hooks/useToast';
import { formatDate, todayISO } from '@/utils/formatters';
import { exportToCsv } from '@/utils/export';

export function JobWorkListPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [subcontractorFilter, setSubcontractorFilter] = useState('All');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);
  const [cancelTarget, setCancelTarget] = useState<JobWorkWithDetails | null>(null);

  const subsQuery = useQuery({
    queryKey: ['subcontractors-filter'],
    queryFn: () => subcontractorApi.getAll(),
  });

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: [
      'jobWorks',
      { search, statusFilter, subcontractorFilter, dateFrom, dateTo, page },
    ],
    queryFn: () =>
      jobWorkApi.getAll(
        {
          search,
          status: statusFilter,
          subcontractorId: subcontractorFilter,
          dateFrom: dateFrom || undefined,
          dateTo: dateTo || undefined,
        },
        { page, pageSize: DEFAULT_PAGE_SIZE }
      ),
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) => jobWorkApi.cancel(id),
    onSuccess: (cancelled) => {
      void queryClient.invalidateQueries({ queryKey: ['jobWorks'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success('Job Work cancelled', `${cancelled.jobWorkNumber} has been cancelled.`);
      setCancelTarget(null);
    },
    onError: (err) => {
      toast.error('Cannot cancel job work', err instanceof Error ? err.message : undefined);
      setCancelTarget(null);
    },
  });

  const columns: Column<JobWorkWithDetails>[] = [
    {
      key: 'number',
      header: 'Job Work #',
      render: (row) => (
        <Link
          to={`/job-work/${row.id}`}
          className="font-mono font-medium text-blue-600 hover:underline"
        >
          {row.jobWorkNumber}
        </Link>
      ),
    },
    {
      key: 'output',
      header: 'Output Product',
      render: (row) => (
        <div>
          <span className="font-medium text-slate-900">{row.bomSnapshot.outputItemName}</span>
          <div className="text-xs text-slate-500">
            {row.bomSnapshot.outputItemCode} • {row.requiredProcess}
          </div>
        </div>
      ),
    },
    {
      key: 'subcontractor',
      header: 'Subcontractor',
      render: (row) => row.subcontractor?.name ?? '—',
    },
    {
      key: 'qty',
      header: 'Qty (Acc / Plan)',
      align: 'right',
      render: (row) => {
        const pct =
          row.outputQuantity > 0
            ? Math.min(100, Math.round((row.progress.acceptedOutput / row.outputQuantity) * 100))
            : 0;
        return (
          <div className="inline-flex flex-col items-end gap-1">
            <span className="tabular-nums">
              <strong>{row.progress.acceptedOutput}</strong> / {row.outputQuantity}{' '}
              {row.bomSnapshot.outputUnit}
            </span>
            <div className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full rounded-full bg-emerald-500" style={{ width: `${pct}%` }} />
            </div>
          </div>
        );
      },
    },
    {
      key: 'dates',
      header: 'Job / Due Date',
      render: (row) => {
        const isOverdue =
          ['Draft', 'Ready for Dispatch', 'Dispatched', 'Partially Returned'].includes(row.status) &&
          row.expectedReturnDate < todayISO();
        return (
          <div className="text-xs">
            <div>{formatDate(row.jobDate)}</div>
            <div className={isOverdue ? 'font-semibold text-red-600' : 'text-slate-500'}>
              Due: {formatDate(row.expectedReturnDate)}
              {isOverdue && ' (Overdue)'}
            </div>
          </div>
        );
      },
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (row) => {
        const canEditOrCancel =
          !row.progress.hasActiveDispatches &&
          ['Draft', 'Ready for Dispatch'].includes(row.status);
        return (
          <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => navigate(`/job-work/${row.id}`)}
              title="View details"
              className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
            >
              <Eye className="h-4 w-4" />
            </button>
            {canEditOrCancel && (
              <>
                <button
                  type="button"
                  onClick={() => navigate(`/job-work/${row.id}/edit`)}
                  title="Edit job work"
                  className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-700"
                >
                  <Edit className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setCancelTarget(row)}
                  title="Cancel job work"
                  className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-red-700"
                >
                  <XCircle className="h-4 w-4" />
                </button>
              </>
            )}
          </div>
        );
      },
    },
  ];

  const hasFilters = Boolean(
    search || statusFilter !== 'All' || subcontractorFilter !== 'All' || dateFrom || dateTo
  );

  const handleExportCsv = () => {
    if (!data || data.items.length === 0) return;
    exportToCsv(
      `job-works-${todayISO()}.csv`,
      [
        'Job Work #',
        'Output Item',
        'Process',
        'Subcontractor',
        'Planned Qty',
        'Accepted Qty',
        'Job Date',
        'Due Date',
        'Status',
      ],
      data.items.map((j) => [
        j.jobWorkNumber,
        `${j.bomSnapshot.outputItemCode} - ${j.bomSnapshot.outputItemName}`,
        j.requiredProcess,
        j.subcontractor?.name ?? '',
        j.outputQuantity,
        j.progress.acceptedOutput,
        j.jobDate,
        j.expectedReturnDate,
        j.status,
      ])
    );
    toast.success('Job Works exported', `${data.items.length} job work rows downloaded.`);
  };

  return (
    <div>
      <PageHeader
        title="Job Work"
        description="Plan, assign, and track outsourced manufacturing job work orders."
        breadcrumbs={[{ label: 'Job Work' }]}
        actions={
          <>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={!data || data.items.length === 0}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              Export CSV
            </button>
            <Link
              to="/job-work/new"
              className="inline-flex items-center gap-2 rounded-md bg-blue-600 px-3.5 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" />
              Create Job Work
            </Link>
          </>
        }
      />

      <FilterBar
        hasActiveFilters={hasFilters}
        onReset={() => {
          setSearch('');
          setStatusFilter('All');
          setSubcontractorFilter('All');
          setDateFrom('');
          setDateTo('');
          setPage(1);
        }}
      >
        <SearchBar
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Search job #, item, or vendor..."
          className="w-full sm:w-56"
        />
        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
        >
          <option value="All">All Statuses</option>
          {JOB_WORK_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by subcontractor"
          value={subcontractorFilter}
          onChange={(e) => {
            setSubcontractorFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
        >
          <option value="All">All Subcontractors</option>
          {(subsQuery.data ?? []).map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <input
          type="date"
          aria-label="From date"
          value={dateFrom}
          onChange={(e) => {
            setDateFrom(e.target.value);
            setPage(1);
          }}
          className="rounded-md border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-700"
        />
        <input
          type="date"
          aria-label="To date"
          value={dateTo}
          onChange={(e) => {
            setDateTo(e.target.value);
            setPage(1);
          }}
          className="rounded-md border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-700"
        />
      </FilterBar>

      {isLoading ? (
        <LoadingSkeleton rows={6} />
      ) : isError ? (
        <ErrorState
          title="Unable to load job works"
          message={error instanceof Error ? error.message : 'Unable to load job works. Please retry.'}
          onRetry={() => void refetch()}
        />
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          title="No job works found."
          description="Create a job work to schedule production with a subcontractor."
          action={
            <Link
              to="/job-work/new"
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" /> Create Job Work
            </Link>
          }
        />
      ) : (
        <>
          <DataTable
            columns={columns}
            data={data.items}
            keyExtractor={(r) => r.id}
            onRowClick={(r) => navigate(`/job-work/${r.id}`)}
          />
          <Pagination
            page={data.page}
            totalPages={data.totalPages}
            totalItems={data.total}
            pageSize={data.pageSize}
            onPageChange={setPage}
          />
        </>
      )}

      <ConfirmationDialog
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={() => cancelTarget && cancelMutation.mutate(cancelTarget.id)}
        title="Cancel Job Work"
        variant="danger"
        confirmLabel="Cancel Job Work"
        isSubmitting={cancelMutation.isPending}
        message={`Cancel job work "${cancelTarget?.jobWorkNumber}"? Only job works with zero dispatched materials can be cancelled.`}
      />
    </div>
  );
}
