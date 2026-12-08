import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, Timestamp } from 'firebase/firestore';
import {
  auth,
  authPersistenceReady,
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  firebaseProjectId,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase.ts';
import { FIELD_LIMITS, type UserProfile, type UserRole } from '../types/index.ts';

export interface AuthErrorDetail {
  code: string;
  message: string;
  consoleUrl?: string;
}

interface AuthContextValue {
  firebaseUser: User | null;
  profile: UserProfile | null;
  authLoading: boolean;
  emailVerified: boolean;
  authError: AuthErrorDetail | null;
  clearAuthError: () => void;
  demoMode: boolean;
  demoRole: UserRole;
  enableDemoMode: (role: UserRole) => void;
  disableDemoMode: () => void;
  signInWithGoogle: () => Promise<UserProfile>;
  loginWithEmail: (email: string, password: string) => Promise<{
    profile: UserProfile;
    verificationRequired: boolean;
  }>;
  registerStudentWithEmail: (params: {
    name: string;
    email: string;
    password: string;
    department?: string;
  }) => Promise<{ profile: UserProfile | null; verificationRequired: boolean }>;
  resendVerificationEmail: () => Promise<void>;
  checkEmailVerification: () => Promise<UserProfile | null>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  ensureUserProfileSynced: () => Promise<UserProfile | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

// Serialize profile creation/reads per UID so concurrent onAuthStateChanged + signIn calls
// never execute overlapping setDoc() writes against /users/{uid}.
const inFlightProfileSync = new Map<string, Promise<UserProfile>>();

function mapFirebaseAuthError(error: unknown): AuthErrorDetail {
  const rawCode = (error as { code?: string })?.code ?? '';
  const rawMessage = error instanceof Error ? error.message : String(error);
  const providersUrl = `https://console.firebase.google.com/project/${firebaseProjectId}/authentication/providers`;
  const settingsUrl = `https://console.firebase.google.com/project/${firebaseProjectId}/authentication/settings`;

  // Handle structured FirestoreErrorInfo JSON thrown during profile sync.
  try {
    const parsed = JSON.parse(rawMessage) as {
      error?: string;
      operationType?: string;
      path?: string;
    };
    if (parsed && parsed.error && parsed.operationType) {
      return {
        code: `firestore/${parsed.operationType}`,
        message: `Signed in, but could not sync your user profile (${parsed.operationType} ${parsed.path ?? ''}): ${parsed.error}`,
      };
    }
  } catch {
    // Not a JSON-wrapped Firestore error
  }

  switch (rawCode) {
    case 'auth/operation-not-allowed':
    case 'auth/configuration-not-found':
      return {
        code: rawCode,
        message:
          'Email/Password authentication is currently disabled in your Firebase project. Enable "Email/Password" in Firebase Console → Authentication → Sign-in method, or use "Continue with Google" right now.',
        consoleUrl: providersUrl,
      };
    case 'auth/unauthorized-domain': {
      const currentHost = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
      return {
        code: rawCode,
        message: `This domain ("${currentHost}") is not listed in Firebase Authorized Domains. Add "${currentHost}" under Firebase Console → Authentication → Settings → Authorized domains.`,
        consoleUrl: settingsUrl,
      };
    }
    case 'auth/popup-closed-by-user':
      return {
        code: rawCode,
        message: 'The Google sign-in window was closed before finishing sign-in. Please try again.',
      };
    case 'auth/cancelled-popup-request':
      return {
        code: rawCode,
        message: 'Another sign-in popup was already open. Please wait a moment and click Sign In once.',
      };
    case 'auth/popup-blocked':
      return {
        code: rawCode,
        message:
          'Your browser blocked the Google sign-in popup. Please allow popups for this site and click Continue with Google again.',
      };
    case 'auth/email-already-in-use':
      return {
        code: rawCode,
        message: 'An account with this email address already exists. Please sign in instead.',
      };
    case 'auth/invalid-email':
      return {
        code: rawCode,
        message: 'Please enter a valid email address.',
      };
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return {
        code: rawCode,
        message: 'Invalid email or password. Please check your credentials and try again.',
      };
    case 'auth/weak-password':
      return {
        code: rawCode,
        message: 'Password is too weak. Please use at least 6 characters.',
      };
    case 'auth/user-disabled':
      return {
        code: rawCode,
        message: 'This account has been disabled by an administrator.',
      };
    case 'auth/account-exists-with-different-credential':
      return {
        code: rawCode,
        message:
          'An account already exists with this email using a different sign-in method. Try signing in with Google.',
      };
    case 'auth/too-many-requests':
      return {
        code: rawCode,
        message: 'Too many authentication attempts. Please wait a few minutes before trying again.',
      };
    case 'auth/network-request-failed':
      return {
        code: rawCode,
        message: 'Network error while reaching Firebase Authentication. Check your internet connection and retry.',
      };
    default:
      return {
        code: rawCode || 'auth/unknown',
        message: rawCode ? `${rawMessage} (${rawCode})` : rawMessage || 'Authentication failed. Please try again.',
      };
  }
}

async function resolveVerifiedRole(user: User, tokenEmail: string, isVerified: boolean): Promise<UserRole> {
  if (!isVerified) {
    return 'student';
  }
  if (tokenEmail && tokenEmail.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()) {
    return 'admin';
  }
  try {
    const adminSnap = await getDoc(doc(db, 'admins', user.uid));
    if (adminSnap.exists()) {
      return 'admin';
    }
  } catch {
    // Non-admin accounts simply have no /admins/{uid} record.
  }
  return 'student';
}

async function performProfileSync(
  user: User,
  overrides?: { name?: string; department?: string },
): Promise<UserProfile> {
  const userPath = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);

  // Read authoritative token claims so Firestore rule checks on request.auth.token.email
  // and request.auth.token.email_verified match the payload verbatim.
  const tokenResult = await user.getIdTokenResult();
  const tokenEmail =
    (typeof tokenResult.claims.email === 'string' && tokenResult.claims.email) ||
    user.email ||
    '';
  const isVerified = tokenResult.claims.email_verified === true || user.emailVerified;

  const verifiedRole = await resolveVerifiedRole(user, tokenEmail, isVerified);

  let existingSnap;
  try {
    existingSnap = await getDoc(userRef);
  } catch (readErr) {
    handleFirestoreError(readErr, OperationType.GET, userPath);
  }

  if (existingSnap.exists()) {
    const data = existingSnap.data() as Record<string, unknown>;
    const storedRole: UserRole = data.role === 'admin' ? 'admin' : 'student';
    const effectiveRole: UserRole = verifiedRole === 'admin' ? 'admin' : storedRole;

    return {
      uid: user.uid,
      name: String(data.name || user.displayName || 'Campus User'),
      email: String(data.email || tokenEmail),
      role: effectiveRole,
      department: typeof data.department === 'string' ? data.department : '',
      createdAt: data.createdAt instanceof Timestamp ? data.createdAt.toDate() : null,
    };
  }

  const displayName =
    (
      overrides?.name ||
      user.displayName ||
      tokenEmail.split('@')[0] ||
      'Student'
    )
      .trim()
      .slice(0, FIELD_LIMITS.NAME_MAX) || 'Student';
  const department = (overrides?.department || '').trim().slice(0, FIELD_LIMITS.DEPT_MAX);

  if (isVerified && tokenEmail) {
    const newDoc: Record<string, unknown> = {
      uid: user.uid,
      name: displayName,
      email: tokenEmail,
      role: verifiedRole,
      createdAt: serverTimestamp(),
    };
    if (department) {
      newDoc.department = department;
    }

    try {
      await setDoc(userRef, newDoc);
    } catch (writeErr) {
      // If another tab or concurrent listener created the doc first, re-read cleanly before failing.
      try {
        const retrySnap = await getDoc(userRef);
        if (retrySnap.exists()) {
          const retryData = retrySnap.data() as Record<string, unknown>;
          return {
            uid: user.uid,
            name: String(retryData.name || displayName),
            email: String(retryData.email || tokenEmail),
            role: verifiedRole === 'admin' ? 'admin' : retryData.role === 'admin' ? 'admin' : 'student',
            department: typeof retryData.department === 'string' ? retryData.department : department,
            createdAt: retryData.createdAt instanceof Timestamp ? retryData.createdAt.toDate() : new Date(),
          };
        }
      } catch {
        // Fall through to report the original write error
      }
      handleFirestoreError(writeErr, OperationType.CREATE, userPath);
    }
  }

  return {
    uid: user.uid,
    name: displayName,
    email: tokenEmail,
    role: verifiedRole,
    department,
    createdAt: new Date(),
  };
}

function syncUserProfile(
  user: User,
  overrides?: { name?: string; department?: string },
): Promise<UserProfile> {
  const existingPromise = inFlightProfileSync.get(user.uid);
  if (existingPromise) {
    return existingPromise;
  }

  const promise = performProfileSync(user, overrides).finally(() => {
    inFlightProfileSync.delete(user.uid);
  });
  inFlightProfileSync.set(user.uid, promise);
  return promise;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<AuthErrorDetail | null>(null);
  const [demoMode, setDemoMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const saved = window.sessionStorage.getItem('campuspulse_demo_role');
    return saved === 'student' || saved === 'admin';
  });
  const [demoRole, setDemoRole] = useState<UserRole>(() => {
    if (typeof window === 'undefined') return 'admin';
    const saved = window.sessionStorage.getItem('campuspulse_demo_role');
    return saved === 'student' ? 'student' : 'admin';
  });

  const pendingOverridesRef = useRef<{ name?: string; department?: string } | undefined>(undefined);
  const popupInFlightRef = useRef(false);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const enableDemoMode = useCallback((role: UserRole) => {
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem('campuspulse_demo_role', role);
    }
    setDemoMode(true);
    setDemoRole(role);
    setAuthError(null);
  }, []);

  const disableDemoMode = useCallback(() => {
    if (typeof window !== 'undefined') {
      window.sessionStorage.removeItem('campuspulse_demo_role');
    }
    setDemoMode(false);
  }, []);

  const ensureUserProfileSynced = useCallback(async (): Promise<UserProfile | null> => {
    const current = auth.currentUser;
    if (!current) {
      return null;
    }
    const synced = await syncUserProfile(current, pendingOverridesRef.current);
    setProfile(synced);
    return synced;
  }, []);

  const refreshProfile = useCallback(async () => {
    const current = auth.currentUser;
    if (!current) {
      setProfile(null);
      return;
    }
    try {
      await current.reload();
      await current.getIdToken(true);
      setFirebaseUser(auth.currentUser);
      const loaded = await syncUserProfile(current, pendingOverridesRef.current);
      setProfile(loaded);
    } catch (err) {
      console.error('Failed to refresh user profile:', err);
      setAuthError(mapFirebaseAuthError(err));
    }
  }, []);

  useEffect(() => {
    let active = true;
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!active) return;

      if (!user) {
        setFirebaseUser(null);
        setProfile(null);
        setAuthLoading(false);
        return;
      }

      setAuthLoading(true);
      setFirebaseUser(user);
      try {
        const synced = await syncUserProfile(user, pendingOverridesRef.current);
        if (!active) return;
        setProfile(synced);
      } catch (err) {
        console.error('Profile sync error:', err);
        if (!active) return;
        setAuthError(mapFirebaseAuthError(err));
        setProfile(null);
      } finally {
        if (active) {
          setAuthLoading(false);
        }
      }
    });
    return () => {
      active = false;
      unsub();
    };
  }, []);

  const signInWithGoogle = useCallback(async () => {
    if (popupInFlightRef.current) {
      const detail = mapFirebaseAuthError({ code: 'auth/cancelled-popup-request' });
      setAuthError(detail);
      throw new Error(detail.message);
    }

    setAuthError(null);
    popupInFlightRef.current = true;
    try {
      await authPersistenceReady;
      const cred = await signInWithPopup(auth, googleProvider);
      if (typeof window !== 'undefined') {
        window.sessionStorage.removeItem('campuspulse_demo_role');
      }
      setDemoMode(false);
      setFirebaseUser(cred.user);
      const synced = await syncUserProfile(cred.user);
      setProfile(synced);
      setAuthLoading(false);
      return synced;
    } catch (err) {
      const detail = mapFirebaseAuthError(err);
      setAuthError(detail);
      throw new Error(detail.message);
    } finally {
      popupInFlightRef.current = false;
    }
  }, []);

  const loginWithEmail = useCallback(async (email: string, password: string) => {
    setAuthError(null);
    try {
      await authPersistenceReady;
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      if (typeof window !== 'undefined') {
        window.sessionStorage.removeItem('campuspulse_demo_role');
      }
      setDemoMode(false);
      setFirebaseUser(cred.user);
      const synced = await syncUserProfile(cred.user);
      setProfile(synced);
      setAuthLoading(false);
      return {
        profile: synced,
        verificationRequired: !cred.user.emailVerified,
      };
    } catch (err) {
      const detail = mapFirebaseAuthError(err);
      setAuthError(detail);
      throw new Error(detail.message);
    }
  }, []);

  const registerStudentWithEmail = useCallback(
    async (params: { name: string; email: string; password: string; department?: string }) => {
      setAuthError(null);
      const trimmedName = params.name.trim().slice(0, FIELD_LIMITS.NAME_MAX);
      const trimmedDepartment = (params.department || '').trim().slice(0, FIELD_LIMITS.DEPT_MAX);
      pendingOverridesRef.current = { name: trimmedName, department: trimmedDepartment };

      try {
        await authPersistenceReady;
        const cred = await createUserWithEmailAndPassword(
          auth,
          params.email.trim(),
          params.password,
        );
        await updateProfile(cred.user, { displayName: trimmedName });
        if (typeof window !== 'undefined') {
          window.sessionStorage.removeItem('campuspulse_demo_role');
        }
        setDemoMode(false);
        setFirebaseUser(cred.user);

        if (!cred.user.emailVerified) {
          await sendEmailVerification(cred.user).catch((verifyErr) => {
            console.warn('Could not send verification email:', verifyErr);
          });
          const unverifiedProfile = await syncUserProfile(cred.user, {
            name: trimmedName,
            department: trimmedDepartment,
          });
          setProfile(unverifiedProfile);
          setAuthLoading(false);
          return { profile: unverifiedProfile, verificationRequired: true };
        }

        const synced = await syncUserProfile(cred.user, {
          name: trimmedName,
          department: trimmedDepartment,
        });
        pendingOverridesRef.current = undefined;
        setProfile(synced);
        setAuthLoading(false);
        return { profile: synced, verificationRequired: false };
      } catch (err) {
        pendingOverridesRef.current = undefined;
        const detail = mapFirebaseAuthError(err);
        setAuthError(detail);
        throw new Error(detail.message);
      }
    },
    [],
  );

  const resendVerificationEmail = useCallback(async () => {
    setAuthError(null);
    const current = auth.currentUser;
    if (!current) {
      throw new Error('You must be signed in to resend a verification email.');
    }
    try {
      await sendEmailVerification(current);
    } catch (err) {
      const detail = mapFirebaseAuthError(err);
      setAuthError(detail);
      throw new Error(detail.message);
    }
  }, []);

  const checkEmailVerification = useCallback(async (): Promise<UserProfile | null> => {
    setAuthError(null);
    const current = auth.currentUser;
    if (!current) return null;

    try {
      await current.reload();
      // Force-refresh ID token so Firestore security rules immediately observe email_verified: true.
      await current.getIdToken(true);
      setFirebaseUser(auth.currentUser);
      if (!current.emailVerified) {
        return null;
      }
      const synced = await syncUserProfile(current, pendingOverridesRef.current);
      pendingOverridesRef.current = undefined;
      setProfile(synced);
      return synced;
    } catch (err) {
      const detail = mapFirebaseAuthError(err);
      setAuthError(detail);
      throw new Error(detail.message);
    }
  }, []);

  const logout = useCallback(async () => {
    setAuthError(null);
    if (typeof window !== 'undefined') {
      window.sessionStorage.removeItem('campuspulse_demo_role');
    }
    setDemoMode(false);
    pendingOverridesRef.current = undefined;
    if (auth.currentUser) {
      await signOut(auth);
    }
    setFirebaseUser(null);
    setProfile(null);
  }, []);

  const effectiveProfile: UserProfile | null = demoMode
    ? {
        uid: demoRole === 'admin' ? 'sample-admin-demo' : 'sample-student-demo',
        name: demoRole === 'admin' ? 'Dr. Kavita Rao (Demo Admin)' : 'Aarav Mehta (Demo Student)',
        email: demoRole === 'admin' ? 'admin-demo@campuspulse.edu' : 'student-demo@campuspulse.edu',
        role: demoRole,
        department: demoRole === 'admin' ? 'Campus Operations & IT' : 'Computer Engineering',
        createdAt: new Date(),
      }
    : profile;

  const emailVerified = demoMode ? true : Boolean(firebaseUser?.emailVerified);

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile: effectiveProfile,
        authLoading,
        emailVerified,
        authError,
        clearAuthError,
        demoMode,
        demoRole,
        enableDemoMode,
        disableDemoMode,
        signInWithGoogle,
        loginWithEmail,
        registerStudentWithEmail,
        resendVerificationEmail,
        checkEmailVerification,
        logout,
        refreshProfile,
        ensureUserProfileSynced,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
