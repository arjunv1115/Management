import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Eye, Edit, Archive, Search, Download } from 'lucide-react';
import { bomApi, type BOMWithDetails } from '@/api/bomApi';
import { BOM_STATUSES, MANUFACTURING_PROCESSES } from '@/constants';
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

export function BOMListPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [processFilter, setProcessFilter] = useState('All');
  const [archiveTarget, setArchiveTarget] = useState<BOMWithDetails | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['boms', { search, statusFilter, processFilter }],
    queryFn: () =>
      bomApi.getAll({ search, status: statusFilter, process: processFilter }),
  });

  const archiveMutation = useMutation({
    mutationFn: (id: string) => bomApi.archive(id),
    onSuccess: (archived) => {
      void queryClient.invalidateQueries({ queryKey: ['boms'] });
      toast.success('BOM archived', `${archived.code} v${archived.versionNumber} is now Archived.`);
      setArchiveTarget(null);
    },
    onError: (err) => {
      toast.error('Failed to archive BOM', err instanceof Error ? err.message : undefined);
    },
  });

  const columns: Column<BOMWithDetails>[] = [
    {
      key: 'code',
      header: 'BOM Code',
      render: (row) => (
        <Link to={`/boms/${row.id}`} className="font-mono font-medium text-blue-600 hover:underline">
          {row.code}
        </Link>
      ),
    },
    {
      key: 'output',
      header: 'Output Item',
      render: (row) => (
        <div>
          <span className="font-medium text-slate-900">{row.outputItem?.name ?? row.outputItemId}</span>
          <span className="ml-1.5 font-mono text-xs text-slate-500">
            ({row.outputItem?.code})
          </span>
        </div>
      ),
    },
    {
      key: 'process',
      header: 'Required Process',
      render: (row) => row.requiredProcess,
    },
    {
      key: 'inputs',
      header: 'Inputs',
      align: 'center',
      render: (row) => `${row.inputs.length} items`,
    },
    {
      key: 'version',
      header: 'Version',
      align: 'center',
      render: (row) => <span className="font-mono text-xs">v{row.versionNumber}</span>,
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
            onClick={() => navigate(`/boms/${row.id}`)}
            title="View BOM details"
            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
          >
            <Eye className="h-4 w-4" />
          </button>
          {row.status === 'Active' && (
            <>
              <button
                type="button"
                onClick={() => navigate(`/boms/${row.id}/edit`)}
                title="Create new BOM version"
                className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-700"
              >
                <Edit className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setArchiveTarget(row)}
                title="Archive BOM"
                className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-amber-700"
              >
                <Archive className="h-4 w-4" />
              </button>
            </>
          )}
        </div>
      ),
    },
  ];

  const handleExportCsv = () => {
    if (!data || data.length === 0) return;
    exportToCsv(
      `boms-${todayISO()}.csv`,
      ['BOM Code', 'Version', 'Output Item Code', 'Output Item Name', 'Process', 'Inputs Count', 'Status'],
      data.map((b) => [
        b.code,
        `v${b.versionNumber}`,
        b.outputItem?.code ?? '',
        b.outputItem?.name ?? b.outputItemId,
        b.requiredProcess,
        b.inputs.length,
        b.status,
      ])
    );
    toast.success('BOMs exported', `${data.length} BOM records downloaded.`);
  };

  return (
    <div>
      <PageHeader
        title="Bill of Materials (BOM)"
        description="Define multi-stage input recipes, required processes, and versioned BOMs."
        breadcrumbs={[{ label: 'Bill of Materials' }]}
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
              to="/boms/where-used"
              className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <Search className="h-4 w-4" />
              Where Used
            </Link>
            <Link
              to="/boms/new"
              className="inline-flex items-center gap-2 rounded-md bg-blue-600 px-3.5 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" />
              Create BOM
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
          placeholder="Search BOM code or output item..."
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
          aria-label="Filter by BOM status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
        >
          <option value="All">All Statuses</option>
          {BOM_STATUSES.map((s) => (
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
          title="Unable to load BOMs"
          message={error instanceof Error ? error.message : 'Please retry.'}
          onRetry={() => void refetch()}
        />
      ) : !data || data.length === 0 ? (
        <EmptyState
          title="No Bills of Materials found."
          description="Create a BOM to link input components to an output assembly."
          action={
            <Link
              to="/boms/new"
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" /> Create BOM
            </Link>
          }
        />
      ) : (
        <DataTable
          columns={columns}
          data={data}
          keyExtractor={(r) => r.id}
          onRowClick={(r) => navigate(`/boms/${r.id}`)}
        />
      )}

      <ConfirmationDialog
        open={Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
        onConfirm={() => archiveTarget && archiveMutation.mutate(archiveTarget.id)}
        title="Archive BOM"
        variant="danger"
        confirmLabel="Archive"
        isSubmitting={archiveMutation.isPending}
        message={`Archive "${archiveTarget?.code} v${archiveTarget?.versionNumber}"? Existing job works retain their snapshot, and archived BOMs remain available for historical reference.`}
      />
    </div>
  );
}
