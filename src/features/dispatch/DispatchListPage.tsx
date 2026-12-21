import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Eye, Download } from 'lucide-react';
import { dispatchApi, type DispatchWithDetails } from '@/api/dispatchApi';
import { subcontractorApi } from '@/api/subcontractorApi';
import { PageHeader } from '@/components/common/PageHeader';
import { SearchBar } from '@/components/common/SearchBar';
import { FilterBar } from '@/components/common/FilterBar';
import { DataTable, type Column } from '@/components/tables/DataTable';
import { StatusBadge } from '@/components/common/StatusBadge';
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { formatDate, todayISO } from '@/utils/formatters';
import { exportToCsv } from '@/utils/export';
import { useToast } from '@/hooks/useToast';

export function DispatchListPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [subcontractorFilter, setSubcontractorFilter] = useState('All');

  const subsQuery = useQuery({
    queryKey: ['subcontractors-filter'],
    queryFn: () => subcontractorApi.getAll(),
  });

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['dispatches', { search, subcontractorFilter }],
    queryFn: () =>
      dispatchApi.getAll({ search, subcontractorId: subcontractorFilter }),
  });

  const columns: Column<DispatchWithDetails>[] = [
    {
      key: 'number',
      header: 'Dispatch #',
      render: (row) => (
        <Link
          to={`/dispatch/${row.id}`}
          className="font-mono font-medium text-blue-600 hover:underline"
        >
          {row.dispatchNumber}
        </Link>
      ),
    },
    {
      key: 'jobWork',
      header: 'Job Work',
      render: (row) =>
        row.jobWork ? (
          <Link
            to={`/job-work/${row.jobWork.id}`}
            className="font-mono text-slate-800 hover:underline"
          >
            {row.jobWork.jobWorkNumber}
          </Link>
        ) : (
          row.jobWorkId
        ),
    },
    {
      key: 'subcontractor',
      header: 'Subcontractor',
      render: (row) => row.subcontractor?.name ?? '—',
    },
    {
      key: 'challan',
      header: 'Challan #',
      render: (row) => <span className="font-mono text-xs">{row.challanNumber}</span>,
    },
    {
      key: 'date',
      header: 'Dispatch Date',
      render: (row) => formatDate(row.dispatchDate),
    },
    {
      key: 'items',
      header: 'Items',
      align: 'center',
      render: (row) => `${row.items.length} lines`,
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) =>
        row.isReversed ? (
          <StatusBadge status="Reversed" />
        ) : row.reversesDispatchId ? (
          <StatusBadge status="Reversal" />
        ) : (
          <StatusBadge status="Dispatched" />
        ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (row) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/dispatch/${row.id}`);
          }}
          title="View dispatch details"
          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
        >
          <Eye className="h-4 w-4" />
        </button>
      ),
    },
  ];

  const handleExportCsv = () => {
    if (!data || data.length === 0) return;
    exportToCsv(
      `dispatches-${todayISO()}.csv`,
      ['Dispatch #', 'Job Work #', 'Subcontractor', 'Challan #', 'Dispatch Date', 'Lines', 'Status'],
      data.map((d) => [
        d.dispatchNumber,
        d.jobWork?.jobWorkNumber ?? d.jobWorkId,
        d.subcontractor?.name ?? '',
        d.challanNumber,
        d.dispatchDate,
        d.items.length,
        d.isReversed ? 'Reversed' : d.reversesDispatchId ? 'Reversal' : 'Dispatched',
      ])
    );
    toast.success('Dispatches exported', `${data.length} dispatch records downloaded.`);
  };

  return (
    <div>
      <PageHeader
        title="Material Dispatch"
        description="Insert-only ledger of raw materials and components dispatched to subcontractors."
        breadcrumbs={[{ label: 'Dispatch' }]}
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
              to="/dispatch/new"
              className="inline-flex items-center gap-2 rounded-md bg-blue-600 px-3.5 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" />
              Create Dispatch
            </Link>
          </>
        }
      />

      <FilterBar
        hasActiveFilters={Boolean(search || subcontractorFilter !== 'All')}
        onReset={() => {
          setSearch('');
          setSubcontractorFilter('All');
        }}
      >
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder="Search dispatch #, challan #, or job #..."
          className="w-full sm:w-64"
        />
        <select
          aria-label="Filter by subcontractor"
          value={subcontractorFilter}
          onChange={(e) => setSubcontractorFilter(e.target.value)}
          className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
        >
          <option value="All">All Subcontractors</option>
          {(subsQuery.data ?? []).map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </FilterBar>

      {isLoading ? (
        <LoadingSkeleton rows={5} />
      ) : isError ? (
        <ErrorState
          title="Unable to load dispatches"
          message={error instanceof Error ? error.message : 'Please retry.'}
          onRetry={() => void refetch()}
        />
      ) : !data || data.length === 0 ? (
        <EmptyState
          title="No dispatch transactions found."
          description="Dispatch input materials for a job work to begin production."
          action={
            <Link
              to="/dispatch/new"
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" /> Create Dispatch
            </Link>
          }
        />
      ) : (
        <DataTable
          columns={columns}
          data={data}
          keyExtractor={(r) => r.id}
          onRowClick={(r) => navigate(`/dispatch/${r.id}`)}
        />
      )}
    </div>
  );
}
