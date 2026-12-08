import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  RefreshCw,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { FIELD_LIMITS } from '../types/index.ts';

export function RegisterPage() {
  const {
    signInWithGoogle,
    registerStudentWithEmail,
    resendVerificationEmail,
    checkEmailVerification,
    authError,
    clearAuthError,
  } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [department, setDepartment] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [verificationSent, setVerificationSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleGoogleRegister = async () => {
    setLocalError(null);
    clearAuthError();
    setSubmitting(true);
    try {
      const signedInProfile = await signInWithGoogle();
      navigate(signedInProfile.role === 'admin' ? '/admin' : '/student', { replace: true });
    } catch {
      // Handled by AuthContext.authError
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setStatusNote(null);
    clearAuthError();

    const trimmedName = name.trim();
    if (trimmedName.length < 2 || trimmedName.length > FIELD_LIMITS.NAME_MAX) {
      setLocalError('Please enter your full name (2 to 100 characters).');
      return;
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setLocalError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setLocalError('Password must be at least 6 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setLocalError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await registerStudentWithEmail({
        name: trimmedName,
        email: email.trim(),
        password,
        department: department.trim(),
      });
      if (result.verificationRequired) {
        setVerificationSent(true);
      } else {
        navigate('/student', { replace: true });
      }
    } catch {
      // Handled by AuthContext.authError
    } finally {
      setSubmitting(false);
    }
  };

  const handleCheckVerification = async () => {
    setLocalError(null);
    setStatusNote(null);
    setSubmitting(true);
    try {
      const verifiedProfile = await checkEmailVerification();
      if (verifiedProfile) {
        navigate(verifiedProfile.role === 'admin' ? '/admin' : '/student', { replace: true });
      } else {
        setStatusNote(
          'Your email is not marked verified yet. Please click the verification link sent to your inbox, then click Check Status again.',
        );
      }
    } catch {
      // Handled by AuthContext
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    setLocalError(null);
    setStatusNote(null);
    setSubmitting(true);
    try {
      await resendVerificationEmail();
      setStatusNote(`A fresh verification email was sent to ${email}.`);
    } catch {
      // Handled by AuthContext
    } finally {
      setSubmitting(false);
    }
  };

  const displayMessage = localError || authError?.message || null;
  const consoleUrl = !localError ? authError?.consoleUrl : undefined;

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
          <div className="mb-6">
            <h1 className="font-display text-2xl font-bold text-slate-900">Student Registration</h1>
            <p className="mt-1.5 text-sm text-slate-600">
              Create your student account to report campus issues, view AI summaries, and track resolution progress.
            </p>
          </div>

          {verificationSent ? (
            <div className="space-y-4">
              <div className="p-5 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-950">
                <div className="flex items-center gap-2 font-semibold mb-2">
                  <CheckCircle2 className="w-5 h-5 text-emerald-700" />
                  <span>Verify your email to activate access</span>
                </div>
                <p className="text-xs leading-relaxed text-emerald-900">
                  We sent a verification link to <strong>{email}</strong>. Click the link in your email, then click the button below to finish creating your Firestore profile.
                </p>
              </div>

              {statusNote && (
                <p className="text-xs text-slate-700 bg-slate-100 border border-slate-200 rounded-lg p-3">
                  {statusNote}
                </p>
              )}

              {displayMessage && (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800"
                >
                  {displayMessage}
                </div>
              )}

              <div className="flex flex-col gap-2.5">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleCheckVerification}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{submitting ? 'Checking…' : "I've Verified My Email — Continue"}</span>
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleResend}
                  className="w-full px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-60 rounded-lg"
                >
                  Resend Verification Email
                </button>
              </div>
            </div>
          ) : (
            <>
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

              <button
                type="button"
                disabled={submitting}
                onClick={handleGoogleRegister}
                className="w-full flex items-center justify-center gap-2.5 px-4 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors"
              >
                <UserPlus className="w-4 h-4" />
                <span>{submitting ? 'Creating account…' : 'Register with Google'}</span>
              </button>

              <p className="mt-2 text-xs text-slate-500 text-center">
                Instant verified student onboarding with Google Sign-In.
              </p>

              <div className="my-6 flex items-center gap-3">
                <div className="h-px bg-slate-200 flex-1" />
                <span className="text-xs text-slate-400">or register with email</span>
                <div className="h-px bg-slate-200 flex-1" />
              </div>

              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <div>
                  <label htmlFor="reg-name" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Full Name
                  </label>
                  <input
                    id="reg-name"
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.NAME_MAX}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., Priya Sharma"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                  />
                </div>

                <div>
                  <label htmlFor="reg-dept" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Department <span className="text-slate-400 font-normal">(optional)</span>
                  </label>
                  <input
                    id="reg-dept"
                    type="text"
                    maxLength={FIELD_LIMITS.DEPT_MAX}
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    placeholder="e.g., Computer Engineering"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                  />
                </div>

                <div>
                  <label htmlFor="reg-email" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Campus Email
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="student@college.edu"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="reg-password" className="block text-xs font-medium text-slate-700 mb-1.5">
                      Password
                    </label>
                    <input
                      id="reg-password"
                      type="password"
                      autoComplete="new-password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Min 6 characters"
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-confirm" className="block text-xs font-medium text-slate-700 mb-1.5">
                      Confirm Password
                    </label>
                    <input
                      id="reg-confirm"
                      type="password"
                      autoComplete="new-password"
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Repeat password"
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full px-4 py-2.5 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-lg transition-colors"
                >
                  {submitting ? 'Creating student account…' : 'Create Student Account'}
                </button>
              </form>

              <p className="mt-4 text-xs text-slate-500 leading-relaxed">
                All self-registered accounts are assigned the <strong>student</strong> role by server-enforced Firestore security rules. Administrator accounts are provisioned separately by verified admins.
              </p>
            </>
          )}

          <div className="mt-6 pt-5 border-t border-slate-200 text-xs text-slate-600 flex items-center justify-between">
            <span>Already have an account?</span>
            <Link to="/login" className="font-semibold text-blue-700 hover:text-blue-900">
              Sign In
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
