import React, { useState, useEffect } from 'react';
import {
  X,
  User,
  Phone,
  Mail,
  MapPin,
  Calendar,
  Shield,
  Edit3,
  CheckCircle2,
  CalendarCheck,
  Clock,
  Save,
  MessageSquare,
  Cake,
  AlertCircle,
  Trash2,
  Send,
  Users
} from 'lucide-react';
import { Member, SpiritualStage, MemberStatus } from '../../types/cms';
import { useCMS } from '../../context/CMSContext';
import { formatGhanaianPhone, getCleanDialPhone } from '../../utils/phone';
import { formatMemberId } from '../../utils/memberId';
import { normalizeDate } from '../../utils/date';
import { validateName, validatePhone, validateEmail, validateDob, formatPhone } from '../../utils/validation';
import { DirectOutreachModal } from '../common/DirectOutreachModal';

interface MemberDetailModalProps {
  member: Member | null;
  isOpen: boolean;
  onClose: () => void;
}

const spiritualStages: SpiritualStage[] = [
  'New Convert',
  'Water Baptized',
  'Foundation Class',
  'Commissioned Worker',
  'Deacon / Deaconess',
  'Minister / Elder'
];

const memberStatuses: MemberStatus[] = [
  'Active',
  'New Member',
  'Pending Verification',
  'Inactive',
  'Transferred'
];

