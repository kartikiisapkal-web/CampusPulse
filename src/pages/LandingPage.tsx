import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Brain,
  CheckCircle2,
  ClipboardList,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';

const HERO_IMAGE = '/src/assets/images/campus_hero_quad_1796656188074.jpg';
const LAB_IMAGE = '/src/assets/images/campus_tech_lab_1796656187146.jpg';

export function LandingPage() {
  const { enableDemoMode } = useAuth();
  const navigate = useNavigate();
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [labImgFailed, setLabImgFailed] = useState(false);

  const handleOpenDemo = (role: 'student' | 'admin') => {
    enableDemoMode(role);
    navigate(role === 'admin' ? '/admin' : '/student');
  };

  return (
    <div className="min-h-screen bg-white text-slate-900 flex flex-col">
      {/* 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <Link
            to="/"
            className="font-display text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            CampusPulse
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a
              href="#capabilities"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Capabilities
            </a>
            <a
              href="#priority-engine"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Priority Engine
            </a>
            <a
              href="#workflow"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Workflow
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
              to="/login"
              className="px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Sign In
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="bg-slate-50 border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-6 py-16 lg:py-20">
            <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-center">
                <p className="text-sm font-medium text-blue-700 mb-3">
                  Campus Infrastructure Intelligence · Smart Ecosystems
                </p>
                <h1
                  className="font-display font-bold tracking-tight text-slate-900 leading-[1.12] max-w-xl"
                  style={{ fontSize: 'clamp(2.25rem, 4vw, 3.35rem)', textWrap: 'balance' }}
                >
                  Turn student issue reports into prioritized campus action.
                </h1>
                <p className="mt-5 text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
                  CampusPulse collects infrastructure reports across Wi-Fi, labs, utilities, classrooms, and campus facilities—then applies server-side Gemini analysis and an explainable scoring engine so administrators resolve high-impact disruptions first.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <Link
                    to="/register"
                    className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <span>Report a Campus Issue</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleOpenDemo('admin')}
                    className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <span>Preview Admin Demo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenDemo('student')}
                    className="px-4 py-3 text-sm font-medium text-blue-700 hover:text-blue-900 transition-colors whitespace-nowrap"
                  >
                    Preview Student Demo
                  </button>
                </div>

                <div className="mt-8 pt-6 border-t border-slate-200 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-500">
                  <span>Firebase Auth &amp; Firestore RBAC</span>
                  <span aria-hidden="true">·</span>
                  <span>Server-side Gemini structured analysis</span>
                  <span aria-hidden="true">·</span>
                  <span>Explainable 0–100 priority scoring</span>
                </div>
              </div>

              <div className="lg:col-span-6">
                <div className="h-full min-h-[300px] lg:min-h-[420px] rounded-xl overflow-hidden border border-slate-200 bg-slate-900 relative">
                  {!heroImgFailed ? (
                    <img
                      src={HERO_IMAGE}
                      alt="Modern university campus courtyard and innovation center building"
                      referrerPolicy="no-referrer"
                      onError={() => setHeroImgFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-slate-900 text-slate-200">
                      <BarChart3 className="w-10 h-10 text-blue-400 mb-3" />
                      <p className="font-display font-semibold text-lg">CampusPulse Operations Platform</p>
                      <p className="text-sm text-slate-400 mt-1 max-w-sm">
                        Centralized triage, transparent scoring, and campus-wide operational visibility.
                      </p>
                    </div>
                  )}
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/85 via-slate-950/45 to-transparent p-6 text-white">
                    <p className="text-xs text-slate-200">
                      Wi-Fi &amp; Networks · Academic Labs · Water &amp; Power · Sanitation · Canteen Flow
                    </p>
                    <p className="mt-1 text-sm font-medium">
                      Built for university maintenance teams, IT desks, and student communities.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Full-width 4-column architecture proof strip below hero split */}
            <div className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px bg-slate-200 border border-slate-200 rounded-xl overflow-hidden">
              <div className="bg-white p-5">
                <p className="text-xs text-slate-500">Issue Categories</p>
                <p className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">8 Domains</p>
                <p className="mt-1 text-xs text-slate-600">Wi-Fi, labs, classrooms, utilities, canteen, sanitation</p>
              </div>
              <div className="bg-white p-5">
                <p className="text-xs text-slate-500">Priority Algorithm</p>
                <p className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">4 Factors</p>
                <p className="mt-1 text-xs text-slate-600">Severity, affected count, urgency, and recurrence</p>
              </div>
              <div className="bg-white p-5">
                <p className="text-xs text-slate-500">Access Security</p>
                <p className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">Strict RBAC</p>
                <p className="mt-1 text-xs text-slate-600">Student isolation and verified admin rules in Firestore</p>
              </div>
              <div className="bg-white p-5">
                <p className="text-xs text-slate-500">Resilient Analysis</p>
                <p className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">AI + Fallback</p>
                <p className="mt-1 text-xs text-slate-600">Server-side Gemini with transparent rule fallback</p>
              </div>
            </div>
          </div>
        </section>

        {/* Core Capabilities */}
        <section id="capabilities" className="py-20 max-w-7xl mx-auto px-6">
          <div className="max-w-2xl">
            <h2 className="font-display text-3xl font-bold tracking-tight text-slate-900">
              Built for real campus operations, not static ticket forms.
            </h2>
            <p className="mt-3 text-base text-slate-600 leading-relaxed">
              Every submission is validated, analyzed for root cause and overlap, scored transparently, and surfaced inside role-specific dashboards.
            </p>
          </div>

          <div className="mt-12 grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-7">
              <div className="flex items-center gap-2.5 text-blue-700 mb-3">
                <Brain className="w-5 h-5" />
                <span className="text-sm font-semibold">01. Grounded Gemini AI Triage</span>
              </div>
              <h3 className="font-display text-xl font-semibold text-slate-900">
                Structured summaries, action plans, and duplicate detection
              </h3>
              <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">
                When a student submits a report, CampusPulse sends it to a secure server-side API route powered by Google Gemini. The analyzer extracts the root problem, estimates urgency, flags similar open reports, and generates practical administrator steps without fabricating facts.
              </p>
              <div className="mt-6 pt-5 border-t border-slate-100 grid sm:grid-cols-2 gap-4 text-xs text-slate-600">
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>Schema-validated JSON output stored directly in Cloud Firestore</span>
                </div>
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>Clear badge separating live Gemini insights from rule-based fallback</span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 bg-slate-900 text-slate-100 rounded-xl p-7 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2.5 text-blue-300 mb-3">
                  <ShieldCheck className="w-5 h-5" />
                  <span className="text-sm font-semibold">02. Role-Enforced Access Control</span>
                </div>
                <h3 className="font-display text-xl font-semibold text-white">
                  Dedicated Student &amp; Administrator workspaces
                </h3>
                <p className="mt-2.5 text-sm text-slate-300 leading-relaxed">
                  Students only view and track their own submissions. Verified administrators monitor all campus reports, filter by building or priority, update resolution status, and review campus-wide intelligence.
                </p>
              </div>
              <p className="mt-6 pt-4 border-t border-slate-800 text-xs text-slate-400">
                Firestore security rules prevent privilege escalation and block client tampering with status or admin notes.
              </p>
            </div>

            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
              <div className="h-48 bg-slate-100 overflow-hidden">
                {!labImgFailed ? (
                  <img
                    src={LAB_IMAGE}
                    alt="University computer engineering laboratory workstations"
                    referrerPolicy="no-referrer"
                    onError={() => setLabImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-slate-100 text-slate-500 text-sm">
                    Campus Laboratory Operations
                  </div>
                )}
              </div>
              <div className="p-6 flex-1">
                <div className="flex items-center gap-2 text-blue-700 mb-2">
                  <ClipboardList className="w-4 h-4" />
                  <span className="text-xs font-semibold">03. Hotspot &amp; Pattern Intelligence</span>
                </div>
                <h3 className="font-display text-lg font-semibold text-slate-900">
                  Spot recurring building failures early
                </h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  Automatically aggregates real Firestore records to detect buildings with repeated issues, rising categories, and unresolved critical queues.
                </p>
              </div>
            </div>

            <div id="priority-engine" className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-7">
              <div className="flex items-center gap-2.5 text-blue-700 mb-3">
                <SlidersHorizontal className="w-5 h-5" />
                <span className="text-sm font-semibold">04. Transparent Smart Priority Engine</span>
              </div>
              <h3 className="font-display text-xl font-semibold text-slate-900">
                Explainable 100-point scoring—never a black box
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Final priority levels (Critical, High, Medium, Low) are computed deterministically from four documented factors so every administrator sees exactly why an issue ranks at the top.
              </p>

              <div className="mt-5 overflow-x-auto">
                <table className="w-full text-left text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs text-slate-500">
                      <th className="py-2 font-medium">Scoring Factor</th>
                      <th className="py-2 font-medium">Input Range</th>
                      <th className="py-2 font-medium text-right">Max Weight</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    <tr>
                      <td className="py-2.5 font-medium text-slate-900">Reported Severity</td>
                      <td className="py-2.5 text-xs text-slate-600">Low (8) · Medium (18) · High (28) · Critical (36)</td>
                      <td className="py-2.5 text-right font-mono tabular-nums text-xs">36 pts</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 font-medium text-slate-900">Affected Population</td>
                      <td className="py-2.5 text-xs text-slate-600">Scaled tiers from 1–5 up to 201+ people</td>
                      <td className="py-2.5 text-right font-mono tabular-nums text-xs">30 pts</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 font-medium text-slate-900">AI-Estimated Urgency</td>
                      <td className="py-2.5 text-xs text-slate-600">Low (6) · Medium (14) · High (22) · Critical (26)</td>
                      <td className="py-2.5 text-right font-mono tabular-nums text-xs">26 pts</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 font-medium text-slate-900">Recurring Signal</td>
                      <td className="py-2.5 text-xs text-slate-600">Similar open reports detected in campus history</td>
                      <td className="py-2.5 text-right font-mono tabular-nums text-xs">8 pts</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p className="mt-4 text-xs text-slate-500 font-mono tabular-nums">
                Thresholds: 75–100 Critical · 52–74 High · 30–51 Medium · 0–29 Low
              </p>
            </div>
          </div>
        </section>

        {/* Workflow */}
        <section id="workflow" className="bg-slate-50 border-t border-slate-200 py-16">
          <div className="max-w-7xl mx-auto px-6">
            <h2 className="font-display text-2xl font-bold text-slate-900">
              End-to-end campus resolution workflow
            </h2>
            <div className="mt-8 grid md:grid-cols-4 gap-6">
              {[
                {
                  step: '01',
                  title: 'Student Submits Report',
                  desc: 'Validated intake captures building location, category, severity, and affected headcount.',
                },
                {
                  step: '02',
                  title: 'Server-Side AI Analysis',
                  desc: 'Gemini summarizes the root problem, checks for duplicates, and suggests practical actions.',
                },
                {
                  step: '03',
                  title: 'Explainable Prioritization',
                  desc: 'The deterministic scoring engine assigns a 0–100 score with auditable point reasons.',
                },
                {
                  step: '04',
                  title: 'Admin Triage & Closure',
                  desc: 'Operations teams filter queues, update status to In Progress or Resolved, and log notes.',
                },
              ].map((item) => (
                <div key={item.step} className="bg-white border border-slate-200 rounded-xl p-5">
                  <span className="font-mono text-xs font-semibold text-blue-700">{item.step}</span>
                  <h3 className="mt-2 font-display text-base font-semibold text-slate-900">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-white border-t border-slate-200 py-8">
        <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <p className="font-display font-semibold text-slate-800">CampusPulse</p>
          <p>Campus &amp; Industries — Smart Campus Intelligence Platform</p>
          <div className="flex items-center gap-5">
            <Link to="/login" className="hover:text-slate-900">
              Sign In
            </Link>
            <Link to="/register" className="hover:text-slate-900">
              Student Registration
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
