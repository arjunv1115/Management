import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { itemApi } from '@/api/itemApi';
import { bomApi } from '@/api/bomApi';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton';
import { EmptyState } from '@/components/common/EmptyState';

export function WhereUsedPage() {
  const [selectedItemId, setSelectedItemId] = useState('');

  const itemsQuery = useQuery({
    queryKey: ['items-all-for-where-used'],
    queryFn: () => itemApi.getAll({}, { page: 1, pageSize: 200 }),
  });

  const whereUsedQuery = useQuery({
    queryKey: ['bom-where-used', selectedItemId],
    queryFn: () => bomApi.getWhereUsed(selectedItemId),
    enabled: Boolean(selectedItemId),
  });

  const items = itemsQuery.data?.items ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="BOM Where-Used Analysis"
        description="Identify all assemblies and finished products that consume a selected input material."
        breadcrumbs={[
          { label: 'Bill of Materials', to: '/boms' },
          { label: 'Where Used' },
        ]}
      />

      <div className="max-w-md rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
        <label htmlFor="where-used-item" className="block text-sm font-medium text-slate-700">
          Select Input Item
        </label>
        <select
          id="where-used-item"
          value={selectedItemId}
          onChange={(e) => setSelectedItemId(e.target.value)}
          className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">Choose an item...</option>
          {items.map((item) => (
            <option key={item.id} value={item.id}>
              {item.code} - {item.name} ({item.type})
            </option>
          ))}
        </select>
      </div>

      {selectedItemId && (
        <div>
          {whereUsedQuery.isLoading ? (
            <LoadingSkeleton rows={4} />
          ) : !whereUsedQuery.data || whereUsedQuery.data.length === 0 ? (
            <EmptyState
              title="No BOMs use this item"
              description="This item is not currently referenced as an input in any active or archived BOM."
            />
          ) : (
            <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-sm">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                      BOM Code
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                      Output Item
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                      Process
                    </th>
                    <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-slate-500">
                      Qty Required / Unit
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {whereUsedQuery.data.map((bom) => {
                    const inputMatch = bom.inputDetails.find((d) => d.itemId === selectedItemId);
                    return (
                      <tr key={bom.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3">
                          <Link
                            to={`/boms/${bom.id}`}
                            className="font-mono font-medium text-blue-600 hover:underline"
                          >
                            {bom.code} (v{bom.versionNumber})
                          </Link>
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-900">
                          {bom.outputItem?.code} — {bom.outputItem?.name}
                        </td>
                        <td className="px-4 py-3 text-slate-700">{bom.requiredProcess}</td>
                        <td className="px-4 py-3 text-right tabular-nums font-medium">
                          {inputMatch?.quantityPerUnit ?? 0} {inputMatch?.item?.unit ?? ''}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={bom.status} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
