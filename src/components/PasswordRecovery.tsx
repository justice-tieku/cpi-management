import React, { useState } from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { supabase } from '../../backend/client';
import { ThemeToggle } from './common/ThemeToggle';

interface PasswordRecoveryProps {
  onComplete: () => void;
}

export const PasswordRecovery: React.FC<PasswordRecoveryProps> = ({ onComplete }) => {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isComplete, setIsComplete] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (password.length < 6) {
      setMessage({ text: 'Use a password with at least 6 characters.', isError: true });
      return;
    }
    if (password !== confirmPassword) {
      setMessage({ text: 'The passwords do not match. Check both fields and try again.', isError: true });
      return;
    }

    setIsSaving(true);
    setMessage(null);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      setIsComplete(true);
      setMessage({ text: 'Your password has been reset. You can now sign in with your new password.', isError: false });
    } catch (error) {
      console.error('[PasswordRecovery] Password update failed:', error);
      setMessage({ text: 'We could not update your password. Request a new reset link and try again.', isError: true });
    } finally {
      setIsSaving(false);
    }
  };

  const handleReturnToSignIn = async () => {
    await supabase.auth.signOut();
    onComplete();
  };

  return (
    <main className="relative flex min-h-screen items-center justify-center bg-[#0F172A] px-4 py-10 text-white">
      <div className="fixed right-4 top-4 z-50"><ThemeToggle /></div>
      <section className="w-full max-w-md rounded-2xl border border-white/10 bg-[#111D35] p-6 shadow-2xl sm:p-8">
        <div className="mb-6">
          <p className="text-xs font-bold uppercase tracking-wider text-[#2563EB]">Cross Passion International</p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight">Reset your password</h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-300">Choose a new password for your ministry account.</p>
        </div>

        {message && (
          <div className={`mb-5 flex items-start gap-2 rounded-lg border p-3 text-sm ${message.isError
            ? 'border-red-500/50 bg-red-950/40 text-red-300'
            : 'border-emerald-500/40 bg-emerald-950/30 text-emerald-300'
          }`} role={message.isError ? 'alert' : 'status'}>
            {message.isError
              ? <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              : <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />}
            <span>{message.text}</span>
          </div>
        )}

        {!isComplete ? (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="recovery-password" className="mb-1.5 block text-xs font-medium text-slate-200">New password</label>
              <input
                id="recovery-password"
                type="password"
                autoComplete="new-password"
                minLength={6}
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Enter a new password"
                className="w-full rounded-md border border-slate-700 bg-slate-800 px-3 py-3 text-sm text-white placeholder:text-slate-500 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
              />
            </div>
            <div>
              <label htmlFor="recovery-confirm-password" className="mb-1.5 block text-xs font-medium text-slate-200">Confirm new password</label>
              <input
                id="recovery-confirm-password"
                type="password"
                autoComplete="new-password"
                minLength={6}
                required
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                placeholder="Enter the new password again"
                className="w-full rounded-md border border-slate-700 bg-slate-800 px-3 py-3 text-sm text-white placeholder:text-slate-500 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
              />
            </div>
            <button type="submit" disabled={isSaving} className="min-h-11 w-full rounded-lg bg-[#2563EB] px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-60">
              {isSaving ? 'Saving password…' : 'Save new password'}
            </button>
          </form>
        ) : (
          <button type="button" onClick={() => void handleReturnToSignIn()} className="min-h-11 w-full rounded-lg bg-[#2563EB] px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-blue-500">
            Return to sign in
          </button>
        )}
      </section>
    </main>
  );
};
