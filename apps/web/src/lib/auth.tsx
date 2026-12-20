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
      const code = (err as { code?: string })?.code ?? '';
      if (POPUP_FALLBACK_CODES.has(code)) {
        setStandaloneFallbackUrl(normalizeStandaloneUrl());
      }
      setAuthError(err instanceof Error ? err.message : 'Google Sign-In failed.');
      return null;
    }
  }, []);

  const registerWithEmail = useCallback(
    async (name: string, email: string, password: string): Promise<User | null> => {
      setAuthError(null);
      try {
        const auth = getFirebaseAuth();
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await updateProfile(cred.user, { displayName: name.trim() });
        await ensureUserProfileDoc(cred.user, name.trim());
        await sendEmailVerification(cred.user);
        return cred.user;
      } catch (err: unknown) {
        setAuthError(err instanceof Error ? err.message : 'Registration failed.');
        return null;
      }
    },
    [],
  );

  const signInWithEmail = useCallback(
    async (email: string, password: string): Promise<User | null> => {
      setAuthError(null);
      try {
        const auth = getFirebaseAuth();
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        return cred.user;
      } catch (err: unknown) {
        setAuthError(err instanceof Error ? err.message : 'Sign-in failed.');
        return null;
      }
    },
    [],
  );

  const sendPasswordReset = useCallback(async (email: string): Promise<void> => {
    setAuthError(null);
    try {
      await sendPasswordResetEmail(getFirebaseAuth(), email.trim());
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Could not send reset email.';
      setAuthError(msg);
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

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      userProfile,
      activeBusiness,
      membership,
      loading,
      authError,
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
