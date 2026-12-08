import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, ExternalLink, LogIn, LogOut, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';

interface LoginPageProps {
  mode?: 'student' | 'admin';
}

export function LoginPage({ mode = 'student' }: LoginPageProps) {
  const {
    profile,
    demoMode,
    emailVerified,
    signInWithGoogle,
    loginWithEmail,
    logout,
    enableDemoMode,
    authError,
    clearAuthError,
  } = useAuth();
  const navigate = useNavigate();

  const [portalTab, setPortalTab] = useState<'student' | 'admin'>(mode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setPortalTab(mode);
  }, [mode]);

  const hasActiveSession = Boolean(profile && !demoMode && emailVerified);

  const handlePostAuthRoute = (role: 'student' | 'admin') => {
    if (portalTab === 'admin' && role !== 'admin') {
      setLocalError(
        'Access denied: this account has Student permissions and cannot open the Administrator Dashboard. Use the Student Dashboard or sign in with a verified Administrator account.',
      );
      return;
    }
    navigate(role === 'admin' ? '/admin' : '/student', { replace: true });
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    clearAuthError();

    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setLocalError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setLocalError('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await loginWithEmail(email, password);
      handlePostAuthRoute(result.profile.role);
    } catch {
      // Stay on /login and display the real Firebase Auth error from AuthContext
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setLocalError(null);
    clearAuthError();
    setSubmitting(true);
    try {
      const signedInProfile = await signInWithGoogle();
      handlePostAuthRoute(signedInProfile.role);
    } catch {
      // Stay on /login and display the real Firebase Auth error from AuthContext
    } finally {
      setSubmitting(false);
    }
  };

  const displayMessage = localError || authError?.message || null;
  const consoleUrl = !localError ? authError?.consoleUrl : undefined;
  const isAdminTab = portalTab === 'admin';

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 px-4 sm:px-6">
      <div className="max-w-md w-full mx-auto">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900 mb-6"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to CampusPulse</span>
        </Link>

        <div className="bg-white border border-slate-200 rounded-xl p-8 shadow-sm">
          {/* Portal Selector */}
          <div
            role="tablist"
            aria-label="Account login portal"
            className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg mb-6"
          >
            <button
              type="button"
              role="tab"
              aria-selected={!isAdminTab}
              onClick={() => {
                setPortalTab('student');
                setLocalError(null);
              }}
              className={`px-3 py-2 text-xs font-semibold rounded-md transition-colors ${
                !isAdminTab
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Student Login
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isAdminTab}
              onClick={() => {
                setPortalTab('admin');
                setLocalError(null);
              }}
              className={`px-3 py-2 text-xs font-semibold rounded-md transition-colors ${
                isAdminTab
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Administrator Login
            </button>
          </div>

          <div className="mb-6">
            <h1 className="font-display text-2xl font-bold text-slate-900">
              {isAdminTab ? 'Administrator Sign In' : 'Sign in to CampusPulse'}
            </h1>
            <p className="mt-1.5 text-sm text-slate-600">
              {isAdminTab
                ? 'Sign in with a verified Campus Operations Administrator account. Role permissions are enforced server-side via Firebase Authentication and Firestore.'
                : 'Enter your campus credentials or continue with Google. You will be routed to your Student or Administrator dashboard after authentication.'}
            </p>
          </div>

          {isAdminTab && (
            <div className="mb-5 p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 shrink-0 text-blue-700 mt-0.5" />
              <span>
                Administrator privileges cannot be granted through public registration. Student accounts cannot access admin routes.
              </span>
            </div>
          )}

          {hasActiveSession && profile && (
            <div className="mb-5 p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-2.5">
              <p>
                Signed in as <strong>{profile.email}</strong> ({profile.role}).
              </p>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => navigate(profile.role === 'admin' ? '/admin' : '/student')}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors"
                >
                  Open {profile.role === 'admin' ? 'Admin' : 'Student'} Dashboard
                </button>
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-slate-900"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Logout</span>
                </button>
              </div>
            </div>
          )}

          {displayMessage && (
            <div
              role="alert"
              className="mb-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-900 space-y-2"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                <span className="leading-relaxed">{displayMessage}</span>
              </div>
              {consoleUrl && (
                <a
                  href={consoleUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-red-800 hover:text-red-950 underline underline-offset-2 ml-6"
                >
                  <span>Open Firebase Console Authentication Settings</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          )}

          <form onSubmit={handleEmailSubmit} className="space-y-4" noValidate>
            <div>
              <label htmlFor="login-email" className="block text-xs font-medium text-slate-700 mb-1.5">
                {isAdminTab ? 'Administrator Email' : 'Campus Email'}
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={isAdminTab ? 'admin@college.edu' : 'name@college.edu'}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
              />
            </div>

            <div>
              <label htmlFor="login-password" className="block text-xs font-medium text-slate-700 mb-1.5">
                Password
              </label>
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full px-4 py-2.5 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-lg transition-colors"
            >
              {submitting ? 'Logging in…' : isAdminTab ? 'Sign In as Administrator' : 'Login'}
            </button>
          </form>

          <div className="my-6 flex items-center gap-3">
            <div className="h-px bg-slate-200 flex-1" />
            <span className="text-xs text-slate-400">or continue with Google</span>
            <div className="h-px bg-slate-200 flex-1" />
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={handleGoogleSignIn}
            className="w-full flex items-center justify-center gap-2.5 px-4 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors"
          >
            <LogIn className="w-4 h-4" />
            <span>
              {submitting
                ? 'Signing in…'
                : isAdminTab
                  ? 'Continue with Google (Admin)'
                  : 'Continue with Google'}
            </span>
          </button>

          <p className="mt-2.5 text-xs text-slate-500 text-center">
            Google Sign-In is enabled immediately for Students and verified Administrators.
          </p>

          {!isAdminTab && (
            <div className="mt-6 pt-5 border-t border-slate-200 text-xs text-slate-600 flex items-center justify-between">
              <span>New student on campus?</span>
              <Link to="/register" className="font-semibold text-blue-700 hover:text-blue-900">
                Student Registration
              </Link>
            </div>
          )}
        </div>

        <div className="mt-5 bg-white border border-slate-200 rounded-xl p-4 text-xs text-slate-600">
          <p className="font-semibold text-slate-900 mb-1.5">Want to explore without signing in?</p>
          <p className="mb-3">
            Launch isolated Sample Demonstration Mode (never stored in or mixed with real Firestore records).
          </p>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                enableDemoMode('student');
                navigate('/student');
              }}
              className="flex-1 px-3 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
            >
              Student Demo
            </button>
            <button
              type="button"
              onClick={() => {
                enableDemoMode('admin');
                navigate('/admin');
              }}
              className="flex-1 px-3 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
            >
              Admin Demo
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
