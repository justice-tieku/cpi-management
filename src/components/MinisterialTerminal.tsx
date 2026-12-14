import React, { useState } from 'react';
import {
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  Church,
  Users,
  X,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { ServiceRole } from '../types/auth';
import cpiLogo from '../assets/cpi-logo.png';
import { supabase } from '../../backend/client';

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
  const [role, setRole] = useState<ServiceRole>('pastor');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Forgot password modal
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotStatus, setForgotStatus] = useState<{ message: string; isError: boolean } | null>(null);
  const [isSendingReset, setIsSendingReset] = useState(false);

  const handleRoleToggle = (selectedRole: ServiceRole) => {
    setRole(selectedRole);
    setError('');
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
    setIsSubmitting(true);

    try {
      const cleanEmail = email.trim().toLowerCase();
      // 1. Attempt Supabase Auth login
      let authRes = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password: password
      });

      if (authRes.error) {
        setError('Invalid login credentials.');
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
      const configuredAppUrl = import.meta.env.VITE_APP_URL?.trim();
      const localHost = ['localhost', '127.0.0.1'].includes(window.location.hostname);
      const redirectTo = configuredAppUrl || (localHost ? 'https://onlinecpi.live' : window.location.origin);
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
    <div className="min-h-screen w-full bg-[#2D3A2E] text-[#F7F5F0] flex flex-col justify-between p-6 sm:p-12 selection:bg-[#C27803] selection:text-[#F7F5F0]">
      <div className="flex w-full justify-end">
      </div>

      {/* Main Expansive Content Area */}
      <main className="w-full max-w-6xl mx-auto my-auto py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-center">
          {/* Left Column: CPI Logo and Slogan */}
          <div className="lg:col-span-6 flex flex-col space-y-6">
            <img
              src={cpiLogo}
              alt="Cross Passion International"
              className="w-24 h-24 sm:w-28 sm:h-28 object-contain drop-shadow-xl"
            />

            <h1 className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-[#F7F5F0] leading-tight tracking-tight">
              Extending God's Kingdom to the ends of the earth.
            </h1>
          </div>

          {/* Right Column: Clean Solid Sign In Card */}
          <div className="lg:col-span-6 w-full max-w-md mx-auto lg:ml-auto">
            <div className="rounded-2xl  border-white/10 bg-[#364537] p-8 sm:p-10 shadow-2xl space-y-6">
              {/* Card Title */}
              <div>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-[#F7F5F0] tracking-tight">
                  Sign In
                </h2>
                <p className="text-xs text-[#F7F5F0]/78 mt-1">
                  Access ministerial records, attendance & follow-up care
                </p>
              </div>

              {/* Role Switcher Tabs */}
              <div className="grid grid-cols-2 gap-2 rounded-xl  border-white/10 bg-[#2D3A2E] p-1.5">
                <button
                  type="button"
                  onClick={() => handleRoleToggle('pastor')}
                  className={`py-2.5 px-4 text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-2 ${
                    role === 'pastor'
                      ? 'border-[#C27803] bg-[#C27803] text-[#F7F5F0] shadow-sm'
                      : 'border-transparent bg-transparent text-[#F7F5F0]/78 hover:border-white/10 hover:text-[#F7F5F0]'
                  }`}
                >
                  <Church className="w-3.5 h-3.5" />
                  <span>Pastor</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleRoleToggle('shepherd')}
                  className={`py-2.5 px-4 text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-2 ${
                    role === 'shepherd'
                      ? 'border-[#C27803] bg-[#C27803] text-[#F7F5F0] shadow-sm'
                      : 'border-transparent bg-transparent text-[#F7F5F0]/78 hover:border-white/10 hover:text-[#F7F5F0]'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>Shepherd</span>
                </button>
              </div>

              {/* Login Form */}
              <form onSubmit={handleSubmit} className="space-y-4">
                {/* Email Input */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#F7F5F0]/78 block">
                    Email
                  </label>
                  <div className="relative flex items-center">
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Enter your email"
                      className="w-full bg-[#2D3A2E] text-[#F7F5F0] text-sm font-medium px-4 py-3.5 outline-none placeholder:text-[#F7F5F0]/78 focus:ring-2 focus:ring-[#C27803] transition-all"
                    />
                  </div>
                </div>

                {/* Password Input */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-[#F7F5F0]/78">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setForgotEmail(email);
                        setForgotStatus(null);
                        setShowForgotModal(true);
                      }}
                      className="text-[11px] font-semibold text-[#C27803] hover:underline cursor-pointer"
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
                      className="w-full bg-[#2D3A2E] text-[#F7F5F0] text-sm font-medium pl-4 pr-12 py-3.5 outline-none placeholder:text-[#F7F5F0]/78 focus:ring-2 focus:ring-[#C27803] transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-4 text-[#F7F5F0]/78 hover:text-[#F7F5F0] cursor-pointer transition-colors"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Session Checkbox */}
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="checkbox"
                    id="remember"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 bg-[#2D3A2E] text-[#C27803] focus:ring-[#C27803] cursor-pointer"
                  />
                  <label
                    htmlFor="remember"
                    className="text-xs text-[#F7F5F0]/78 cursor-pointer select-none"
                  >
                    Keep session active on this workstation
                  </label>
                </div>

                {/* Error Banner */}
                {error && (
                  <div className="rounded-lg  border-[#F7F5F0]/20 bg-[#364537] text-[#F7F5F0] text-xs font-semibold p-3 flex items-center gap-2" role="alert">
                    <AlertCircle className="w-4 h-4 flex-shrink-0 text-[#F7F5F0]" />
                    <span>{error}</span>
                  </div>
                )}

                {/* Primary Action Button */}
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full bg-[#C27803] hover:bg-[#C27803] active:bg-[#C27803] text-[#F7F5F0] text-sm font-extrabold py-3.5 px-6 shadow-xl flex items-center justify-center gap-2 cursor-pointer transition-colors duration-150 disabled:opacity-60"
                >
                  {isSubmitting ? (
                    <div className="flex items-center gap-2">
                      <span className="w-4 h-4  border-[#2D3A2E] border-t-transparent rounded-full animate-spin" />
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#2D3A2E]/80 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl  border-white/10 bg-[#364537] shadow-2xl overflow-hidden flex flex-col p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Lock className="w-5 h-5 text-[#C27803]" />
                <h3 className="text-base font-bold text-[#F7F5F0]">Reset Ministerial Password</h3>
              </div>
              <button
                onClick={() => setShowForgotModal(false)}
                className="text-[#F7F5F0]/78 hover:text-[#F7F5F0]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-[#F7F5F0]/78">
              Enter your registered ministerial or personal email address. We will send you an email with a link to reset your password.
            </p>

            <form onSubmit={handleSendReset} className="space-y-3">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-[#F7F5F0]/78">Email Address</label>
                <input
                  type="email"
                  value={forgotEmail}
                  onChange={(e) => {
                    setForgotEmail(e.target.value);
                    setForgotStatus(null);
                  }}
                  placeholder="pastor@gmail.com"
                  className="w-full bg-[#2D3A2E] text-[#F7F5F0] text-xs p-3 outline-none focus:ring-1 focus:ring-[#C27803]"
                />
              </div>

              {forgotStatus && (
                <div
                  className={`rounded-lg  p-3 text-xs font-semibold flex items-center gap-2 ${
                    forgotStatus.isError
                      ? 'border-[#F7F5F0]/20 bg-[#364537] text-[#F7F5F0]'
                      : 'border-[#F7F5F0]/20 bg-[#364537] text-[#C27803]'
                  }`}
                >
                  {forgotStatus.isError ? (
                    <AlertCircle className="w-4 h-4 flex-shrink-0 text-[#F7F5F0]" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-[#C27803]" />
                  )}
                  <span>{forgotStatus.message}</span>
                </div>
              )}

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowForgotModal(false)}
                  className="flex-1 py-2.5 px-4 text-xs font-semibold bg-[#2D3A2E] text-[#F7F5F0]/78 hover:text-[#F7F5F0] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSendingReset}
                  className="flex-1 py-2.5 px-4 text-xs font-bold bg-[#C27803] text-[#F7F5F0] hover:bg-[#C27803] cursor-pointer disabled:opacity-50"
                >
                  {isSendingReset ? 'Sending...' : forgotStatus && !forgotStatus.isError ? 'Resend Reset Link' : 'Send Reset Link'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="w-full max-w-6xl mx-auto text-center text-xs text-[#F7F5F0]/78/60 py-4 font-mono">
        © 2026 Cross Passion International. All rights reserved.
      </footer>
    </div>
  );
};
