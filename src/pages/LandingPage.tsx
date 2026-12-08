import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  ClipboardList,
  FilePlus2,
  LayoutDashboard,
  MapPin,
  Users,
} from 'lucide-react';
import { PriorityLabel, StatusLabel } from '../components/StatusText.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { SAMPLE_DEMO_REPORTS } from '../lib/sampleData.ts';

type PreviewTab = 'student' | 'admin' | 'form';

const PREVIEW_STUDENT_REPORTS = SAMPLE_DEMO_REPORTS.filter(
  (r) => r.userId === 'sample-student-demo',
).slice(0, 3);

const PREVIEW_ADMIN_REPORTS = [...SAMPLE_DEMO_REPORTS]
  .sort((a, b) => b.priorityScore - a.priorityScore)
  .slice(0, 4);

const ISSUE_ROUTING = [
  { issue: 'Wi-Fi & Internet', examples: 'Dead zones, slow lab Wi-Fi, portal login issues', team: 'IT' },
  { issue: 'Water Supply', examples: 'Broken coolers, pipe leaks, low tap pressure', team: 'Plumbing' },
  { issue: 'Electricity', examples: 'Tripping breakers, flickering lights, faulty sockets', team: 'Electrical' },
  { issue: 'Classroom Maintenance', examples: 'Projectors, HDMI cables, fans, AC, broken desks', team: 'Maintenance' },
  { issue: 'Lab Equipment', examples: 'Faulty oscilloscopes, lab PCs, missing cables', team: 'Lab Technical' },
  { issue: 'Cleanliness & Sanitation', examples: 'Washroom upkeep, overflowing dustbins, spills', team: 'Housekeeping' },
  { issue: 'Canteen Overcrowding', examples: 'Long lunch queues, limited seating during breaks', team: 'Canteen' },
];

