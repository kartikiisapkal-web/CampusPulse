import React, { useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Loader2, LogOut, MailCheck, RefreshCw } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import { ReportsProvider } from './context/ReportsContext.tsx';
import { LandingPage } from './pages/LandingPage.tsx';
import { LoginPage } from './pages/LoginPage.tsx';
import { RegisterPage } from './pages/RegisterPage.tsx';
import { StudentDashboardPage } from './pages/StudentDashboardPage.tsx';
import { SubmitReportPage } from './pages/SubmitReportPage.tsx';
import { MyReportsPage } from './pages/MyReportsPage.tsx';
import { AdminDashboardPage } from './pages/AdminDashboardPage.tsx';
import { AllReportsPage } from './pages/AllReportsPage.tsx';
import { ReportDetailsPage } from './pages/ReportDetailsPage.tsx';
import { CampusIntelligencePage } from './pages/CampusIntelligencePage.tsx';

function FullScreenLoader() {
  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <div className="flex items-center gap-3 text-sm font-medium text-slate-600">
        <Loader2 className="w-5 h-5 animate-spin text-blue-700" />
        <span>Loading CampusPulse…</span>
      </div>
    </div>
  );
}

function EmailVerificationGate() {
  const { firebaseUser, resendVerificationEmail, checkEmailVerification, logout, authError } = useAuth();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const handleCheck = async () => {
    setBusy(true);
    setNotice(null);
    try {
      const verified = await checkEmailVerification();
      if (!verified) {
        setNotice('Email is not verified yet. Please click the verification link in your inbox, then check again.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleResend = async () => {
    setBusy(true);
    setNotice(null);
    try {
      await resendVerificationEmail();
      setNotice(`Verification link re-sent to ${firebaseUser?.email}.`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-8 shadow-sm">
        <div className="flex items-center gap-2.5 text-blue-700 mb-3">
          <MailCheck className="w-5 h-5 shrink-0" />
          <h1 className="font-display text-lg font-bold text-slate-900">Verify Your Email Address</h1>
        </div>
        <p className="text-sm text-slate-600 leading-relaxed">
          You are signed in as <strong>{firebaseUser?.email}</strong>, but your email is not yet verified. CampusPulse requires a verified email before reading or writing Firestore records.
        </p>

        {notice && (
          <p className="mt-4 p-3 rounded-lg bg-slate-100 border border-slate-200 text-xs text-slate-700">
            {notice}
          </p>
        )}

        {authError && (
          <p className="mt-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
            {authError.message}
          </p>
        )}

        <div className="mt-6 space-y-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={handleCheck}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg"
          >
            <RefreshCw className="w-4 h-4" />
            <span>{busy ? 'Checking…' : "I've Verified — Continue"}</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handleResend}
            className="w-full px-4 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-60 rounded-lg"
          >
            Resend Verification Email
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void logout()}
            className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-900"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </div>
  );
}

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { profile, firebaseUser, authLoading, emailVerified, demoMode } = useAuth();
  if (authLoading && !demoMode) {
    return <FullScreenLoader />;
  }
  if (!demoMode && firebaseUser && !emailVerified) {
    return <EmailVerificationGate />;
  }
  if (!profile) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

function RequireAdmin({ children }: { children: React.ReactNode }) {
  const { profile, firebaseUser, authLoading, emailVerified, demoMode } = useAuth();
  if (authLoading && !demoMode) {
    return <FullScreenLoader />;
  }
  if (!demoMode && firebaseUser && !emailVerified) {
    return <EmailVerificationGate />;
  }
  if (!profile) {
    return <Navigate to="/login" replace />;
  }
  if (profile.role !== 'admin') {
    return <Navigate to="/student" replace />;
  }
  return <>{children}</>;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/admin-login" element={<LoginPage mode="admin" />} />
      <Route path="/register" element={<RegisterPage />} />

      {/* Student & Shared Authenticated Routes */}
      <Route
        path="/student"
        element={
          <RequireAuth>
            <StudentDashboardPage />
          </RequireAuth>
        }
      />
      <Route
        path="/submit-report"
        element={
          <RequireAuth>
            <SubmitReportPage />
          </RequireAuth>
        }
      />
      <Route
        path="/my-reports"
        element={
          <RequireAuth>
            <MyReportsPage />
          </RequireAuth>
        }
      />
      <Route
        path="/reports/:id"
        element={
          <RequireAuth>
            <ReportDetailsPage />
          </RequireAuth>
        }
      />

      {/* Administrator-Only Routes */}
      <Route
        path="/admin"
        element={
          <RequireAdmin>
            <AdminDashboardPage />
          </RequireAdmin>
        }
      />
      <Route
        path="/all-reports"
        element={
          <RequireAdmin>
            <AllReportsPage />
          </RequireAdmin>
        }
      />
      <Route
        path="/intelligence"
        element={
          <RequireAdmin>
            <CampusIntelligencePage />
          </RequireAdmin>
        }
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <ReportsProvider>
            <AppRoutes />
          </ReportsProvider>
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
