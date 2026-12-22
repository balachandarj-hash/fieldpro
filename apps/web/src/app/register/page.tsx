'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BrandLogo } from '@/components/BrandLogo';
import { useAuth } from '@/lib/auth';

export default function RegisterPage() {
  const router = useRouter();
  const {
    signInWithGoogle,
    registerWithEmail,
    authError,
    authErrorCode,
    standaloneFallbackUrl,
    clearAuthError,
  } = useAuth();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [verificationSent, setVerificationSent] = useState(false);

  useEffect(() => {
    clearAuthError();
  }, [clearAuthError]);

  const handleGoogle = async () => {
    setLocalError(null);
    setSubmitting(true);
    const signedIn = await signInWithGoogle();
    setSubmitting(false);
    if (signedIn) {
      router.push('/onboarding');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    clearAuthError();
    if (!acceptedTerms) {
      setLocalError('Please accept the Terms of Service and Privacy Policy to continue.');
      return;
    }
    setSubmitting(true);
    const created = await registerWithEmail(name, email, password);
    setSubmitting(false);
    if (created) {
      setVerificationSent(true);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-slate-50 px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-md">
        <div className="flex justify-center">
          <Link href="/">
            <BrandLogo />
          </Link>
        </div>
        <h1 className="mt-6 text-center text-2xl font-bold tracking-tight text-slate-900">
          Create your free FieldPro account
        </h1>
        <p className="mt-2 text-center text-sm text-slate-600">
          Set up your field service workspace in under 5 minutes.
        </p>

        <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-8 shadow-xs">
          <button
            type="button"
            id="register-google-btn"
            disabled={submitting}
            onClick={handleGoogle}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
          >
            Continue with Google
          </button>

          {standaloneFallbackUrl && (
            <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              Popup sign-in may be blocked in embedded previews.{' '}
              <a
                href={standaloneFallbackUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold underline"
              >
                Open in Browser to Sign In
              </a>
            </div>
          )}

          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-slate-200" />
            <span className="text-xs font-medium text-slate-400">OR WITH EMAIL</span>
            <div className="h-px flex-1 bg-slate-200" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="register-name" className="block text-xs font-semibold text-slate-700">
                Full Name
              </label>
              <input
                id="register-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ravi Kumar"
                className="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="register-email"
                className="block text-xs font-semibold text-slate-700"
              >
                Work Email
              </label>
              <input
                id="register-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="owner@yourservicecompany.com"
                className="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="register-password"
                className="block text-xs font-semibold text-slate-700"
              >
                Password
              </label>
              <input
                id="register-password"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
            <label className="flex items-start gap-2.5 text-xs text-slate-600">
              <input
                id="register-terms"
                type="checkbox"
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-blue-700"
              />
              <span>
                I agree to the{' '}
                <Link href="/terms" className="font-semibold text-blue-700 hover:underline">
                  Terms of Service
                </Link>{' '}
                and{' '}
                <Link href="/privacy" className="font-semibold text-blue-700 hover:underline">
                  Privacy Policy
                </Link>
                .
              </span>
            </label>

            {(localError || authError) && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-900"
              >
                <p className="font-medium">{localError || authError}</p>
                {authErrorCode === 'auth/operation-not-allowed' && (
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={handleGoogle}
                      className="inline-flex items-center rounded-lg bg-blue-700 px-3 py-1.5 font-semibold text-white hover:bg-blue-800"
                    >
                      Continue with Google →
                    </button>
                  </div>
                )}
                {authErrorCode === 'auth/email-already-in-use' && (
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    <Link
                      href={`/login${email.trim() ? `?email=${encodeURIComponent(email.trim())}` : ''}`}
                      className="inline-flex items-center rounded-lg bg-blue-700 px-3 py-1.5 font-semibold text-white hover:bg-blue-800"
                    >
                      Sign in with this email →
                    </Link>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={handleGoogle}
                      className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-800 hover:bg-slate-50"
                    >
                      Continue with Google
                    </button>
                    <Link
                      href={`/forgot-password${email.trim() ? `?email=${encodeURIComponent(email.trim())}` : ''}`}
                      className="inline-flex items-center rounded-lg border border-red-200 bg-white px-3 py-1.5 font-semibold text-red-800 hover:bg-red-100"
                    >
                      Reset password
                    </Link>
                  </div>
                )}
              </div>
            )}

            {verificationSent && (
              <div
                role="status"
                className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900"
              >
                Account created! Please check your inbox to verify your email, then{' '}
                <Link href="/onboarding" className="font-semibold underline">
                  continue to Business Onboarding →
                </Link>
              </div>
            )}

            <button
              type="submit"
              id="register-submit-btn"
              disabled={submitting}
              className="w-full rounded-xl bg-blue-700 py-3 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
            >
              {submitting ? 'Creating Account...' : 'Create Free Account'}
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-slate-600">
            Already have an account?{' '}
            <Link href="/login" className="font-semibold text-blue-700 hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
