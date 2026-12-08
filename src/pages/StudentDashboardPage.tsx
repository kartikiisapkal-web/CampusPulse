import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Clock,
  FilePlus2,
  Lightbulb,
  MessageSquareText,
} from 'lucide-react';
import { DashboardLayout } from '../components/DashboardLayout.tsx';
import {
  formatDateTime,
  PriorityLabel,
  StatusLabel,
} from '../components/StatusText.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useReports } from '../context/ReportsContext.tsx';

export function StudentDashboardPage() {
  const { profile } = useAuth();
  const { reports, loading, error } = useReports();
  const [expandedHistoryIds, setExpandedHistoryIds] = useState<Record<string, boolean>>({});

  const totalCount = reports.length;
  const pendingCount = reports.filter(
    (r) => r.status === 'Submitted' || r.status === 'Under Review',
  ).length;
  const inProgressCount = reports.filter(
    (r) => r.status === 'Assigned' || r.status === 'In Progress',
  ).length;
  const resolvedCount = reports.filter((r) => r.status === 'Resolved').length;

  const toggleHistory = (reportId: string) => {
    setExpandedHistoryIds((prev) => ({
      ...prev,
      [reportId]: !prev[reportId],
    }));
  };

  return (
    <DashboardLayout
      title="Student Dashboard"
      breadcrumb="CampusPulse / Student Portal"
      action={
        <Link
          to="/submit-report"
          className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
        >
          <FilePlus2 className="w-4 h-4" />
          <span>Submit Report</span>
        </Link>
      }
    >
      {/* Welcome Banner */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 mb-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900">
              Welcome back, {profile?.name?.split(' ')[0] || 'Student'}
            </h2>
            <p className="mt-1 text-sm text-slate-600 max-w-2xl">
              Report campus infrastructure issues and track assigned departments, administrator feedback, resolution notes, and full status history in real time.
            </p>
          </div>
          <Link
            to="/my-reports"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-700 hover:text-blue-900 whitespace-nowrap shrink-0"
          >
            <span>Filter &amp; search reports</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>

      {/* Error State */}
      {error && (
        <div
          role="alert"
          className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-800 flex items-start gap-3"
        >
          <AlertCircle className="w-5 h-5 shrink-0 text-red-600 mt-0.5" />
          <div>
            <p className="font-semibold">Unable to load your reports</p>
            <p className="text-xs mt-1 break-words">{error}</p>
          </div>
        </div>
      )}

      {/* KPI Metrics Row */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Total Submitted</p>
          <p className="mt-2 font-display text-3xl font-bold text-slate-900 tabular-nums">
            {loading ? '—' : totalCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">Reports filed under your account</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Submitted &amp; Review</p>
          <p className="mt-2 font-display text-3xl font-bold text-amber-700 tabular-nums">
            {loading ? '—' : pendingCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">Awaiting department assignment</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Assigned &amp; In Progress</p>
          <p className="mt-2 font-display text-3xl font-bold text-blue-700 tabular-nums">
            {loading ? '—' : inProgressCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">Currently being addressed on campus</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Resolved</p>
          <p className="mt-2 font-display text-3xl font-bold text-emerald-700 tabular-nums">
            {loading ? '—' : resolvedCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">Completed with resolution notes</p>
        </div>
      </section>

      {/* Complete Student Report Tracking List */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              Your Submitted Reports &amp; Live Tracking
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              All reports filed by your account with assigned department, admin feedback, resolution notes, and status history
            </p>
          </div>
          <Link
            to="/my-reports"
            className="text-xs font-medium text-blue-700 hover:text-blue-900 whitespace-nowrap"
          >
            Table view ({totalCount})
          </Link>
        </div>

        {loading ? (
          <div className="p-6 space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-20 bg-slate-100 rounded-lg animate-pulse" />
            ))}
          </div>
        ) : reports.length === 0 ? (
          <div className="p-12 text-center">
            <ClipboardList className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <h4 className="font-display text-base font-semibold text-slate-900">
              No campus reports submitted yet
            </h4>
            <p className="mt-1.5 text-sm text-slate-600 max-w-md mx-auto">
              Spotted a Wi-Fi outage, broken lab workstation, water supply issue, or classroom defect? Log your first report to initiate AI triage.
            </p>
            <Link
              to="/submit-report"
              className="mt-5 inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors"
            >
              <FilePlus2 className="w-4 h-4" />
              <span>Submit Your First Report</span>
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {reports.map((report) => {
              const historyCount = report.statusHistory.length;
              const isExpanded = Boolean(expandedHistoryIds[report.reportId]);
              const visibleHistory =
                isExpanded || historyCount <= 4
                  ? report.statusHistory
                  : report.statusHistory.slice(-4);

              return (
                <article key={report.reportId} className="px-6 py-5">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                        <Link
                          to={`/reports/${report.reportId}`}
                          className="text-sm font-semibold text-slate-900 hover:text-blue-700 transition-colors"
                        >
                          {report.title}
                        </Link>
                        <span className="text-[11px] font-mono tabular-nums text-slate-400">
                          ID: {report.reportId}
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                        <span>{report.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{report.location}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">Submitted {formatDateTime(report.createdAt)}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {report.affectedPeople > 0
                            ? `${report.affectedPeople} affected`
                            : 'Affected: Not specified'}
                        </span>
                      </div>

                      {/* Assigned Department, Analysis Provider & Link */}
                      <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                        <span className="inline-flex items-center gap-1.5 text-slate-700 font-medium">
                          <Building2 className="w-3.5 h-3.5 text-blue-700" />
                          <span>
                            Department: {report.assignedDepartment}
                            {report.assignedDepartment === 'Unassigned'
                              ? ` (Suggested: ${report.suggestedDepartment})`
                              : ''}
                          </span>
                        </span>
                        <span
                          className={`font-mono ${
                            report.analysisSource === 'gemini' ? 'text-blue-700' : 'text-amber-800'
                          }`}
                        >
                          {report.analysisProvider}
                        </span>
                        <Link
                          to={`/reports/${report.reportId}`}
                          className="text-blue-700 hover:text-blue-900 font-medium"
                        >
                          Open full report →
                        </Link>
                      </div>

                      {report.aiSummary && (
                        <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                          <span
                            className={`font-medium ${
                              report.analysisSource === 'gemini' ? 'text-slate-800' : 'text-amber-900'
                            }`}
                          >
                            {report.analysisSource === 'gemini'
                              ? 'Gemini AI Summary: '
                              : 'Rule-Based Analysis Summary: '}
                          </span>
                          {report.aiSummary}
                        </p>
                      )}

                      {report.urgencyReason && (
                        <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                          <span className="font-medium text-slate-700">Urgency Reason: </span>
                          {report.urgencyReason}
                        </p>
                      )}

                      {report.proposedSolution && (
                        <div className="mt-2.5 p-3.5 rounded-lg bg-blue-50/70 border border-blue-200/80 text-xs space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2 font-semibold text-blue-950">
                            <span className="inline-flex items-center gap-1.5">
                              <Lightbulb className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                              <span>Proposed Solution</span>
                            </span>
                            <span className="text-[11px] font-medium text-blue-800">
                              Recommended Dept: {report.suggestedDepartment}
                            </span>
                          </div>
                          <p className="text-slate-700 leading-relaxed">
                            {report.proposedSolution}
                          </p>
                          {report.expectedNextAction && (
                            <p className="text-slate-800 leading-relaxed pt-1.5 border-t border-blue-200/70">
                              <span className="font-semibold text-blue-950">Expected Next Action: </span>
                              {report.expectedNextAction}
                            </p>
                          )}
                          {report.suggestedActions.length > 0 && (
                            <ol className="pt-1.5 border-t border-blue-200/70 space-y-1 text-slate-700">
                              {report.suggestedActions.slice(0, 4).map((step, stepIdx) => (
                                <li key={stepIdx} className="flex items-start gap-1.5">
                                  <span className="font-mono font-semibold text-blue-700">
                                    0{stepIdx + 1}.
                                  </span>
                                  <span>{step}</span>
                                </li>
                              ))}
                            </ol>
                          )}
                        </div>
                      )}

                      {report.priorityReason && (
                        <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">
                          <span className="font-medium text-slate-700">Priority Reason: </span>
                          {report.priorityReason}
                        </p>
                      )}

                      {/* Admin Feedback & Resolution Notes */}
                      <div className="mt-3 grid sm:grid-cols-2 gap-3">
                        <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                          <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                            <MessageSquareText className="w-3.5 h-3.5 text-blue-700" />
                            <span>Admin Feedback</span>
                          </div>
                          <p className="mt-1 text-slate-700 leading-relaxed">
                            {report.adminFeedback || 'No admin feedback posted yet.'}
                          </p>
                        </div>
                        <div className="p-3 rounded-lg bg-emerald-50/60 border border-emerald-200/80 text-xs">
                          <p className="font-semibold text-emerald-900">Resolution Notes</p>
                          <p className="mt-1 text-emerald-900/90 leading-relaxed">
                            {report.resolutionNote || 'Resolution notes will appear once work progresses or finishes.'}
                          </p>
                        </div>
                      </div>

                      {/* Complete Status History with Dates */}
                      {historyCount > 0 && (
                        <div className="mt-3 pt-3 border-t border-slate-100">
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
                              <Clock className="w-3.5 h-3.5 text-slate-400" />
                              <span>Status History ({historyCount})</span>
                            </span>
                            {historyCount > 4 && (
                              <button
                                type="button"
                                onClick={() => toggleHistory(report.reportId)}
                                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-900"
                              >
                                <span>{isExpanded ? 'Show latest 4' : `Show all ${historyCount} updates`}</span>
                                {isExpanded ? (
                                  <ChevronUp className="w-3.5 h-3.5" />
                                ) : (
                                  <ChevronDown className="w-3.5 h-3.5" />
                                )}
                              </button>
                            )}
                          </div>
                          <ul className="space-y-1.5">
                            {visibleHistory.map((entry, idx) => {
                              const parsedDate = new Date(entry.timestamp);
                              const dateText = Number.isNaN(parsedDate.getTime())
                                ? entry.timestamp
                                : formatDateTime(parsedDate);

                              return (
                                <li
                                  key={`${entry.timestamp}-${idx}`}
                                  className="text-xs text-slate-600 flex flex-wrap items-baseline gap-x-2 gap-y-0.5"
                                >
                                  <span className="font-mono tabular-nums text-slate-400">
                                    {dateText}
                                  </span>
                                  <span className="font-semibold text-slate-800">{entry.status}</span>
                                  <span className="text-slate-400" aria-hidden="true">·</span>
                                  <span className="text-slate-700">{entry.department}</span>
                                  {entry.note && (
                                    <>
                                      <span className="text-slate-400" aria-hidden="true">—</span>
                                      <span className="text-slate-600">{entry.note}</span>
                                    </>
                                  )}
                                  <span className="text-slate-400">({entry.updatedBy})</span>
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      )}
                    </div>

                    <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-start gap-2 shrink-0">
                      <StatusLabel status={report.status} />
                      <PriorityLabel priority={report.priority} score={report.priorityScore} />
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </DashboardLayout>
  );
}
