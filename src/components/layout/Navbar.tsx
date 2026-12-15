import React, { useRef, useState } from 'react';
import { Bell, UserPlus, X, Menu, Lock, CheckCircle2, AlertCircle, HelpCircle, Camera, Trash2, ChevronDown, User as UserIcon, Download } from 'lucide-react';
import { useCMS } from '../../context/CMSContext';
import { supabase } from '../../../backend/client';
import { usePwaInstall } from '../../hooks/usePwaInstall';

interface NavbarProps {
  title: string;
  subtitle?: string;
  onOpenAddPerson: () => void;
  showAddPerson?: boolean;
  onToggleMobileMenu?: () => void;
  onStartTour?: () => void;
}

const resizeImageToDataUrl = (file: File, maxSize = 128): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = maxSize;
        canvas.height = maxSize;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Image processing unavailable.'));
          return;
        }
        const scale = Math.max(maxSize / img.width, maxSize / img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        const dx = (maxSize - w) / 2;
        const dy = (maxSize - h) / 2;
        ctx.drawImage(img, dx, dy, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.86));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });

export const Navbar: React.FC<NavbarProps> = ({
  title,
  subtitle,
  onOpenAddPerson,
  showAddPerson = false,
  onToggleMobileMenu,
  onStartTour
}) => {
  const { currentUser, updateUserProfile, visibleNotifications, markNotificationRead } = useCMS();
  const { canInstall, showIosHelp, setShowIosHelp, triggerInstall } = usePwaInstall();
  const [showNotifMenu, setShowNotifMenu] = useState(false);

  const unreadCount = visibleNotifications.filter((n) => !n.read).length;

  // Profile modal state
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [profileName, setProfileName] = useState(currentUser.name);
  const [profileAvatar, setProfileAvatar] = useState<string | null | undefined>(currentUser.avatar);
  const [profileStatus, setProfileStatus] = useState<{ message: string; isError: boolean } | null>(null);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Password change state (inside Profile modal)
  const [showPasswordSection, setShowPasswordSection] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordStatus, setPasswordStatus] = useState<{ message: string; isError: boolean } | null>(null);
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);

  const openProfileModal = () => {
    setProfileName(currentUser.name);
    setProfileAvatar(currentUser.avatar);
    setProfileStatus(null);
    setShowPasswordSection(false);
    setPasswordStatus(null);
    setNewPassword('');
    setConfirmPassword('');
    setShowNotifMenu(false);
    setShowProfileModal(true);
  };

  const handleAvatarSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setProfileStatus({ message: 'Please select a valid image file (PNG, JPG, or WebP).', isError: true });
      return;
    }
    try {
      const dataUrl = await resizeImageToDataUrl(file, 128);
      setProfileAvatar(dataUrl);
      setProfileStatus(null);
    } catch (err: any) {
      setProfileStatus({ message: err?.message || 'Unable to process image.', isError: true });
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingProfile(true);
    setProfileStatus(null);
    const result = await updateUserProfile({
      name: profileName,
      avatar: profileAvatar === undefined ? null : profileAvatar
    });
    setIsSavingProfile(false);
    if (!result.success) {
      setProfileStatus({ message: result.error || 'Unable to update profile.', isError: true });
      return;
    }
    setProfileStatus({ message: 'Profile updated successfully.', isError: false });
  };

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
      setNewPassword('');
      setConfirmPassword('');
    } catch {
      setPasswordStatus({ message: 'Request unsuccessful. Please try again.', isError: true });
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  const initials = currentUser.name
    .split(' ')
    .filter(Boolean)
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="h-16 px-4 sm:px-6 bg-[#0F172A] border-b border-white/10 flex items-center justify-between shrink-0 relative z-30">
      {/* Mobile Hamburger & Title */}
      <div className="flex items-center gap-3 min-w-0">
        {onToggleMobileMenu && (
          <button
            type="button"
            onClick={onToggleMobileMenu}
            className="md:hidden rounded-lg border border-white/20 p-2 bg-[#17212D] hover:bg-white/10 text-[#FFFFFF]/85 hover:text-[#FFFFFF] transition-colors cursor-pointer shrink-0"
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

      {/* Right Header Controls */}
      <div className="flex items-center gap-2 sm:gap-2.5">
        {showAddPerson && (
          <button
            type="button"
            onClick={onOpenAddPerson}
            className="flex items-center gap-2 rounded-lg px-3.5 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-[#FFFFFF] text-xs font-bold shadow-md transition-colors cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Add New Person</span>
          </button>
        )}

        {/* Install App Button (shown when browser supports PWA install) */}
        {canInstall && (
          <div className="relative">
            <button
              type="button"
              onClick={() => void triggerInstall()}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/20 bg-[#17212D] hover:bg-white/10 px-3 text-xs font-semibold text-[#FFFFFF]/90 hover:text-[#FFFFFF] transition-colors cursor-pointer"
              title="Install CPI Church App"
              aria-label="Install CPI Church App"
            >
              <Download className="w-3.5 h-3.5 text-[#3B82F6]" />
              <span className="hidden sm:inline">Install</span>
            </button>
            {showIosHelp && (
              <div className="fixed inset-x-3 top-16 sm:absolute sm:inset-x-auto sm:right-0 sm:top-11 sm:w-64 rounded-xl border border-white/25 bg-[#14223D] p-3 text-xs text-[#FFFFFF]/90 shadow-2xl z-50">
                <div className="flex items-start justify-between gap-2">
                  <span>Tap the Safari <strong>Share</strong> icon, then choose <strong>Add to Home Screen</strong>.</span>
                  <button type="button" onClick={() => setShowIosHelp(false)} className="text-[#FFFFFF]/70 hover:text-[#FFFFFF]">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Guided Tour Trigger */}
        {onStartTour && (
          <button
            type="button"
            data-tour="navbar-help"
            onClick={onStartTour}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/20 bg-[#17212D] hover:bg-white/10 px-3 text-xs font-semibold text-[#FFFFFF]/90 hover:text-[#FFFFFF] transition-colors cursor-pointer"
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
            type="button"
            data-tour="navbar-notifications"
            onClick={() => setShowNotifMenu(!showNotifMenu)}
            className="relative h-9 w-9 rounded-lg border border-white/20 bg-[#17212D] hover:bg-white/10 flex items-center justify-center text-[#FFFFFF]/85 hover:text-[#FFFFFF] transition-colors cursor-pointer"
            title="Notifications"
            aria-label={`Notifications (${unreadCount} unread)`}
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#EF4444] border border-[#0F172A] text-[10px] font-bold text-[#FFFFFF] flex items-center justify-center">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {showNotifMenu && (
            <div className="fixed inset-x-3 top-16 sm:absolute sm:inset-x-auto sm:right-0 sm:top-11 sm:w-80 rounded-2xl border border-white/25 bg-[#14223D] shadow-2xl p-4 space-y-3 z-50">
              <div className="flex items-center justify-between pb-2 border-b border-white/15">
                <span className="text-xs font-bold text-[#FFFFFF] uppercase tracking-wider">
                  Notifications ({unreadCount} new)
                </span>
                <button
                  type="button"
                  onClick={() => setShowNotifMenu(false)}
                  className="rounded-md p-1 text-[#FFFFFF]/78 hover:bg-white/10 hover:text-[#FFFFFF] cursor-pointer"
                  aria-label="Close notifications"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {visibleNotifications.length === 0 ? (
                <p className="text-[#FFFFFF]/78 text-xs py-6 text-center">
                  No notifications yet.
                </p>
              ) : (
                <div className="max-h-72 overflow-y-auto space-y-2">
                  {visibleNotifications.map((n) => (
                    <div
                      key={n.id}
                      onClick={() => markNotificationRead(n.id)}
                      className={`rounded-xl border p-3 text-xs cursor-pointer transition-colors ${
                        !n.read
                          ? 'border-[#2563EB]/45 bg-[#2563EB]/10 text-[#FFFFFF]'
                          : 'border-white/10 bg-[#0F172A]/60 hover:bg-[#0F172A] text-[#FFFFFF]/78'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#FFFFFF] truncate">{n.title}</span>
                        <span className="text-[10px] text-[#FFFFFF]/65 shrink-0">{n.timestamp}</span>
                      </div>
                      <p className="text-[#FFFFFF]/80 text-[11px] mt-1 leading-relaxed">
                        {n.message}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Professional Clickable Profile Pill */}
        <button
          type="button"
          onClick={openProfileModal}
          className="flex items-center gap-2.5 rounded-xl border border-white/20 bg-[#17212D] hover:bg-white/10 pl-1.5 pr-2.5 py-1 transition-colors cursor-pointer"
          title="View & update profile"
          aria-label="Open profile settings"
        >
          {currentUser.avatar ? (
            <img
              src={currentUser.avatar}
              alt={currentUser.name}
              className="w-7 h-7 rounded-full object-cover border border-white/25 shrink-0"
            />
          ) : (
            <div className="w-7 h-7 rounded-full bg-[#2563EB]/25 border border-[#2563EB]/50 text-[#60A5FA] flex items-center justify-center font-bold text-[11px] shrink-0">
              {initials || 'SP'}
            </div>
          )}
          <div className="hidden sm:block text-left leading-tight">
            <p className="text-xs font-bold text-[#FFFFFF] truncate max-w-[130px]">
              {currentUser.name}
            </p>
            <p className="text-[10px] text-[#FFFFFF]/70 truncate max-w-[130px]">
              {currentUser.role === 'pastor' ? 'Pastor' : currentUser.assignedCell || 'Shepherd'}
            </p>
          </div>
          <ChevronDown className="w-3.5 h-3.5 text-[#FFFFFF]/65 hidden sm:block" />
        </button>
      </div>

      {/* Profile & Account Settings Modal */}
      {showProfileModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#060B16]/80 backdrop-blur-sm">
          <div role="dialog" aria-modal="true" className="w-full max-w-md max-h-[92vh] overflow-y-auto rounded-2xl border border-white/25 bg-[#14223D] shadow-2xl p-6 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-white/15">
              <div className="flex items-center gap-2">
                <UserIcon className="w-4 h-4 text-[#2563EB]" />
                <h3 className="text-sm font-bold text-[#FFFFFF]">Profile Settings</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowProfileModal(false)}
                className="rounded-lg p-1.5 text-[#FFFFFF]/78 hover:bg-white/10 hover:text-[#FFFFFF] cursor-pointer"
                aria-label="Close profile modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveProfile} className="flex flex-col gap-4">
              {/* Avatar Upload */}
              <div className="flex items-center gap-4 rounded-xl border border-white/15 bg-[#0F172A]/70 p-3.5">
                {profileAvatar ? (
                  <img
                    src={profileAvatar}
                    alt={profileName}
                    className="w-14 h-14 rounded-full object-cover border-2 border-[#2563EB]/60 shrink-0"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-full bg-[#2563EB]/25 border-2 border-[#2563EB]/50 text-[#60A5FA] flex items-center justify-center font-bold text-base shrink-0">
                    {initials || 'SP'}
                  </div>
                )}
                <div className="min-w-0 flex-1 space-y-2">
                  <p className="text-xs font-semibold text-[#FFFFFF]">Profile Photo</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleAvatarSelected}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-[#17212D] hover:bg-white/10 px-3 py-1.5 text-xs font-semibold text-[#FFFFFF] cursor-pointer"
                    >
                      <Camera className="w-3.5 h-3.5 text-[#3B82F6]" />
                      <span>Upload Photo</span>
                    </button>
                    {profileAvatar && (
                      <button
                        type="button"
                        onClick={() => setProfileAvatar(null)}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-400/40 bg-red-950/30 hover:bg-red-950/50 px-2.5 py-1.5 text-xs font-semibold text-red-300 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div>
                <label className="text-[11px] font-semibold text-[#FFFFFF]/78 block mb-1">
                  Display Name
                </label>
                <input
                  type="text"
                  required
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  className="w-full px-3 py-2.5 bg-[#17212D] text-sm text-[#FFFFFF] outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-[#FFFFFF]/78 block mb-1">
                  Role &amp; Email
                </label>
                <div className="rounded-lg border border-white/15 bg-[#0F172A]/70 px-3 py-2.5 text-xs text-[#FFFFFF]/80">
                  {currentUser.role === 'pastor' ? 'Senior Pastor' : `Shepherd (${currentUser.assignedCell || 'Cell'})`} • {currentUser.email || '—'}
                </div>
              </div>

              {profileStatus && (
                <div
                  data-feedback={profileStatus.isError ? 'error' : 'success'}
                  className="rounded-lg border p-2.5 text-xs font-semibold flex items-center gap-2"
                >
                  {profileStatus.isError ? (
                    <AlertCircle className="w-4 h-4 shrink-0" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  )}
                  <span>{profileStatus.message}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowProfileModal(false)}
                  className="rounded-lg border border-white/20 bg-[#17212D] hover:bg-white/10 px-3.5 py-2 text-xs font-semibold text-[#FFFFFF]/90 cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={isSavingProfile}
                  className="rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] px-4 py-2 text-xs font-bold text-[#FFFFFF] cursor-pointer disabled:opacity-50"
                >
                  {isSavingProfile ? 'Saving...' : 'Save Profile'}
                </button>
              </div>
            </form>

            {/* Optional Security / Password Section inside Profile */}
            <div className="border-t border-white/15 pt-4 space-y-3">
              <button
                type="button"
                onClick={() => setShowPasswordSection((prev) => !prev)}
                className="flex items-center justify-between w-full text-xs font-semibold text-[#FFFFFF]/85 hover:text-[#FFFFFF] cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <Lock className="w-3.5 h-3.5 text-[#3B82F6]" />
                  Security &amp; Password
                </span>
                <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showPasswordSection ? 'rotate-180' : ''}`} />
              </button>

              {showPasswordSection && (
                <form onSubmit={handleUpdatePassword} className="flex flex-col gap-3 pt-1">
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
                      className="w-full px-3 py-2 bg-[#17212D] text-xs text-[#FFFFFF] outline-none focus:ring-1 focus:ring-[#2563EB]"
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
                      className="w-full px-3 py-2 bg-[#17212D] text-xs text-[#FFFFFF] outline-none focus:ring-1 focus:ring-[#2563EB]"
                    />
                  </div>

                  {passwordStatus && (
                    <div
                      data-feedback={passwordStatus.isError ? 'error' : 'success'}
                      className="rounded-lg border p-2.5 text-xs font-semibold flex items-center gap-2"
                    >
                      {passwordStatus.isError ? (
                        <AlertCircle className="w-4 h-4 shrink-0" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                      )}
                      <span>{passwordStatus.message}</span>
                    </div>
                  )}

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={isUpdatingPassword}
                      className="rounded-lg border border-white/20 bg-[#17212D] hover:bg-[#2563EB] hover:border-[#2563EB] px-3.5 py-2 text-xs font-bold text-[#FFFFFF] cursor-pointer disabled:opacity-50"
                    >
                      {isUpdatingPassword ? 'Updating...' : 'Update Password'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
};

export default Navbar;
