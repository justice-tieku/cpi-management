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
    setTimeout(() => setFeedback(null), 3000);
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
    setTimeout(() => setFeedback(null), 3000);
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
          <h2 className="text-xl font-bold text-[#FFFFFF] tracking-tight">
            First Timers &amp; Visitors
          </h2>
          <p className="text-xs text-[#FFFFFF]/78 mt-0.5">
            Record visitors and follow up with them
          </p>
        </div>

        <button
          data-tour="visitors-add"
          onClick={() => setIsModalOpen(true)}
          className="px-4 py-2 bg-[#2563EB] hover:bg-[#2563EB] text-[#FFFFFF] text-xs font-semibold shadow-sm flex items-center gap-2 cursor-pointer transition-colors"
        >
          <UserPlus className="w-3.5 h-3.5" />
          <span>Add Visitor</span>
        </button>
      </div>

      {feedback && (
        <div key={feedback.message} data-feedback={feedback.isError ? 'error' : 'success'} className={`rounded-lg  p-3.5 text-xs font-semibold flex items-center gap-2 ${
          feedback.isError ? 'border-[#FFFFFF]/20 bg-[#111D35] text-[#FFFFFF]' : 'border-[#FFFFFF]/20 bg-[#111D35] text-[#2563EB]'
        }`}>
          <CheckCircle2 className={`w-4 h-4 shrink-0 ${feedback.isError ? 'text-[#FFFFFF]' : 'text-[#2563EB]'}`} />
          <span>{feedback.message}</span>
        </div>
      )}

      <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl  border-white/10 bg-[#0F172A] p-4">
        <div>
          <label htmlFor="visitor-attendance-date" className="mb-1 block text-xs font-semibold text-[#FFFFFF]/78">Sunday attendance date</label>
          <input
            id="visitor-attendance-date"
            type="date"
            value={attendanceDate}
            max={new Date().toISOString().slice(0, 10)}
            onChange={(event) => setAttendanceDate(event.target.value)}
            className="rounded-lg bg-[#0F172A] px-3 py-2 text-sm text-[#FFFFFF]"
          />
        </div>
        {!isSundayDate(attendanceDate) && <p className="text-xs text-[#FFFFFF]">Choose a Sunday to record attendance.</p>}
      </div>

      {/* Search and Filters */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-4 bg-[#0F172A]">
        <div className="relative w-full sm:w-80">
          <input
            type="text"
            placeholder="Search by name, email, or telephone..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full px-3 py-1.5 bg-[#0F172A] text-xs text-[#FFFFFF]/78 placeholder-[#FFFFFF]/78 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Filter className="w-4 h-4 text-[#2563EB] shrink-0" />
          <select
            value={filterStage}
            onChange={(e) => setFilterStage(e.target.value)}
            className="w-full sm:w-auto py-1.5 px-3 bg-[#0F172A] text-xs text-[#FFFFFF]/78 focus:outline-none focus:ring-2 focus:ring-[#2563EB] cursor-pointer"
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

      {/* Visitors Table (Organized by Names, Contact, Attendance, Actions) */}
      <div data-tour="visitors-table" className="overflow-hidden rounded-2xl border border-white/20 bg-[#111D35] shadow-lg">
        {filteredVisitors.length === 0 ? (
          <div className="p-10 text-center text-[#FFFFFF]/78 text-xs">
            No data recorded yet
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-white/15 bg-[#0F172A] text-[10px] uppercase tracking-wider text-[#FFFFFF]/78 font-bold">
                  <th className="py-3.5 px-4">Names</th>
                  <th className="py-3.5 px-4">Contact</th>
                  <th className="py-3.5 px-4">Attendance</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {filteredVisitors.map((v) => {
                  const attendanceMark = visitorAttendanceRecords.find((record) =>
                    record.visitorId === v.id && record.attendanceDate === attendanceDate
                  )?.status;
                  const attendanceStreak = getConsecutiveSundayAttendance(visitorAttendanceRecords, v.id);
                  return (
                    <tr key={v.id} className="hover:bg-[#0F172A]/60 transition-colors align-top">
                      {/* Names Column */}
                      <td className="py-3.5 px-4">
                        <p className="font-bold text-[#FFFFFF] text-sm uppercase">{v.name}</p>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px]">
                          <span className="rounded border border-white/15 bg-[#0F172A] px-2 py-0.5 text-[10px] font-semibold text-[#FFFFFF]">
                            {v.journeyStage}
                          </span>
                          <span className="text-[#FFFFFF]/70 font-mono">{v.visitDate}</span>
                        </div>
                        <p className="mt-1 flex items-center gap-1 text-[11px] text-[#FFFFFF]/75">
                          <Shield className="w-3 h-3 text-[#2563EB]" />
                          <span>{v.assignedShepherdName || 'Unassigned'}</span>
                        </p>
                        {v.notes && (
                          <p className="mt-1 text-[11px] text-[#FFFFFF]/70 italic line-clamp-2">
                            {v.notes}
                          </p>
                        )}
                      </td>

                      {/* Contact Column */}
                      <td className="py-3.5 px-4">
                        <div className="space-y-1.5">
                          <div className="flex items-center gap-1.5 font-mono text-[#FFFFFF]">
                            <Phone className="w-3.5 h-3.5 text-[#FFFFFF]/70 shrink-0" />
                            <span>{formatGhanaianPhone(v.phone)}</span>
                          </div>
                          {v.email && (
                            <div className="flex items-center gap-1.5 text-[#FFFFFF]/78">
                              <Mail className="w-3.5 h-3.5 text-[#FFFFFF]/70 shrink-0" />
                              <span className="truncate max-w-[200px]">{v.email}</span>
                            </div>
                          )}
                          <div className="flex items-center gap-1.5 pt-1">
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
                              className="rounded-md bg-[#2563EB] hover:bg-[#1D4ED8] px-2.5 py-1 text-[11px] font-semibold text-[#FFFFFF] cursor-pointer transition-colors inline-flex items-center gap-1"
                              title="Send WhatsApp welcome message"
                            >
                              <MessageSquare className="w-3 h-3" />
                              <span>WhatsApp</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleLogContact(v)}
                              className="rounded-md border border-white/20 bg-[#0F172A] hover:bg-white/10 px-2.5 py-1 text-[11px] font-medium text-[#FFFFFF] cursor-pointer transition-colors"
                            >
                              Contacted ({v.contactAttempts})
                            </button>
                          </div>
                        </div>
                      </td>

                      {/* Attendance Column */}
                      <td className="py-3.5 px-4">
                        <div className="space-y-2">
                          <span className="inline-block rounded border border-white/15 bg-[#0F172A] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#FFFFFF]">
                            Streak: {attendanceStreak}/3
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={!isSundayDate(attendanceDate) || savingVisitorId === v.id}
                              onClick={() => void handleVisitorAttendance(v, 'Present')}
                              aria-pressed={attendanceMark === 'Present'}
                              className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold disabled:opacity-40 cursor-pointer transition-colors ${
                                attendanceMark === 'Present'
                                  ? 'border-[#2563EB] bg-[#2563EB] text-[#FFFFFF]'
                                  : 'border-white/20 bg-[#0F172A] text-[#FFFFFF]/85 hover:bg-white/10'
                              }`}
                            >
                              <Check className="mr-1 inline h-3 w-3" /> Present
                            </button>
                            <button
                              type="button"
                              disabled={!isSundayDate(attendanceDate) || savingVisitorId === v.id}
                              onClick={() => void handleVisitorAttendance(v, 'Absent')}
                              aria-pressed={attendanceMark === 'Absent'}
                              className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold disabled:opacity-40 cursor-pointer transition-colors ${
                                attendanceMark === 'Absent'
                                  ? 'border-red-400/60 bg-red-950/50 text-[#FFFFFF]'
                                  : 'border-white/20 bg-[#0F172A] text-[#FFFFFF]/85 hover:bg-white/10'
                              }`}
                            >
                              Absent
                            </button>
                          </div>
                        </div>
                      </td>

                      {/* Actions Column */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(v)}
                            className="rounded-md border border-white/20 bg-[#0F172A] hover:bg-white/10 p-2 text-[#FFFFFF] cursor-pointer transition-colors"
                            title="Edit visitor details"
                            aria-label={`Edit ${v.name}`}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={deletingVisitorId === v.id}
                            onClick={() => void handleDeleteVisitor(v)}
                            className="rounded-md border border-white/20 bg-[#0F172A] hover:bg-red-950/50 p-2 text-[#FFFFFF] cursor-pointer transition-colors disabled:opacity-50"
                            title="Delete visitor"
                            aria-label={`Delete ${v.name}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleAdvanceStage(v)}
                            className="rounded-md bg-[#2563EB] hover:bg-[#1D4ED8] px-3 py-1.5 text-[11px] font-semibold text-[#FFFFFF] cursor-pointer transition-colors inline-flex items-center gap-1"
                          >
                            <span>Next Stage</span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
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
        <div className="fixed inset-0 z-50 bg-[#060B16]/80 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            role="dialog"
            aria-modal="true"
            onSubmit={handleSaveEdit}
            className="w-full max-w-lg rounded-2xl border border-white/25 bg-[#14223D] p-6 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-white/15 pb-3">
              <div>
                <h3 className="text-base font-bold text-[#FFFFFF]">Edit Visitor Details</h3>
                <p className="text-[11px] text-[#FFFFFF]/78 mt-0.5">{editingVisitor.id}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingVisitor(null)}
                className="p-1.5 text-[#FFFFFF]/78 hover:text-[#FFFFFF] cursor-pointer"
                aria-label="Close edit dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {editError && (
              <div key={editError} data-feedback="error" className="rounded-lg  border-[#FFFFFF]/20 bg-[#111D35] p-3 text-[#FFFFFF] text-xs font-semibold" role="alert">
                {editError}
              </div>
            )}

            <div className="flex flex-col gap-4">
              <div>
                <label className="block text-[11px] font-semibold text-[#FFFFFF]/78 mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={editForm.name}
                  onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))}
                  className="w-full px-3 py-2 bg-[#0F172A] text-xs text-[#FFFFFF] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#FFFFFF]/78 mb-1">Telephone *</label>
                <input
                  type="tel"
                  required
                  value={editForm.phone}
                  onChange={(e) => setEditForm((f) => ({ ...f, phone: e.target.value }))}
                  className="w-full px-3 py-2 bg-[#0F172A] text-xs text-[#FFFFFF] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#FFFFFF]/78 mb-1">Email (optional)</label>
                <input
                  type="email"
                  value={editForm.email}
                  onChange={(e) => setEditForm((f) => ({ ...f, email: e.target.value }))}
                  className="w-full px-3 py-2 bg-[#0F172A] text-xs text-[#FFFFFF] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#FFFFFF]/78 mb-1">Visit Date</label>
                <input
                  type="date"
                  value={editForm.visitDate}
                  onChange={(e) => setEditForm((f) => ({ ...f, visitDate: e.target.value }))}
                  className="w-full px-3 py-2 bg-[#0F172A] text-xs text-[#FFFFFF] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#FFFFFF]/78 mb-1">Service Attended</label>
                <input
                  type="text"
                  value={editForm.serviceAttended}
                  onChange={(e) => setEditForm((f) => ({ ...f, serviceAttended: e.target.value }))}
                  className="w-full px-3 py-2 bg-[#0F172A] text-xs text-[#FFFFFF] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#FFFFFF]/78 mb-1">Assigned Shepherd</label>
                <select
                  value={editForm.assignedShepherdId}
                  onChange={(e) => setEditForm((f) => ({ ...f, assignedShepherdId: e.target.value }))}
                  className="w-full px-3 py-2 bg-[#0F172A] text-xs text-[#FFFFFF] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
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
                <label className="block text-[11px] font-semibold text-[#FFFFFF]/78 mb-1">Follow-Up Stage</label>
                <select
                  value={editForm.journeyStage}
                  onChange={(e) => setEditForm((f) => ({ ...f, journeyStage: e.target.value as VisitorJourney }))}
                  className="w-full px-3 py-2 bg-[#0F172A] text-xs text-[#FFFFFF] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                >
                  {[...journeySteps, 'Closed' as VisitorJourney].map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="block text-[11px] font-semibold text-[#FFFFFF]/78 mb-1">Invited By / Location</label>
                <input
                  type="text"
                  value={editForm.invitedBy}
                  onChange={(e) => setEditForm((f) => ({ ...f, invitedBy: e.target.value }))}
                  className="w-full px-3 py-2 bg-[#0F172A] text-xs text-[#FFFFFF] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[11px] font-semibold text-[#FFFFFF]/78 mb-1">Notes</label>
                <textarea
                  rows={3}
                  value={editForm.notes}
                  onChange={(e) => setEditForm((f) => ({ ...f, notes: e.target.value }))}
                  className="w-full px-3 py-2 bg-[#0F172A] text-xs text-[#FFFFFF] focus:outline-none focus:ring-2 focus:ring-[#2563EB] resize-none"
                />
              </div>
            </div>

            <div className="sticky bottom-0 flex justify-end gap-2 pt-3 bg-[#0F172A] border-t border-white/10">
              <button
                type="button"
                onClick={() => setEditingVisitor(null)}
                disabled={isSavingEdit}
                className="px-4 py-2 bg-[#0F172A] text-[#FFFFFF]/78 text-xs font-semibold cursor-pointer disabled:opacity-50"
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


