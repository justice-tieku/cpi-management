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
import { formatGhanaianPhone, getCleanDialPhone } from '../../utils/phone';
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
          <p className="text-xs text-[#a6c4eb] mt-0.5">
            Record visitors and follow up with them
          </p>
        </div>

        <button
          onClick={() => setIsModalOpen(true)}
          className="px-4 py-2 bg-[#00f0ff] hover:bg-[#3bf2ff] text-[#070c1e] text-xs font-semibold shadow-sm flex items-center gap-2 cursor-pointer transition-colors"
        >
          <UserPlus className="w-3.5 h-3.5" />
          <span>Add Visitor</span>
        </button>
      </div>

      {feedback && (
        <div className={`p-3.5 text-xs font-semibold flex items-center gap-2 ${
          feedback.isError ? 'bg-[#38141e] text-[#ff9caf]' : 'bg-emerald-950/40 text-emerald-300'
        }`}>
          <CheckCircle2 className={`w-4 h-4 shrink-0 ${feedback.isError ? 'text-[#ff9caf]' : 'text-emerald-400'}`} />
          <span>{feedback.message}</span>
        </div>
      )}

      <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-white/10 bg-[#111d44] p-4">
        <div>
          <label htmlFor="visitor-attendance-date" className="mb-1 block text-xs font-semibold text-[#a6c4eb]">Sunday attendance date</label>
          <input
            id="visitor-attendance-date"
            type="date"
            value={attendanceDate}
            max={new Date().toISOString().slice(0, 10)}
            onChange={(event) => setAttendanceDate(event.target.value)}
            className="rounded-lg bg-[#070c1e] px-3 py-2 text-sm text-white"
          />
        </div>
        {!isSundayDate(attendanceDate) && <p className="text-xs text-amber-300">Choose a Sunday to record attendance.</p>}
      </div>

      {/* Visitor Journey Pathway Card */}
      <div className="p-5 bg-[#111d44] shadow-sm space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[#00f0ff]">
          Visitor Follow-Up Steps
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
          {journeySteps.map((step, idx) => (
            <div
              key={step}
              className="p-3 bg-[#0a122e] text-center space-y-1"
            >
              <span className="text-[10px] font-mono text-[#00f0ff] block font-bold">
                Step 0{idx + 1}
              </span>
              <p className="text-xs font-semibold text-white leading-tight">
                {step}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Search and Filters */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-4 bg-[#111d44]">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-[#7b9dc7] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by name, email, or telephone..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 bg-[#070c1e] text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-[#00f0ff]"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Filter className="w-4 h-4 text-[#00f0ff] shrink-0" />
          <select
            value={filterStage}
            onChange={(e) => setFilterStage(e.target.value)}
            className="w-full sm:w-auto py-1.5 px-3 bg-[#070c1e] text-xs text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#00f0ff] cursor-pointer"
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
          <div className="p-8 text-center text-[#7b9dc7] text-xs bg-[#111d44]">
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
              className="p-4 bg-[#111d44] flex flex-col md:flex-row items-start md:items-center justify-between gap-4 transition-all"
            >
              <div className="space-y-1.5 flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h4 className="font-bold text-white text-sm">{v.name}</h4>
                  <span className="text-[10px] font-mono text-[#7b9dc7]">{v.id}</span>
                  <span className="px-2.5 py-0.5 text-[10px] font-semibold bg-[#072e54] text-[#00f0ff]">
                    {v.journeyStage}
                  </span>
                  <span className="text-[10px] text-[#a6c4eb]">
                    Attended: {v.serviceAttended} ({v.visitDate})
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-4 text-xs text-[#a6c4eb] pt-1">
                  <span className="flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-[#7b9dc7]" />
                    <span className="font-mono text-slate-300">{formatGhanaianPhone(v.phone)}</span>
                    <a
                      href={`tel:${getCleanDialPhone(v.phone)}`}
                      className="text-emerald-400 hover:text-emerald-300 ml-1 text-[11px] font-semibold"
                    >
                      Call
                    </a>
                    <a
                      href={`sms:${getCleanDialPhone(v.phone)}`}
                      className="text-[#00f0ff] hover:text-[#00f0ff] ml-1 text-[11px] font-semibold"
                    >
                      SMS
                    </a>
                  </span>
                  {v.email && (
                    <span className="flex items-center gap-1.5">
                      <Mail className="w-3.5 h-3.5 text-[#7b9dc7]" />
                      {v.email}
                    </span>
                  )}
                  <span className="flex items-center gap-1.5 text-[#00f0ff]">
                    <Shield className="w-3.5 h-3.5" />
                    Shepherd: {v.assignedShepherdName || 'Unassigned'}
                  </span>
                </div>

                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-[#a6c4eb]">
                    Sunday attendance: {attendanceMark || 'Not recorded'} · Streak {attendanceStreak}/3
                  </span>
                  <button
                    type="button"
                    disabled={!isSundayDate(attendanceDate) || savingVisitorId === v.id}
                    onClick={() => void handleVisitorAttendance(v, 'Present')}
                    aria-pressed={attendanceMark === 'Present'}
                    className={`rounded px-2.5 py-1.5 font-semibold disabled:opacity-40 ${attendanceMark === 'Present' ? 'bg-white text-black' : 'bg-[#16285a] text-white'}`}
                  >
                    <Check className="mr-1 inline h-3.5 w-3.5" /> Present
                  </button>
                  <button
                    type="button"
                    disabled={!isSundayDate(attendanceDate) || savingVisitorId === v.id}
                    onClick={() => void handleVisitorAttendance(v, 'Absent')}
                    aria-pressed={attendanceMark === 'Absent'}
                    className={`rounded px-2.5 py-1.5 font-semibold disabled:opacity-40 ${attendanceMark === 'Absent' ? 'bg-white text-black' : 'bg-[#16285a] text-white'}`}
                  >
                    Absent
                  </button>
                </div>

                {v.notes && (
                  <p className="text-[11px] text-slate-300 italic pt-1">
                    &ldquo;{v.notes}&rdquo;
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => openEditModal(v)}
                  className="px-3 py-1.5 bg-[#16285a] hover:bg-[#203a7a] text-[#00f0ff] text-xs font-semibold cursor-pointer transition-colors flex items-center gap-1"
                  title="Edit visitor details"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  disabled={deletingVisitorId === v.id}
                  onClick={() => void handleDeleteVisitor(v)}
                  className="px-3 py-1.5 bg-[#38141e] hover:bg-[#57202e] text-[#ff9caf] text-xs font-semibold cursor-pointer transition-colors flex items-center gap-1 disabled:opacity-50"
                  title="Delete visitor"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{deletingVisitorId === v.id ? 'Deleting...' : 'Delete'}</span>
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
                  className="px-3 py-1.5 bg-[#25D366] hover:bg-[#20ba59] text-white text-xs font-bold cursor-pointer transition-colors flex items-center gap-1 shadow-sm"
                  title="Send WhatsApp welcome message"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>WhatsApp</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleLogContact(v)}
                  className="px-3 py-1.5 bg-[#16285a] hover:bg-[#072e54] text-[#00f0ff] text-xs font-medium cursor-pointer transition-colors"
                >
                  Log Contact ({v.contactAttempts})
                </button>
                <button
                  type="button"
                  onClick={() => void handleAdvanceStage(v)}
                  className="px-3 py-1.5 bg-[#00f0ff] hover:bg-[#3bf2ff] text-[#070c1e] text-xs font-semibold shadow-sm cursor-pointer transition-colors flex items-center gap-1"
                >
                  <span>Advance Stage</span>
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
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-lg bg-[#111d44] border border-white/10 p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-[#16285a] pb-3">
              <div>
                <h3 className="text-base font-bold text-white">Edit Visitor Details</h3>
                <p className="text-[11px] text-[#a6c4eb] mt-0.5">{editingVisitor.id}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingVisitor(null)}
                className="p-1.5 text-[#a6c4eb] hover:text-white cursor-pointer"
                aria-label="Close edit dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {editError && (
              <div className="p-3 bg-[#38141e] text-[#ff9caf] text-xs font-semibold" role="alert">
                {editError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-[#a6c4eb] mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={editForm.name}
                  onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))}
                  className="w-full px-3 py-2 bg-[#070c1e] text-xs text-white focus:outline-none focus:ring-2 focus:ring-[#00f0ff]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#a6c4eb] mb-1">Telephone *</label>
                <input
                  type="tel"
                  required
                  value={editForm.phone}
                  onChange={(e) => setEditForm((f) => ({ ...f, phone: e.target.value }))}
                  className="w-full px-3 py-2 bg-[#070c1e] text-xs text-white focus:outline-none focus:ring-2 focus:ring-[#00f0ff]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#a6c4eb] mb-1">Email (optional)</label>
                <input
                  type="email"
                  value={editForm.email}
                  onChange={(e) => setEditForm((f) => ({ ...f, email: e.target.value }))}
                  className="w-full px-3 py-2 bg-[#070c1e] text-xs text-white focus:outline-none focus:ring-2 focus:ring-[#00f0ff]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#a6c4eb] mb-1">Visit Date</label>
                <input
                  type="date"
                  value={editForm.visitDate}
                  onChange={(e) => setEditForm((f) => ({ ...f, visitDate: e.target.value }))}
                  className="w-full px-3 py-2 bg-[#070c1e] text-xs text-white focus:outline-none focus:ring-2 focus:ring-[#00f0ff]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#a6c4eb] mb-1">Service Attended</label>
                <input
                  type="text"
                  value={editForm.serviceAttended}
                  onChange={(e) => setEditForm((f) => ({ ...f, serviceAttended: e.target.value }))}
                  className="w-full px-3 py-2 bg-[#070c1e] text-xs text-white focus:outline-none focus:ring-2 focus:ring-[#00f0ff]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#a6c4eb] mb-1">Assigned Shepherd</label>
                <select
                  value={editForm.assignedShepherdId}
                  onChange={(e) => setEditForm((f) => ({ ...f, assignedShepherdId: e.target.value }))}
                  className="w-full px-3 py-2 bg-[#070c1e] text-xs text-white focus:outline-none focus:ring-2 focus:ring-[#00f0ff]"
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
                <label className="block text-[11px] font-semibold text-[#a6c4eb] mb-1">Follow-Up Stage</label>
                <select
                  value={editForm.journeyStage}
                  onChange={(e) => setEditForm((f) => ({ ...f, journeyStage: e.target.value as VisitorJourney }))}
                  className="w-full px-3 py-2 bg-[#070c1e] text-xs text-white focus:outline-none focus:ring-2 focus:ring-[#00f0ff]"
                >
                  {[...journeySteps, 'Closed' as VisitorJourney].map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-[#a6c4eb] mb-1">Invited By / Location</label>
                <input
                  type="text"
                  value={editForm.invitedBy}
                  onChange={(e) => setEditForm((f) => ({ ...f, invitedBy: e.target.value }))}
                  className="w-full px-3 py-2 bg-[#070c1e] text-xs text-white focus:outline-none focus:ring-2 focus:ring-[#00f0ff]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-[#a6c4eb] mb-1">Notes</label>
                <textarea
                  rows={3}
                  value={editForm.notes}
                  onChange={(e) => setEditForm((f) => ({ ...f, notes: e.target.value }))}
                  className="w-full px-3 py-2 bg-[#070c1e] text-xs text-white focus:outline-none focus:ring-2 focus:ring-[#00f0ff] resize-none"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[#16285a]">
              <button
                type="button"
                onClick={() => setEditingVisitor(null)}
                disabled={isSavingEdit}
                className="px-4 py-2 bg-[#16285a] text-[#a6c4eb] text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSavingEdit}
                className="px-4 py-2 bg-[#00f0ff] hover:bg-[#3bf2ff] text-[#070c1e] text-xs font-bold cursor-pointer disabled:opacity-50"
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


