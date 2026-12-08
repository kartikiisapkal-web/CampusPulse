import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Brain,
  ClipboardList,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DashboardLayout } from '../components/DashboardLayout.tsx';
import { formatShortDate, PriorityLabel, StatusLabel } from '../components/StatusText.tsx';
import { useReports } from '../context/ReportsContext.tsx';
import { computeCampusAnalytics } from '../lib/analytics.ts';

export function AdminDashboardPage() {
  const { reports, loading, error } = useReports();
  const analytics = useMemo(() => computeCampusAnalytics(reports), [reports]);
  const recentReports = useMemo(() => reports.slice(0, 8), [reports]);

  return (
    <DashboardLayout
      title="Administrator Dashboard"
      breadcrumb="CampusPulse / Administration / Overview"
      action={
        <Link
          to="/intelligence"
          className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
        >
          <Brain className="w-4 h-4" />
          <span>Campus Intelligence</span>
        </Link>
      }
    >
      {error && (
        <div
          role="alert"
          className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-800 flex items-start gap-3"
        >
          <AlertCircle className="w-5 h-5 shrink-0 text-red-600 mt-0.5" />
          <div>
            <p className="font-semibold">Error loading campus reports</p>
            <p className="text-xs mt-1 break-words">{error}</p>
          </div>
        </div>
      )}

      {/* KPI Strip: Total, Pending, In Progress, Resolved, Critical & High */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Total Reports</p>
          <p className="mt-2 font-display text-3xl font-bold text-slate-900 tabular-nums">
            {loading ? '—' : analytics.totalReports}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {analytics.totalAffectedEstimate.toLocaleString()} est. affected
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Submitted &amp; Review</p>
          <p className="mt-2 font-display text-3xl font-bold text-amber-700 tabular-nums">
            {loading ? '—' : analytics.pendingReports}
          </p>
          <p className="mt-1 text-xs text-slate-500">Awaiting department triage</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Assigned &amp; Active</p>
          <p className="mt-2 font-display text-3xl font-bold text-blue-700 tabular-nums">
            {loading ? '—' : analytics.inProgressReports}
          </p>
          <p className="mt-1 text-xs text-slate-500">Assigned or in progress</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Resolved Reports</p>
          <p className="mt-2 font-display text-3xl font-bold text-emerald-700 tabular-nums">
            {loading ? '—' : analytics.resolvedReports}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {analytics.resolutionRate}% resolution rate
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Critical &amp; High Priority</p>
          <p className="mt-2 font-display text-3xl font-bold text-red-700 tabular-nums">
            {loading ? '—' : analytics.criticalAndHighCount}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {analytics.unresolvedHighPriority.length} unresolved
          </p>
        </div>
      </section>

      {loading ? (
        <div className="grid lg:grid-cols-2 gap-6 mb-6">
          <div className="h-72 bg-white border border-slate-200 rounded-xl animate-pulse" />
          <div className="h-72 bg-white border border-slate-200 rounded-xl animate-pulse" />
        </div>
      ) : (
        <>
          {reports.length === 0 && (
            <section className="bg-white border border-slate-200 rounded-xl p-5 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <ClipboardList className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
                <div>
                  <h2 className="font-display text-sm font-semibold text-slate-900">
                    No live campus reports in Firestore yet
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-600">
                    All charts below are connected to live Firestore data and populate automatically as reports are submitted.
                  </p>
                </div>
              </div>
              <Link
                to="/submit-report"
                className="inline-flex items-center justify-center px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg whitespace-nowrap shrink-0"
              >
                Submit First Report
              </Link>
            </section>
          )}
          {/* Charts Row 1: Category Distribution & Priority Distribution */}
          <section className="grid lg:grid-cols-12 gap-6 mb-6">
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
              <div className="mb-4">
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Category-Wise Report Distribution
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Report volume across campus infrastructure domains
                </p>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={analytics.categoryStats}
                    margin={{ top: 8, right: 12, left: -16, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis
                      dataKey="shortName"
                      tick={{ fontSize: 11, fill: '#475569' }}
                      axisLine={{ stroke: '#CBD5E1' }}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: '#475569' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        border: '1px solid #CBD5E1',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="count" name="Total Reports" fill="#1D4ED8" radius={[4, 4, 0, 0]} maxBarSize={38} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
              <div className="mb-4">
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Priority Distribution
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Calculated via the 4-factor explainable priority engine
                </p>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={analytics.priorityStats}
                    layout="vertical"
                    margin={{ top: 8, right: 20, left: 10, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                    <XAxis
                      type="number"
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: '#475569' }}
                      axisLine={{ stroke: '#CBD5E1' }}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="priority"
                      width={68}
                      tick={{ fontSize: 12, fill: '#0F172A', fontWeight: 500 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        border: '1px solid #CBD5E1',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="count" name="Reports" radius={[0, 4, 4, 0]} maxBarSize={28}>
                      {analytics.priorityStats.map((entry) => (
                        <Cell key={entry.priority} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </section>

          {/* Chart Row 2: Campus Issue Trends */}
          <section className="bg-white border border-slate-200 rounded-xl p-6 mb-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Campus Issue Trends (7-Day Activity)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Daily incoming reports compared against resolved cases
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-blue-700 inline-block" />
                  Submitted
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600 inline-block" />
                  Resolved
                </span>
              </div>
            </div>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={analytics.trendPoints}
                  margin={{ top: 8, right: 16, left: -16, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="dateLabel"
                    tick={{ fontSize: 11, fill: '#475569' }}
                    axisLine={{ stroke: '#CBD5E1' }}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: '#475569' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #CBD5E1',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="submitted"
                    name="Submitted"
                    stroke="#1D4ED8"
                    fill="#DBEAFE"
                    strokeWidth={2}
                  />
                  <Area
                    type="monotone"
                    dataKey="resolved"
                    name="Resolved"
                    stroke="#16A34A"
                    fill="#DCFCE7"
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Recent Reports Table */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Recent Campus Reports
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Click any report to inspect AI triage notes, priority reasoning, and update resolution status
                </p>
              </div>
              <Link
                to="/all-reports"
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-900 whitespace-nowrap"
              >
                <span>Manage all ({analytics.totalReports})</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                    <th className="py-3 px-5">Report</th>
                    <th className="py-3 px-4">Location</th>
                    <th className="py-3 px-4">Department</th>
                    <th className="py-3 px-4">Priority</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Date</th>
                    <th className="py-3 px-5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {recentReports.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 px-5 text-center text-xs text-slate-500">
                        No campus reports submitted yet. New reports will appear here automatically.
                      </td>
                    </tr>
                  ) : (
                    recentReports.map((report) => (
                      <tr key={report.reportId} className="hover:bg-slate-50 transition-colors">
                        <td className="py-3.5 px-5 max-w-sm">
                          <Link
                            to={`/reports/${report.reportId}`}
                            className="font-semibold text-slate-900 hover:text-blue-700 block truncate"
                          >
                            {report.title}
                          </Link>
                          <p className="text-xs text-slate-500 truncate mt-0.5">
                            {report.category} · {report.reporterName} ·{' '}
                            <span
                              className={
                                report.analysisSource === 'gemini'
                                  ? 'text-blue-700 font-medium'
                                  : 'text-amber-800 font-medium'
                              }
                            >
                              {report.analysisProvider}
                            </span>
                          </p>
                          {report.proposedSolution && (
                            <p className="text-xs text-slate-600 truncate mt-0.5">
                              <span className="font-medium text-slate-700">Proposed solution:</span>{' '}
                              {report.proposedSolution}
                            </p>
                          )}
                          {report.expectedNextAction && (
                            <p className="text-xs text-blue-800 truncate mt-0.5">
                              <span className="font-medium">Next action:</span>{' '}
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
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </DashboardLayout>
  );
}
