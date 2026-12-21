import { Plus, Trash2 } from 'lucide-react';
import type { Item } from '@/types';

export interface DynamicInputRowValue {
  itemId: string;
  quantityPerUnit: number;
}

interface DynamicInputRowsProps {
  rows: DynamicInputRowValue[];
  availableItems: Item[];
  outputItemId?: string;
  onChange: (rows: DynamicInputRowValue[]) => void;
  rowErrors?: Array<{ itemId?: { message?: string }; quantityPerUnit?: { message?: string } }>;
  rootError?: string;
}

export function DynamicInputRows({
  rows,
  availableItems,
  outputItemId,
  onChange,
  rowErrors,
  rootError,
}: DynamicInputRowsProps) {
  const itemsById = new Map(availableItems.map((i) => [i.id, i]));

  const addRow = () => {
    onChange([...rows, { itemId: '', quantityPerUnit: 1 }]);
  };

  const removeRow = (index: number) => {
    onChange(rows.filter((_, idx) => idx !== index));
  };

  const updateRow = (index: number, patch: Partial<DynamicInputRowValue>) => {
    onChange(rows.map((r, idx) => (idx === index ? { ...r, ...patch } : r)));
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-slate-700">
          Input Materials <span className="text-red-600">*</span>
        </span>
        <button
          type="button"
          onClick={addRow}
          className="inline-flex items-center gap-1.5 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-100"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Input Row
        </button>
      </div>

      <div className="overflow-x-auto rounded-lg border border-slate-200">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50">
            <tr>
              <th className="px-3 py-2 text-left text-xs font-medium uppercase text-slate-500">
                Input Item
              </th>
              <th className="w-36 px-3 py-2 text-left text-xs font-medium uppercase text-slate-500">
                Qty / Unit
              </th>
              <th className="w-24 px-3 py-2 text-left text-xs font-medium uppercase text-slate-500">
                Unit
              </th>
              <th className="w-14 px-3 py-2 text-right text-xs font-medium uppercase text-slate-500">
                Action
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 bg-white">
            {rows.map((row, idx) => {
              const selectedItem = itemsById.get(row.itemId);
              const err = rowErrors?.[idx];
              return (
                <tr key={idx}>
                  <td className="px-3 py-2 align-top">
                    <select
                      aria-label={`Input item row ${idx + 1}`}
                      value={row.itemId}
                      onChange={(e) => updateRow(idx, { itemId: e.target.value })}
                      className={`w-full rounded-md border bg-white px-2.5 py-1.5 text-sm ${
                        err?.itemId ? 'border-red-400' : 'border-slate-300'
                      }`}
                    >
                      <option value="">Select input item...</option>
                      {availableItems
                        .filter((i) => i.id !== outputItemId)
                        .map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.code} - {item.name} ({item.type})
                          </option>
                        ))}
                    </select>
                    {err?.itemId?.message && (
                      <p className="mt-1 text-xs text-red-600">{err.itemId.message}</p>
                    )}
                  </td>
                  <td className="px-3 py-2 align-top">
                    <input
                      type="number"
                      step="any"
                      min="0.0001"
                      aria-label={`Quantity per unit row ${idx + 1}`}
                      value={row.quantityPerUnit}
                      onChange={(e) =>
                        updateRow(idx, { quantityPerUnit: Number(e.target.value) })
                      }
                      className={`w-full rounded-md border px-2.5 py-1.5 text-sm ${
                        err?.quantityPerUnit ? 'border-red-400' : 'border-slate-300'
                      }`}
                    />
                    {err?.quantityPerUnit?.message && (
                      <p className="mt-1 text-xs text-red-600">{err.quantityPerUnit.message}</p>
                    )}
                  </td>
                  <td className="px-3 py-2.5 align-top text-xs font-medium text-slate-600">
                    {selectedItem?.unit ?? '—'}
                  </td>
                  <td className="px-3 py-2 text-right align-top">
                    <button
                      type="button"
                      disabled={rows.length <= 1}
                      onClick={() => removeRow(idx)}
                      aria-label={`Remove row ${idx + 1}`}
                      className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {rootError && (
        <p role="alert" className="text-xs text-red-600">
          {rootError}
        </p>
      )}
    </div>
  );
}
