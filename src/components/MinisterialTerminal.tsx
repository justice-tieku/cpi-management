import React, { useEffect, useState } from 'react';
import {
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  Church,
  Users,
  X,
  CheckCircle2,
  AlertCircle,
  Download
} from 'lucide-react';
import { ServiceRole } from '../types/auth';
import cpiLogo from '../assets/cpi-logo.png';
import { supabase } from '../../backend/client';
import { usePwaInstall } from '../hooks/usePwaInstall';

interface UserProfile {
  id?: string;
  name: string;
  email: string;
  assignedCell?: string;
  isPpitShepherd?: boolean;
}

interface MinisterialTerminalProps {
  onSuccess?: (role: ServiceRole, profile: UserProfile) => void;
}

export const MinisterialTerminal: React.FC<MinisterialTerminalProps> = ({ onSuccess }) => {
  const { canInstall, showIosHelp, triggerInstall } = usePwaInstall();
  const [showInstallNotice, setShowInstallNotice] = useState(false);
  const [role, setRole] = useState<ServiceRole>('pastor');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [requiresEmailVerification, setRequiresEmailVerification] = useState(false);
  const [verificationStatus, setVerificationStatus] = useState<{ message: string; isError: boolean } | null>(null);
  const [isResendingVerification, setIsResendingVerification] = useState(false);

  // Forgot password modal
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotStatus, setForgotStatus] = useState<{ message: string; isError: boolean } | null>(null);
  const [isSendingReset, setIsSendingReset] = useState(false);

  useEffect(() => {
    if (!canInstall) return;
    setShowInstallNotice(true);
    const timeout = window.setTimeout(() => setShowInstallNotice(false), 5000);
    return () => window.clearTimeout(timeout);
  }, [canInstall]);

  useEffect(() => {
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    if (hashParams.get('type') === 'signup' || new URLSearchParams(window.location.search).get('verified') === '1') {
      setVerificationStatus({ message: 'Verification successful, please login.', isError: false });
    }
  }, []);

  const getAuthRedirectUrl = () => {
    const configuredAppUrl = import.meta.env.VITE_APP_URL?.trim();
    const localHost = ['localhost', '127.0.0.1'].includes(window.location.hostname);
    return configuredAppUrl || (localHost ? 'https://onlinecpi.live' : window.location.origin);
  };

  const handleRoleToggle = (selectedRole: ServiceRole) => {
    setRole(selectedRole);
    setError('');
    setRequiresEmailVerification(false);
    setVerificationStatus(null);
    setEmail('');
    setPassword('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!email.trim()) {
      setError('Email is required. Enter the email on your account.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Enter a valid email address, for example name@example.com.');
      return;
    }

    if (!password.trim()) {
      setError('Password is required. Enter your access password.');
      return;
    }

    setError('');
    setRequiresEmailVerification(false);
    setIsSubmitting(true);

    try {
      const cleanEmail = email.trim().toLowerCase();
      // 1. Attempt Supabase Auth login
      let authRes = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password: password
      });

      if (authRes.error) {
        const unverified = authRes.error.code === 'email_not_confirmed' || authRes.error.message.toLowerCase().includes('email not confirmed');
        setRequiresEmailVerification(unverified && role === 'shepherd');
        setError(unverified && role === 'shepherd'
          ? 'Please verify your email, check your inbox or spam.'
          : 'Invalid login credentials.');
        setIsSubmitting(false);
        return;
      }

      const user = authRes.data.user;
      if (!user) throw new Error('Authentication succeeded but user session is empty');

      // 2. Fetch linked profile from Supabase
      const { data: profile } = await (supabase.from('profiles') as any)
        .select('*')
        .eq('id', user.id)
        .maybeSingle();

      const profileData = profile as any;
      const userMeta = user.user_metadata || {};

      // Determine true role: pastor only if designated email or role explicitly set to pastor
      const isPastorUser =
        cleanEmail === 'crosspassioninternational67@gmail.com' ||
        profileData?.role === 'pastor' ||
        userMeta?.role === 'pastor';

      const resolvedRole: ServiceRole = isPastorUser ? 'pastor' : 'shepherd';

      // STRICT TAB ROLE ENFORCEMENT:
      // If user selected 'pastor' tab, but is not a pastor:
      if (role === 'pastor' && resolvedRole !== 'pastor') {
        await supabase.auth.signOut();
        setIsSubmitting(false);
        setError('Invalid login credentials.');
        return;
      }

      // If user selected 'shepherd' tab, but is a pastor:
      if (role === 'shepherd' && resolvedRole === 'pastor') {
        await supabase.auth.signOut();
        setIsSubmitting(false);
        setError('Invalid login credentials.');
        return;
      }

      const resolvedName =
        profileData?.name ||
        userMeta?.name ||
        (resolvedRole === 'pastor' ? 'Senior Pastor' : 'Shepherd');

      const resolvedCell =
        profileData?.assigned_cell ||
        userMeta?.assigned_cell ||
        'Shepherd Group';

      setIsSubmitting(false);
      onSuccess?.(resolvedRole, {
        id: user.id,
        name: resolvedName,
        email: user.email || cleanEmail,
        assignedCell: resolvedCell,
        isPpitShepherd: profileData?.is_ppit_shepherd === true
      });
    } catch (err: any) {
      setIsSubmitting(false);
      console.error('Sign in error:', err);
      setError('Invalid login credentials.');
    }
  };

  const handleResendVerification = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) return;
    setError('');
    setIsResendingVerification(true);
    setVerificationStatus(null);
    try {
      const { error: resendError } = await supabase.auth.resend({
        type: 'signup',
        email: cleanEmail,
        options: { emailRedirectTo: getAuthRedirectUrl() }
      });
      if (resendError) throw resendError;
      setVerificationStatus({ message: 'A new verification link has been sent. Check your inbox and spam folder.', isError: false });
    } catch (resendError: any) {
      const message = String(resendError?.message || '').toLowerCase();
      setVerificationStatus({
        message: message.includes('rate') || resendError?.status === 429
          ? 'Please wait a few minutes before requesting another verification email.'
          : 'We could not send the verification email. Please contact your pastor.',
        isError: true
      });
    } finally {
      setIsResendingVerification(false);
    }
  };

  const handleSendReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!forgotEmail.trim()) {
      setForgotStatus({ message: 'Please enter your email address', isError: true });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(forgotEmail.trim())) {
      setForgotStatus({ message: 'Enter a valid email address.', isError: true });
      return;
    }

    setIsSendingReset(true);
    setForgotStatus(null);

    try {
      const redirectTo = getAuthRedirectUrl();
      const { error } = await supabase.auth.resetPasswordForEmail(forgotEmail.trim(), {
        redirectTo
      });

      if (error) throw error;

      setForgotStatus({
        message: 'If an account exists for this email, a reset link will arrive shortly. Check your inbox and spam folder.',
        isError: false
      });
    } catch (err: any) {
      const message = String(err?.message || '').toLowerCase();
      const code = String(err?.code || '').toLowerCase();
      const status = Number(err?.status || 0);
      console.warn('Password reset request failed:', { code: err?.code, status: err?.status });

      let userMessage = 'We could not send the reset email. Check your connection and try again.';
      if (status === 429 || code.includes('rate_limit') || message.includes('rate limit') || message.includes('too many')) {
        userMessage = 'Too many reset requests were made recently. Wait a few minutes, then try again.';
      } else if (message.includes('not authorized')) {
        userMessage = 'Email delivery is not enabled for this address yet. Please contact your administrator.';
      } else if (message.includes('redirect') || message.includes('allow list') || message.includes('allowlist')) {
        userMessage = 'The reset link address is not approved in authentication settings. Please contact your administrator.';
      } else if (message.includes('smtp') || message.includes('email provider') || message.includes('sending')) {
        userMessage = 'The email service could not send the reset link. Please try again later or contact your administrator.';
      }
      setForgotStatus({
        message: userMessage,
        isError: true
      });
    } finally {
      setIsSendingReset(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#0F172A] text-[#FFFFFF] flex flex-col px-4 py-4 sm:px-8 sm:py-6 lg:px-12 selection:bg-[#2563EB] selection:text-[#FFFFFF]">
      <div className="flex w-full max-w-6xl mx-auto items-center relative min-h-9">
        <span className="sr-only">CPI sign in</span>
      </div>

      {canInstall && showInstallNotice && (
        <div role="status" className="install-notice fixed right-4 top-4 z-50 flex w-[calc(100%-2rem)] max-w-sm items-center gap-3 rounded-xl border border-[#2563EB]/35 bg-[#111D35] px-3.5 py-3 shadow-xl shadow-black/30 sm:right-6 sm:top-6 sm:px-4">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#2563EB]/15 text-[#60A5FA]"><Download className="h-4 w-4" /></span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-white">Install the CPI app</p>
            <p className="text-xs text-white/65">Add the portal to your device for quicker access.</p>
          </div>
          <button type="button" onClick={() => void triggerInstall()} className="shrink-0 rounded-lg bg-[#2563EB] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1D4ED8]">Install</button>
          <button type="button" aria-label="Dismiss install suggestion" onClick={() => setShowInstallNotice(false)} className="shrink-0 rounded-md p-1.5 text-white/55 transition-colors hover:bg-white/10 hover:text-white"><X className="h-4 w-4" /></button>
          {showIosHelp && <p className="absolute right-2 top-full z-30 mt-2 w-64 rounded-xl border border-white/15 bg-[#14223D] p-3 text-xs leading-5 text-white shadow-xl">In Safari, tap <strong>Share</strong>, then choose <strong>Add to Home Screen</strong>.</p>}
        </div>
      )}

      {/* Main Expansive Content Area */}
      <main className="w-full max-w-5xl mx-auto flex-1 flex items-center py-2 sm:py-8">
        <div className="grid w-full grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-10 lg:gap-14 items-center">
          {/* Left Column: CPI Logo and Slogan */}
          <div className="flex flex-col items-center text-center lg:items-start lg:text-left space-y-1 sm:space-y-5 lg:space-y-6">
            <img
              src={cpiLogo}
              alt="Cross Passion International"
              className="w-[4.25rem] h-[4.25rem] sm:w-20 sm:h-20 lg:w-28 lg:h-28 object-contain drop-shadow-xl"
            />

            <h1 className="max-w-xl text-base font-bold leading-snug tracking-tight text-[#FFFFFF] sm:text-2xl lg:text-4xl">
              Extending God&apos;s Kingdom to the ends of the earth.
            </h1>
          </div>

          {/* Right Column: Clean Solid Sign In Card */}
          <div className="w-full max-w-md mx-auto lg:ml-auto">
            <div className="rounded-2xl border border-white/15 bg-[#111D35] p-4 sm:p-8 lg:p-9 shadow-xl space-y-3 sm:space-y-6">
              {/* Card Title */}
              <div>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-[#FFFFFF] tracking-tight">
                  Welcome back
                </h2>
                <p className="text-sm text-[#FFFFFF]/75 mt-1 leading-relaxed">
                  Sign in to access your portal.
                </p>
              </div>

              {/* Role Switcher Tabs */}
              <div className="grid grid-cols-2 gap-2 rounded-xl  border-white/10 bg-[#0F172A] p-1.5">
                <button
                  type="button"
                  onClick={() => handleRoleToggle('pastor')}
                  className={`rounded-lg py-3 px-4 text-sm font-semibold transition-colors cursor-pointer flex items-center justify-center gap-2 ${
                    role === 'pastor'
                      ? 'border-[#2563EB] bg-[#2563EB] text-[#FFFFFF] shadow-sm'
                      : 'border-transparent bg-transparent text-[#FFFFFF]/78 hover:border-white/10 hover:text-[#FFFFFF]'
                  }`}
                >
                  <Church className="w-3.5 h-3.5" />
                  <span>Pastor</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleRoleToggle('shepherd')}
                  className={`rounded-lg py-3 px-4 text-sm font-semibold transition-colors cursor-pointer flex items-center justify-center gap-2 ${
                    role === 'shepherd'
                      ? 'border-[#2563EB] bg-[#2563EB] text-[#FFFFFF] shadow-sm'
                      : 'border-transparent bg-transparent text-[#FFFFFF]/78 hover:border-white/10 hover:text-[#FFFFFF]'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>Shepherd</span>
                </button>
              </div>

              {/* Login Form */}
              <form onSubmit={handleSubmit} className="flex flex-col gap-3 sm:gap-5">
                {/* Email Input */}
                <div className="space-y-1 sm:space-y-1.5">
                  <label className="text-sm font-medium text-[#FFFFFF]/80 block">
                    Email
                  </label>
                  <div className="relative flex items-center">
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Enter your email"
                      autoComplete="username"
                      className="w-full rounded-xl border border-white/20 bg-[#0F172A] text-base sm:text-sm font-medium px-4 py-3 sm:py-3.5 outline-none placeholder:text-[#FFFFFF]/50 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/40 transition-all"
                    />
                  </div>
                </div>

                {/* Password Input */}
                <div className="space-y-1 sm:space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-medium text-[#FFFFFF]/80">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setForgotEmail(email);
                        setForgotStatus(null);
                        setShowForgotModal(true);
                      }}
                      className="text-sm font-semibold text-[#3B82F6] hover:underline cursor-pointer"
                    >
                      Forgot?
                    </button>
                  </div>
                  <div className="relative flex items-center">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      autoComplete="current-password"
                      className="w-full rounded-xl border border-white/20 bg-[#0F172A] text-base sm:text-sm font-medium pl-4 pr-12 py-3 sm:py-3.5 outline-none placeholder:text-[#FFFFFF]/50 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/40 transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 rounded-md p-2 text-[#FFFFFF]/70 hover:text-[#FFFFFF] cursor-pointer transition-colors"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Session Checkbox */}
                <div className="flex items-start gap-2 pt-0 sm:pt-0.5">
                  <input
                    type="checkbox"
                    id="remember"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="mt-0.5 w-4 h-4 shrink-0 rounded border-white/30 bg-[#0F172A] text-[#2563EB] focus:ring-[#2563EB] cursor-pointer"
                  />
                  <label
                    htmlFor="remember"
                    className="text-xs leading-snug text-[#FFFFFF]/70 cursor-pointer select-none sm:text-sm"
                  >
                    Keep me signed in on this device
                  </label>
                </div>

                {/* Error Banner */}
                {verificationStatus && (
                  <div key={verificationStatus.message} data-feedback={verificationStatus.isError ? 'error' : 'success'} className="rounded-lg border border-emerald-400/35 bg-emerald-950/25 px-3 py-2.5 text-sm text-emerald-200" role={verificationStatus.isError ? 'alert' : 'status'}>
                    {verificationStatus.message}
                  </div>
                )}
                {error && (
                  <div key={error} data-feedback="error" className={`rounded-lg border text-sm font-semibold p-3 flex items-center gap-2 ${requiresEmailVerification ? 'border-amber-400/40 bg-amber-950/25 text-amber-100' : 'border-red-400/40 bg-red-950/30 text-red-300'}`} role="alert">
                    <AlertCircle className={`w-4 h-4 flex-shrink-0 ${requiresEmailVerification ? 'text-amber-200' : 'text-red-300'}`} />
                    <span>{error}</span>
                  </div>
                )}
                {requiresEmailVerification && (
                  <button type="button" onClick={() => void handleResendVerification()} disabled={isResendingVerification || !email.trim()} className="self-start text-sm font-semibold text-[#60A5FA] hover:text-white disabled:opacity-60">
                    {isResendingVerification ? 'Sending verification link…' : 'Resend verification email'}
                  </button>
                )}

                {/* Primary Action Button */}
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] active:bg-[#1E40AF] text-[#FFFFFF] text-sm sm:text-base font-bold py-3 sm:py-3.5 px-6 shadow-lg shadow-[#2563EB]/20 flex items-center justify-center gap-2 cursor-pointer transition-colors duration-150 disabled:opacity-60"
                >
                  {isSubmitting ? (
                    <div className="flex items-center gap-2">
                      <span className="w-4 h-4  border-[#0F172A] border-t-transparent rounded-full animate-spin" />
                      <span>Signing in...</span>
                    </div>
                  ) : (
                    <>
                      <span>Sign In</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>
            </div>
          </div>
        </div>
      </main>

      {/* Forgot Password Modal */}
      {showForgotModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#060B16]/80 backdrop-blur-sm">
          <div role="dialog" aria-modal="true" className="w-full max-w-md rounded-2xl border border-white/25 bg-[#14223D] shadow-2xl overflow-hidden flex flex-col p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Lock className="w-5 h-5 text-[#2563EB]" />
                <h3 className="text-base font-bold text-[#FFFFFF]">Reset Ministerial Password</h3>
              </div>
              <button
                onClick={() => setShowForgotModal(false)}
                className="text-[#FFFFFF]/78 hover:text-[#FFFFFF]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-[#FFFFFF]/78">
              Enter your registered ministerial or personal email address. We will send you an email with a link to reset your password.
            </p>

            <form onSubmit={handleSendReset} className="space-y-3">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-[#FFFFFF]/78">Email Address</label>
                <input
                  type="email"
                  value={forgotEmail}
                  onChange={(e) => {
                    setForgotEmail(e.target.value);
                    setForgotStatus(null);
                  }}
                  placeholder="pastor@gmail.com"
                  className="w-full bg-[#0F172A] text-[#FFFFFF] text-xs p-3 outline-none focus:ring-1 focus:ring-[#2563EB]"
                />
              </div>

              {forgotStatus && (
                <div
                  key={forgotStatus.message}
                  data-feedback={forgotStatus.isError ? 'error' : 'success'}
                  className={`rounded-lg  p-3 text-xs font-semibold flex items-center gap-2 ${
                    forgotStatus.isError
                      ? 'border-[#FFFFFF]/20 bg-[#111D35] text-[#FFFFFF]'
                      : 'border-[#FFFFFF]/20 bg-[#111D35] text-[#2563EB]'
                  }`}
                >
                  {forgotStatus.isError ? (
                    <AlertCircle className="w-4 h-4 flex-shrink-0 text-[#FFFFFF]" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-[#2563EB]" />
                  )}
                  <span>{forgotStatus.message}</span>
                </div>
              )}

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowForgotModal(false)}
                  className="flex-1 py-2.5 px-4 text-xs font-semibold bg-[#0F172A] text-[#FFFFFF]/78 hover:text-[#FFFFFF] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSendingReset}
                  className="flex-1 py-2.5 px-4 text-xs font-bold bg-[#2563EB] text-[#FFFFFF] hover:bg-[#2563EB] cursor-pointer disabled:opacity-50"
                >
                  {isSendingReset ? 'Sending...' : forgotStatus && !forgotStatus.isError ? 'Resend Reset Link' : 'Send Reset Link'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="w-full max-w-5xl mx-auto text-center text-[11px] sm:text-xs text-[#FFFFFF]/45 py-3">
        © 2026 Cross Passion International. All rights reserved.
      </footer>
    </div>
  );
};
