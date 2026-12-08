import {
  AlertOctagon,
  ArrowUp,
  CheckCircle2,
  Clock,
  Eye,
  Loader2,
  Minus,
  ArrowDown,
  UserCheck,
  XCircle,
} from 'lucide-react';
import type { PriorityLevel, ReportStatus } from '../types/index.ts';

export function PriorityLabel({
  priority,
  score,
}: {
  priority: PriorityLevel;
  score?: number;
}) {
  const config: Record<PriorityLevel, { textClass: string; Icon: typeof AlertOctagon }> = {
    Critical: { textClass: 'text-red-700 font-semibold', Icon: AlertOctagon },
    High: { textClass: 'text-orange-700 font-semibold', Icon: ArrowUp },
    Medium: { textClass: 'text-blue-700 font-medium', Icon: Minus },
    Low: { textClass: 'text-slate-600 font-medium', Icon: ArrowDown },
  };
  const { textClass, Icon } = config[priority] ?? config.Medium;

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs whitespace-nowrap ${textClass}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{priority}</span>
      {typeof score === 'number' && (
        <span className="font-mono tabular-nums text-slate-500 font-normal">({score})</span>
      )}
    </span>
  );
}

export function StatusLabel({ status }: { status: ReportStatus }) {
  const config: Record<ReportStatus, { textClass: string; Icon: typeof Clock }> = {
    Submitted: { textClass: 'text-amber-700 font-medium', Icon: Clock },
    'Under Review': { textClass: 'text-indigo-700 font-medium', Icon: Eye },
    Assigned: { textClass: 'text-cyan-700 font-medium', Icon: UserCheck },
    'In Progress': { textClass: 'text-blue-700 font-medium', Icon: Loader2 },
    Resolved: { textClass: 'text-emerald-700 font-medium', Icon: CheckCircle2 },
    Rejected: { textClass: 'text-rose-700 font-medium', Icon: XCircle },
  };
  const { textClass, Icon } = config[status] ?? config.Submitted;

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs whitespace-nowrap ${textClass}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
}

export function formatShortDate(date: Date): string {
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatDateTime(date: Date): string {
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}
