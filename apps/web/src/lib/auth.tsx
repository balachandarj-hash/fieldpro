'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { doc, onSnapshot, runTransaction, type Unsubscribe } from 'firebase/firestore';
import type { Business, Membership, UserProfile } from '@fieldpro/shared-models';
import {
  OperationType,
  getFirebaseAuth,
  getFirebaseDb,
  handleFirestoreError,
} from './firebase';

interface AuthContextValue {
  user: User | null;
  userProfile: UserProfile | null;
  activeBusiness: Business | null;
  membership: Membership | null;
  loading: boolean;
  authError: string | null;
  authErrorCode: string | null;
  standaloneFallbackUrl: string | null;
  signInWithGoogle: () => Promise<User | null>;
  registerWithEmail: (name: string, email: string, password: string) => Promise<User | null>;
  signInWithEmail: (email: string, password: string) => Promise<User | null>;
  sendPasswordReset: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  signOutUser: () => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const POPUP_FALLBACK_CODES = new Set([
  'auth/popup-blocked',
  'auth/popup-closed-by-user',
  'auth/cancelled-popup-request',
  'auth/unauthorized-domain',
]);

const BASIC_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function extractAuthError(err: unknown, fallback: string): { code: string | null; message: string } {
  const code = typeof (err as { code?: unknown })?.code === 'string' ? (err as { code: string }).code : null;
  switch (code) {
    case 'auth/operation-not-allowed':
      return {
        code,
        message:
          'Email & password sign-in is not enabled in Firebase Authentication yet. Click "Continue with Google" to sign in right away, or enable the Email/Password provider in Firebase Console → Authentication → Sign-in method.',
      };
    case 'auth/email-already-in-use':
      return {
        code,
        message:
          'An account with this email already exists. Sign in with your password, or click "Continue with Google" if you signed up with Google earlier.',
      };
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return {
        code,
        message:
          'Invalid email or password. If you originally signed up with Google, click "Sign in with Google" above.',
      };
    case 'auth/weak-password':
      return {
        code,
        message: 'Password is too weak. Please use at least 8 characters.',
      };
    case 'auth/invalid-email':
      return {
        code,
        message: 'Please enter a valid email address (for example, name@gmail.com).',
      };
    case 'auth/too-many-requests':
      return {
        code,
        message: 'Too many attempts. Please wait a minute and try again.',
      };
    case 'auth/popup-closed-by-user':
      return {
        code,
        message: 'Google Sign-In window was closed before completing. Please try again.',
      };
    case 'auth/popup-blocked':
      return {
        code,
        message: 'Sign-in popup was blocked by your browser. Please allow popups or open in a new tab.',
      };
    case 'auth/network-request-failed':
      return {
        code,
        message: 'Network error while connecting to sign-in. Please check your connection and try again.',
      };
    default:
      return {
        code,
        message: err instanceof Error ? err.message : fallback,
      };
  }
}

function normalizeStandaloneUrl(): string | null {
  if (typeof window === 'undefined') return null;
  const url = new URL(window.location.href);
  if (url.hostname === '127.0.0.1') {
    url.hostname = 'localhost';
  }
  return url.toString();
}

const inFlightProfileEnsures = new Map<string, Promise<void>>();

async function ensureUserProfileDoc(user: User, displayNameOverride?: string): Promise<void> {
  const existing = inFlightProfileEnsures.get(user.uid);
  if (existing) {
    return existing;
  }

  const run = (async () => {
    const db = getFirebaseDb();
    const ref = doc(db, 'users', user.uid);
    try {
      const tokenResult = await user.getIdTokenResult();
      const tokenEmail =
        typeof tokenResult.claims.email === 'string' && tokenResult.claims.email.length > 0
          ? tokenResult.claims.email
          : (user.email ?? '');
      const tokenEmailVerified = tokenResult.claims.email_verified === true;

      await runTransaction(db, async (tx) => {
        const snap = await tx.get(ref);
        if (snap.exists()) {
          const data = snap.data() as Partial<UserProfile>;
          if (data.emailVerified !== tokenEmailVerified) {
            tx.update(ref, {
              emailVerified: tokenEmailVerified,
              updatedAt: new Date().toISOString(),
            });
          }
          return;
        }

        const nowIso = new Date().toISOString();
        const rawName =
          displayNameOverride?.trim() ||
          user.displayName?.trim() ||
          (tokenEmail ? tokenEmail.split('@')[0]! : 'FieldPro User');
        const profile: UserProfile = {
          uid: user.uid,
          email: tokenEmail,
          emailVerified: tokenEmailVerified,
          displayName: rawName.slice(0, 120),
          phone: user.phoneNumber ? user.phoneNumber.slice(0, 24) : null,
          photoUrl: user.photoURL ? user.photoURL.slice(0, 2048) : null,
          preferredLocale: 'en-IN',
          defaultBusinessId: null,
          platformRole: 'user',
          fcmTokens: [],
          marketingConsent: {
            emailOptIn: true,
            updatedAt: nowIso,
          },
          onboardingCompleted: false,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        tx.set(ref, profile);
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
    } finally {
      inFlightProfileEnsures.delete(user.uid);
    }
  })();

  inFlightProfileEnsures.set(user.uid, run);
  return run;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [activeBusiness, setActiveBusiness] = useState<Business | null>(null);
  const [membership, setMembership] = useState<Membership | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authErrorCode, setAuthErrorCode] = useState<string | null>(null);
  const [standaloneFallbackUrl, setStandaloneFallbackUrl] = useState<string | null>(null);

  useEffect(() => {
    const auth = getFirebaseAuth();
    const db = getFirebaseDb();
    let unsubProfile: Unsubscribe | null = null;
    let unsubBusiness: Unsubscribe | null = null;
    let unsubMembership: Unsubscribe | null = null;

    const clearDocListeners = () => {
      unsubProfile?.();
      unsubBusiness?.();
      unsubMembership?.();
      unsubProfile = null;
      unsubBusiness = null;
      unsubMembership = null;
    };

    const unsubAuth = onAuthStateChanged(auth, (firebaseUser) => {
      clearDocListeners();
      setUser(firebaseUser);

      if (!firebaseUser) {
        setUserProfile(null);
        setActiveBusiness(null);
        setMembership(null);
        setLoading(false);
        return;
      }

      void ensureUserProfileDoc(firebaseUser).catch((err) => {
        console.error('Failed to ensure user profile:', err);
      });

      unsubProfile = onSnapshot(
        doc(db, 'users', firebaseUser.uid),
        (snap) => {
          const profile = snap.exists() ? (snap.data() as UserProfile) : null;
          setUserProfile(profile);

          unsubBusiness?.();
          unsubMembership?.();
          unsubBusiness = null;
          unsubMembership = null;

          const bizId = profile?.defaultBusinessId;
          if (!bizId) {
            setActiveBusiness(null);
            setMembership(null);
            setLoading(false);
            return;
          }

          unsubBusiness = onSnapshot(
            doc(db, 'businesses', bizId),
            (bizSnap) => {
              setActiveBusiness(bizSnap.exists() ? (bizSnap.data() as Business) : null);
              setLoading(false);
            },
            (err) => {
              console.error('Business listener error:', err);
              setLoading(false);
            },
          );

          unsubMembership = onSnapshot(
            doc(db, 'memberships', `${bizId}_${firebaseUser.uid}`),
            (memSnap) => {
              setMembership(memSnap.exists() ? (memSnap.data() as Membership) : null);
            },
            (err) => {
              console.error('Membership listener error:', err);
            },
          );
        },
        (err) => {
          console.error('Profile listener error:', err);
          setLoading(false);
        },
      );
    });

    return () => {
      clearDocListeners();
      unsubAuth();
    };
  }, []);

  const signInWithGoogle = useCallback(async (): Promise<User | null> => {
    setAuthError(null);
    setAuthErrorCode(null);
    setStandaloneFallbackUrl(null);

    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (url.hostname === '127.0.0.1') {
        url.hostname = 'localhost';
        window.location.replace(url.toString());
        return null;
      }
      if (window.self !== window.top) {
        setStandaloneFallbackUrl(normalizeStandaloneUrl());
      }
    }

    try {
      const auth = getFirebaseAuth();
      const cred = await signInWithPopup(auth, new GoogleAuthProvider());
      await ensureUserProfileDoc(cred.user);
      return cred.user;
    } catch (err: unknown) {
      const parsed = extractAuthError(err, 'Google Sign-In failed.');
      if (parsed.code && POPUP_FALLBACK_CODES.has(parsed.code)) {
        setStandaloneFallbackUrl(normalizeStandaloneUrl());
      }
      setAuthErrorCode(parsed.code);
      setAuthError(parsed.message);
      return null;
    }
  }, []);

  const registerWithEmail = useCallback(
    async (name: string, email: string, password: string): Promise<User | null> => {
      setAuthError(null);
      setAuthErrorCode(null);
      const trimmedEmail = email.trim();
      if (!BASIC_EMAIL_RE.test(trimmedEmail)) {
        setAuthErrorCode('auth/invalid-email');
        setAuthError('Please enter a valid email address (for example, name@gmail.com).');
        return null;
      }
      try {
        const auth = getFirebaseAuth();
        const cred = await createUserWithEmailAndPassword(auth, trimmedEmail, password);
        await updateProfile(cred.user, { displayName: name.trim() });
        await ensureUserProfileDoc(cred.user, name.trim());
        try {
          await sendEmailVerification(cred.user);
        } catch (verifyErr) {
          console.warn('Initial verification email could not be sent:', verifyErr);
        }
        return cred.user;
      } catch (err: unknown) {
        const parsed = extractAuthError(err, 'Registration failed.');
        setAuthErrorCode(parsed.code);
        setAuthError(parsed.message);
        return null;
      }
    },
    [],
  );

  const signInWithEmail = useCallback(
    async (email: string, password: string): Promise<User | null> => {
      setAuthError(null);
      setAuthErrorCode(null);
      const trimmedEmail = email.trim();
      if (!BASIC_EMAIL_RE.test(trimmedEmail)) {
        setAuthErrorCode('auth/invalid-email');
        setAuthError('Please enter a valid email address (for example, name@gmail.com).');
        return null;
      }
      try {
        const auth = getFirebaseAuth();
        const cred = await signInWithEmailAndPassword(auth, trimmedEmail, password);
        return cred.user;
      } catch (err: unknown) {
        const parsed = extractAuthError(err, 'Sign-in failed.');
        setAuthErrorCode(parsed.code);
        setAuthError(parsed.message);
        return null;
      }
    },
    [],
  );

  const sendPasswordReset = useCallback(async (email: string): Promise<void> => {
    setAuthError(null);
    setAuthErrorCode(null);
    try {
      await sendPasswordResetEmail(getFirebaseAuth(), email.trim());
    } catch (err: unknown) {
      const parsed = extractAuthError(err, 'Could not send reset email.');
      setAuthErrorCode(parsed.code);
      setAuthError(parsed.message);
      throw err;
    }
  }, []);

  const resendVerificationEmail = useCallback(async (): Promise<void> => {
    const current = getFirebaseAuth().currentUser;
    if (!current) return;
    await sendEmailVerification(current);
  }, []);

  const signOutUser = useCallback(async (): Promise<void> => {
    await signOut(getFirebaseAuth());
  }, []);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
    setAuthErrorCode(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      userProfile,
      activeBusiness,
      membership,
      loading,
      authError,
      authErrorCode,
      standaloneFallbackUrl,
      signInWithGoogle,
      registerWithEmail,
      signInWithEmail,
      sendPasswordReset,
      resendVerificationEmail,
      signOutUser,
      clearAuthError,
    }),
    [
      user,
      userProfile,
      activeBusiness,
      membership,
      loading,
      authError,
      authErrorCode,
      standaloneFallbackUrl,
      signInWithGoogle,
      registerWithEmail,
      signInWithEmail,
      sendPasswordReset,
      resendVerificationEmail,
      signOutUser,
      clearAuthError,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