export function LandingPage() {
  const { enableDemoMode, profile, demoMode } = useAuth();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<PreviewTab>('student');
  const [selectedReportId, setSelectedReportId] = useState<string>(
    PREVIEW_STUDENT_REPORTS[0]?.reportId ?? '',
  );

  // Interactive preview form state
  const [previewTitle, setPreviewTitle] = useState('Wi-Fi disconnects during lab sessions');
  const [previewLocation, setPreviewLocation] = useState('Computer Lab 2, Block B');
  const [previewCategory, setPreviewCategory] = useState('Wi-Fi & Internet');
  const [previewSeverity, setPreviewSeverity] = useState<'Medium' | 'High' | 'Critical'>('High');

  const handleOpenDemo = (role: 'student' | 'admin') => {
    enableDemoMode(role);
    navigate(role === 'admin' ? '/admin' : '/student');
  };

  const selectedStudentReport =
    PREVIEW_STUDENT_REPORTS.find((r) => r.reportId === selectedReportId) ??
    PREVIEW_STUDENT_REPORTS[0];

  const isSignedInLive = Boolean(profile && !demoMode);
  const liveDashboardPath = profile?.role === 'admin' ? '/admin' : '/student';

  const previewScore =
    previewSeverity === 'Critical' ? 88 : previewSeverity === 'High' ? 68 : 44;
  const previewPriority =
    previewSeverity === 'Critical' ? 'Critical' : previewSeverity === 'High' ? 'High' : 'Medium';
  const previewDept =
    ISSUE_ROUTING.find((item) => item.issue === previewCategory)?.team ?? 'Maintenance';

  return (
    <div className="min-h-screen bg-white text-slate-900 flex flex-col">
      {/* 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <Link
            to="/"
            className="font-display text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            CampusPulse
          </Link>

          <nav
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
            aria-label="Primary navigation"
          >
            <a
              href="#how-it-works"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              How It Works
            </a>
            <a
              href="#issues"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Campus Issues
            </a>
            <a
              href="#priority"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Priority
            </a>
            <Link
              to="/register"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Register
            </Link>
          </nav>

          <div className="flex items-center shrink-0">
            <Link
              to={isSignedInLive ? liveDashboardPath : '/login'}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {isSignedInLive ? 'Open Dashboard' : 'Sign In'}
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section with Interactive App Preview */}
        <section className="bg-slate-50 border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16 lg:py-20">
            <div className="grid lg:grid-cols-12 gap-10 lg:gap-10 items-stretch">
              {/* Left Column: Simple, Direct Value Proposition & Working Actions */}
              <div className="lg:col-span-5 flex flex-col justify-center">
                <p className="text-sm font-medium text-blue-700 mb-3">
                  Student Campus Issue Tracker
                </p>

                <h1
                  className="font-display font-bold tracking-tight text-slate-900 leading-[1.1] max-w-lg"
                  style={{ fontSize: 'clamp(2.25rem, 4vw, 3.4rem)', textWrap: 'balance' }}
                >
                  Report Campus Problems. Track Solutions.
                </h1>

                <p className="mt-5 text-base text-slate-600 leading-relaxed max-w-lg">
                  Broken Wi-Fi in the lab, a leaking water cooler, or a faulty classroom projector?
                  Report it in under a minute, see which campus team picks it up, and follow every
                  update until it is fixed.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <Link
                    to={isSignedInLive ? '/submit-report' : '/register'}
                    className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <span>Report an Issue</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleOpenDemo('student')}
                    className="inline-flex items-center justify-center min-h-[44px] px-4 py-2.5 text-sm font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Try Student Demo
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenDemo('admin')}
                    className="inline-flex items-center justify-center min-h-[44px] px-4 py-2.5 text-sm font-semibold text-blue-700 bg-white border border-blue-200 hover:bg-blue-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Try Admin Demo
                  </button>
                </div>

                <div className="mt-8 pt-5 border-t border-slate-200 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500">
                  <span>Built for students &amp; campus staff</span>
                  <span aria-hidden="true">·</span>
                  <span>Automatic priority &amp; suggested fixes</span>
                  <span aria-hidden="true">·</span>
                  <span>Live status updates</span>
                </div>
              </div>

              {/* Right Column: Actual CampusPulse Dashboard & Report Interface */}
              <div className="lg:col-span-7 flex flex-col">
                <div className="flex-1 bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden flex flex-col">
                  {/* App Preview Header & Switcher */}
                  <div className="bg-slate-900 text-white px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-display text-sm font-bold tracking-tight whitespace-nowrap">
                        CampusPulse
                      </span>
                      <span className="text-slate-500 text-xs" aria-hidden="true">
                        /
                      </span>
                      <span className="text-xs text-slate-300 truncate">
                        {activeTab === 'student'
                          ? 'Student Dashboard'
                          : activeTab === 'admin'
                            ? 'Admin Queue'
                            : 'Submit Report'}
                      </span>
                    </div>

                    <div
                      className="flex items-center gap-1 p-1 bg-slate-800 rounded-lg"
                      role="tablist"
                      aria-label="Preview CampusPulse screens"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === 'student'}
                        onClick={() => setActiveTab('student')}
                        className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                          activeTab === 'student'
                            ? 'bg-blue-600 text-white'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        Student View
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === 'admin'}
                        onClick={() => setActiveTab('admin')}
                        className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                          activeTab === 'admin'
                            ? 'bg-blue-600 text-white'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        Admin Queue
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === 'form'}
                        onClick={() => setActiveTab('form')}
                        className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                          activeTab === 'form'
                            ? 'bg-blue-600 text-white'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        Report Form
                      </button>
                    </div>
                  </div>

                  {/* Interactive Workspace Body */}
                  <div className="flex-1 flex flex-col sm:flex-row min-h-[380px]">
                    {/* Mini Navy Sidebar matching real DashboardLayout */}
                    <div className="hidden sm:flex flex-col justify-between w-40 bg-slate-900/95 text-slate-300 p-3 border-r border-slate-800 shrink-0">
                      <div className="space-y-1">
                        <p className="px-2.5 py-1 text-[11px] font-medium text-slate-400">
                          {activeTab === 'admin' ? 'Staff Portal' : 'Student Portal'}
                        </p>
                        <button
                          type="button"
                          onClick={() => setActiveTab('student')}
                          className={`w-full flex items-center gap-2 px-2.5 py-2 text-xs font-medium rounded-lg text-left transition-colors cursor-pointer ${
                            activeTab === 'student'
                              ? 'bg-blue-600 text-white'
                              : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                          }`}
                        >
                          <LayoutDashboard className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span className="truncate">My Reports</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveTab('form')}
                          className={`w-full flex items-center gap-2 px-2.5 py-2 text-xs font-medium rounded-lg text-left transition-colors cursor-pointer ${
                            activeTab === 'form'
                              ? 'bg-blue-600 text-white'
                              : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                          }`}
                        >
                          <FilePlus2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span className="truncate">New Report</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveTab('admin')}
                          className={`w-full flex items-center gap-2 px-2.5 py-2 text-xs font-medium rounded-lg text-left transition-colors cursor-pointer ${
                            activeTab === 'admin'
                              ? 'bg-blue-600 text-white'
                              : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                          }`}
                        >
                          <ClipboardList className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span className="truncate">Admin Queue</span>
                        </button>
                      </div>

                      <div className="pt-3 border-t border-slate-800 px-1">
                        <p className="text-[11px] text-slate-400">Sample Data</p>
                        <button
                          type="button"
                          onClick={() =>
                            handleOpenDemo(activeTab === 'admin' ? 'admin' : 'student')
                          }
                          className="mt-1.5 text-xs font-medium text-blue-300 hover:text-white transition-colors cursor-pointer text-left"
                        >
                          Launch full demo →
                        </button>
                      </div>
                    </div>

                    {/* Right Preview Pane */}
                    <div className="flex-1 bg-slate-50 p-4 sm:p-5 flex flex-col justify-between min-w-0">
                      {activeTab === 'student' && (
                        <div className="space-y-4">
                          {/* Compact Student Stats */}
                          <div className="grid grid-cols-3 gap-px bg-slate-200 border border-slate-200 rounded-lg overflow-hidden">
                            <div className="bg-white px-3 py-2.5">
                              <p className="text-[11px] text-slate-500">Submitted</p>
                              <p className="font-display text-lg font-bold text-slate-900 tabular-nums">
                                4
                              </p>
                            </div>
                            <div className="bg-white px-3 py-2.5">
                              <p className="text-[11px] text-slate-500">In Progress</p>
                              <p className="font-display text-lg font-bold text-blue-700 tabular-nums">
                                1
                              </p>
                            </div>
                            <div className="bg-white px-3 py-2.5">
                              <p className="text-[11px] text-slate-500">Resolved</p>
                              <p className="font-display text-lg font-bold text-emerald-700 tabular-nums">
                                1
                              </p>
                            </div>
                          </div>

                          {/* Clickable Student Reports List */}
                          <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
                            {PREVIEW_STUDENT_REPORTS.map((report) => {
                              const isSelected =
                                selectedStudentReport?.reportId === report.reportId;
                              return (
                                <button
                                  key={report.reportId}
                                  type="button"
                                  onClick={() => setSelectedReportId(report.reportId)}
                                  className={`w-full text-left px-3.5 py-2.5 transition-colors cursor-pointer ${
                                    isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                                  }`}
                                >
                                  <div className="flex items-start justify-between gap-3">
                                    <p className="text-xs font-semibold text-slate-900 line-clamp-1">
                                      {report.title}
                                    </p>
                                    <StatusLabel status={report.status} />
                                  </div>
                                  <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-slate-500">
                                    <span>{report.location}</span>
                                    <span aria-hidden="true">·</span>
                                    <span>Team: {report.assignedDepartment}</span>
                                    <span aria-hidden="true">·</span>
                                    <PriorityLabel
                                      priority={report.priority}
                                      score={report.priorityScore}
                                    />
                                  </div>
                                </button>
                              );
                            })}
                          </div>

                          {/* Selected Report Solution & Admin Update */}
                          {selectedStudentReport && (
                            <div className="bg-white border border-slate-200 rounded-lg p-3.5 space-y-2">
                              <div className="flex items-center justify-between gap-2">
                                <p className="text-xs font-semibold text-slate-900">
                                  Suggested Fix &amp; Staff Update
                                </p>
                                <span className="text-[11px] text-slate-500">
                                  Team: {selectedStudentReport.suggestedDepartment}
                                </span>
                              </div>
                              <p className="text-xs text-slate-600 leading-relaxed">
                                {selectedStudentReport.proposedSolution}
                              </p>
                              {selectedStudentReport.adminFeedback && (
                                <p className="pt-2 border-t border-slate-100 text-xs text-blue-900 leading-relaxed">
                                  <span className="font-semibold">Admin reply:</span>{' '}
                                  {selectedStudentReport.adminFeedback}
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      )}

                      {activeTab === 'admin' && (
                        <div className="space-y-4">
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <p className="text-xs font-semibold text-slate-900">
                                Prioritized Campus Queue
                              </p>
                              <p className="text-[11px] text-slate-500">
                                Sorted by severity, affected students, and urgency
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleOpenDemo('admin')}
                              className="text-xs font-semibold text-blue-700 hover:text-blue-900 whitespace-nowrap cursor-pointer"
                            >
                              Open Admin Demo →
                            </button>
                          </div>

                          <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                              <thead>
                                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-medium text-slate-500">
                                  <th className="py-2 px-3">Issue</th>
                                  <th className="py-2 px-2.5">Team</th>
                                  <th className="py-2 px-2.5">Priority</th>
                                  <th className="py-2 px-3">Status</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-200 text-xs">
                                {PREVIEW_ADMIN_REPORTS.map((report) => (
                                  <tr key={report.reportId} className="hover:bg-slate-50">
                                    <td className="py-2.5 px-3 max-w-[200px]">
                                      <p className="font-medium text-slate-900 truncate">
                                        {report.title}
                                      </p>
                                      <p className="text-[11px] text-slate-500 truncate">
                                        {report.location} · ~{report.affectedPeople} students
                                      </p>
                                    </td>
                                    <td className="py-2.5 px-2.5 text-[11px] text-slate-700 whitespace-nowrap">
                                      {report.assignedDepartment === 'Unassigned'
                                        ? report.suggestedDepartment
                                        : report.assignedDepartment}
                                    </td>
                                    <td className="py-2.5 px-2.5 whitespace-nowrap">
                                      <PriorityLabel
                                        priority={report.priority}
                                        score={report.priorityScore}
                                      />
                                    </td>
                                    <td className="py-2.5 px-3 whitespace-nowrap">
                                      <StatusLabel status={report.status} />
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 pt-1">
                            <span>Admins can assign departments, post updates, and mark issues resolved.</span>
                          </div>
                        </div>
                      )}

                      {activeTab === 'form' && (
                        <div className="space-y-3.5">
                          <div className="bg-white border border-slate-200 rounded-lg p-3.5 space-y-3">
                            <div>
                              <label
                                htmlFor="preview-title"
                                className="block text-[11px] font-medium text-slate-600 mb-1"
                              >
                                What is the problem?
                              </label>
                              <input
                                id="preview-title"
                                type="text"
                                value={previewTitle}
                                onChange={(e) => setPreviewTitle(e.target.value)}
                                className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:bg-white focus:ring-2 focus:ring-blue-600"
                              />
                            </div>

                            <div className="grid sm:grid-cols-2 gap-3">
                              <div>
                                <label
                                  htmlFor="preview-category"
                                  className="block text-[11px] font-medium text-slate-600 mb-1"
                                >
                                  Category
                                </label>
                                <select
                                  id="preview-category"
                                  value={previewCategory}
                                  onChange={(e) => setPreviewCategory(e.target.value)}
                                  className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:bg-white focus:ring-2 focus:ring-blue-600"
                                >
                                  {ISSUE_ROUTING.map((item) => (
                                    <option key={item.issue} value={item.issue}>
                                      {item.issue}
                                    </option>
                                  ))}
                                </select>
                              </div>

                              <div>
                                <label
                                  htmlFor="preview-location"
                                  className="block text-[11px] font-medium text-slate-600 mb-1"
                                >
                                  Location
                                </label>
                                <input
                                  id="preview-location"
                                  type="text"
                                  value={previewLocation}
                                  onChange={(e) => setPreviewLocation(e.target.value)}
                                  className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:bg-white focus:ring-2 focus:ring-blue-600"
                                />
                              </div>
                            </div>

                            <div>
                              <span className="block text-[11px] font-medium text-slate-600 mb-1">
                                Severity
                              </span>
                              <div className="flex items-center gap-1.5">
                                {(['Medium', 'High', 'Critical'] as const).map((level) => (
                                  <button
                                    key={level}
                                    type="button"
                                    onClick={() => setPreviewSeverity(level)}
                                    className={`px-3 py-1 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                                      previewSeverity === level
                                        ? 'bg-slate-900 text-white border-slate-900'
                                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                                    }`}
                                  >
                                    {level}
                                  </button>
                                ))}
                              </div>
                            </div>
                          </div>

                          {/* Instant Routing Preview */}
                          <div className="bg-white border border-slate-200 rounded-lg p-3.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="text-xs font-semibold text-slate-900">
                                Instant Triage Preview
                              </p>
                              <PriorityLabel
                                priority={previewPriority}
                                score={previewScore}
                              />
                            </div>
                            <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                              Routes to <strong className="text-slate-900">{previewDept}</strong>{' '}
                              for <strong className="text-slate-900">{previewLocation || 'your building'}</strong>{' '}
                              with step-by-step repair recommendations.
                            </p>
                          </div>
                        </div>
                      )}

                      {/* Bottom Bar inside Preview */}
                      <div className="mt-4 pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="text-slate-500">
                          Interactive preview of the live CampusPulse workspace
                        </span>
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => handleOpenDemo('student')}
                            className="font-semibold text-blue-700 hover:text-blue-900 whitespace-nowrap cursor-pointer"
                          >
                            Student Demo
                          </button>
                          <span className="text-slate-300" aria-hidden="true">
                            |
                          </span>
                          <button
                            type="button"
                            onClick={() => handleOpenDemo('admin')}
                            className="font-semibold text-slate-800 hover:text-slate-950 whitespace-nowrap cursor-pointer"
                          >
                            Admin Demo
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="py-16 sm:py-20 max-w-7xl mx-auto px-4 sm:px-6">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              How CampusPulse works
            </h2>
            <p className="mt-2.5 text-base text-slate-600 leading-relaxed">
              Instead of sending emails that get buried or filling out paper registers, students
              and campus staff follow one shared timeline from report to repair.
            </p>
          </div>

          <div className="mt-10 grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                step: '01',
                title: 'Submit the problem',
                desc: 'Describe what broke, pick the building or room, and note roughly how many students are affected.',
              },
              {
                step: '02',
                title: 'Get a summary & team match',
                desc: 'CampusPulse summarizes the issue, suggests the right department, and lists practical next steps.',
              },
              {
                step: '03',
                title: 'Urgent issues rise first',
                desc: 'Problems affecting exams, safety, or whole floors receive a higher priority score automatically.',
              },
              {
                step: '04',
                title: 'Follow progress to closure',
                desc: 'Staff post updates as work moves from Submitted to In Progress and Resolved.',
              },
            ].map((item) => (
              <div
                key={item.step}
                className="bg-white border border-slate-200 rounded-xl p-6"
              >
                <span className="font-mono text-xs font-semibold text-blue-700 tabular-nums">
                  {item.step}
                </span>
                <h3 className="mt-2.5 font-display text-base font-semibold text-slate-900">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Campus Issues & Transparent Priority */}
        <section id="issues" className="bg-slate-50 border-y border-slate-200 py-16 sm:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 grid lg:grid-cols-12 gap-8 items-start">
            {/* Left: Everyday Issues Routed to Teams */}
            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 sm:p-7">
              <div className="flex items-center gap-2 text-blue-700 mb-2">
                <Building2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="text-xs font-semibold">What you can report</span>
              </div>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
                Everyday campus issues, sent to the right team
              </h2>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Each report is matched to the campus department that handles that problem so nothing
                sits in the wrong inbox.
              </p>

              <div className="mt-6 divide-y divide-slate-200 border-t border-slate-200">
                {ISSUE_ROUTING.map((row) => (
                  <div
                    key={row.issue}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{row.issue}</p>
                      <p className="text-xs text-slate-500">{row.examples}</p>
                    </div>
                    <span className="text-xs font-medium text-blue-700 whitespace-nowrap shrink-0">
                      {row.team}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Right: Simple Priority Explanation */}
            <div id="priority" className="lg:col-span-6 space-y-6">
              <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-7">
                <div className="flex items-center gap-2 text-blue-700 mb-2">
                  <Users className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="text-xs font-semibold">How priority is decided</span>
                </div>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
                  Clear reasons behind every priority rank
                </h2>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  Every report receives a 0–100 priority score based on four simple factors, so
                  students and admins can see why an issue is marked Critical, High, Medium, or Low.
                </p>

                <div className="mt-5 overflow-x-auto">
                  <table className="w-full text-left text-sm border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs text-slate-500">
                        <th className="py-2 font-medium">Factor</th>
                        <th className="py-2 font-medium">What it checks</th>
                        <th className="py-2 font-medium text-right">Max</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-700">
                      <tr>
                        <td className="py-2.5 font-medium text-slate-900">Severity</td>
                        <td className="py-2.5 text-xs text-slate-600">
                          Low, Medium, High, or Critical impact
                        </td>
                        <td className="py-2.5 text-right font-mono tabular-nums text-xs">36</td>
                      </tr>
                      <tr>
                        <td className="py-2.5 font-medium text-slate-900">Students affected</td>
                        <td className="py-2.5 text-xs text-slate-600">
                          From a single room up to an entire block
                        </td>
                        <td className="py-2.5 text-right font-mono tabular-nums text-xs">30</td>
                      </tr>
                      <tr>
                        <td className="py-2.5 font-medium text-slate-900">Urgency</td>
                        <td className="py-2.5 text-xs text-slate-600">
                          Safety risks, class or exam disruptions
                        </td>
                        <td className="py-2.5 text-right font-mono tabular-nums text-xs">26</td>
                      </tr>
                      <tr>
                        <td className="py-2.5 font-medium text-slate-900">Repeated reports</td>
                        <td className="py-2.5 text-xs text-slate-600">
                          Matching open issues in the same building
                        </td>
                        <td className="py-2.5 text-right font-mono tabular-nums text-xs">8</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <p className="mt-4 pt-3 border-t border-slate-100 text-xs text-slate-500 font-mono tabular-nums">
                  75–100 Critical · 52–74 High · 30–51 Medium · 0–29 Low
                </p>
              </div>

              {/* Clean Student & Admin Role Summary */}
              <div className="bg-slate-900 text-slate-100 rounded-xl p-6 sm:p-7">
                <h3 className="font-display text-lg font-semibold text-white">
                  Two dedicated dashboards, one shared workflow
                </h3>
                <div className="mt-4 grid sm:grid-cols-2 gap-5 text-sm">
                  <div>
                    <p className="font-semibold text-blue-300">For Students</p>
                    <ul className="mt-2 space-y-2 text-xs text-slate-300">
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-blue-400 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>Submit issues in seconds from phone or laptop</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-blue-400 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>See suggested fixes and every admin reply</span>
                      </li>
                    </ul>
                  </div>
                  <div>
                    <p className="font-semibold text-blue-300">For Campus Admins</p>
                    <ul className="mt-2 space-y-2 text-xs text-slate-300">
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-blue-400 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>View all reports sorted by urgency and building</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-blue-400 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>Assign departments and confirm when fixed</span>
                      </li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Bottom Action Band */}
        <section className="py-14 sm:py-16 bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6">
            <div className="bg-slate-900 text-white rounded-xl p-7 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="max-w-xl">
                <div className="flex items-center gap-2 text-blue-300 text-xs font-medium mb-2">
                  <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Try CampusPulse right now</span>
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
                  Explore both dashboards with sample campus reports.
                </h2>
                <p className="mt-2.5 text-sm text-slate-300 leading-relaxed">
                  Test the full reporting flow in demo mode—no account needed—or sign in to submit
                  and track real issues on your campus.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => handleOpenDemo('student')}
                  className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 text-sm font-semibold text-slate-900 bg-white hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  Open Student Demo
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenDemo('admin')}
                  className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-600 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  Open Admin Demo
                </button>
                <Link
                  to="/login"
                  className="inline-flex items-center justify-center min-h-[44px] px-4 py-2.5 text-sm font-medium text-slate-200 hover:text-white border border-slate-700 hover:border-slate-500 rounded-lg transition-colors whitespace-nowrap"
                >
                  Sign In
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-white border-t border-slate-200 py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <p className="font-display font-semibold text-slate-800">CampusPulse</p>
          <p>Student-built campus issue reporting and tracking</p>
          <div className="flex items-center gap-5">
            <Link to="/login" className="hover:text-slate-900 transition-colors">
              Sign In
            </Link>
            <Link to="/register" className="hover:text-slate-900 transition-colors">
              Register
            </Link>
            <Link to="/admin-login" className="hover:text-slate-900 transition-colors">
              Admin Sign In
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
