import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Brain,
  Building2,
  CheckCircle2,
  Lightbulb,
  Loader2,
  Send,
} from 'lucide-react';
import { DashboardLayout } from '../components/DashboardLayout.tsx';
import { PriorityLabel } from '../components/StatusText.tsx';
import { useReports } from '../context/ReportsContext.tsx';
import {
  FIELD_LIMITS,
  ISSUE_CATEGORIES,
  SEVERITY_LEVELS,
  type CampusReport,
  type IssueCategory,
  type ReportAnalysisResponse,
  type SeverityLevel,
} from '../types/index.ts';

const COMMON_LOCATIONS = [
  'Computer Lab 2, Engineering Block B',
  'Academic Wing A, 3rd Floor',
  'Central Library, Reading Hall',
  'Central Canteen',
  'Electronics Lab 1, Engineering Block B',
  'Lecture Hall 102, Academic Wing A',
];

export function SubmitReportPage() {
  const { submitReport } = useReports();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [category, setCategory] = useState<IssueCategory>('Wi-Fi & Internet');
  const [severity, setSeverity] = useState<SeverityLevel>('Medium');
  const [affectedPeople, setAffectedPeople] = useState('');

  const [validationError, setValidationError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submittedResult, setSubmittedResult] = useState<{
    report: CampusReport;
    analysis: ReportAnalysisResponse;
  } | null>(null);

  const validate = (): string | null => {
    const t = title.trim();
    const d = description.trim();
    const l = location.trim();
    const affectedText = affectedPeople.trim();
    const affected = affectedText === '' ? 0 : Number(affectedText);

    if (t.length < FIELD_LIMITS.TITLE_MIN || t.length > FIELD_LIMITS.TITLE_MAX) {
      return `Issue title must be between ${FIELD_LIMITS.TITLE_MIN} and ${FIELD_LIMITS.TITLE_MAX} characters.`;
    }
    if (d.length < FIELD_LIMITS.DESCRIPTION_MIN || d.length > FIELD_LIMITS.DESCRIPTION_MAX) {
      return `Please provide a detailed description (${FIELD_LIMITS.DESCRIPTION_MIN}–${FIELD_LIMITS.DESCRIPTION_MAX} characters).`;
    }
    if (l.length < FIELD_LIMITS.LOCATION_MIN || l.length > FIELD_LIMITS.LOCATION_MAX) {
      return `Please specify the campus location or building (${FIELD_LIMITS.LOCATION_MIN}–${FIELD_LIMITS.LOCATION_MAX} characters).`;
    }
    if (
      affectedText !== '' &&
      (!Number.isFinite(affected) ||
        affected < 1 ||
        affected > FIELD_LIMITS.AFFECTED_MAX)
    ) {
      return `Estimated affected students must be between 1 and ${FIELD_LIMITS.AFFECTED_MAX}, or leave blank if unknown.`;
    }
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    const err = validate();
    if (err) {
      setValidationError(err);
      return;
    }

    setSubmitting(true);
    try {
      const affectedValue =
        affectedPeople.trim() === '' ? 0 : Math.round(Number(affectedPeople.trim()));
      const result = await submitReport({
        title: title.trim(),
        description: description.trim(),
        location: location.trim(),
        category,
        severity,
        affectedPeople: affectedValue,
      });
      setSubmittedResult(result);
      setTitle('');
      setDescription('');
      setLocation('');
      setAffectedPeople('');
      setSeverity('Medium');
    } catch (submitErr) {
      let message = 'Could not submit the campus report. Please try again.';
      if (submitErr instanceof Error) {
        message = submitErr.message;
        try {
          const parsed = JSON.parse(submitErr.message) as {
            error?: string;
            operationType?: string;
            path?: string;
          };
          if (parsed?.error && parsed?.operationType) {
            message = `Could not save report (${parsed.operationType} ${parsed.path ?? 'reports'}): ${parsed.error}`;
          }
        } catch {
          // Use raw Error.message when not JSON-wrapped
        }
      }
      setValidationError(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardLayout
      title="Submit Campus Issue Report"
      breadcrumb="CampusPulse / New Report"
    >
      {submittedResult ? (
        <div className="max-w-3xl bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          <div className="flex items-start gap-3 pb-5 border-b border-slate-200">
            <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <h2 className="font-display text-xl font-bold text-slate-900">
                {submittedResult.analysis.analysisSource === 'gemini'
                  ? 'Report Submitted & Analyzed by Gemini AI'
                  : 'Report Submitted (Rule-Based Analysis Applied)'}
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Your report <strong>&ldquo;{submittedResult.report.title}&rdquo;</strong> has been saved with status <strong>{submittedResult.report.status}</strong> and queued for campus administration.
              </p>
            </div>
          </div>

          {submittedResult.analysis.analysisSource === 'rule-fallback' && (
            <div
              role="status"
              className="mt-5 p-4 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-950 flex items-start gap-2.5"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 text-amber-700 mt-0.5" />
              <div>
                <p className="font-semibold">Gemini AI Unavailable — Rule-Based Analysis Used</p>
                <p className="mt-1 leading-relaxed text-amber-900">
                  {submittedResult.analysis.fallbackNotice ||
                    'Gemini AI was unavailable. The summary, department recommendation, and proposed solution below were generated by CampusPulse Rule-Based Analysis, not Gemini AI.'}
                </p>
              </div>
            </div>
          )}

          {/* Proposed Solution & Expected Next Action Highlight */}
          <div className="mt-5 p-4 rounded-lg bg-blue-50/70 border border-blue-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-blue-950">
                <Lightbulb className="w-4 h-4 text-blue-700 shrink-0" />
                <span>Proposed Solution</span>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-900">
                <Building2 className="w-3.5 h-3.5 text-blue-700" />
                <span>Recommended Dept: {submittedResult.report.suggestedDepartment}</span>
              </span>
            </div>
            <p className="text-sm text-slate-800 leading-relaxed">
              {submittedResult.report.proposedSolution}
            </p>
            {submittedResult.report.expectedNextAction && (
              <div className="pt-2.5 border-t border-blue-200/80">
                <p className="text-xs font-semibold text-blue-950">
                  Expected Next Action ({submittedResult.report.suggestedDepartment} Department)
                </p>
                <p className="mt-1 text-xs text-slate-800 leading-relaxed">
                  {submittedResult.report.expectedNextAction}
                </p>
              </div>
            )}
            <p className="text-[11px] text-slate-500">
              Recommendation only — this report remains &ldquo;{submittedResult.report.status}&rdquo; and is never considered resolved until confirmed by a campus administrator.
            </p>
          </div>

          <div className="mt-6 grid sm:grid-cols-2 gap-6">
            <div>
              <p className="text-xs font-medium text-slate-500">Analysis Source</p>
              <p className="mt-1 text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                {submittedResult.analysis.analysisSource === 'gemini' ? (
                  <>
                    <Brain className="w-4 h-4 text-blue-700 shrink-0" />
                    <span>
                      Google Gemini AI
                      {submittedResult.analysis.modelUsed
                        ? ` (${submittedResult.analysis.modelUsed})`
                        : ''}
                    </span>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                    <span className="text-amber-900">Rule-Based Analysis (Not Gemini AI)</span>
                  </>
                )}
              </p>

              <p className="mt-4 text-xs font-medium text-slate-500">
                Category, Location &amp; Urgency
              </p>
              <p className="mt-1 text-sm text-slate-800">
                <strong>{submittedResult.analysis.category}</strong> · {submittedResult.report.location} ·{' '}
                <strong>{submittedResult.analysis.urgency} Urgency</strong>
              </p>
              {submittedResult.analysis.urgencyReason && (
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  <span className="font-medium text-slate-700">Urgency Reason:</span>{' '}
                  {submittedResult.analysis.urgencyReason}
                </p>
              )}
              <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
                Affected students:{' '}
                {submittedResult.report.affectedPeople > 0
                  ? submittedResult.report.affectedPeople
                  : 'Not specified'}
              </p>

              <p className="mt-4 text-xs font-medium text-slate-500">
                {submittedResult.analysis.analysisSource === 'gemini'
                  ? 'Gemini AI Problem Summary'
                  : 'Rule-Based Analysis Problem Summary'}
              </p>
              <p className="mt-1 text-sm text-slate-700 leading-relaxed">
                {submittedResult.analysis.summary}
              </p>

              {submittedResult.analysis.suggestedActions.length > 0 && (
                <div className="mt-4">
                  <p className="text-xs font-medium text-slate-500">
                    Practical Steps to Solve This Issue
                  </p>
                  <ol className="mt-1.5 space-y-1.5 text-xs text-slate-700">
                    {submittedResult.analysis.suggestedActions.map((act, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="font-mono font-semibold text-blue-700">
                          0{idx + 1}.
                        </span>
                        <span>{act}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}

              {submittedResult.analysis.keywords && submittedResult.analysis.keywords.length > 0 && (
                <div className="mt-4">
                  <p className="text-xs font-medium text-slate-500">Extracted Keywords</p>
                  <p className="mt-1 text-xs font-mono text-slate-700">
                    {submittedResult.analysis.keywords.join(' · ')}
                  </p>
                </div>
              )}
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200">
                <span className="text-xs font-medium text-slate-600">Calculated Priority</span>
                <PriorityLabel
                  priority={submittedResult.analysis.priority}
                  score={submittedResult.analysis.priorityScore}
                />
              </div>
              <ul className="mt-3 space-y-1.5 text-xs text-slate-600 font-mono tabular-nums">
                {submittedResult.analysis.priorityReasons.map((reason, idx) => (
                  <li key={idx}>• {reason}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="mt-6 pt-5 border-t border-slate-200 flex flex-wrap items-center gap-3">
            <Link
              to={`/reports/${submittedResult.report.reportId}`}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
            >
              <span>View Full Report Details</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <button
              type="button"
              onClick={() => setSubmittedResult(null)}
              className="px-4 py-2.5 text-sm font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg transition-colors"
            >
              Submit Another Issue
            </button>
          </div>
        </div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSubmit}
            noValidate
            className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5"
          >
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900">
                Report Details
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Describe what is happening clearly and accurately. AI analysis relies strictly on the facts you provide.
              </p>
            </div>

            {validationError && (
              <div
                role="alert"
                className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2.5"
              >
                <AlertCircle className="w-4 h-4 shrink-0 text-red-600 mt-0.5" />
                <span>{validationError}</span>
              </div>
            )}

            <div>
              <label htmlFor="issue-title" className="block text-xs font-medium text-slate-700 mb-1.5">
                Issue Title <span className="text-red-600">*</span>
              </label>
              <input
                id="issue-title"
                type="text"
                required
                minLength={FIELD_LIMITS.TITLE_MIN}
                maxLength={FIELD_LIMITS.TITLE_MAX}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Wi-Fi repeatedly disconnecting during lectures in Lab 2"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
              />
              <p className="mt-1 text-xs text-slate-400 tabular-nums">
                {title.trim().length} / {FIELD_LIMITS.TITLE_MAX} characters
              </p>
            </div>

            <div>
              <label htmlFor="issue-desc" className="block text-xs font-medium text-slate-700 mb-1.5">
                Detailed Description <span className="text-red-600">*</span>
              </label>
              <textarea
                id="issue-desc"
                rows={5}
                required
                minLength={FIELD_LIMITS.DESCRIPTION_MIN}
                maxLength={FIELD_LIMITS.DESCRIPTION_MAX}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Include when the issue started, what equipment or area is affected, and how it disrupts classes or campus life."
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 resize-y"
              />
              <p className="mt-1 text-xs text-slate-400 tabular-nums">
                {description.trim().length} / {FIELD_LIMITS.DESCRIPTION_MAX} characters (minimum {FIELD_LIMITS.DESCRIPTION_MIN})
              </p>
            </div>

            <div>
              <label htmlFor="issue-location" className="block text-xs font-medium text-slate-700 mb-1.5">
                Campus Location or Building <span className="text-red-600">*</span>
              </label>
              <input
                id="issue-location"
                type="text"
                required
                minLength={FIELD_LIMITS.LOCATION_MIN}
                maxLength={FIELD_LIMITS.LOCATION_MAX}
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g., Computer Lab 2, Engineering Block B"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {COMMON_LOCATIONS.map((loc) => (
                  <button
                    key={loc}
                    type="button"
                    onClick={() => setLocation(loc)}
                    className="px-2.5 py-1 text-xs text-slate-600 bg-slate-100 hover:bg-slate-200 rounded transition-colors"
                  >
                    {loc}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="issue-category" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Category <span className="text-red-600">*</span>
                </label>
                <select
                  id="issue-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as IssueCategory)}
                  className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                >
                  {ISSUE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="issue-severity" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Severity Level <span className="text-red-600">*</span>
                </label>
                <select
                  id="issue-severity"
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value as SeverityLevel)}
                  className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                >
                  {SEVERITY_LEVELS.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {lvl}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="issue-affected" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Affected Students (Optional)
                </label>
                <input
                  id="issue-affected"
                  type="number"
                  min={1}
                  max={FIELD_LIMITS.AFFECTED_MAX}
                  value={affectedPeople}
                  onChange={(e) => setAffectedPeople(e.target.value)}
                  placeholder="Optional (e.g., 25)"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                />
              </div>
            </div>

            <div className="pt-2 flex items-center justify-end gap-3">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Analyzing &amp; Saving Report…</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>Submit Report for Analysis</span>
                  </>
                )}
              </button>
            </div>
          </form>

          <aside className="lg:col-span-4 space-y-5">
            <div className="bg-white border border-slate-200 rounded-xl p-6">
              <h3 className="font-display text-sm font-semibold text-slate-900">
                What happens after submission
              </h3>
              <ol className="mt-3 space-y-3 text-xs text-slate-600 leading-relaxed">
                <li>
                  <strong className="text-slate-900">1. Report Analysis &amp; Proposed Solution:</strong> Google Gemini AI (or our automatic Rule-Based Analysis engine when Gemini is unavailable) summarizes your report, suggests the responsible campus department, and proposes a practical solution.
                </li>
                <li>
                  <strong className="text-slate-900">2. Explainable Priority Scoring:</strong> Severity (36 pts), affected students if provided (up to 30 pts), analyzed urgency (26 pts), and recurrence (8 pts) compute a transparent priority score with a clear reason.
                </li>
                <li>
                  <strong className="text-slate-900">3. Live Resolution Tracking:</strong> Saved directly to Cloud Firestore so you can monitor status changes, department assignment, admin feedback, and resolution notes in real time.
                </li>
              </ol>
            </div>
          </aside>
        </div>
      )}
    </DashboardLayout>
  );
}
