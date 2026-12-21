import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Eye, Edit, Power, Download } from 'lucide-react';
import { subcontractorApi } from '@/api/subcontractorApi';
import { MANUFACTURING_PROCESSES, SUBCONTRACTOR_STATUSES } from '@/constants';
import type { Subcontractor } from '@/types';
import { PageHeader } from '@/components/common/PageHeader';
import { SearchBar } from '@/components/common/SearchBar';
import { FilterBar } from '@/components/common/FilterBar';
import { DataTable, type Column } from '@/components/tables/DataTable';
import { StatusBadge } from '@/components/common/StatusBadge';
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { ConfirmationDialog } from '@/components/dialogs/ConfirmationDialog';
import { useToast } from '@/hooks/useToast';
import { exportToCsv } from '@/utils/export';
import { todayISO } from '@/utils/formatters';

export function SubcontractorListPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [processFilter, setProcessFilter] = useState('All');
  const [confirmTarget, setConfirmTarget] = useState<Subcontractor | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['subcontractors', { search, statusFilter, processFilter }],
    queryFn: () =>
      subcontractorApi.getAll({ search, status: statusFilter, process: processFilter }),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'Active' | 'Inactive' }) =>
      subcontractorApi.setStatus(id, status),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['subcontractors'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success(
        `Subcontractor ${updated.status === 'Active' ? 'activated' : 'deactivated'}`,
        `${updated.name} is now ${updated.status}.`
      );
      setConfirmTarget(null);
    },
    onError: (err) => {
      toast.error('Failed to update status', err instanceof Error ? err.message : undefined);
    },
  });

  const columns: Column<Subcontractor>[] = [
    {
      key: 'name',
      header: 'Subcontractor Name',
      render: (row) => (
        <Link
          to={`/subcontractors/${row.id}`}
          className="font-medium text-blue-600 hover:underline"
        >
          {row.name}
        </Link>
      ),
    },
    {
      key: 'contact',
      header: 'Contact Person',
      render: (row) => (
        <div>
          <div className="font-medium text-slate-800">{row.contactPerson}</div>
          <div className="text-xs text-slate-500">{row.phone}</div>
        </div>
      ),
    },
    {
      key: 'processes',
      header: 'Processes Offered',
      render: (row) => (
        <div className="flex flex-wrap gap-1">
          {row.processes.map((p) => (
            <span
              key={p}
              className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-700"
            >
              {p}
            </span>
          ))}
        </div>
      ),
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
      render: (row) => (
        <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => navigate(`/subcontractors/${row.id}`)}
            title="View details"
            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
          >
            <Eye className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => navigate(`/subcontractors/${row.id}/edit`)}
            title="Edit subcontractor"
            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-700"
          >
            <Edit className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setConfirmTarget(row)}
            title={row.status === 'Active' ? 'Deactivate' : 'Activate'}
            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-amber-700"
          >
            <Power className="h-4 w-4" />
          </button>
        </div>
      ),
    },
  ];

  const handleExportCsv = () => {
    if (!data || data.length === 0) return;
    exportToCsv(
      `subcontractors-${todayISO()}.csv`,
      ['Name', 'Contact Person', 'Phone', 'Email', 'GST Number', 'Processes', 'Status'],
      data.map((s) => [
        s.name,
        s.contactPerson,
        s.phone,
        s.email,
        s.gstNumber ?? '',
        s.processes.join('; '),
        s.status,
      ])
    );
    toast.success('Subcontractors exported', `${data.length} vendor records downloaded.`);
  };

  return (
    <div>
      <PageHeader
        title="Subcontractors"
        description="Manage external manufacturing vendors, capabilities, and material holdings."
        breadcrumbs={[{ label: 'Subcontractors' }]}
        actions={
          <>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={!data || data.length === 0}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              Export CSV
            </button>
            <Link
              to="/subcontractors/new"
              className="inline-flex items-center gap-2 rounded-md bg-blue-600 px-3.5 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" />
              Add Subcontractor
            </Link>
          </>
        }
      />

      <FilterBar
        hasActiveFilters={Boolean(search || statusFilter !== 'All' || processFilter !== 'All')}
        onReset={() => {
          setSearch('');
          setStatusFilter('All');
          setProcessFilter('All');
        }}
      >
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder="Search name, contact, or email..."
          className="w-full sm:w-64"
        />
        <select
          aria-label="Filter by process"
          value={processFilter}
          onChange={(e) => setProcessFilter(e.target.value)}
          className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
        >
          <option value="All">All Processes</option>
          {MANUFACTURING_PROCESSES.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
        >
          <option value="All">All Statuses</option>
          {SUBCONTRACTOR_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </FilterBar>

      {isLoading ? (
        <LoadingSkeleton rows={5} />
      ) : isError ? (
        <ErrorState
          title="Unable to load subcontractors"
          message={error instanceof Error ? error.message : 'Please retry.'}
          onRetry={() => void refetch()}
        />
      ) : !data || data.length === 0 ? (
        <EmptyState
          title="No subcontractors found."
          description="Add a subcontractor and assign their manufacturing processes."
          action={
            <Link
              to="/subcontractors/new"
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" /> Add Subcontractor
            </Link>
          }
        />
      ) : (
        <DataTable
          columns={columns}
          data={data}
          keyExtractor={(r) => r.id}
          onRowClick={(r) => navigate(`/subcontractors/${r.id}`)}
        />
      )}

      <ConfirmationDialog
        open={Boolean(confirmTarget)}
        onClose={() => setConfirmTarget(null)}
        onConfirm={() => {
          if (!confirmTarget) return;
          statusMutation.mutate({
            id: confirmTarget.id,
            status: confirmTarget.status === 'Active' ? 'Inactive' : 'Active',
          });
        }}
        title={
          confirmTarget?.status === 'Active' ? 'Deactivate Subcontractor' : 'Activate Subcontractor'
        }
        variant={confirmTarget?.status === 'Active' ? 'danger' : 'primary'}
        confirmLabel={confirmTarget?.status === 'Active' ? 'Deactivate' : 'Activate'}
        isSubmitting={statusMutation.isPending}
        message={
          confirmTarget?.status === 'Active'
            ? `Deactivate "${confirmTarget.name}"? Inactive subcontractors cannot receive new job works, but existing holdings and job works remain intact.`
            : `Activate "${confirmTarget?.name}" so they can receive new job works?`
        }
      />
    </div>
  );
}
