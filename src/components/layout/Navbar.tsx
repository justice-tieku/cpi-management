import React, { useState } from 'react';
import { Bell, UserPlus, Check, X, Shield, User, Menu, Key, Lock, CheckCircle2, AlertCircle, HelpCircle } from 'lucide-react';
import { useCMS } from '../../context/CMSContext';
import { supabase } from '../../../backend/client';

interface NavbarProps {
  title: string;
  subtitle?: string;
  onOpenAddPerson: () => void;
  showAddPerson?: boolean;
  onToggleMobileMenu?: () => void;
  onStartTour?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  title,
  subtitle,
  onOpenAddPerson,
  showAddPerson = false,
  onToggleMobileMenu,
  onStartTour
}) => {
  const { currentUser, visibleNotifications, markNotificationRead, isCloudConnected } = useCMS();
  const [showNotifMenu, setShowNotifMenu] = useState(false);

  const unreadCount = visibleNotifications.filter((n) => !n.read).length;

  // Password change state
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordStatus, setPasswordStatus] = useState<{ message: string; isError: boolean } | null>(null);
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPassword || newPassword.length < 6) {
      setPasswordStatus({ message: 'Password must be at least 6 characters long', isError: true });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordStatus({ message: 'Passwords do not match', isError: true });
      return;
    }

    setIsUpdatingPassword(true);
    setPasswordStatus(null);

    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      setPasswordStatus({ message: 'Password updated successfully!', isError: false });
      setTimeout(() => {
        setShowPasswordModal(false);
        setNewPassword('');
        setConfirmPassword('');
        setPasswordStatus(null);
      }, 1500);
    } catch (err: any) {
      setPasswordStatus({ message: 'Request unsuccessful. Please try again.', isError: true });
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  return (
    <header className="h-16 px-4 sm:px-6 bg-[#0F172A] flex items-center justify-between shrink-0 relative z-30">
      {/* Mobile Hamburger & Title */}
      <div className="flex items-center gap-3 min-w-0">
        {onToggleMobileMenu && (
          <button
            type="button"
            onClick={onToggleMobileMenu}
            className="md:hidden p-2 bg-[#0F172A] hover:bg-[#0F172A] text-[#FFFFFF]/78 hover:text-[#FFFFFF] transition-colors cursor-pointer shrink-0"
            title="Open navigation menu"
            aria-label="Open navigation menu"
          >
            <Menu className="w-5 h-5" />
          </button>
        )}
        <div className="min-w-0">
          <h2 className="text-base font-bold text-[#FFFFFF] tracking-tight truncate">
            {title}
          </h2>
          {subtitle && (
            <p className="text-xs text-[#FFFFFF]/78 mt-0.5 truncate hidden sm:block">{subtitle}</p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        {/* '+ Add Person' Button only visible on relevant pages */}
        {showAddPerson && (
          <button
            onClick={onOpenAddPerson}
            className="flex items-center gap-2 px-3.5 py-1.5 bg-[#2563EB] hover:bg-[#2563EB] text-[#FFFFFF] text-xs font-bold shadow-md transition-colors cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Add New Person</span>
          </button>
        )}

        {/* Guided Tour / Help Trigger */}
        {onStartTour && (
          <button
            type="button"
            data-tour="navbar-help"
            onClick={onStartTour}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-[#17212D] hover:bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-[#FFFFFF]/90 hover:text-[#FFFFFF] transition-colors cursor-pointer"
            title="Start guided workspace tour"
            aria-label="Start guided workspace tour"
          >
            <HelpCircle className="w-3.5 h-3.5 text-[#3B82F6]" />
            <span className="hidden sm:inline">Tour</span>
          </button>
        )}

        {/* Notifications Bell with Popover */}
        <div className="relative">
          <button
            onClick={() => setShowNotifMenu(!showNotifMenu)}
            className="relative w-8 h-8 bg-[#0F172A] hover:bg-[#0F172A] flex items-center justify-center text-[#FFFFFF]/78 hover:text-[#FFFFFF] transition-colors cursor-pointer"
            title="Notifications"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 bg-[#FFFFFF] text-[10px] font-bold text-[#FFFFFF] flex items-center justify-center animate-pulse">
                {unreadCount}
              </span>
            )}
          </button>

          {/* Notification Dropdown Menu */}
          {showNotifMenu && (
            <div className="fixed inset-x-3 top-16 sm:absolute sm:inset-x-auto sm:right-0 sm:top-10 sm:w-80 rounded-xl  border-white/15 bg-[#0F172A] shadow-2xl p-4 space-y-3 z-50">
              <div className="flex items-center justify-between pb-2">
                <span className="text-xs font-bold text-[#FFFFFF] uppercase tracking-wider">
                  Notifications ({unreadCount} new)
                </span>
                <button
                  onClick={() => setShowNotifMenu(false)}
                  className="text-[#FFFFFF]/78 hover:text-[#FFFFFF] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {visibleNotifications.length === 0 ? (
                <p className="text-[#FFFFFF]/78 text-xs py-4 text-center">
                  No notifications yet.
                </p>
              ) : (
                <div className="max-h-64 overflow-y-auto space-y-2  divide-[#0F172A]">
                  {visibleNotifications.map((n) => (
                    <div
                      key={n.id}
                      onClick={() => markNotificationRead(n.id)}
                      className={`pt-2 text-xs cursor-pointer  p-2.5 transition-colors ${
                        !n.read ? 'bg-[#0F172A] text-[#2563EB]' : 'hover:bg-[#0F172A] text-[#FFFFFF]/78'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[#FFFFFF]">{n.title}</span>
                        <span className="text-[10px] text-[#FFFFFF]/78">{n.timestamp}</span>
                      </div>
                      <p className="text-[#FFFFFF]/78 text-[11px] mt-1 leading-relaxed">
                        {n.message}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* User Pill & Change Password */}
        <div className="flex items-center gap-2 pl-2">
          <button
            onClick={() => {
              setPasswordStatus(null);
              setNewPassword('');
              setConfirmPassword('');
              setShowPasswordModal(true);
            }}
            className="p-2 bg-[#0F172A] hover:bg-[#0F172A] text-[#2563EB] hover:text-[#FFFFFF] transition-colors cursor-pointer"
            title="Change My Password"
          >
            <Key className="w-3.5 h-3.5" />
          </button>

          <div className="w-8 h-8 bg-[#0F172A] text-[#2563EB] flex items-center justify-center font-bold text-xs">
            {currentUser.name.split(' ').map((n) => n[0]).join('').slice(0, 2)}
          </div>
          <div className="hidden sm:block text-left">
            <p className="text-xs font-bold text-[#FFFFFF] leading-none">
              {currentUser.name}
            </p>
            <p className="text-[10px] text-[#FFFFFF]/78 leading-none mt-1">
              {currentUser.role === 'pastor' ? 'Pastor' : currentUser.assignedCell || 'Shepherd'}
            </p>
          </div>
        </div>
      </div>

      {/* Change Password Modal */}
      {showPasswordModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#060B16]/80 backdrop-blur-sm">
          <div role="dialog" aria-modal="true" className="w-full max-w-sm rounded-2xl border border-white/25 bg-[#14223D] shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-white/15">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#2563EB]" />
                <h3 className="text-sm font-bold text-[#FFFFFF]">Change Password</h3>
              </div>
              <button
                onClick={() => setShowPasswordModal(false)}
                className="text-[#FFFFFF]/78 hover:text-[#FFFFFF]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-[#FFFFFF]/78">
              Update your private password for <strong className="text-[#FFFFFF]">{currentUser.name}</strong>.
            </p>

            <form onSubmit={handleUpdatePassword} className="space-y-3">
              <div>
                <label className="text-[11px] font-semibold text-[#FFFFFF]/78 block mb-1">
                  New Password
                </label>
                <input
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min 6 characters"
                  className="w-full px-3 py-2 bg-[#0F172A] text-xs text-[#FFFFFF] outline-none focus:ring-1 focus:ring-[#2563EB]"
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-[#FFFFFF]/78 block mb-1">
                  Confirm New Password
                </label>
                <input
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  className="w-full px-3 py-2 bg-[#0F172A] text-xs text-[#FFFFFF] outline-none focus:ring-1 focus:ring-[#2563EB]"
                />
              </div>

              {passwordStatus && (
                <div
                  data-feedback={passwordStatus.isError ? 'error' : 'success'}
                  className={`rounded-lg  p-2.5 text-xs font-semibold flex items-center gap-2 ${
                    passwordStatus.isError
                      ? 'border-[#FFFFFF]/20 bg-[#111D35] text-[#FFFFFF]'
                      : 'border-[#FFFFFF]/20 bg-[#111D35] text-[#2563EB]'
                  }`}
                >
                  {passwordStatus.isError ? (
                    <AlertCircle className="w-4 h-4 shrink-0 text-[#FFFFFF]" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-[#2563EB]" />
                  )}
                  <span>{passwordStatus.message}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2  border-[#0F172A]">
                <button
                  type="button"
                  onClick={() => setShowPasswordModal(false)}
                  className="px-3.5 py-2 bg-[#0F172A] hover:bg-[#0F172A] text-xs font-semibold text-[#FFFFFF]/78 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isUpdatingPassword}
                  className="px-4 py-2 bg-[#2563EB] hover:bg-[#2563EB] text-[#FFFFFF] text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {isUpdatingPassword ? 'Updating...' : 'Update Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </header>
  );
};

export default Navbar;
