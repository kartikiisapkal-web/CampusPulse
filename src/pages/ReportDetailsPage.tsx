import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Brain,
  Building2,
  CheckCircle2,
  Clock,
  CopyCheck,
  Lightbulb,
  Loader2,
  MessageSquareText,
  Save,
  SlidersHorizontal,
} from 'lucide-react';
import { DashboardLayout } from '../components/DashboardLayout.tsx';
import { formatDateTime, PriorityLabel, StatusLabel } from '../components/StatusText.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useReports } from '../context/ReportsContext.tsx';
import { buildHistoryEntryNote, getCampusReportById } from '../lib/reportsService.ts';
import {
  CAMPUS_DEPARTMENTS,
  FIELD_LIMITS,
  REPORT_STATUSES,
  type CampusDepartment,
  type CampusReport,
  type ReportStatus,
} from '../types/index.ts';

export function ReportDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const { profile, demoMode } = useAuth();
  const { getReportByIdLocal, updateReportStatus } = useReports();

  const localMatch = id ? getReportByIdLocal(id) : undefined;
  const [fetchedReport, setFetchedReport] = useState<CampusReport | null>(null);
  const [loading, setLoading] = useState(!localMatch);
  const [loadError, setLoadError] = useState<string | null>(null);

  const report = localMatch ?? fetchedReport;
  const isAdmin = profile?.role === 'admin';

  const [status, setStatus] = useState<ReportStatus>(report?.status ?? 'Submitted');
  const [assignedDepartment, setAssignedDepartment] = useState<CampusDepartment>(
    report?.assignedDepartment ?? 'Unassigned',
  );
  const [adminFeedback, setAdminFeedback] = useState(report?.adminFeedback ?? '');
  const [resolutionNote, setResolutionNote] = useState(report?.resolutionNote ?? '');
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (report) {
      setStatus(report.status);
      setAssignedDepartment(report.assignedDepartment);
      setAdminFeedback(report.adminFeedback);
      setResolutionNote(report.resolutionNote);
    }
  }, [
    report?.reportId,
    report?.status,
    report?.assignedDepartment,
    report?.adminFeedback,
    report?.resolutionNote,
  ]);

  useEffect(() => {
    if (!id || localMatch || demoMode) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setLoadError(null);

    getCampusReportById(id)
      .then((docReport) => {
        if (!cancelled) {
          setFetchedReport(docReport);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : 'Unable to load report details.');
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [id, localMatch, demoMode]);

  const handleAdminSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!report || !isAdmin) return;

    setSaveError(null);
    setSaveMessage(null);
    setSaving(true);

    const payload = {
      status,
      assignedDepartment,
      adminFeedback,
      resolutionNote,
    };

    try {
      await updateReportStatus(report.reportId, payload);
      setSaveMessage('Department assignment, status, feedback, and status history saved.');
      if (fetchedReport) {
        const now = new Date();
        setFetchedReport({
          ...fetchedReport,
          status,
          assignedDepartment,
          adminFeedback: adminFeedback.trim(),
          resolutionNote: resolutionNote.trim(),
          statusHistory: [
            ...fetchedReport.statusHistory,
            {
              status,
              department: assignedDepartment,
              note: buildHistoryEntryNote(payload),
              updatedBy: profile?.name || 'Campus Administrator',
              timestamp: now.toISOString(),
            },
          ].slice(-FIELD_LIMITS.STATUS_HISTORY_MAX),
          updatedAt: now,
        });
      }
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to save administrator update.');
    } finally {
      setSaving(false);
    }
  };

  const backLink = isAdmin ? '/all-reports' : '/my-reports';
  const backLabel = isAdmin ? 'Back to All Reports' : 'Back to My Reports';

  return (
    <DashboardLayout
      title={report ? report.title : 'Report Details'}
      breadcrumb={`CampusPulse / Reports / ${id ?? ''}`}
      action={
        <Link
          to={backLink}
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{backLabel}</span>
        </Link>
      }
    >
      {loading ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 flex items-center gap-3 text-sm text-slate-600">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Loading report record…</span>
        </div>
      ) : loadError ? (
        <div
          role="alert"
          className="p-5 bg-red-50 border border-red-200 rounded-xl text-sm text-red-800 flex items-start gap-3"
        >
          <AlertCircle className="w-5 h-5 shrink-0 text-red-600 mt-0.5" />
          <div>
            <p className="font-semibold">Unable to access this report</p>
            <p className="text-xs mt-1 break-words">{loadError}</p>
          </div>
        </div>
      ) : !report ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <h2 className="font-display text-lg font-semibold text-slate-900">Report not found</h2>
          <p className="mt-1.5 text-sm text-slate-600">
            This report either does not exist or belongs to another student account.
          </p>
          <Link
            to={backLink}
            className="mt-5 inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg"
          >
            {backLabel}
          </Link>
        </div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Primary Column: Report Info, AI Analysis & Status History */}
          <div className="lg:col-span-8 space-y-6">
            <section className="bg-white border border-slate-200 rounded-xl p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                  <span className="font-medium text-slate-800">{report.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{report.location}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{report.reportId}</span>
                </div>
                <div className="flex items-center gap-4">
                  <PriorityLabel priority={report.priority} score={report.priorityScore} />
                  <StatusLabel status={report.status} />
                </div>
              </div>

              <h2 className="mt-4 font-display text-xl font-bold text-slate-900">
                {report.title}
              </h2>

              <p className="mt-3 text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                {report.description}
              </p>

              <dl className="mt-6 pt-5 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-5 gap-4 text-xs">
                <div>
                  <dt className="text-slate-500">Reported By</dt>
                  <dd className="mt-1 font-medium text-slate-900">{report.reporterName}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Assigned Department</dt>
                  <dd className="mt-1 font-medium text-slate-900">
                    {report.assignedDepartment}
                    {report.assignedDepartment === 'Unassigned' && (
                      <span className="block text-[11px] font-normal text-blue-700">
                        Suggested: {report.suggestedDepartment}
                      </span>
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Reported Severity</dt>
                  <dd className="mt-1 font-medium text-slate-900">{report.severity}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Affected Students</dt>
                  <dd className="mt-1 font-mono tabular-nums font-medium text-slate-900">
                    {report.affectedPeople > 0 ? `${report.affectedPeople} people` : 'Not specified'}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Submitted</dt>
                  <dd className="mt-1 font-mono tabular-nums text-slate-900">
                    {formatDateTime(report.createdAt)}
                  </dd>
                </div>
              </dl>
            </section>

            {/* Triage Analysis Panel (Gemini AI or Clearly Labelled Rule-Based Analysis) */}
            <section className="bg-white border border-slate-200 rounded-xl p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-200">
                <div className="flex items-center gap-2">
                  {report.analysisSource === 'gemini' ? (
                    <Brain className="w-5 h-5 text-blue-700" />
                  ) : (
                    <AlertTriangle className="w-5 h-5 text-amber-700" />
                  )}
                  <h3 className="font-display text-base font-semibold text-slate-900">
                    {report.analysisSource === 'gemini'
                      ? 'Gemini AI Triage Analysis'
                      : 'Rule-Based Analysis (Gemini AI Unavailable)'}
                  </h3>
                </div>
                <span
                  className={`text-xs font-mono ${
                    report.analysisSource === 'gemini' ? 'text-blue-700' : 'text-amber-800'
                  }`}
                >
                  {report.analysisSource === 'gemini'
                    ? 'Source: Google Gemini AI'
                    : 'Source: Rule-Based Analysis (Not Gemini AI)'}
                </span>
              </div>

              {report.analysisSource === 'rule-fallback' && (
                <div
                  role="status"
                  className="mt-4 p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-950"
                >
                  <strong>Gemini AI was unavailable during submission:</strong> The summary, urgency estimate, suggested department, and proposed solution below were generated by CampusPulse&apos;s deterministic Rule-Based Analysis engine, not Gemini AI.
                </div>
              )}

              <div className="mt-4 space-y-4">
                {/* Proposed Solution & Expected Next Action Highlight */}
                <div className="p-4 rounded-lg bg-blue-50/70 border border-blue-200 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-blue-950">
                      <Lightbulb className="w-4 h-4 text-blue-700 shrink-0" />
                      <span>Proposed Solution</span>
                    </div>
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-900">
                      <Building2 className="w-3.5 h-3.5 text-blue-700" />
                      <span>Recommended Department: {report.suggestedDepartment}</span>
                    </span>
                  </div>
                  <p className="text-sm text-slate-800 leading-relaxed">
                    {report.proposedSolution}
                  </p>
                  {report.expectedNextAction && (
                    <div className="pt-2.5 border-t border-blue-200/80">
                      <p className="text-xs font-semibold text-blue-950">
                        Expected Next Action ({report.assignedDepartment !== 'Unassigned' ? report.assignedDepartment : report.suggestedDepartment} Department)
                      </p>
                      <p className="mt-1 text-sm text-slate-800 leading-relaxed">
                        {report.expectedNextAction}
                      </p>
                    </div>
                  )}
                  <p className="text-[11px] text-slate-500">
                    Recommended remediation plan — the issue is never considered resolved until verified and confirmed by a campus administrator.
                  </p>
                </div>

                <div>
                  <p className="text-xs font-medium text-slate-500">
                    {report.analysisSource === 'gemini'
                      ? 'Gemini AI Problem Summary'
                      : 'Rule-Based Analysis Problem Summary'}
                  </p>
                  <p className="mt-1 text-sm text-slate-800 leading-relaxed">{report.aiSummary}</p>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs font-medium text-slate-500">Main Problem Identified</p>
                    <p className="mt-1 text-sm text-slate-800">{report.aiMainProblem}</p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-500">
                      {report.analysisSource === 'gemini'
                        ? 'Gemini-Classified Category & Urgency'
                        : 'Rule-Based Category & Urgency'}
                    </p>
                    <p className="mt-1 text-sm text-slate-800">
                      {report.aiCategory} · <strong>{report.aiUrgency} Urgency</strong>
                    </p>
                  </div>
                </div>

                {report.urgencyReason && (
                  <div>
                    <p className="text-xs font-medium text-slate-500">Urgency Assessment Reason</p>
                    <p className="mt-1 text-sm text-slate-700 leading-relaxed">
                      {report.urgencyReason}
                    </p>
                  </div>
                )}

                <div>
                  <p className="text-xs font-medium text-slate-500">Analysis Reasoning</p>
                  <p className="mt-1 text-sm text-slate-700 leading-relaxed">{report.aiReasoning}</p>
                </div>

                <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
                  <div>
                    <p className="text-xs font-medium text-slate-500">Analysis Provider &amp; Status</p>
                    <p className="mt-1 text-xs font-mono text-slate-800">
                      {report.analysisProvider} · {report.analysisStatus}
                    </p>
                    <p className="mt-0.5 text-xs font-mono tabular-nums text-slate-400">
                      Analyzed {formatDateTime(report.analyzedAt)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-500">Important Keywords</p>
                    <p className="mt-1 text-xs font-mono text-slate-800">
                      {report.keywords.length > 0 ? report.keywords.join(' · ') : 'None extracted'}
                    </p>
                  </div>
                </div>

                <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
                    <CopyCheck className="w-4 h-4 text-blue-700" />
                    <span>
                      Duplicate Check:{' '}
                      {report.possibleDuplicate ? 'Possible Overlapping Report Detected' : 'No Duplicate Detected'}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">{report.duplicateReason}</p>
                </div>

                <div>
                  <p className="text-xs font-medium text-slate-500 mb-2">
                    Practical Resolution Steps ({report.suggestedActions.length})
                  </p>
                  <ul className="space-y-2">
                    {report.suggestedActions.map((action, index) => (
                      <li
                        key={index}
                        className="flex items-start gap-2.5 text-sm text-slate-700"
                      >
                        <span className="font-mono text-xs font-semibold text-blue-700 mt-0.5">
                          0{index + 1}.
                        </span>
                        <span>{action}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </section>

            {/* Report Status History Timeline */}
            <section className="bg-white border border-slate-200 rounded-xl p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-200">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-blue-700" />
                  <h3 className="font-display text-base font-semibold text-slate-900">
                    Report Status History
                  </h3>
                </div>
                <span className="text-xs font-mono tabular-nums text-slate-500">
                  {report.statusHistory.length}{' '}
                  {report.statusHistory.length === 1 ? 'event' : 'events'}
                </span>
              </div>

              <ol className="mt-5 relative border-l border-slate-200 ml-2.5 space-y-5">
                {report.statusHistory.map((entry, idx) => {
                  const isLatest = idx === report.statusHistory.length - 1;
                  const entryDate = new Date(entry.timestamp);
                  const dateLabel = Number.isNaN(entryDate.getTime())
                    ? entry.timestamp
                    : formatDateTime(entryDate);

                  return (
                    <li key={`${entry.timestamp}-${idx}`} className="pl-5 relative">
                      <span
                        className={`w-2.5 h-2.5 rounded-full absolute -left-[5.5px] top-1.5 border-2 border-white ${
                          entry.status === 'Resolved'
                            ? 'bg-emerald-600'
                            : entry.status === 'Rejected'
                              ? 'bg-rose-600'
                              : entry.status === 'In Progress'
                                ? 'bg-blue-600'
                                : entry.status === 'Assigned'
                                  ? 'bg-cyan-600'
                                  : entry.status === 'Under Review'
                                    ? 'bg-indigo-600'
                                    : isLatest
                                      ? 'bg-amber-600'
                                      : 'bg-slate-400'
                        }`}
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <StatusLabel status={entry.status} />
                          <span className="text-slate-300" aria-hidden="true">·</span>
                          <span className="font-medium text-slate-800">{entry.department}</span>
                        </div>
                        <span className="text-xs font-mono tabular-nums text-slate-500">
                          {dateLabel}
                        </span>
                      </div>
                      {entry.note && (
                        <p className="mt-1.5 text-sm text-slate-700 leading-relaxed">{entry.note}</p>
                      )}
                      <p className="mt-1 text-xs text-slate-500">Updated by {entry.updatedBy}</p>
                    </li>
                  );
                })}
              </ol>
            </section>
          </div>

          {/* Right Column: Priority Engine Breakdown + Admin Controls / Student Progress */}
          <div className="lg:col-span-4 space-y-6">
            <section className="bg-white border border-slate-200 rounded-xl p-6">
              <div className="flex items-center gap-2 pb-3 border-b border-slate-200">
                <SlidersHorizontal className="w-4 h-4 text-blue-700" />
                <h3 className="font-display text-sm font-semibold text-slate-900">
                  Explainable Priority Breakdown
                </h3>
              </div>

              <div className="mt-4 flex items-baseline justify-between">
                <PriorityLabel priority={report.priority} />
                <span className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                  {report.priorityScore}
                  <span className="text-sm font-normal text-slate-400">/100</span>
                </span>
              </div>

              <div className="mt-3 h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full ${
                    report.priority === 'Critical'
                      ? 'bg-red-600'
                      : report.priority === 'High'
                        ? 'bg-orange-500'
                        : report.priority === 'Medium'
                          ? 'bg-blue-600'
                          : 'bg-slate-400'
                  }`}
                  style={{ width: `${Math.min(100, Math.max(4, report.priorityScore))}%` }}
                />
              </div>

              <ul className="mt-4 space-y-2 text-xs text-slate-600">
                {report.priorityReasons.map((reason, idx) => (
                  <li key={idx} className="leading-relaxed">
                    • {reason}
                  </li>
                ))}
              </ul>
            </section>

            {/* Admin Controls OR Student Read-Only Tracking Panel */}
            {isAdmin ? (
              <section className="bg-white border border-slate-200 rounded-xl p-6">
                <h3 className="font-display text-sm font-semibold text-slate-900 pb-3 border-b border-slate-200">
                  Administrator Report Management
                </h3>

                {saveError && (
                  <div
                    role="alert"
                    className="mt-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800"
                  >
                    {saveError}
                  </div>
                )}

                {saveMessage && (
                  <div className="mt-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{saveMessage}</span>
                  </div>
                )}

                <form onSubmit={handleAdminSave} className="mt-4 space-y-4">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <label
                        htmlFor="admin-department"
                        className="block text-xs font-medium text-slate-700"
                      >
                        Assign Campus Department
                      </label>
                      {report.suggestedDepartment !== 'Unassigned' &&
                        assignedDepartment !== report.suggestedDepartment && (
                          <button
                            type="button"
                            onClick={() => {
                              setAssignedDepartment(report.suggestedDepartment);
                              if (status === 'Submitted' || status === 'Under Review') {
                                setStatus('Assigned');
                              }
                            }}
                            className="text-[11px] font-medium text-blue-700 hover:text-blue-900"
                          >
                            Use suggested ({report.suggestedDepartment})
                          </button>
                        )}
                    </div>
                    <select
                      id="admin-department"
                      value={assignedDepartment}
                      onChange={(e) => setAssignedDepartment(e.target.value as CampusDepartment)}
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                    >
                      {CAMPUS_DEPARTMENTS.map((dept) => (
                        <option key={dept} value={dept}>
                          {dept}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="admin-status" className="block text-xs font-medium text-slate-700 mb-1.5">
                      Resolution Status
                    </label>
                    <select
                      id="admin-status"
                      value={status}
                      onChange={(e) => setStatus(e.target.value as ReportStatus)}
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                    >
                      {REPORT_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="admin-feedback"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Admin Feedback (Visible to Student)
                    </label>
                    <textarea
                      id="admin-feedback"
                      rows={3}
                      maxLength={FIELD_LIMITS.ADMIN_FEEDBACK_MAX}
                      value={adminFeedback}
                      onChange={(e) => setAdminFeedback(e.target.value)}
                      placeholder="Share acknowledgment, scheduled maintenance window, or instructions for the student…"
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                    <p className="mt-1 text-xs text-slate-400 tabular-nums">
                      {adminFeedback.length} / {FIELD_LIMITS.ADMIN_FEEDBACK_MAX}
                    </p>
                  </div>

                  <div>
                    <label htmlFor="admin-note" className="block text-xs font-medium text-slate-700 mb-1.5">
                      Resolution Notes
                    </label>
                    <textarea
                      id="admin-note"
                      rows={3}
                      maxLength={FIELD_LIMITS.RESOLUTION_NOTE_MAX}
                      value={resolutionNote}
                      onChange={(e) => setResolutionNote(e.target.value)}
                      placeholder="Document inspection findings, parts replaced, or final completion confirmation…"
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                    <p className="mt-1 text-xs text-slate-400 tabular-nums">
                      {resolutionNote.length} / {FIELD_LIMITS.RESOLUTION_NOTE_MAX}
                    </p>
                  </div>

                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-lg transition-colors"
                  >
                    {saving ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Saving Update…</span>
                      </>
                    ) : (
                      <>
                        <Save className="w-4 h-4" />
                        <span>Save Assignment &amp; Update</span>
                      </>
                    )}
                  </button>
                </form>

                <p className="mt-3 text-xs text-slate-500 font-mono tabular-nums">
                  Last updated: {formatDateTime(report.updatedAt)}
                </p>
              </section>
            ) : (
              <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <h3 className="font-display text-sm font-semibold text-slate-900 pb-3 border-b border-slate-200">
                  Resolution Tracking
                </h3>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-slate-500">Current Status</span>
                  <StatusLabel status={report.status} />
                </div>

                <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                    <Building2 className="w-3.5 h-3.5 text-blue-700" />
                    <span>Assigned Department</span>
                  </div>
                  <p className="mt-1 text-sm font-semibold text-slate-900">
                    {report.assignedDepartment}
                  </p>
                  {report.assignedDepartment === 'Unassigned' && (
                    <p className="mt-0.5 text-xs text-blue-700">
                      Recommended: {report.suggestedDepartment}
                    </p>
                  )}
                </div>

                <div>
                  <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                    <MessageSquareText className="w-3.5 h-3.5 text-blue-700" />
                    <span>Admin Feedback</span>
                  </div>
                  <p className="mt-1.5 text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                    {report.adminFeedback
                      ? report.adminFeedback
                      : 'No administrator feedback has been posted yet.'}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100">
                  <p className="text-xs font-medium text-slate-500">Resolution Notes</p>
                  <p className="mt-1.5 text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                    {report.resolutionNote
                      ? report.resolutionNote
                      : 'Resolution notes will appear here once maintenance updates or closes this report.'}
                  </p>
                </div>

                <p className="pt-2 border-t border-slate-100 text-xs text-slate-400 font-mono tabular-nums">
                  Last updated {formatDateTime(report.updatedAt)}
                </p>
              </section>
            )}
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
