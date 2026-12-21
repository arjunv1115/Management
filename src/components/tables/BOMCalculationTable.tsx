import { calculateRequiredInputQuantity } from '@/utils/calculations';

export interface BOMCalcRow {
  itemId: string;
  itemCode: string;
  itemName: string;
  unit: string;
  quantityPerUnit: number;
  availableFactoryStock?: number;
}

interface BOMCalculationTableProps {
  rows: BOMCalcRow[];
  outputQuantity: number;
  showStockAvailability?: boolean;
}

export function BOMCalculationTable({
  rows,
  outputQuantity,
  showStockAvailability = false,
}: BOMCalculationTableProps) {
  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
      <table className="min-w-full divide-y divide-slate-200 text-sm">
        <thead className="bg-slate-50">
          <tr>
            <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase text-slate-500">
              Input Material
            </th>
            <th className="px-4 py-2.5 text-right text-xs font-semibold uppercase text-slate-500">
              Qty / Unit
            </th>
            <th className="px-4 py-2.5 text-right text-xs font-semibold uppercase text-slate-500">
              Required ({outputQuantity} units)
            </th>
            {showStockAvailability && (
              <th className="px-4 py-2.5 text-right text-xs font-semibold uppercase text-slate-500">
                Available Factory Stock
              </th>
            )}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((row) => {
            const req = calculateRequiredInputQuantity(row.quantityPerUnit, outputQuantity);
            const hasShortfall =
              showStockAvailability &&
              row.availableFactoryStock !== undefined &&
              row.availableFactoryStock < req;

            return (
              <tr key={row.itemId}>
                <td className="px-4 py-2.5">
                  <span className="font-medium text-slate-900">{row.itemCode}</span> —{' '}
                  <span className="text-slate-700">{row.itemName}</span>
                </td>
                <td className="px-4 py-2.5 text-right tabular-nums text-slate-600">
                  {row.quantityPerUnit} {row.unit}
                </td>
                <td className="px-4 py-2.5 text-right font-semibold tabular-nums text-slate-900">
                  {req} {row.unit}
                </td>
                {showStockAvailability && (
                  <td
                    className={`px-4 py-2.5 text-right font-medium tabular-nums ${
                      hasShortfall ? 'text-amber-700' : 'text-emerald-700'
                    }`}
                  >
                    {row.availableFactoryStock ?? 0} {row.unit}
                    {hasShortfall && (
                      <span className="ml-1.5 text-xs font-normal text-amber-600">(Short)</span>
                    )}
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
