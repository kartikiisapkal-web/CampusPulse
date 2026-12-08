import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, FilePlus2, Search } from 'lucide-react';
import { DashboardLayout } from '../components/DashboardLayout.tsx';
import { formatShortDate, PriorityLabel, StatusLabel } from '../components/StatusText.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useReports } from '../context/ReportsContext.tsx';
import { REPORT_STATUSES, type ReportStatus } from '../types/index.ts';

export function MyReportsPage() {
  const { profile, demoMode } = useAuth();
  const { reports, loading, error } = useReports();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | ReportStatus>('All');

  const ownReports = useMemo(() => {
    if (demoMode || !profile) return reports;
    return reports.filter((r) => r.userId === profile.uid);
  }, [reports, profile, demoMode]);

  const filteredReports = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ownReports.filter((r) => {
      if (statusFilter !== 'All' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.location.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q) ||
        r.assignedDepartment.toLowerCase().includes(q) ||
        r.suggestedDepartment.toLowerCase().includes(q) ||
        r.proposedSolution.toLowerCase().includes(q) ||
        r.expectedNextAction.toLowerCase().includes(q) ||
        r.urgencyReason.toLowerCase().includes(q) ||
        r.adminFeedback.toLowerCase().includes(q) ||
        r.aiSummary.toLowerCase().includes(q)
      );
    });
  }, [ownReports, searchQuery, statusFilter]);

  return (
    <DashboardLayout
      title="My Submitted Reports"
      breadcrumb="CampusPulse / Student Portal / My Reports"
      action={
        <Link
          to="/submit-report"
          className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
        >
          <FilePlus2 className="w-4 h-4" />
          <span>New Report</span>
        </Link>
      }
    >
      {error && (
        <div
          role="alert"
          className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-800 flex items-start gap-3"
        >
          <AlertCircle className="w-5 h-5 shrink-0 text-red-600 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Search & Status Segmented Filter */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by title, building, department, or feedback…"
            className="w-full pl-9 pr-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:ring-2 focus:ring-blue-600"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
          {(['All', ...REPORT_STATUSES] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                statusFilter === status
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      {/* Reports Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-12 bg-slate-100 rounded-lg animate-pulse" />
            ))}
          </div>
        ) : filteredReports.length === 0 ? (
          <div className="p-12 text-center">
            <h3 className="font-display text-base font-semibold text-slate-900">
              {reports.length === 0 ? 'You have not submitted any reports yet' : 'No matching reports'}
            </h3>
            <p className="mt-1.5 text-sm text-slate-600 max-w-md mx-auto">
              {reports.length === 0
                ? 'Submit a campus issue report to track its AI triage summary and resolution progress here.'
                : 'Try adjusting your search keywords or status filter.'}
            </p>
            {reports.length === 0 && (
              <Link
                to="/submit-report"
                className="mt-5 inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg"
              >
                <FilePlus2 className="w-4 h-4" />
                <span>Submit Report</span>
              </Link>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-3 px-5">Issue, Summary &amp; Feedback</th>
                  <th className="py-3 px-4">Location</th>
                  <th className="py-3 px-4">Assigned Department</th>
                  <th className="py-3 px-4">Priority</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-5 text-right">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filteredReports.map((report) => (
                  <tr key={report.reportId} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3.5 px-5 max-w-md">
                      <Link
                        to={`/reports/${report.reportId}`}
                        className="font-semibold text-slate-900 hover:text-blue-700 block truncate"
                      >
                        {report.title}
                      </Link>
                      <p className="text-xs text-slate-500 mt-0.5 truncate">
                        {report.category} ·{' '}
                        <span
                          className={
                            report.analysisSource === 'gemini'
                              ? 'text-blue-700 font-medium'
                              : 'text-amber-800 font-medium'
                          }
                        >
                          {report.analysisSource === 'gemini' ? 'Gemini AI' : 'Rule-Based Analysis'}
                        </span>
                        : {report.aiSummary}
                      </p>
                      {report.proposedSolution && (
                        <p className="text-xs text-slate-600 mt-0.5 truncate">
                          <span className="font-medium text-slate-700">Proposed Solution:</span>{' '}
                          {report.proposedSolution}
                        </p>
                      )}
                      {report.expectedNextAction && (
                        <p className="text-xs text-slate-500 mt-0.5 truncate">
                          <span className="font-medium text-slate-700">Next Action:</span>{' '}
                          {report.expectedNextAction}
                        </p>
                      )}
                      {(report.adminFeedback || report.resolutionNote) && (
                        <p className="text-xs text-blue-800 mt-1 truncate">
                          {report.resolutionNote
                            ? `Resolution: ${report.resolutionNote}`
                            : `Admin Feedback: ${report.adminFeedback}`}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-700 whitespace-nowrap">
                      {report.location}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-700 whitespace-nowrap">
                      <span>{report.assignedDepartment}</span>
                      {report.assignedDepartment === 'Unassigned' && (
                        <span className="block text-[11px] text-blue-700">
                          Suggested: {report.suggestedDepartment}
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <PriorityLabel priority={report.priority} score={report.priorityScore} />
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <StatusLabel status={report.status} />
                      <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                        {report.statusHistory.length}{' '}
                        {report.statusHistory.length === 1 ? 'update' : 'updates'}
                      </p>
                    </td>
                    <td className="py-3.5 px-5 text-right text-xs text-slate-500 font-mono tabular-nums whitespace-nowrap">
                      {formatShortDate(report.updatedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
