import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  Brain,
  Building2,
  CopyCheck,
  Loader2,
  MapPin,
  RefreshCw,
  TrendingUp,
} from 'lucide-react';
import {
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
import { PriorityLabel, StatusLabel } from '../components/StatusText.tsx';
import { useReports } from '../context/ReportsContext.tsx';
import { computeCampusAnalytics } from '../lib/analytics.ts';
import { requestServerCampusIntelligence } from '../lib/reportsService.ts';
import type { CampusIntelligenceResponse } from '../types/index.ts';

export function CampusIntelligencePage() {
  const { reports, loading, error } = useReports();
  const analytics = useMemo(() => computeCampusAnalytics(reports), [reports]);

  const [aiInsights, setAiInsights] = useState<CampusIntelligenceResponse | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const reportFingerprint = useMemo(
    () =>
      reports
        .map((r) => `${r.reportId}:${r.status}:${r.priorityScore}`)
        .join('|'),
    [reports],
  );

  const runIntelligenceSynthesis = useCallback(async () => {
    if (reports.length === 0) {
      setAiInsights(null);
      return;
    }
    setAiLoading(true);
    setAiError(null);
    try {
      const response = await requestServerCampusIntelligence(reports);
      setAiInsights(response);
    } catch (err) {
      setAiError(
        err instanceof Error ? err.message : 'Unable to synthesize campus intelligence recommendations.',
      );
    } finally {
      setAiLoading(false);
    }
  }, [reports]);

  useEffect(() => {
    if (!loading && reports.length > 0) {
      void runIntelligenceSynthesis();
    } else if (!loading && reports.length === 0) {
      setAiInsights(null);
    }
  }, [loading, reportFingerprint]);

  return (
    <DashboardLayout
      title="Campus Intelligence & Recommendations"
      breadcrumb="CampusPulse / Administration / Intelligence"
      action={
        <button
          type="button"
          disabled={aiLoading || reports.length === 0}
          onClick={runIntelligenceSynthesis}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
        >
          {aiLoading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Analyzing Data…</span>
            </>
          ) : (
            <>
              <RefreshCw className="w-4 h-4" />
              <span>
                {aiInsights?.source === 'rule-fallback' ? 'Retry Gemini AI' : 'Refresh AI Insights'}
              </span>
            </>
          )}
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

      {loading ? (
        <div className="space-y-4">
          <div className="h-32 bg-white border border-slate-200 rounded-xl animate-pulse" />
          <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />
        </div>
      ) : reports.length === 0 ? (
        <section className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <Brain className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <h2 className="font-display text-lg font-semibold text-slate-900">
            No report data available for intelligence analysis
          </h2>
          <p className="mt-1.5 text-sm text-slate-600 max-w-lg mx-auto">
            CampusPulse never fabricates statistics or demo metrics. Once students submit campus issue reports, this page automatically builds category, status, priority, and location analytics from actual Firestore records.
          </p>
        </section>
      ) : (
        <div className="space-y-6">
          {/* Deterministic KPI Strip computed strictly from stored records */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">Top Issue Category</p>
              <p className="mt-2 font-display text-lg font-bold text-slate-900 truncate">
                {analytics.topCategory ? analytics.topCategory.category : 'None'}
              </p>
              <p className="mt-1 text-xs text-slate-500 tabular-nums">
                {analytics.topCategory
                  ? `${analytics.topCategory.count} report(s) · ${analytics.topCategory.openCount} open`
                  : '0 reports'}
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">Pending Reports</p>
              <p className="mt-2 font-display text-3xl font-bold text-amber-700 tabular-nums">
                {analytics.pendingReports}
              </p>
              <p className="mt-1 text-xs text-slate-500 tabular-nums">
                {analytics.inProgressReports} in progress
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">Resolved Reports</p>
              <p className="mt-2 font-display text-3xl font-bold text-emerald-700 tabular-nums">
                {analytics.resolvedReports}
              </p>
              <p className="mt-1 text-xs text-slate-500 tabular-nums">
                {analytics.resolutionRate}% resolution rate
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">Unresolved High / Critical</p>
              <p className="mt-2 font-display text-3xl font-bold text-red-700 tabular-nums">
                {analytics.unresolvedHighPriority.length}
              </p>
              <p className="mt-1 text-xs text-slate-500 tabular-nums">
                {analytics.criticalOpenCount} Critical open
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">Repeated Problem Hotspots</p>
              <p className="mt-2 font-display text-3xl font-bold text-slate-900 tabular-nums">
                {analytics.repeatedLocations.length}
              </p>
              <p className="mt-1 text-xs text-slate-500 tabular-nums">
                {analytics.possibleDuplicates.length} duplicate-flagged
              </p>
            </div>
          </section>

          {/* Charts Row: Reports by Category, Status, and Priority */}
          <section className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
              <h2 className="font-display text-sm font-semibold text-slate-900">
                Reports by Category
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 mb-4">
                Live distribution across campus infrastructure domains
              </p>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={analytics.categoryStats}
                    margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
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
                    <Bar dataKey="count" name="Reports" fill="#1D4ED8" radius={[4, 4, 0, 0]} maxBarSize={32} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-3 bg-white border border-slate-200 rounded-xl p-6">
              <h2 className="font-display text-sm font-semibold text-slate-900">
                Reports by Status
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 mb-4">
                Current workflow distribution
              </p>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={analytics.statusStats}
                    margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis
                      dataKey="status"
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
                    <Bar dataKey="count" name="Reports" radius={[4, 4, 0, 0]} maxBarSize={36}>
                      {analytics.statusStats.map((entry) => (
                        <Cell key={entry.status} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6">
              <h2 className="font-display text-sm font-semibold text-slate-900">
                Reports by Priority
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 mb-4">
                Transparent rule-based priority breakdown
              </p>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={analytics.priorityStats}
                    layout="vertical"
                    margin={{ top: 8, right: 16, left: 6, bottom: 0 }}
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
                      width={64}
                      tick={{ fontSize: 11, fill: '#0F172A', fontWeight: 500 }}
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
                    <Bar dataKey="count" name="Reports" radius={[0, 4, 4, 0]} maxBarSize={24}>
                      {analytics.priorityStats.map((entry) => (
                        <Cell key={entry.priority} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </section>

          {/* Recommendations Panel (Gemini AI or Clearly Labelled Rule-Based Fallback) */}
          <section className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
              <div className="flex items-center gap-2.5">
                {aiInsights?.source === 'rule-fallback' ? (
                  <AlertTriangle className="w-5 h-5 text-amber-700" />
                ) : (
                  <Brain className="w-5 h-5 text-blue-700" />
                )}
                <div>
                  <h2 className="font-display text-base font-semibold text-slate-900">
                    {aiInsights?.source === 'gemini'
                      ? 'Gemini AI Campus Recommendations'
                      : aiInsights?.source === 'rule-fallback'
                        ? 'Rule-Based Analysis Campus Recommendations (Gemini Unavailable)'
                        : 'Campus Operations Recommendations'}
                  </h2>
                  <p className="text-xs text-slate-500">
                    Synthesized strictly from {reports.length} actual stored report(s)
                  </p>
                </div>
              </div>
              {aiInsights && (
                <span
                  className={`text-xs font-mono ${
                    aiInsights.source === 'gemini' ? 'text-blue-700' : 'text-amber-800'
                  }`}
                >
                  {aiInsights.source === 'gemini'
                    ? `Google Gemini AI${aiInsights.modelUsed ? ` · ${aiInsights.modelUsed}` : ''}`
                    : 'Rule-Based Analysis · Not Gemini AI'}
                </span>
              )}
            </div>

            {aiError && (
              <div className="mt-4 p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                {aiError}
              </div>
            )}

            {aiInsights?.source === 'rule-fallback' && (
              <div
                role="status"
                className="mt-4 p-4 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-amber-700 mt-0.5" />
                  <div>
                    <p className="font-semibold">Gemini AI Unavailable — Showing Rule-Based Analysis</p>
                    <p className="mt-1 text-amber-900 leading-relaxed">
                      {aiInsights.fallbackNotice ||
                        'Showing deterministic Rule-Based Analysis recommendations computed from actual Firestore reports.'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={aiLoading}
                  onClick={runIntelligenceSynthesis}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-amber-950 bg-white border border-amber-300 hover:bg-amber-100 disabled:opacity-50 rounded-md shrink-0 transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Retry Gemini AI</span>
                </button>
              </div>
            )}

            {aiLoading && !aiInsights ? (
              <div className="py-10 flex items-center justify-center gap-3 text-sm text-slate-600">
                <Loader2 className="w-4 h-4 animate-spin text-blue-700" />
                <span>Contacting Gemini AI (with bounded 503 retry handling)…</span>
              </div>
            ) : aiInsights ? (
              <div className="mt-5 space-y-5">
                <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
                  <p className="text-xs font-medium text-slate-500 mb-1">Executive Summary</p>
                  <p className="text-sm text-slate-800 leading-relaxed">
                    {aiInsights.executiveSummary}
                  </p>
                </div>

                <div className="grid md:grid-cols-2 gap-4">
                  {aiInsights.recommendations.map((rec, idx) => (
                    <div
                      key={idx}
                      className="border border-slate-200 rounded-xl p-5 flex flex-col justify-between bg-white"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-3">
                          <h3 className="font-display text-sm font-semibold text-slate-900">
                            {rec.title}
                          </h3>
                          <PriorityLabel priority={rec.urgency} />
                        </div>
                        <p className="mt-1 text-xs text-slate-500">
                          {rec.category} · {rec.affectedLocations.join(', ')}
                        </p>
                        <p className="mt-3 text-xs text-slate-700 leading-relaxed">
                          <strong className="text-slate-900">Observed Pattern:</strong> {rec.rationale}
                        </p>
                        <p className="mt-2 text-xs text-slate-700 leading-relaxed">
                          <strong className="text-slate-900">Recommended Action:</strong> {rec.actionPlan}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </section>

          {/* Structured Analytical Breakdown Grid */}
          <div className="grid lg:grid-cols-12 gap-6">
            {/* Most Affected Campus Locations */}
            <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6">
              <div className="flex items-center gap-2 pb-3 border-b border-slate-200">
                <MapPin className="w-4 h-4 text-blue-700" />
                <h2 className="font-display text-sm font-semibold text-slate-900">
                  Most Affected Campus Locations
                </h2>
              </div>

              {analytics.mostAffectedLocations.length === 0 ? (
                <p className="mt-4 text-xs text-slate-500">
                  No campus locations recorded yet.
                </p>
              ) : (
                <div className="mt-4 divide-y divide-slate-100">
                  {analytics.mostAffectedLocations.map((loc) => (
                    <div key={loc.location} className="py-3 first:pt-0 last:pb-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-slate-900">{loc.location}</p>
                        <span className="font-mono text-xs tabular-nums text-blue-700 font-medium">
                          {loc.totalAffected.toLocaleString()} affected
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        {loc.totalReports} report(s) ({loc.openReports} open) · {loc.categories.join(', ')}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Repeated Problem Locations */}
            <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6">
              <div className="flex items-center gap-2 pb-3 border-b border-slate-200">
                <Building2 className="w-4 h-4 text-blue-700" />
                <h2 className="font-display text-sm font-semibold text-slate-900">
                  Locations with Repeated Problems
                </h2>
              </div>

              {analytics.repeatedLocations.length === 0 ? (
                <p className="mt-4 text-xs text-slate-500">
                  No building or room has 2 or more logged reports yet.
                </p>
              ) : (
                <div className="mt-4 divide-y divide-slate-100">
                  {analytics.repeatedLocations.map((loc) => (
                    <div key={loc.location} className="py-3 first:pt-0 last:pb-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-slate-900">{loc.location}</p>
                        <span className="font-mono text-xs tabular-nums text-slate-700">
                          {loc.totalReports} reports ({loc.openReports} open)
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        Categories: {loc.categories.join(', ')} · Est. {loc.totalAffected} affected
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* High-Priority Unresolved Queue */}
            <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
              <div className="flex items-center gap-2 pb-3 border-b border-slate-200">
                <AlertTriangle className="w-4 h-4 text-red-600" />
                <h2 className="font-display text-sm font-semibold text-slate-900">
                  High-Priority Unresolved Problems
                </h2>
              </div>

              {analytics.unresolvedHighPriority.length === 0 ? (
                <p className="mt-4 text-xs text-slate-500">
                  All Critical and High priority campus reports are currently resolved.
                </p>
              ) : (
                <div className="mt-4 divide-y divide-slate-100">
                  {analytics.unresolvedHighPriority.map((rep) => (
                    <Link
                      key={rep.reportId}
                      to={`/reports/${rep.reportId}`}
                      className="block py-3 first:pt-0 last:pb-0 hover:bg-slate-50 -mx-2 px-2 rounded-lg transition-colors"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 truncate">{rep.title}</p>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {rep.location} · {rep.category} · {rep.assignedDepartment} · {rep.affectedPeople} affected
                          </p>
                        </div>
                        <div className="flex flex-col items-end gap-1 shrink-0">
                          <PriorityLabel priority={rep.priority} score={rep.priorityScore} />
                          <StatusLabel status={rep.status} />
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </section>

            {/* Repeated / Possible Duplicate Reports + Rising Categories */}
            <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-6">
              <div>
                <div className="flex items-center gap-2 pb-3 border-b border-slate-200">
                  <CopyCheck className="w-4 h-4 text-amber-700" />
                  <h2 className="font-display text-sm font-semibold text-slate-900">
                    Possible Duplicate Reports
                  </h2>
                </div>

                {analytics.possibleDuplicates.length === 0 ? (
                  <p className="mt-4 text-xs text-slate-500">
                    No overlapping or duplicate reports have been flagged.
                  </p>
                ) : (
                  <div className="mt-4 divide-y divide-slate-100">
                    {analytics.possibleDuplicates.map((rep) => (
                      <Link
                        key={rep.reportId}
                        to={`/reports/${rep.reportId}`}
                        className="block py-3 first:pt-0 last:pb-0 hover:bg-slate-50 -mx-2 px-2 rounded-lg transition-colors"
                      >
                        <p className="text-sm font-semibold text-slate-900 truncate">{rep.title}</p>
                        <p className="text-xs text-slate-500 mt-0.5">{rep.location}</p>
                        <p className="text-xs text-amber-800 mt-1">{rep.duplicateReason}</p>
                      </Link>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <div className="flex items-center gap-2 pb-3 border-b border-slate-200">
                  <TrendingUp className="w-4 h-4 text-blue-700" />
                  <h2 className="font-display text-sm font-semibold text-slate-900">
                    Active Category Trends
                  </h2>
                </div>
                {analytics.risingCategories.length === 0 ? (
                  <p className="mt-4 text-xs text-slate-500">No active category trends yet.</p>
                ) : (
                  <div className="mt-3 divide-y divide-slate-100">
                    {analytics.risingCategories.map((item) => (
                      <div key={item.category} className="py-2.5 first:pt-0 last:pb-0">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-semibold text-slate-900">{item.category}</p>
                          <span className="font-mono text-xs tabular-nums text-blue-700 font-medium">
                            {item.openCount} open
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500">{item.trendNote}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
