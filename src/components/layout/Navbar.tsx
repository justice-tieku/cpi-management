import React, { useState } from 'react';
import { Bell, UserPlus, Check, X, Shield, User, Menu, Key, Lock, CheckCircle2, AlertCircle } from 'lucide-react';
import { useCMS } from '../../context/CMSContext';
import { supabase } from '../../../backend/client';

interface NavbarProps {
  title: string;
  subtitle?: string;
  onOpenAddPerson: () => void;
  showAddPerson?: boolean;
  onToggleMobileMenu?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  title,
  subtitle,
  onOpenAddPerson,
  showAddPerson = false,
  onToggleMobileMenu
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
    <header className="h-16 px-4 sm:px-6 bg-[#2D3A2E] flex items-center justify-between shrink-0 relative z-30">
      {/* Mobile Hamburger & Title */}
      <div className="flex items-center gap-3 min-w-0">
        {onToggleMobileMenu && (
          <button
            type="button"
            onClick={onToggleMobileMenu}
            className="md:hidden p-2 bg-[#2D3A2E] hover:bg-[#2D3A2E] text-[#F7F5F0]/78 hover:text-[#F7F5F0] transition-colors cursor-pointer shrink-0"
            title="Open navigation menu"
            aria-label="Open navigation menu"
          >
            <Menu className="w-5 h-5" />
          </button>
        )}
        <div className="min-w-0">
          <h2 className="text-base font-bold text-[#F7F5F0] tracking-tight truncate">
            {title}
          </h2>
          {subtitle && (
            <p className="text-xs text-[#F7F5F0]/78 mt-0.5 truncate hidden sm:block">{subtitle}</p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        {/* '+ Add Person' Button only visible on relevant pages */}
        {showAddPerson && (
          <button
            onClick={onOpenAddPerson}
            className="flex items-center gap-2 px-3.5 py-1.5 bg-[#C27803] hover:bg-[#C27803] text-[#F7F5F0] text-xs font-bold shadow-md transition-colors cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Add New Person</span>
          </button>
        )}

        {/* Notifications Bell with Popover */}
        <div className="relative">
          <button
            onClick={() => setShowNotifMenu(!showNotifMenu)}
            className="relative w-8 h-8 bg-[#2D3A2E] hover:bg-[#2D3A2E] flex items-center justify-center text-[#F7F5F0]/78 hover:text-[#F7F5F0] transition-colors cursor-pointer"
            title="Notifications"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 bg-[#F7F5F0] text-[10px] font-bold text-[#F7F5F0] flex items-center justify-center animate-pulse">
                {unreadCount}
              </span>
            )}
          </button>

          {/* Notification Dropdown Menu */}
          {showNotifMenu && (
            <div className="fixed inset-x-3 top-16 sm:absolute sm:inset-x-auto sm:right-0 sm:top-10 sm:w-80 rounded-xl  border-white/15 bg-[#2D3A2E] shadow-2xl p-4 space-y-3 z-50">
              <div className="flex items-center justify-between pb-2">
                <span className="text-xs font-bold text-[#F7F5F0] uppercase tracking-wider">
                  Notifications ({unreadCount} new)
                </span>
                <button
                  onClick={() => setShowNotifMenu(false)}
                  className="text-[#F7F5F0]/78 hover:text-[#F7F5F0] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {visibleNotifications.length === 0 ? (
                <p className="text-[#F7F5F0]/78 text-xs py-4 text-center">
                  No notifications yet.
                </p>
              ) : (
                <div className="max-h-64 overflow-y-auto space-y-2  divide-[#2D3A2E]">
                  {visibleNotifications.map((n) => (
                    <div
                      key={n.id}
                      onClick={() => markNotificationRead(n.id)}
                      className={`pt-2 text-xs cursor-pointer  p-2.5 transition-colors ${
                        !n.read ? 'bg-[#2D3A2E] text-[#C27803]' : 'hover:bg-[#2D3A2E] text-[#F7F5F0]/78'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[#F7F5F0]">{n.title}</span>
                        <span className="text-[10px] text-[#F7F5F0]/78">{n.timestamp}</span>
                      </div>
                      <p className="text-[#F7F5F0]/78 text-[11px] mt-1 leading-relaxed">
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
            className="p-2 bg-[#2D3A2E] hover:bg-[#2D3A2E] text-[#C27803] hover:text-[#F7F5F0] transition-colors cursor-pointer"
            title="Change My Password"
          >
            <Key className="w-3.5 h-3.5" />
          </button>

          <div className="w-8 h-8 bg-[#2D3A2E] text-[#C27803] flex items-center justify-center font-bold text-xs">
            {currentUser.name.split(' ').map((n) => n[0]).join('').slice(0, 2)}
          </div>
          <div className="hidden sm:block text-left">
            <p className="text-xs font-bold text-[#F7F5F0] leading-none">
              {currentUser.name}
            </p>
            <p className="text-[10px] text-[#F7F5F0]/78 leading-none mt-1">
              {currentUser.role === 'pastor' ? 'Pastor' : currentUser.assignedCell || 'Shepherd'}
            </p>
          </div>
        </div>
      </div>

      {/* Change Password Modal */}
      {showPasswordModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#2D3A2E]/80 backdrop-blur-sm">
          <div className="w-full max-w-sm bg-[#2D3A2E] shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between pb-2  border-[#2D3A2E]">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#C27803]" />
                <h3 className="text-sm font-bold text-[#F7F5F0]">Change Password</h3>
              </div>
              <button
                onClick={() => setShowPasswordModal(false)}
                className="text-[#F7F5F0]/78 hover:text-[#F7F5F0]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-[#F7F5F0]/78">
              Update your private password for <strong className="text-[#F7F5F0]">{currentUser.name}</strong>.
            </p>

            <form onSubmit={handleUpdatePassword} className="space-y-3">
              <div>
                <label className="text-[11px] font-semibold text-[#F7F5F0]/78 block mb-1">
                  New Password
                </label>
                <input
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min 6 characters"
                  className="w-full px-3 py-2 bg-[#2D3A2E] text-xs text-[#F7F5F0] outline-none focus:ring-1 focus:ring-[#C27803]"
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-[#F7F5F0]/78 block mb-1">
                  Confirm New Password
                </label>
                <input
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  className="w-full px-3 py-2 bg-[#2D3A2E] text-xs text-[#F7F5F0] outline-none focus:ring-1 focus:ring-[#C27803]"
                />
              </div>

              {passwordStatus && (
                <div
                  className={`rounded-lg  p-2.5 text-xs font-semibold flex items-center gap-2 ${
                    passwordStatus.isError
                      ? 'border-[#F7F5F0]/20 bg-[#364537] text-[#F7F5F0]'
                      : 'border-[#F7F5F0]/20 bg-[#364537] text-[#C27803]'
                  }`}
                >
                  {passwordStatus.isError ? (
                    <AlertCircle className="w-4 h-4 shrink-0 text-[#F7F5F0]" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-[#C27803]" />
                  )}
                  <span>{passwordStatus.message}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2  border-[#2D3A2E]">
                <button
                  type="button"
                  onClick={() => setShowPasswordModal(false)}
                  className="px-3.5 py-2 bg-[#2D3A2E] hover:bg-[#2D3A2E] text-xs font-semibold text-[#F7F5F0]/78 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isUpdatingPassword}
                  className="px-4 py-2 bg-[#C27803] hover:bg-[#C27803] text-[#F7F5F0] text-xs font-bold cursor-pointer disabled:opacity-50"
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
