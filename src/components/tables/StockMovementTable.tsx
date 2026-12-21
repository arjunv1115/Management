import { Link } from 'react-router-dom';
import type { EnrichedMovement } from '@/api/stockApi';
import { StatusBadge } from '@/components/common/StatusBadge';
import { formatDate } from '@/utils/formatters';

interface StockMovementTableProps {
  movements: EnrichedMovement[];
  showItemColumn?: boolean;
  showRunningBalance?: boolean;
  runningBalances?: Array<{
    id: string;
    runningFactoryBalance: number;
    runningSubcontractorBalance: number;
  }>;
}

export function StockMovementTable({
  movements,
  showItemColumn = true,
  showRunningBalance = false,
  runningBalances,
}: StockMovementTableProps) {
  const balanceMap = new Map(runningBalances?.map((b) => [b.id, b]));

  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-sm">
      <table className="min-w-full divide-y divide-slate-200 text-xs sm:text-sm">
        <thead className="bg-slate-50">
          <tr>
            <th className="px-3 py-2.5 text-left text-xs font-semibold uppercase text-slate-500">
              Date
            </th>
            {showItemColumn && (
              <th className="px-3 py-2.5 text-left text-xs font-semibold uppercase text-slate-500">
                Item
              </th>
            )}
            <th className="px-3 py-2.5 text-left text-xs font-semibold uppercase text-slate-500">
              Movement Type
            </th>
            <th className="px-3 py-2.5 text-left text-xs font-semibold uppercase text-slate-500">
              Reference
            </th>
            <th className="px-3 py-2.5 text-left text-xs font-semibold uppercase text-slate-500">
              Job Work / Subcontractor
            </th>
            <th className="px-3 py-2.5 text-right text-xs font-semibold uppercase text-slate-500">
              Factory In
            </th>
            <th className="px-3 py-2.5 text-right text-xs font-semibold uppercase text-slate-500">
              Factory Out
            </th>
            <th className="px-3 py-2.5 text-right text-xs font-semibold uppercase text-slate-500">
              Sub In
            </th>
            <th className="px-3 py-2.5 text-right text-xs font-semibold uppercase text-slate-500">
              Sub Out
            </th>
            <th className="px-3 py-2.5 text-right text-xs font-semibold uppercase text-slate-500">
              Rej / Loss
            </th>
            {showRunningBalance && (
              <th className="px-3 py-2.5 text-right text-xs font-semibold uppercase text-slate-500">
                Bal (Fac / Sub)
              </th>
            )}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 bg-white">
          {movements.map((m) => {
            const bal = balanceMap.get(m.id);
            return (
              <tr key={m.id} className="hover:bg-slate-50/60">
                <td className="whitespace-nowrap px-3 py-2.5 text-slate-600">
                  {formatDate(m.date)}
                </td>
                {showItemColumn && (
                  <td className="px-3 py-2.5">
                    {m.item ? (
                      <Link
                        to={`/stock/${m.item.id}`}
                        className="font-medium text-blue-600 hover:underline"
                      >
                        {m.item.code} - {m.item.name}
                      </Link>
                    ) : (
                      m.itemId
                    )}
                  </td>
                )}
                <td className="px-3 py-2.5">
                  <StatusBadge status={m.movementType} />
                </td>
                <td className="whitespace-nowrap px-3 py-2.5 font-mono text-xs text-slate-700">
                  {m.referenceNumber}
                </td>
                <td className="px-3 py-2.5 text-xs text-slate-600">
                  {m.jobWork ? (
                    <Link
                      to={`/job-work/${m.jobWork.id}`}
                      className="font-medium text-blue-600 hover:underline"
                    >
                      {m.jobWork.jobWorkNumber}
                    </Link>
                  ) : (
                    '—'
                  )}
                  {m.subcontractor && (
                    <div className="text-slate-500">{m.subcontractor.name}</div>
                  )}
                </td>
                <td className="px-3 py-2.5 text-right tabular-nums text-emerald-700">
                  {m.factoryIn > 0 ? `+${m.factoryIn}` : '—'}
                </td>
                <td className="px-3 py-2.5 text-right tabular-nums text-red-700">
                  {m.factoryOut > 0 ? `-${m.factoryOut}` : '—'}
                </td>
                <td className="px-3 py-2.5 text-right tabular-nums text-indigo-700">
                  {m.subcontractorIn > 0 ? `+${m.subcontractorIn}` : '—'}
                </td>
                <td className="px-3 py-2.5 text-right tabular-nums text-slate-700">
                  {m.subcontractorOut > 0 ? `-${m.subcontractorOut}` : '—'}
                </td>
                <td className="px-3 py-2.5 text-right tabular-nums text-xs">
                  {m.rejectedQty !== 0 && (
                    <span className="text-red-700">R:{m.rejectedQty} </span>
                  )}
                  {m.lossQty !== 0 && <span className="text-orange-700">L:{m.lossQty}</span>}
                  {m.rejectedQty === 0 && m.lossQty === 0 && '—'}
                </td>
                {showRunningBalance && bal && (
                  <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono text-xs font-medium text-slate-800">
                    {bal.runningFactoryBalance} / {bal.runningSubcontractorBalance}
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