export const MemberDetailModal: React.FC<MemberDetailModalProps> = ({
  member,
  isOpen,
  onClose
}) => {
  const { updateMember, deleteMember, currentUser, attendanceRecords, followUpTasks, shepherds, reassignMember } = useCMS();
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [activeTab, setActiveTab] = useState<'profile' | 'attendance' | 'tasks'>('profile');
  const [saveNotice, setSaveNotice] = useState<{ message: string; isError: boolean } | null>(null);
  const [assignShepherdId, setAssignShepherdId] = useState('');
  const [assignReason, setAssignReason] = useState('');
  const [isAssigning, setIsAssigning] = useState(false);
  const [isOutreachOpen, setIsOutreachOpen] = useState(false);

  // Editable form state
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    phone: '',
    email: '',
    city: '',
    dateOfBirth: '',
    gender: '' as '' | 'Male' | 'Female',
    spiritualStage: 'New Convert' as SpiritualStage,
    status: 'Active' as MemberStatus,
    generalNotes: ''
  });

  useEffect(() => {
    if (member) {
      setForm({
        firstName: member.firstName || '',
        lastName: member.lastName || '',
        phone: formatGhanaianPhone(member.phone || ''),
        email: member.email || '',
        city: member.city || '',
        dateOfBirth: member.dateOfBirth || '',
        gender: member.gender || '',
        spiritualStage: member.spiritualStage || 'New Convert',
        status: member.status || 'Active',
        generalNotes: member.generalNotes || ''
      });
      setIsEditing(false);
      setSaveNotice(null);
      setAssignShepherdId(member.currentShepherdId || '');
      setAssignReason('');
    }
  }, [member, isOpen]);

  if (!isOpen || !member) return null;

  // Member's attendance records
  const memberAttendance = attendanceRecords.filter((a) => a.memberId === member.id);
  const presentCount = memberAttendance.filter((a) => a.status === 'Present').length;
  const attendanceRate =
    memberAttendance.length > 0 ? Math.round((presentCount / memberAttendance.length) * 100) : 0;

  // Member's care tasks
  const memberTasks = followUpTasks.filter((t) => t.memberId === member.id);

  // Age calculation
  const calculateAge = (dobString?: string) => {
    if (!dobString || !/^\d{4}-\d{2}-\d{2}$/.test(dobString)) return null;
    const birthDate = new Date(dobString);
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const m = today.getMonth() - birthDate.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    return age;
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();

    const errors: string[] = [];
    const firstNameErr = validateName(form.firstName, 'First name');
    if (firstNameErr) errors.push(firstNameErr);
    const phoneErr = validatePhone(form.phone);
    if (phoneErr) errors.push(phoneErr);
    if (form.email.trim()) {
      const emailErr = validateEmail(form.email.trim());
      if (emailErr) errors.push(emailErr);
    }
    if (form.dateOfBirth.trim()) {
      const dobErr = validateDob(form.dateOfBirth);
      if (dobErr) errors.push(dobErr);
    }
    if (errors.length > 0) {
      setSaveNotice({ message: errors.join(' '), isError: true });
      return;
    }

    setIsSaving(true);
    setSaveNotice(null);

    try {
      const result = await updateMember(member.id, {
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        phone: formatPhone(form.phone),
        email: form.email.trim(),
        city: form.city.trim(),
        dateOfBirth: normalizeDate(form.dateOfBirth) || undefined,
        gender: form.gender || undefined,
        spiritualStage: form.spiritualStage,
        status: form.status,
        generalNotes: form.generalNotes.trim()
      });

      if (result.success) {
        setSaveNotice({ message: 'Changes updated successfully.', isError: false });
        setTimeout(() => {
          setSaveNotice(null);
          setIsEditing(false);
        }, 1200);
      } else {
        setSaveNotice({ message: result.error || 'Unable to save the record. Please try again.', isError: true });
      }
    } catch (err: any) {
      setSaveNotice({ message: 'Unable to save the record. Please try again.', isError: true });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm(`Delete ${member.firstName} ${member.lastName}? This cannot be undone.`)) return;
    setIsDeleting(true);
    setSaveNotice(null);
    const result = await deleteMember(member.id);
    setIsDeleting(false);
    if (result.success) {
      onClose();
    } else {
      setSaveNotice({ message: result.error || 'Unable to delete this member.', isError: true });
    }
  };

  const initials = `${member.firstName?.[0] || ''}${member.lastName?.[0] || ''}`.toUpperCase();

  const handleAssign = async () => {
    if (!assignShepherdId) {
      setSaveNotice({ message: 'Please select a shepherd to assign this member to.', isError: true });
      return;
    }
    if (!assignReason.trim()) {
      setSaveNotice({ message: 'Enter a reason for this assignment.', isError: true });
      return;
    }
    setIsAssigning(true);
    setSaveNotice(null);
    const result = await reassignMember(member.id, assignShepherdId, assignReason.trim());
    setIsAssigning(false);
    if (result.success) {
      setSaveNotice({ message: 'Member assigned to shepherd successfully.', isError: false });
      setAssignReason('');
      setTimeout(() => setSaveNotice(null), 1500);
    } else {
      setSaveNotice({ message: result.error || 'Unable to assign this member.', isError: true });
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#060B16]/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5">
      <div role="dialog" aria-modal="true" className="w-full max-w-2xl rounded-2xl border border-white/25 bg-[#14223D] shadow-2xl flex flex-col max-h-[92vh] overflow-hidden">
        {/* Modal Header */}
        <div className="p-4 sm:p-5 bg-[#14223D] border-b border-white/15 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div className="w-10 h-10 sm:w-11 sm:h-11 shrink-0 rounded-xl bg-[#2563EB]/20  border-[#2563EB]/40 flex items-center justify-center text-[#FFFFFF] font-bold text-sm">
                {initials}
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-sm sm:text-base font-bold text-[#FFFFFF] tracking-tight truncate uppercase">
                  {member.lastName === '-' ? member.firstName : `${member.firstName} ${member.lastName}`}
                </h3>
                <p className="text-xs text-[#FFFFFF]/78 mt-0.5 truncate">
                  {member.cellGroup} • {member.currentShepherdName || 'Unassigned'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close member profile"
              className="shrink-0 rounded-lg p-1.5 text-[#FFFFFF]/78 hover:text-[#FFFFFF]  border-white/15 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="rounded-md  border-[#2563EB]/50 bg-[#2563EB]/15 px-2.5 py-1 text-[11px] font-semibold text-[#FFFFFF]">
              {member.status}
            </span>

            {!isEditing && (
              <div className="flex items-center gap-2">
                {(currentUser.role === 'pastor' || currentUser.role === 'shepherd') && (
                  <button
                    type="button"
                    onClick={handleDelete}
                    disabled={isDeleting}
                    className="rounded-lg  border-[#FFFFFF]/20 bg-[#111D35] px-3 py-1.5 text-[#FFFFFF] text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{isDeleting ? 'Deleting...' : 'Delete'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsEditing(true)}
                  className="rounded-lg bg-[#2563EB] px-3 py-1.5 text-[#FFFFFF] text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit Profile</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-1 px-4 sm:px-5  border-white/10 bg-[#0F172A] text-xs overflow-x-auto">
          <button
            type="button"
            onClick={() => {
              setActiveTab('profile');
              setIsEditing(false);
            }}
            className={`py-3 px-3 whitespace-nowrap font-semibold  transition-colors cursor-pointer ${
              activeTab === 'profile'
                ? 'border-[#2563EB] text-[#2563EB]'
                : 'border-transparent text-[#FFFFFF]/78 hover:text-[#FFFFFF]'
            }`}
          >
            Profile &amp; Details
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('attendance');
              setIsEditing(false);
            }}
            className={`py-3 px-3 whitespace-nowrap font-semibold  transition-colors flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'attendance'
                ? 'border-[#2563EB] text-[#2563EB]'
                : 'border-transparent text-[#FFFFFF]/78 hover:text-[#FFFFFF]'
            }`}
          >
            <CalendarCheck className="w-3.5 h-3.5" />
            <span>Attendance ({memberAttendance.length})</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('tasks');
              setIsEditing(false);
            }}
            className={`py-3 px-3 whitespace-nowrap font-semibold  transition-colors flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'tasks'
                ? 'border-[#2563EB] text-[#2563EB]'
                : 'border-transparent text-[#FFFFFF]/78 hover:text-[#FFFFFF]'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Care Tasks ({memberTasks.length})</span>
          </button>
        </div>

        {/* Status feedback alert */}
        {saveNotice && (
          <div data-feedback={saveNotice.isError ? 'error' : 'success'} className={`mx-5 mt-4 rounded-lg  p-3 text-xs font-semibold flex items-center gap-2 ${
            saveNotice.isError ? 'border-[#FFFFFF]/20 bg-[#111D35] text-[#FFFFFF]' : 'border-[#FFFFFF]/20 bg-[#111D35] text-[#2563EB]'
          }`}>
            {saveNotice.isError ? <AlertCircle className="w-4 h-4 shrink-0 text-[#FFFFFF]" /> : <CheckCircle2 className="w-4 h-4 shrink-0 text-[#2563EB]" />}
            <span>{saveNotice.message}</span>
          </div>
        )}

        {/* Modal Body Content */}
        <div className="p-5 overflow-y-auto space-y-5 flex-1 text-xs">
          {/* TAB 1: Profile & Details */}
          {activeTab === 'profile' && !isEditing && (
            <div className="space-y-5">
              {/* Quick Contact Bar */}
              <div className="p-4 bg-[#0F172A] rounded-xl  border-white/10 flex flex-wrap items-center justify-between gap-3 shadow-sm">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-[#2563EB]/10  border-[#2563EB]/30 flex items-center justify-center text-[#2563EB]">
                    <Phone className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-[10px] text-[#FFFFFF]/78 block font-bold uppercase tracking-wider">Telephone</span>
                    <span className="font-bold text-[#FFFFFF] text-sm font-mono">{formatGhanaianPhone(member.phone) || 'No contact'}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <a
                    href={`tel:${getCleanDialPhone(member.phone)}`}
                    className="px-3 py-1.5 rounded-lg  border-white/10 bg-[#0F172A] hover:bg-[#2563EB] hover:text-[#FFFFFF] text-[#FFFFFF] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    <span>Call</span>
                  </a>
                  <a
                    href={`sms:${getCleanDialPhone(member.phone)}`}
                    className="px-3 py-1.5 rounded-lg  border-white/10 bg-[#0F172A] hover:bg-[#2563EB] hover:text-[#FFFFFF] text-[#FFFFFF] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>SMS</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => setIsOutreachOpen(true)}
                    className="px-3 py-1.5 rounded-lg bg-[#2563EB] hover:bg-[#2563EB] text-[#FFFFFF] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shadow-md"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Send Message</span>
                  </button>
                </div>
              </div>

              {/* Information Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-3.5 bg-[#0F172A] rounded-xl  border-white/5 space-y-1">
                  <span className="text-[10px] uppercase tracking-wider text-[#FFFFFF]/78 font-bold flex items-center gap-1.5">
                    <Mail className="w-3 h-3 text-[#2563EB]" />
                    Email Address
                  </span>
                  <p className="font-semibold text-[#FFFFFF] truncate">
                    {member.email || 'No email provided'}
                  </p>
                </div>

                <div className="p-3.5 bg-[#0F172A] rounded-xl  border-white/5 space-y-1">
                  <span className="text-[10px] uppercase tracking-wider text-[#FFFFFF]/78 font-bold flex items-center gap-1.5">
                    <MapPin className="w-3 h-3 text-[#2563EB]" />
                    Residential Area / City
                  </span>
                  <p className="font-semibold text-[#FFFFFF] uppercase">{member.city || 'Central District'}</p>
                </div>

                <div className="p-3.5 bg-[#0F172A] rounded-xl  border-white/5 space-y-1">
                  <span className="text-[10px] uppercase tracking-wider text-[#FFFFFF]/78 font-bold flex items-center gap-1.5">
                    <Users className="w-3 h-3 text-[#2563EB]" />
                    Shepherd Group
                  </span>
                  <p className="font-semibold text-[#FFFFFF] uppercase">{member.cellGroup || 'Main Congregation'}</p>
                  {member.currentShepherdName && (
                    <p className="text-[10px] text-[#2563EB] font-bold flex items-center gap-1 uppercase">
                      <Shield className="w-2.5 h-2.5" />
                      {member.currentShepherdName}
                    </p>
                  )}
                </div>

                <div className="p-3.5 bg-[#0F172A] rounded-xl  border-white/5 space-y-1">
                  <span className="text-[10px] uppercase tracking-wider text-[#FFFFFF]/78 font-bold flex items-center gap-1.5">
                    <User className="w-3 h-3 text-[#2563EB]" />
                    Gender
                  </span>
                  <p className="font-semibold text-[#FFFFFF]">{member.gender || 'Not specified'}</p>
                </div>

                <div className="p-3.5 bg-[#0F172A] rounded-xl  border-white/5 space-y-1">
                  <span className="text-[10px] uppercase tracking-wider text-[#FFFFFF]/78 font-bold flex items-center gap-1.5">
                    <Cake className="w-3 h-3 text-[#FFFFFF]" />
                    Date of Birth &amp; Age
                  </span>
                  <p className="font-semibold text-[#FFFFFF] font-mono">
                    {member.dateOfBirth ? (
                      <>
                        {member.dateOfBirth}
                        {calculateAge(member.dateOfBirth) !== null && (
                          <span className="text-[#FFFFFF] ml-1.5 font-sans">
                            ({calculateAge(member.dateOfBirth)} years old)
                          </span>
                        )}
                      </>
                    ) : (
                      'Not recorded'
                    )}
                  </p>
                </div>

                <div className="p-3.5 bg-[#0F172A] rounded-xl  border-white/5 space-y-1">
                  <span className="text-[10px] uppercase tracking-wider text-[#FFFFFF]/78 font-bold flex items-center gap-1.5">
                    <Shield className="w-3 h-3 text-[#FFFFFF]" />
                    Spiritual Stage
                  </span>
                  <p className="font-bold text-[#2563EB] uppercase">{member.spiritualStage}</p>
                </div>
              </div>

              {/* Enrolled metadata */}
              <div className="p-3.5 bg-[#0F172A] rounded-xl  border-white/5 flex items-center justify-between text-[#FFFFFF]/78">
                <span>Member ID: <strong className="text-[#FFFFFF] font-mono">{formatMemberId(member.id)}</strong></span>
                <span>Enrolled on {member.registeredAt} by {member.registeredBy}</span>
              </div>

              {/* Assign to Shepherd (Pastor only) */}
              {currentUser.role === 'pastor' && (
                <div className="p-4 bg-[#0F172A] space-y-3">
                  <div className="flex items-center gap-2">
                    <Shield className="w-4 h-4 text-[#2563EB]" />
                    <span className="text-[11px] font-bold text-[#FFFFFF] uppercase tracking-wider">
                      Assign to Shepherd
                    </span>
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-[#FFFFFF]/78 mb-1">
                      Shepherd Group
                    </label>
                    <select
                      value={assignShepherdId}
                      onChange={(e) => setAssignShepherdId(e.target.value)}
                      className="w-full px-3 py-2 bg-[#0F172A] text-[#FFFFFF] focus:outline-none cursor-pointer"
                    >
                      <option value="">Select a shepherd</option>
                      {shepherds.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} — {s.cell}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-[#FFFFFF]/78 mb-1">
                      Reason
                    </label>
                    <input
                      type="text"
                      value={assignReason}
                      onChange={(e) => setAssignReason(e.target.value)}
                      placeholder="e.g. Geographic relocation / Care balancing"
                      className="w-full px-3 py-2 bg-[#0F172A] text-[#FFFFFF] focus:outline-none"
                    />
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => void handleAssign()}
                      disabled={isAssigning}
                      className="px-4 py-2 bg-[#2563EB] hover:bg-[#2563EB] text-[#FFFFFF] font-semibold flex items-center gap-1.5 cursor-pointer transition-colors shadow-md disabled:opacity-50"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{isAssigning ? 'Assigning...' : 'Assign Member'}</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Pastoral / General Notes */}
              <div className="space-y-1.5">
                <span className="text-[11px] font-bold text-[#FFFFFF] uppercase tracking-wider">
                  Pastoral Care Notes
                </span>
                <div className="p-3.5 bg-[#0F172A] text-[#FFFFFF]/78 leading-relaxed min-h-[60px]">
                  {member.generalNotes || 'No notes entered for this member yet.'}
                </div>
              </div>
            </div>
          )}

          {/* TAB 1: EDIT MODE */}
          {activeTab === 'profile' && isEditing && (
            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-semibold text-[#FFFFFF]/78 mb-1">
                    First Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.firstName}
                    onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                    className="w-full px-3 py-2 bg-[#0F172A] text-[#FFFFFF] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#FFFFFF]/78 mb-1">
                    Last Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.lastName}
                    onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                    className="w-full px-3 py-2 bg-[#0F172A] text-[#FFFFFF] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#FFFFFF]/78 mb-1">
                    Contact Phone *
                  </label>
                  <input
                    type="tel"
                    required
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="+233 24 000 0000"
                    className="w-full px-3 py-2 bg-[#0F172A] text-[#FFFFFF] focus:outline-none font-mono"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#FFFFFF]/78 mb-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full px-3 py-2 bg-[#0F172A] text-[#FFFFFF] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#FFFFFF]/78 mb-1">
                    Residential Area / City
                  </label>
                  <input
                    type="text"
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                    className="w-full px-3 py-2 bg-[#0F172A] text-[#FFFFFF] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#FFFFFF]/78 mb-1">
                    Date of Birth
                  </label>
                  <input
                    type="date"
                    value={form.dateOfBirth}
                    onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
                    className="w-full px-3 py-2 bg-[#0F172A] text-[#FFFFFF] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#FFFFFF]/78 mb-1">Gender (optional)</label>
                  <select
                    value={form.gender}
                    onChange={(e) => setForm({ ...form, gender: e.target.value as '' | 'Male' | 'Female' })}
                    className="w-full px-3 py-2 bg-[#0F172A] text-[#FFFFFF] focus:outline-none"
                  >
                    <option value="">Not specified</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#FFFFFF]/78 mb-1">
                    Spiritual Stage
                  </label>
                  <select
                    value={form.spiritualStage}
                    onChange={(e) =>
                      setForm({ ...form, spiritualStage: e.target.value as SpiritualStage })
                    }
                    className="w-full px-3 py-2 bg-[#0F172A] text-[#FFFFFF] focus:outline-none cursor-pointer"
                  >
                    {spiritualStages.map((stg) => (
                      <option key={stg} value={stg}>
                        {stg}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#FFFFFF]/78 mb-1">
                    Membership Status
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm({ ...form, status: e.target.value as MemberStatus })
                    }
                    className="w-full px-3 py-2 bg-[#0F172A] text-[#FFFFFF] focus:outline-none cursor-pointer"
                  >
                    {memberStatuses.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#FFFFFF]/78 mb-1">
                  Pastoral Notes
                </label>
                <textarea
                  rows={3}
                  value={form.generalNotes}
                  onChange={(e) => setForm({ ...form, generalNotes: e.target.value })}
                  className="w-full px-3 py-2 bg-[#0F172A] text-[#FFFFFF] focus:outline-none leading-relaxed resize-none"
                  placeholder="Record pastoral care notes, prayer points, or observations..."
                />
              </div>

              <div className="sticky bottom-0 bg-[#0F172A] flex items-center justify-end gap-2.5 pt-3">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="px-4 py-2 bg-[#0F172A] hover:bg-[#0F172A] text-[#FFFFFF]/78 font-semibold cursor-pointer transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-4 py-2 bg-[#2563EB] hover:bg-[#2563EB] text-[#FFFFFF] font-semibold flex items-center gap-1.5 cursor-pointer transition-colors shadow-md disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{isSaving ? 'Saving...' : 'Save Profile'}</span>
                </button>
              </div>
            </form>
          )}

          {/* TAB 2: Attendance History */}
          {activeTab === 'attendance' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between p-3.5 bg-[#0F172A]">
                <div>
                  <span className="text-[10px] uppercase text-[#FFFFFF]/78 block font-semibold">
                    Attendance Rate
                  </span>
                  <span className="text-lg font-bold text-[#2563EB] font-mono">
                    {attendanceRate}%
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] uppercase text-[#FFFFFF]/78 block font-semibold">
                    Services Recorded
                  </span>
                  <span className="text-sm font-bold text-[#FFFFFF] font-mono">
                    {presentCount} Present / {memberAttendance.length} Total
                  </span>
                </div>
              </div>

              {memberAttendance.length === 0 ? (
                <div className="py-8 text-center text-[#FFFFFF]/78">
                  No attendance entries recorded for this member yet.
                </div>
              ) : (
                <div className=" divide-[#0F172A] bg-[#0F172A] overflow-hidden">
                  {memberAttendance.map((rec) => (
                    <div
                      key={rec.id}
                      className="p-3 flex items-center justify-between gap-3 hover:bg-[#0F172A] transition-colors"
                    >
                      <div>
                        <p className="font-semibold text-[#FFFFFF]">{rec.serviceName}</p>
                        <p className="text-[10px] text-[#FFFFFF]/78 font-mono mt-0.5">
                          {rec.serviceDate} • Recorded by {rec.recordedBy}
                        </p>
                      </div>

                      <span
                        className={`px-2.5 py-1  text-[10px] font-semibold ${
                          rec.status === 'Present'
                            ? 'bg-[#0F172A] text-[#2563EB]'
                            : 'bg-[#0F172A] text-[#FFFFFF]'
                        }`}
                      >
                        {rec.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: Care Follow-Up Tasks */}
          {activeTab === 'tasks' && (
            <div className="space-y-3">
              {memberTasks.length === 0 ? (
                <div className="py-8 text-center text-[#FFFFFF]/78">
                  No pastoral follow-up tasks currently assigned for this member.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {memberTasks.map((t) => (
                    <div
                      key={t.id}
                      className="p-3.5 bg-[#0F172A] space-y-1.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[#FFFFFF]">{t.taskType}</span>
                        <span
                          className={`px-2 py-0.5  text-[10px] font-semibold ${
                            t.status === 'Completed'
                              ? 'bg-[#0F172A] text-[#2563EB]'
                              : 'bg-[#0F172A] text-[#FFFFFF]'
                          }`}
                        >
                          {t.status}
                        </span>
                      </div>
                      <p className="text-[#FFFFFF]/78 text-[11px]">{t.notes}</p>
                      <div className="flex items-center justify-between text-[10px] text-[#FFFFFF]/78 pt-1">
                        <span>Action: {t.nextAction || 'Phone / Visit'}</span>
                        <span className="font-mono">Due: {t.dueDate}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 bg-[#0F172A] flex items-center justify-between">
          <span className="text-[10px] text-[#FFFFFF]/78">
            Cross Passion International • Ministerial Registry
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-[#0F172A] hover:bg-[#0F172A] text-[#FFFFFF] font-semibold cursor-pointer transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

export default MemberDetailModal;



