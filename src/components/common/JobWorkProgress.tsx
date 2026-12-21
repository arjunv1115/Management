import type { JobWorkProgressMetrics } from '@/utils/calculations';

interface JobWorkProgressProps {
  metrics: JobWorkProgressMetrics;
  unit: string;
}

export function JobWorkProgress({ metrics, unit }: JobWorkProgressProps) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-slate-700">
          Completion: {metrics.totalAccountedOutput} / {metrics.plannedOutput} {unit}
        </span>
        <span className="font-semibold text-blue-700">{metrics.completionPercent}%</span>
      </div>
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
        <div
          className="h-full rounded-full bg-blue-600 transition-all"
          style={{ width: `${metrics.completionPercent}%` }}
        />
      </div>
      <div className="flex flex-wrap gap-4 text-xs text-slate-600">
        <span>
          Accepted: <strong className="text-emerald-700">{metrics.acceptedOutput}</strong>
        </span>
        <span>
          Rejected: <strong className="text-red-700">{metrics.rejectedOutput}</strong>
        </span>
        <span>
          Lost: <strong className="text-orange-700">{metrics.lostOutput}</strong>
        </span>
        <span>
          Pending: <strong className="text-slate-900">{metrics.pendingOutput}</strong>
        </span>
      </div>
    </div>
  );
}
