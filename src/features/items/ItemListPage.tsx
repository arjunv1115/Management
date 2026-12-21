import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Eye, Edit, Power } from 'lucide-react';
import { itemApi, type ItemWithStock } from '@/api/itemApi';
import { DEFAULT_PAGE_SIZE, ITEM_STATUSES, ITEM_TYPES } from '@/constants';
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

export function ItemListPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [page, setPage] = useState(1);
  const [confirmTarget, setConfirmTarget] = useState<ItemWithStock | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['items', { search, typeFilter, statusFilter, page }],
    queryFn: () =>
      itemApi.getAll(
        { search, type: typeFilter, status: statusFilter },
        { page, pageSize: DEFAULT_PAGE_SIZE }
      ),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'Active' | 'Inactive' }) =>
      itemApi.setStatus(id, status),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['items'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success(
        `Item ${updated.status === 'Active' ? 'activated' : 'deactivated'}`,
        `${updated.code} - ${updated.name} is now ${updated.status}.`
      );
      setConfirmTarget(null);
    },
    onError: (err) => {
      toast.error('Failed to update item status', err instanceof Error ? err.message : undefined);
    },
  });

  const columns: Column<ItemWithStock>[] = [
    {
      key: 'code',
      header: 'Item Code',
      render: (row) => (
        <Link to={`/items/${row.id}`} className="font-mono font-medium text-blue-600 hover:underline">
          {row.code}
        </Link>
      ),
    },
    {
      key: 'name',
      header: 'Item Name',
      render: (row) => <span className="font-medium text-slate-900">{row.name}</span>,
    },
    {
      key: 'type',
      header: 'Type',
      render: (row) => row.type,
    },
    {
      key: 'unit',
      header: 'Unit',
      render: (row) => row.unit,
    },
    {
      key: 'factoryStock',
      header: 'Factory Stock',
      align: 'right',
      render: (row) => (
        <span className="font-medium text-slate-900">
          {row.factoryStock} {row.unit}
        </span>
      ),
    },
    {
      key: 'subStock',
      header: 'With Subcontractors',
      align: 'right',
      render: (row) => (
        <span className="text-indigo-700">
          {row.subcontractorStock} {row.unit}
        </span>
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
            onClick={() => navigate(`/items/${row.id}`)}
            title="View item details"
            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
          >
            <Eye className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => navigate(`/items/${row.id}/edit`)}
            title="Edit item"
            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-700"
          >
            <Edit className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setConfirmTarget(row)}
            title={row.status === 'Active' ? 'Deactivate item' : 'Activate item'}
            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-amber-700"
          >
            <Power className="h-4 w-4" />
          </button>
        </div>
      ),
    },
  ];

  const hasFilters = Boolean(search || typeFilter !== 'All' || statusFilter !== 'All');

  return (
    <div>
      <PageHeader
        title="Item Master"
        description="Manage raw materials, components, semi-finished, and finished products."
        breadcrumbs={[{ label: 'Item Master' }]}
        actions={
          <Link
            to="/items/new"
            className="inline-flex items-center gap-2 rounded-md bg-blue-600 px-3.5 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            Create Item
          </Link>
        }
      />

      <FilterBar
        hasActiveFilters={hasFilters}
        onReset={() => {
          setSearch('');
          setTypeFilter('All');
          setStatusFilter('All');
          setPage(1);
        }}
      >
        <SearchBar
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Search by item code or name..."
          className="w-full sm:w-64"
        />
        <select
          aria-label="Filter by item type"
          value={typeFilter}
          onChange={(e) => {
            setTypeFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
        >
          <option value="All">All Types</option>
          {ITEM_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by item status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
        >
          <option value="All">All Statuses</option>
          {ITEM_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </FilterBar>

      {isLoading ? (
        <LoadingSkeleton rows={6} />
      ) : isError ? (
        <ErrorState
          title="Unable to load items"
          message={error instanceof Error ? error.message : 'Please retry.'}
          onRetry={() => void refetch()}
        />
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          title="No items found."
          description="Try adjusting your search or filter criteria, or create a new item."
          action={
            <Link
              to="/items/new"
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" /> Create Item
            </Link>
          }
        />
      ) : (
        <>
          <DataTable
            columns={columns}
            data={data.items}
            keyExtractor={(r) => r.id}
            onRowClick={(r) => navigate(`/items/${r.id}`)}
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
        open={Boolean(confirmTarget)}
        onClose={() => setConfirmTarget(null)}
        onConfirm={() => {
          if (!confirmTarget) return;
          statusMutation.mutate({
            id: confirmTarget.id,
            status: confirmTarget.status === 'Active' ? 'Inactive' : 'Active',
          });
        }}
        title={confirmTarget?.status === 'Active' ? 'Deactivate Item' : 'Activate Item'}
        variant={confirmTarget?.status === 'Active' ? 'danger' : 'primary'}
        isSubmitting={statusMutation.isPending}
        confirmLabel={confirmTarget?.status === 'Active' ? 'Deactivate' : 'Activate'}
        message={
          confirmTarget?.status === 'Active'
            ? `Are you sure you want to deactivate "${confirmTarget.code} - ${confirmTarget.name}"? Inactive items cannot be selected in new BOMs or job works, but existing transaction history remains intact.`
            : `Activate "${confirmTarget?.code} - ${confirmTarget?.name}" so it can be used in BOMs and job works?`
        }
      />
    </div>
  );
}
