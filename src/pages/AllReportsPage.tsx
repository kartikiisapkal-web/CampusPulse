import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Download, RotateCcw, Search } from 'lucide-react';
import { DashboardLayout } from '../components/DashboardLayout.tsx';
import { formatShortDate, PriorityLabel, StatusLabel } from '../components/StatusText.tsx';
import { useReports } from '../context/ReportsContext.tsx';
import {
  CAMPUS_DEPARTMENTS,
  ISSUE_CATEGORIES,
  PRIORITY_LEVELS,
  REPORT_STATUSES,
  type CampusDepartment,
  type IssueCategory,
  type PriorityLevel,
  type ReportStatus,
} from '../types/index.ts';

export function AllReportsPage() {
  const { reports, loading, error } = useReports();

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'All' | IssueCategory>('All');
  const [departmentFilter, setDepartmentFilter] = useState<'All' | CampusDepartment>('All');
  const [priorityFilter, setPriorityFilter] = useState<'All' | PriorityLevel>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | ReportStatus>('All');
  const [locationFilter, setLocationFilter] = useState('All');
  const [sortBy, setSortBy] = useState<'priority' | 'newest'>('priority');

  const uniqueLocations = useMemo(() => {
    const locs = Array.from(new Set(reports.map((r) => r.location.trim()).filter(Boolean)));
    return locs.sort((a, b) => a.localeCompare(b));
  }, [reports]);

  const filteredReports = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = reports.filter((r) => {
      if (categoryFilter !== 'All' && r.category !== categoryFilter) return false;
      if (departmentFilter !== 'All' && r.assignedDepartment !== departmentFilter) return false;
      if (priorityFilter !== 'All' && r.priority !== priorityFilter) return false;
      if (statusFilter !== 'All' && r.status !== statusFilter) return false;
      if (locationFilter !== 'All' && r.location !== locationFilter) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.location.toLowerCase().includes(q) ||
        r.reporterName.toLowerCase().includes(q) ||
        r.assignedDepartment.toLowerCase().includes(q) ||
        r.suggestedDepartment.toLowerCase().includes(q) ||
        r.proposedSolution.toLowerCase().includes(q) ||
        r.expectedNextAction.toLowerCase().includes(q) ||
        r.aiSummary.toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'priority') {
        if (b.priorityScore !== a.priorityScore) return b.priorityScore - a.priorityScore;
      }
      return b.createdAt.getTime() - a.createdAt.getTime();
    });
  }, [
    reports,
    searchQuery,
    categoryFilter,
    departmentFilter,
    priorityFilter,
    statusFilter,
    locationFilter,
    sortBy,
  ]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    categoryFilter !== 'All' ||
    departmentFilter !== 'All' ||
    priorityFilter !== 'All' ||
    statusFilter !== 'All' ||
    locationFilter !== 'All';

  const resetFilters = () => {
    setSearchQuery('');
    setCategoryFilter('All');
    setDepartmentFilter('All');
    setPriorityFilter('All');
    setStatusFilter('All');
    setLocationFilter('All');
  };

  const handleExportCsv = () => {
    if (filteredReports.length === 0) return;
    const headers = [
      'Report ID',
      'Title',
      'Category',
      'Location',
      'Suggested Department',
      'Assigned Department',
      'Priority',
      'Priority Score',
      'Status',
      'Affected Students',
      'Reporter',
      'Analysis Source',
      'Urgency Reason',
      'Summary',
      'Proposed Solution',
      'Expected Next Action',
      'Admin Feedback',
      'Resolution Note',
      'Created At',
    ];
    const escapeCell = (val: string | number) => `"${String(val).replace(/"/g, '""')}"`;
    const rows = filteredReports.map((r) =>
      [
        r.reportId,
        r.title,
        r.category,
        r.location,
        r.suggestedDepartment,
        r.assignedDepartment,
        r.priority,
        r.priorityScore,
        r.status,
        r.affectedPeople > 0 ? r.affectedPeople : 'Not specified',
        r.reporterName,
        r.analysisProvider,
        r.urgencyReason,
        r.aiSummary,
        r.proposedSolution,
        r.expectedNextAction,
        r.adminFeedback,
        r.resolutionNote,
        r.createdAt.toISOString(),
      ]
        .map(escapeCell)
        .join(','),
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `campuspulse-reports-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <DashboardLayout
      title="All Campus Reports"
      breadcrumb="CampusPulse / Administration / All Reports"
      action={
        <button
          type="button"
          disabled={filteredReports.length === 0}
          onClick={handleExportCsv}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-100 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export CSV</span>
        </button>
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

      {/* Multi-Criteria Filter Bar */}
      <section className="bg-white border border-slate-200 rounded-xl p-4 mb-6 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-4 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search reports, reporters, departments, or summaries…"
              className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="md:col-span-2">
            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'All' | IssueCategory)}
              className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="All">All Categories</option>
              {ISSUE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              aria-label="Filter by department"
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value as 'All' | CampusDepartment)}
              className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="All">All Departments</option>
              {CAMPUS_DEPARTMENTS.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              aria-label="Filter by priority"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as 'All' | PriorityLevel)}
              className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="All">All Priorities</option>
              {[...PRIORITY_LEVELS].reverse().map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'All' | ReportStatus)}
              className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="All">All Statuses</option>
              {REPORT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 text-xs text-slate-600">
          <div className="flex flex-wrap items-center gap-3">
            <span className="tabular-nums">
              Showing <strong>{filteredReports.length}</strong> of <strong>{reports.length}</strong> campus reports
            </span>
            {uniqueLocations.length > 0 && (
              <select
                aria-label="Filter by location"
                value={locationFilter}
                onChange={(e) => setLocationFilter(e.target.value)}
                className="px-2.5 py-1 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="All">All Locations</option>
                {uniqueLocations.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setSortBy('priority')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                  sortBy === 'priority' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                Highest Priority
              </button>
              <button
                type="button"
                onClick={() => setSortBy('newest')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                  sortBy === 'newest' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                Most Recent
              </button>
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 text-blue-700 hover:text-blue-900 font-medium"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset filters</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Reports Data Grid */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-12 bg-slate-100 rounded-lg animate-pulse" />
            ))}
          </div>
        ) : filteredReports.length === 0 ? (
          <div className="p-12 text-center">
            <h3 className="font-display text-base font-semibold text-slate-900">
              No reports match the current filters
            </h3>
            <p className="mt-1.5 text-sm text-slate-600">
              {reports.length === 0
                ? 'No reports have been submitted to Firestore yet.'
                : 'Clear one or more filters to view additional campus issues.'}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="mt-4 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg"
              >
                Clear All Filters
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-3 px-5">Title &amp; Triage Source</th>
                  <th className="py-3 px-4">Location</th>
                  <th className="py-3 px-4">Department</th>
                  <th className="py-3 px-4">Priority</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Affected</th>
                  <th className="py-3 px-4 text-right">Submitted</th>
                  <th className="py-3 px-5 text-right">Action</th>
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
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                        <span>{report.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{report.reporterName}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            report.analysisSource === 'gemini'
                              ? 'text-blue-700 font-medium'
                              : 'text-amber-800 font-medium'
                          }
                        >
                          {report.analysisProvider}
                        </span>
                        {report.possibleDuplicate && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-amber-700 font-medium">Possible duplicate</span>
                          </>
                        )}
                      </div>
                      {report.proposedSolution && (
                        <p className="mt-1 text-xs text-slate-600 truncate">
                          <span className="font-medium text-slate-700">Proposed Solution:</span>{' '}
                          {report.proposedSolution}
                        </p>
                      )}
                      {report.expectedNextAction && (
                        <p className="mt-0.5 text-xs text-blue-800 truncate">
                          <span className="font-medium">Expected Next Action:</span>{' '}
                          {report.expectedNextAction}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-700 whitespace-nowrap">
                      {report.location}
                    </td>
                    <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                      <span
                        className={
                          report.assignedDepartment === 'Unassigned'
                            ? 'text-slate-400 italic'
                            : 'text-slate-800 font-medium'
                        }
                      >
                        {report.assignedDepartment}
                      </span>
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
                    </td>
                    <td className="py-3.5 px-4 text-right text-xs font-mono tabular-nums text-slate-700">
                      {report.affectedPeople > 0 ? report.affectedPeople : '—'}
                    </td>
                    <td className="py-3.5 px-4 text-right text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap">
                      {formatShortDate(report.createdAt)}
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <Link
                        to={`/reports/${report.reportId}`}
                        className="text-xs font-semibold text-blue-700 hover:text-blue-900"
                      >
                        Manage →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </DashboardLayout>
  );
}
