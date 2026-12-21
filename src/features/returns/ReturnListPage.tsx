import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Eye, Download } from 'lucide-react';
import { returnApi, type ReturnWithDetails } from '@/api/returnApi';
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

export function ReturnListPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [subcontractorFilter, setSubcontractorFilter] = useState('All');

  const subsQuery = useQuery({
    queryKey: ['subcontractors-filter'],
    queryFn: () => subcontractorApi.getAll(),
  });

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['returns', { search, subcontractorFilter }],
    queryFn: () => returnApi.getAll({ search, subcontractorId: subcontractorFilter }),
  });

  const columns: Column<ReturnWithDetails>[] = [
    {
      key: 'number',
      header: 'Return #',
      render: (row) => (
        <Link
          to={`/returns/${row.id}`}
          className="font-mono font-medium text-blue-600 hover:underline"
        >
          {row.returnNumber}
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
      key: 'output',
      header: 'Output Item',
      render: (row) => row.outputItem?.name ?? row.outputItemId,
    },
    {
      key: 'subcontractor',
      header: 'Subcontractor',
      render: (row) => row.subcontractor?.name ?? '—',
    },
    {
      key: 'quantities',
      header: 'Acc / Rej / Lost',
      align: 'right',
      render: (row) => (
        <span className="tabular-nums text-xs">
          <strong className="text-emerald-700">{row.acceptedQuantity}</strong> /{' '}
          <span className="text-red-700">{row.rejectedQuantity}</span> /{' '}
          <span className="text-orange-700">{row.lostQuantity}</span>
        </span>
      ),
    },
    {
      key: 'date',
      header: 'Return Date',
      render: (row) => formatDate(row.returnDate),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) =>
        row.isReversed ? (
          <StatusBadge status="Reversed" />
        ) : row.reversesReturnId ? (
          <StatusBadge status="Reversal" />
        ) : (
          <StatusBadge status="Return" />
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
            navigate(`/returns/${row.id}`);
          }}
          title="View return details"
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
      `returns-${todayISO()}.csv`,
      [
        'Return #',
        'Job Work #',
        'Output Item',
        'Subcontractor',
        'Accepted',
        'Rejected',
        'Lost',
        'Return Date',
        'Status',
      ],
      data.map((r) => [
        r.returnNumber,
        r.jobWork?.jobWorkNumber ?? r.jobWorkId,
        r.outputItem?.name ?? r.outputItemId,
        r.subcontractor?.name ?? '',
        r.acceptedQuantity,
        r.rejectedQuantity,
        r.lostQuantity,
        r.returnDate,
        r.isReversed ? 'Reversed' : r.reversesReturnId ? 'Reversal' : 'Return',
      ])
    );
    toast.success('Returns exported', `${data.length} return records downloaded.`);
  };

  return (
    <div>
      <PageHeader
        title="Material Returns & Receipts"
        description="Record accepted output, rejected units, and material losses against dispatched job works."
        breadcrumbs={[{ label: 'Returns' }]}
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
              to="/returns/new"
              className="inline-flex items-center gap-2 rounded-md bg-blue-600 px-3.5 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" />
              Receive Material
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
          placeholder="Search return #, challan, or job #..."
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
          title="Unable to load returns"
          message={error instanceof Error ? error.message : 'Please retry.'}
          onRetry={() => void refetch()}
        />
      ) : !data || data.length === 0 ? (
        <EmptyState
          title="No return transactions found."
          description="Receive completed or partial output from a dispatched job work."
          action={
            <Link
              to="/returns/new"
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" /> Receive Material
            </Link>
          }
        />
      ) : (
        <DataTable
          columns={columns}
          data={data}
          keyExtractor={(r) => r.id}
          onRowClick={(r) => navigate(`/returns/${r.id}`)}
        />
      )}
    </div>
  );
}
