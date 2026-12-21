interface QuantitySummaryProps {
  planned: number;
  accepted: number;
  rejected: number;
  lost: number;
  pending: number;
  unit: string;
}

export function QuantitySummary({
  planned,
  accepted,
  rejected,
  lost,
  pending,
  unit,
}: QuantitySummaryProps) {
  const cards = [
    { label: 'Planned Output', value: `${planned} ${unit}`, cls: 'text-slate-900 bg-slate-50 border-slate-200' },
    { label: 'Accepted Total', value: `${accepted} ${unit}`, cls: 'text-emerald-800 bg-emerald-50 border-emerald-200' },
    { label: 'Rejected Total', value: `${rejected} ${unit}`, cls: 'text-red-800 bg-red-50 border-red-200' },
    { label: 'Lost Total', value: `${lost} ${unit}`, cls: 'text-orange-800 bg-orange-50 border-orange-200' },
    { label: 'Pending Balance', value: `${pending} ${unit}`, cls: 'text-blue-800 bg-blue-50 border-blue-200' },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
      {cards.map((c) => (
        <div key={c.label} className={`rounded-lg border p-3 ${c.cls}`}>
          <p className="text-xs font-medium opacity-80">{c.label}</p>
          <p className="mt-1 text-lg font-semibold tabular-nums">{c.value}</p>
        </div>
      ))}
    </div>
  );
}
