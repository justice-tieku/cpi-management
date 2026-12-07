import React, { useState, useEffect } from 'react';
import {
  UserPlus,
  Phone,
  Mail,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  ArrowRight,
  Filter,
  Search,
  Shield,
  MessageSquare,
  Pencil,
  Trash2,
  X
} from 'lucide-react';
import { useCMS } from '../../context/CMSContext';
import { VisitorJourney, VisitorRecord } from '../../types/cms';
import { AddPersonModal } from '../common/AddPersonModal';
import { DirectOutreachModal } from '../common/DirectOutreachModal';
import { formatGhanaianPhone } from '../../utils/phone';
import { validateEmail, validateName, validatePhone, formatPhone } from '../../utils/validation';
import { getConsecutiveSundayAttendance, getRecentSunday, isSundayDate } from '../../utils/visitorAttendance';

export const FirstTimersTracking: React.FC = () => {
  const { visibleVisitors, shepherds, visitorAttendanceRecords, recordVisitorAttendance, updateVisitor, deleteVisitor } = useCMS();
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStage, setFilterStage] = useState('all');
  const [attendanceDate, setAttendanceDate] = useState(getRecentSunday);
  const [savingVisitorId, setSavingVisitorId] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [feedback, setFeedback] = useState<{ message: string; isError: boolean } | null>(null);
  const [editingVisitor, setEditingVisitor] = useState<VisitorRecord | null>(null);
  const [editForm, setEditForm] = useState({
    name: '',
    phone: '',
    email: '',
    visitDate: '',
    serviceAttended: 'Sunday Service',
    invitedBy: '',
    assignedShepherdId: '',
    journeyStage: 'First Visit' as VisitorJourney,
    notes: ''
  });
  const [editError, setEditError] = useState('');
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [deletingVisitorId, setDeletingVisitorId] = useState('');
  const [outreachGuest, setOutreachGuest] = useState<{
    isOpen: boolean;
    name: string;
    phone: string;
    shepherd?: string;
  }>({
    isOpen: false,
    name: '',
    phone: ''
  });

  // Local state for interactive visitors list
  const [visitorsList, setVisitorsList] = useState<VisitorRecord[]>(visibleVisitors);

  // Keep visitorsList in sync whenever new visitors are registered
  useEffect(() => {
    setVisitorsList(visibleVisitors);
  }, [visibleVisitors]);

  const journeySteps: VisitorJourney[] = [
    'First Visit',
    'Contact Attempted',
    'Contacted',
    'Invited Back',
    'Returned',
    'Joined/Registered'
  ];

  const handleLogContact = async (visitor: VisitorRecord) => {
    const nextAttempts = visitor.contactAttempts + 1;
    const res = await updateVisitor(visitor.id, { contactAttempts: nextAttempts });
    if (res.success) {
      setFeedback({ message: `Logged contact attempt for ${visitor.name}.`, isError: false });
    } else {
      setFeedback({ message: res.error || 'Unable to log contact attempt.', isError: true });
    }
    setTimeout(() => setFeedback(null), 2500);
  };

  const handleAdvanceStage = async (visitor: VisitorRecord) => {
    const currentIndex = journeySteps.indexOf(visitor.journeyStage);
    const nextIndex = Math.min(currentIndex + 1, journeySteps.length - 1);
    const nextStage = journeySteps[nextIndex];
    const res = await updateVisitor(visitor.id, { journeyStage: nextStage });
    if (res.success) {
      setFeedback({ message: `Advanced ${visitor.name} to ${nextStage}.`, isError: false });
    } else {
      setFeedback({ message: res.error || 'Unable to advance stage.', isError: true });
    }
    setTimeout(() => setFeedback(null), 2500);
  };

  const openEditModal = (visitor: VisitorRecord) => {
    setEditingVisitor(visitor);
    setEditForm({
      name: visitor.name,
      phone: formatGhanaianPhone(visitor.phone),
      email: visitor.email || '',
      visitDate: visitor.visitDate,
      serviceAttended: visitor.serviceAttended || 'Sunday Service',
      invitedBy: visitor.invitedBy || '',
      assignedShepherdId: visitor.assignedShepherdId || '',
      journeyStage: visitor.journeyStage,
      notes: visitor.notes || ''
    });
    setEditError('');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingVisitor) return;

    const errors: string[] = [];
    const nameErr = validateName(editForm.name.trim(), 'Full name');
    if (nameErr) errors.push(nameErr);
    const phoneErr = validatePhone(editForm.phone);
    if (phoneErr) errors.push(phoneErr);
    if (editForm.email.trim()) {
      const emailErr = validateEmail(editForm.email.trim());
      if (emailErr) errors.push(emailErr);
    }
    if (errors.length > 0) {
      setEditError(errors.join(' '));
      return;
    }

    setIsSavingEdit(true);
    setEditError('');
    const selectedShepherd = shepherds.find((s) => s.id === editForm.assignedShepherdId);

    const res = await updateVisitor(editingVisitor.id, {
      name: editForm.name.trim(),
      phone: formatPhone(editForm.phone),
      email: editForm.email.trim(),
      visitDate: editForm.visitDate,
      serviceAttended: editForm.serviceAttended.trim() || 'Sunday Service',
      invitedBy: editForm.invitedBy.trim(),
      assignedShepherdId: selectedShepherd?.id || undefined,
      assignedShepherdName: selectedShepherd?.name || undefined,
      journeyStage: editForm.journeyStage,
      notes: editForm.notes.trim()
    });

    setIsSavingEdit(false);
    if (!res.success) {
      setEditError(res.error || 'Unable to update visitor details.');
      return;
    }

    setEditingVisitor(null);
    setFeedback({ message: `Updated details for ${editForm.name.trim()}.`, isError: false });
    setTimeout(() => setFeedback(null), 3000);
  };

  const handleDeleteVisitor = async (visitor: VisitorRecord) => {
    if (!window.confirm(`Delete ${visitor.name} from First Timers & Visitors? This cannot be undone.`)) return;
    setDeletingVisitorId(visitor.id);
    const res = await deleteVisitor(visitor.id);
    setDeletingVisitorId('');
    if (res.success) {
      setFeedback({ message: `${visitor.name} removed from First Timers & Visitors.`, isError: false });
    } else {
      setFeedback({ message: res.error || 'Unable to delete visitor.', isError: true });
    }
    setTimeout(() => setFeedback(null), 3000);
  };

  const handleVisitorAttendance = async (visitor: VisitorRecord, status: 'Present' | 'Absent') => {
    setSavingVisitorId(visitor.id);
    setFeedback(null);
    const result = await recordVisitorAttendance(visitor.id, attendanceDate, status);
    setSavingVisitorId('');
    if (!result.success) {
      setFeedback({ message: result.error || 'Unable to save attendance.', isError: true });
      return;
    }
    setFeedback({
      message: status === 'Present' && getConsecutiveSundayAttendance([
        ...visitorAttendanceRecords.filter((record) => !(record.visitorId === visitor.id && record.attendanceDate === attendanceDate)),
        { id: '', visitorId: visitor.id, attendanceDate, status }
      ], visitor.id) >= 3
        ? `${visitor.name} has been moved to the church attendance list.`
        : `${visitor.name} marked ${status.toLowerCase()} for ${attendanceDate}.`,
      isError: false
    });
  };

  const filteredVisitors = visitorsList.filter((v) => {
    if (v.journeyStage === 'Joined/Registered') return false;
    const matchesSearch =
      v.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      v.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      v.phone.includes(searchTerm);
    const matchesStage = filterStage === 'all' || v.journeyStage === filterStage;
    return matchesSearch && matchesStage;
  });

  return (
    <div className="p-6 md:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight">
            First Timers &amp; Visitors
          </h2>
          <p className="text-xs text-[#FFFFFF]/75 mt-0.5">
            Record visitors and follow up with them
          </p>
        </div>

        <button
          onClick={() => setIsModalOpen(true)}
          className="px-4 py-2 bg-[#2563EB] hover:bg-[#2563EB] text-[#FFFFFF] text-xs font-semibold shadow-sm flex items-center gap-2 cursor-pointer transition-colors"
        >
          <UserPlus className="w-3.5 h-3.5" />
          <span>Add Visitor</span>
        </button>
      </div>

      {feedback && (
        <div className={`rounded-lg border p-3.5 text-xs font-semibold flex items-center gap-2 ${
          feedback.isError ? 'border-red-500/60 bg-red-950/75 text-red-300' : 'border-emerald-500/60 bg-emerald-950/75 text-emerald-300'
        }`}>
          <CheckCircle2 className={`w-4 h-4 shrink-0 ${feedback.isError ? 'text-red-400' : 'text-emerald-400'}`} />
          <span>{feedback.message}</span>
        </div>
      )}

      <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-white/10 bg-[#0F172A] p-4">
        <div>
          <label htmlFor="visitor-attendance-date" className="mb-1 block text-xs font-semibold text-[#FFFFFF]/75">Sunday attendance date</label>
          <input
            id="visitor-attendance-date"
            type="date"
            value={attendanceDate}
            max={new Date().toISOString().slice(0, 10)}
            onChange={(event) => setAttendanceDate(event.target.value)}
            className="rounded-lg bg-[#0F172A] px-3 py-2 text-sm text-white"
          />
        </div>
        {!isSundayDate(attendanceDate) && <p className="text-xs text-[#FFFFFF]">Choose a Sunday to record attendance.</p>}
      </div>

      {/* Search and Filters */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-4 bg-[#0F172A]">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-[#FFFFFF]/65 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by name, email, or telephone..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 bg-[#0F172A] text-xs text-[#FFFFFF]/85 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Filter className="w-4 h-4 text-[#2563EB] shrink-0" />
          <select
            value={filterStage}
            onChange={(e) => setFilterStage(e.target.value)}
            className="w-full sm:w-auto py-1.5 px-3 bg-[#0F172A] text-xs text-[#FFFFFF]/85 focus:outline-none focus:ring-2 focus:ring-[#2563EB] cursor-pointer"
          >
            <option value="all">All Follow-Up Stages</option>
            {journeySteps.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Visitors List */}
      <div className="space-y-3">
        {filteredVisitors.length === 0 ? (
          <div className="p-8 text-center text-[#FFFFFF]/65 text-xs bg-[#0F172A]">
            No data recorded yet
          </div>
        ) : (
          filteredVisitors.map((v) => {
            const attendanceMark = visitorAttendanceRecords.find((record) =>
              record.visitorId === v.id && record.attendanceDate === attendanceDate
            )?.status;
            const attendanceStreak = getConsecutiveSundayAttendance(visitorAttendanceRecords, v.id);
            return (
            <div
              key={v.id}
              className="p-4 bg-[#0F172A] flex flex-col md:flex-row items-start md:items-center justify-between gap-4 transition-all"
            >
              <div className="space-y-1.5 flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h4 className="font-bold text-white text-sm uppercase">{v.name}</h4>
                  <span className="px-2.5 py-0.5 text-[10px] font-semibold bg-[#0F172A] text-[#2563EB]">
                    {v.journeyStage}
                  </span>
                  <span className="text-[10px] text-[#FFFFFF]/75">{v.visitDate}</span>
                </div>

                <div className="flex flex-wrap items-center gap-4 text-xs text-[#FFFFFF]/75 pt-0.5">
                  <span className="flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-[#FFFFFF]/65" />
                    <span className="font-mono text-[#FFFFFF]/85">{formatGhanaianPhone(v.phone)}</span>
                  </span>
                  {v.email && (
                    <span className="flex items-center gap-1.5">
                      <Mail className="w-3.5 h-3.5 text-[#FFFFFF]/65" />
                      {v.email}
                    </span>
                  )}
                  <span className="flex items-center gap-1.5 text-[#2563EB]">
                    <Shield className="w-3.5 h-3.5" />
                    {v.assignedShepherdName || 'Unassigned'}
                  </span>
                </div>

                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-[#FFFFFF]/75 font-mono text-[11px]">
                    Streak: {attendanceStreak}/3
                  </span>
                  <button
                    type="button"
                    disabled={!isSundayDate(attendanceDate) || savingVisitorId === v.id}
                    onClick={() => void handleVisitorAttendance(v, 'Present')}
                    aria-pressed={attendanceMark === 'Present'}
                    className={`rounded px-2.5 py-1 font-semibold disabled:opacity-40 cursor-pointer ${attendanceMark === 'Present' ? 'bg-white text-[#0F172A]' : 'bg-[#0F172A] text-white'}`}
                  >
                    <Check className="mr-1 inline h-3.5 w-3.5" /> Present
                  </button>
                  <button
                    type="button"
                    disabled={!isSundayDate(attendanceDate) || savingVisitorId === v.id}
                    onClick={() => void handleVisitorAttendance(v, 'Absent')}
                    aria-pressed={attendanceMark === 'Absent'}
                    className={`rounded px-2.5 py-1 font-semibold disabled:opacity-40 cursor-pointer ${attendanceMark === 'Absent' ? 'bg-white text-[#0F172A]' : 'bg-[#0F172A] text-white'}`}
                  >
                    Absent
                  </button>
                </div>

                {v.notes && (
                  <p className="text-[11px] text-[#FFFFFF]/85 italic pt-1">
                    {v.notes}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => openEditModal(v)}
                  className="p-2 bg-[#0F172A] hover:bg-[#0F172A] text-[#2563EB] cursor-pointer transition-colors"
                  title="Edit visitor details"
                  aria-label={`Edit ${v.name}`}
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={deletingVisitorId === v.id}
                  onClick={() => void handleDeleteVisitor(v)}
                  className="p-2 bg-[#0F172A] hover:bg-[#0F172A] text-[#FFFFFF] cursor-pointer transition-colors disabled:opacity-50"
                  title="Delete visitor"
                  aria-label={`Delete ${v.name}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setOutreachGuest({
                      isOpen: true,
                      name: v.name,
                      phone: formatGhanaianPhone(v.phone),
                      shepherd: v.assignedShepherdName
                    })
                  }
                  className="px-3 py-1.5 bg-[#2563EB] hover:bg-[#2563EB] text-white text-xs font-bold cursor-pointer transition-colors flex items-center gap-1 shadow-sm"
                  title="Send WhatsApp welcome message"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>WhatsApp</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleLogContact(v)}
                  className="px-3 py-1.5 bg-[#0F172A] hover:bg-[#0F172A] text-[#2563EB] text-xs font-medium cursor-pointer transition-colors"
                >
                  Contacted ({v.contactAttempts})
                </button>
                <button
                  type="button"
                  onClick={() => void handleAdvanceStage(v)}
                  className="px-3 py-1.5 bg-[#2563EB] hover:bg-[#2563EB] text-[#FFFFFF] text-xs font-semibold shadow-sm cursor-pointer transition-colors flex items-center gap-1"
                >
                  <span>Next Stage</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            </div>
          )})
        )}
      </div>

      {/* Direct WhatsApp / SMS Outreach Modal */}
      <DirectOutreachModal
        isOpen={outreachGuest.isOpen}
        onClose={() => setOutreachGuest((prev) => ({ ...prev, isOpen: false }))}
        recipientName={outreachGuest.name}
        phone={outreachGuest.phone}
        category="first_timer"
        cellGroup={outreachGuest.shepherd ? `Shepherd: ${outreachGuest.shepherd}` : undefined}
      />

      {/* Add Guest Modal */}
      <AddPersonModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        defaultMode="guest"
      />

      {/* Edit Visitor Modal */}
      {editingVisitor && (
        <div className="fixed inset-0 z-50 bg-[#0F172A]/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-lg bg-[#0F172A] border border-white/10 p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-[#0F172A] pb-3">
              <div>
                <h3 className="text-base font-bold text-white">Edit Visitor Details</h3>
                <p className="text-[11px] text-[#FFFFFF]/75 mt-0.5">{editingVisitor.id}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingVisitor(null)}
                className="p-1.5 text-[#FFFFFF]/75 hover:text-white cursor-pointer"
                aria-label="Close edit dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {editError && (
              <div className="rounded-lg border border-red-500/60 bg-red-950/75 p-3 text-red-300 text-xs font-semibold" role="alert">
                {editError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-[#FFFFFF]/75 mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={editForm.name}
                  onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))}
                  className="w-full px-3 py-2 bg-[#0F172A] text-xs text-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#FFFFFF]/75 mb-1">Telephone *</label>
                <input
                  type="tel"
                  required
                  value={editForm.phone}
                  onChange={(e) => setEditForm((f) => ({ ...f, phone: e.target.value }))}
                  className="w-full px-3 py-2 bg-[#0F172A] text-xs text-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#FFFFFF]/75 mb-1">Email (optional)</label>
                <input
                  type="email"
                  value={editForm.email}
                  onChange={(e) => setEditForm((f) => ({ ...f, email: e.target.value }))}
                  className="w-full px-3 py-2 bg-[#0F172A] text-xs text-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#FFFFFF]/75 mb-1">Visit Date</label>
                <input
                  type="date"
                  value={editForm.visitDate}
                  onChange={(e) => setEditForm((f) => ({ ...f, visitDate: e.target.value }))}
                  className="w-full px-3 py-2 bg-[#0F172A] text-xs text-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#FFFFFF]/75 mb-1">Service Attended</label>
                <input
                  type="text"
                  value={editForm.serviceAttended}
                  onChange={(e) => setEditForm((f) => ({ ...f, serviceAttended: e.target.value }))}
                  className="w-full px-3 py-2 bg-[#0F172A] text-xs text-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#FFFFFF]/75 mb-1">Assigned Shepherd</label>
                <select
                  value={editForm.assignedShepherdId}
                  onChange={(e) => setEditForm((f) => ({ ...f, assignedShepherdId: e.target.value }))}
                  className="w-full px-3 py-2 bg-[#0F172A] text-xs text-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                >
                  <option value="">Unassigned</option>
                  {shepherds.map((sh) => (
                    <option key={sh.id} value={sh.id}>
                      {sh.name} ({sh.cell})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#FFFFFF]/75 mb-1">Follow-Up Stage</label>
                <select
                  value={editForm.journeyStage}
                  onChange={(e) => setEditForm((f) => ({ ...f, journeyStage: e.target.value as VisitorJourney }))}
                  className="w-full px-3 py-2 bg-[#0F172A] text-xs text-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                >
                  {[...journeySteps, 'Closed' as VisitorJourney].map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-[#FFFFFF]/75 mb-1">Invited By / Location</label>
                <input
                  type="text"
                  value={editForm.invitedBy}
                  onChange={(e) => setEditForm((f) => ({ ...f, invitedBy: e.target.value }))}
                  className="w-full px-3 py-2 bg-[#0F172A] text-xs text-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-[#FFFFFF]/75 mb-1">Notes</label>
                <textarea
                  rows={3}
                  value={editForm.notes}
                  onChange={(e) => setEditForm((f) => ({ ...f, notes: e.target.value }))}
                  className="w-full px-3 py-2 bg-[#0F172A] text-xs text-white focus:outline-none focus:ring-2 focus:ring-[#2563EB] resize-none"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[#0F172A]">
              <button
                type="button"
                onClick={() => setEditingVisitor(null)}
                disabled={isSavingEdit}
                className="px-4 py-2 bg-[#0F172A] text-[#FFFFFF]/75 text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSavingEdit}
                className="px-4 py-2 bg-[#2563EB] hover:bg-[#2563EB] text-[#FFFFFF] text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {isSavingEdit ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default FirstTimersTracking;


