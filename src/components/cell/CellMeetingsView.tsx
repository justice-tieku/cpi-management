import React, { useState } from 'react';
import {
  BookOpen,
  Users,
  CircleDollarSign,
  CalendarDays,
  Plus,
  X,
  CheckCircle2,
  Clock,
  FileText,
  TrendingUp,
  Edit3,
  Trash2
} from 'lucide-react';
import { useCMS } from '../../context/CMSContext';
import { validateText, validateAmount, validateCount, validateDateNotFuture } from '../../utils/validation';

const inputCls =
  'w-full bg-[#0F172A]    px-3 py-2 text-sm text-[#FFFFFF]/78 placeholder-[#FFFFFF]/78 focus:outline-none focus:ring-2 focus:ring-[#2563EB] transition-colors';
const labelCls = 'block text-xs text-[#FFFFFF]/78 mb-1 font-medium';

export const CellMeetingsView: React.FC = () => {
  const {
    currentUser,
    visibleMembers,
    visibleCellMeetings,
    attendanceRecords,
    recordCellMeeting,
    updateCellMeeting,
    deleteCellMeeting,
    batchSaveAttendance
  } = useCMS();
  const isPastor = currentUser.role === 'pastor';

  const [showForm, setShowForm] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [selectedAttendeeIds, setSelectedAttendeeIds] = useState<string[]>([]);
  const [memberSearch, setMemberSearch] = useState('');
  const [form, setForm] = useState({
    date: new Date().toISOString().split('T')[0],
    topic: '',
    attendeesCount: '',
    offeringAmount: '',
    notes: ''
  });
  const [error, setError] = useState('');

  const getAttendeesForMeeting = (mtg: { date: string; cellName: string; attendeeMemberIds?: string[] }) => {
    if (mtg.attendeeMemberIds && mtg.attendeeMemberIds.length > 0) {
      return mtg.attendeeMemberIds;
    }
    return attendanceRecords
      .filter(
        (a) =>
          a.serviceCategory === 'cell' &&
          a.serviceDate === mtg.date &&
          a.cellGroup === mtg.cellName &&
          a.status === 'Present'
      )
      .map((a) => a.memberId);
  };

  const toggleAttendee = (memberId: string) => {
    setSelectedAttendeeIds((prev) => {
      const next = prev.includes(memberId)
        ? prev.filter((id) => id !== memberId)
        : [...prev, memberId];
      setForm((f) => ({ ...f, attendeesCount: String(next.length) }));
      return next;
    });
  };

  // KPIs derived from visible meetings
  const totalMeetings = visibleCellMeetings.length;
  const totalOffering = visibleCellMeetings.reduce((sum, m) => sum + (m.offeringAmount || 0), 0);
  const totalAttendees = visibleCellMeetings.reduce((sum, m) => sum + (m.attendeesCount || 0), 0);
  const avgAttendees =
    totalMeetings > 0 ? Math.round(totalAttendees / totalMeetings) : 0;

  const handleDeleteMeeting = async (meetingId: string, topic: string) => {
    if (!window.confirm(`Delete "${topic}"? This cannot be undone.`)) return;
    setDeletingId(meetingId);
    const result = await deleteCellMeeting(meetingId);
    setDeletingId(null);
    if (!result.success) setError(result.error || 'Unable to delete meeting.');
  };

  const handleSubmit = async () => {
    const errors: string[] = [];
    const topicErr = validateText(form.topic, 'Topic', 2, 200);
    if (topicErr) errors.push(topicErr);
    const dateErr = validateDateNotFuture(form.date, 'Meeting date');
    if (dateErr) errors.push(dateErr);
    if (!form.attendeesCount.trim()) {
      errors.push('Number of attendees is required.');
    } else {
      const countErr = validateCount(form.attendeesCount);
      if (countErr) errors.push(countErr);
    }
    const amountErr = validateAmount(form.offeringAmount === '' ? '0' : form.offeringAmount, true);
    if (amountErr) errors.push(amountErr);
    if (errors.length > 0) {
      setError(errors.join(' '));
      return;
    }
    setError('');
    setIsSubmitting(true);

    try {
      const payload = {
        date: form.date,
        topic: form.topic.trim(),
        attendeesCount: Number(form.attendeesCount),
        attendeeMemberIds: selectedAttendeeIds,
        offeringAmount: Number(form.offeringAmount) || 0,
        notes: form.notes.trim()
      };
      const result = editingId
        ? await updateCellMeeting(editingId, payload)
        : await recordCellMeeting(payload);

      if (result.success) {
        if (visibleMembers.length > 0) {
          const attendancePayload = visibleMembers.map((m) => ({
            memberId: m.id,
            status: (selectedAttendeeIds.includes(m.id) ? 'Present' : 'Absent') as 'Present' | 'Absent',
            date: form.date
          }));
          await batchSaveAttendance(attendancePayload, 'Cell Meeting', 'cell');
        }
        setForm({
          date: new Date().toISOString().split('T')[0],
          topic: '',
          attendeesCount: '',
          offeringAmount: '',
          notes: ''
        });
        setSelectedAttendeeIds([]);
        setMemberSearch('');
        setSubmitted(true);
        setEditingId(null);
        setShowForm(false);
        setTimeout(() => setSubmitted(false), 4000);
      } else {
        setError(result.error || 'Unable to save the record. Please try again.');
      }
    } catch (err: any) {
      setError('Unable to save the record. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="p-6 space-y-6">
      {/* Page header row */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-[#FFFFFF]">
            {isPastor ? 'All Shepherd Meetings' : 'My Shepherd Meetings'}
          </h2>
          <p className="text-xs text-[#FFFFFF]/78 mt-0.5">
            {isPastor
              ? 'Weekly shepherd fellowship logs & offerings'
              : `${currentUser.assignedCell} meetings & offerings`}
          </p>
        </div>
        {!isPastor && (
          <button
            onClick={() => {
              setEditingId(null);
              setSelectedAttendeeIds([]);
              setMemberSearch('');
              setForm({ date: new Date().toISOString().split('T')[0], topic: '', attendeesCount: '0', offeringAmount: '', notes: '' });
              setShowForm(true);
              setSubmitted(false);
            }}
            className="flex items-center gap-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-[#FFFFFF] text-xs font-semibold px-4 py-2 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Record Meeting
          </button>
        )}
      </div>

      {/* Success banner */}
      {submitted && (
        <div className="flex items-center gap-2 bg-[#0F172A]/30 text-[#FFFFFF] px-4 py-3 text-sm">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          Cell meeting recorded and offering submitted to the finance ledger.
        </div>
      )}

      {/* KPI Cards */}
      <div data-tour="cell-meetings-main" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: 'Meetings Held',
            value: totalMeetings,
            icon: CalendarDays,
            color: 'purple'
          },
          {
            label: 'Total Offering',
            value: `GH₵ ${totalOffering.toLocaleString(undefined, { minimumFractionDigits: 2 })}`,
            icon: CircleDollarSign,
            color: 'amber'
          },
          {
            label: 'Total Attendees',
            value: totalAttendees,
            icon: Users,
            color: 'indigo'
          },
          {
            label: 'Avg. Attendance',
            value: avgAttendees,
            icon: TrendingUp,
            color: 'emerald'
          }
        ].map((kpi) => {
          const Icon = kpi.icon;
          const colorMap: Record<string, string> = {
            purple: 'bg-[#0F172A]  text-[#2563EB]',
            amber: 'bg-[#0F172A]/20  text-[#FFFFFF]',
            indigo: 'bg-[#0F172A]/20  text-[#FFFFFF]',
            emerald: 'bg-[#0F172A]/20  text-[#FFFFFF]'
          };
          return (
            <div
              key={kpi.label}
              className="rounded-xl border border-white/25 bg-[#111D35] p-4 flex items-center gap-3"
            >
              <div className={`w-10 h-10  flex items-center justify-center  ${colorMap[kpi.color]}`}>
                <Icon className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[10px] text-[#FFFFFF]/78 uppercase tracking-wider">{kpi.label}</p>
                <p className="text-lg font-bold text-[#FFFFFF] mt-0.5">{kpi.value}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Meeting log */}
      <div className="rounded-2xl border border-white/30 bg-[#111D35] overflow-hidden">
        <div className="px-5 py-4 flex items-center gap-2 border-b border-white/20">
          <BookOpen className="w-4 h-4 text-[#2563EB]" />
          <span className="text-sm font-semibold text-[#FFFFFF]">Meeting Log</span>
          <span className="ml-auto text-xs text-[#FFFFFF]/78">{visibleCellMeetings.length} records</span>
        </div>

        {visibleCellMeetings.length === 0 ? (
          <div className="m-4 rounded-xl border border-white/25 bg-[#0F172A] flex flex-col items-center justify-center py-16 text-[#FFFFFF]/78">
            <BookOpen className="w-8 h-8 mb-2 opacity-40" />
            <p className="text-sm">No data recorded yet</p>
          </div>
        ) : (
          <div className=" divide-[#0F172A]">
            {visibleCellMeetings.map((mtg) => (
              <div key={mtg.id} className="px-5 py-4 flex items-start gap-4 hover:bg-[#0F172A] transition-colors">
                {/* Date column */}
                <div className="shrink-0 w-16 text-center">
                  <div className="text-xs font-bold text-[#2563EB] uppercase">
                    {new Date(mtg.date).toLocaleDateString('en-GB', { month: 'short' })}
                  </div>
                  <div className="text-xl font-bold text-[#FFFFFF] leading-tight">
                    {new Date(mtg.date).getDate()}
                  </div>
                  <div className="text-[10px] text-[#FFFFFF]/78">
                    {new Date(mtg.date).getFullYear()}
                  </div>
                </div>

                {/* Details */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2 flex-wrap">
                    <p className="text-sm font-semibold text-[#FFFFFF]">{mtg.topic}</p>
                    {isPastor && (
                      <span className="text-[10px] bg-[#0F172A] text-[#FFFFFF]/78 px-2 py-0.5 shrink-0">
                        {mtg.cellName}
                      </span>
                    )}
                  </div>
                  {mtg.notes && (
                    <p className="text-xs text-[#FFFFFF]/78 mt-1 line-clamp-2">{mtg.notes}</p>
                  )}
                  {(() => {
                    const presentIds = getAttendeesForMeeting(mtg);
                    if (presentIds.length === 0) return null;
                    const names = presentIds
                      .map((id) => visibleMembers.find((m) => m.id === id))
                      .filter(Boolean)
                      .map((m) => `${m!.firstName} ${m!.lastName}`);
                    if (names.length === 0) return null;
                    return (
                      <p className="text-[11px] text-[#60A5FA] mt-1.5">
                        Present: {names.join(', ')}
                      </p>
                    );
                  })()}
                  <div className="flex items-center gap-4 mt-2 flex-wrap">
                    <span className="flex items-center gap-1 text-xs text-[#FFFFFF]/78">
                      <Users className="w-3 h-3 text-[#FFFFFF]" />
                      {mtg.attendeesCount} attendees
                    </span>
                    <span className="flex items-center gap-1 text-xs text-[#FFFFFF]/78">
                      <CircleDollarSign className="w-3 h-3 text-[#FFFFFF]" />
                      GH₵ {(mtg.offeringAmount || 0).toFixed(2)} offering
                    </span>
                    {isPastor && (
                      <span className="flex items-center gap-1 text-xs text-[#FFFFFF]/78">
                        <FileText className="w-3 h-3 text-[#FFFFFF]/78" />
                        {mtg.shepherdName}
                      </span>
                    )}
                  </div>
                </div>
                {!isPastor && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      title="Edit meeting"
                      onClick={() => {
                        setEditingId(mtg.id);
                        const existingIds = getAttendeesForMeeting(mtg);
                        setSelectedAttendeeIds(existingIds);
                        setMemberSearch('');
                        setForm({
                          date: mtg.date,
                          topic: mtg.topic,
                          attendeesCount: String(mtg.attendeesCount),
                          offeringAmount: String(mtg.offeringAmount || 0),
                          notes: mtg.notes || ''
                        });
                        setShowForm(true);
                      }}
                      className="p-1.5 text-[#FFFFFF]/78 hover:text-[#2563EB] hover:bg-[#0F172A]"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Delete meeting"
                      disabled={deletingId === mtg.id}
                      onClick={() => handleDeleteMeeting(mtg.id, mtg.topic)}
                      className="p-1.5 text-[#FFFFFF] hover:text-[#FFFFFF] hover:bg-[#0F172A]/40 disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Assigned Cell Members Roster */}
      {!isPastor && (
        <div className="rounded-2xl border border-white/25 bg-[#111D35] overflow-hidden">
          <div className="px-5 py-4 flex items-center justify-between border-b border-white/15">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[#2563EB]" />
              <span className="text-sm font-semibold text-[#FFFFFF]">
                Assigned Members ({visibleMembers.length})
              </span>
            </div>
            <span className="text-xs text-[#FFFFFF]/70">
              {currentUser.assignedCell}
            </span>
          </div>
          {visibleMembers.length === 0 ? (
            <div className="p-6 text-center text-xs text-[#FFFFFF]/70">
              No members assigned to this cell yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 p-4">
              {visibleMembers.map((m) => (
                <div
                  key={m.id}
                  className="rounded-xl border border-white/15 bg-[#0F172A]/70 px-3.5 py-2.5 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#FFFFFF] truncate">
                      {m.firstName} {m.lastName}
                    </p>
                    <p className="text-[11px] text-[#FFFFFF]/65 font-mono truncate">
                      {m.phone || 'No phone'}
                    </p>
                  </div>
                  <span className="rounded border border-white/15 bg-[#17212D] px-2 py-0.5 text-[10px] text-[#FFFFFF]/80 shrink-0">
                    {m.spiritualStage}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Record Meeting Modal */}
      {showForm && !isPastor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#060B16]/80 backdrop-blur-sm">
          <div role="dialog" aria-modal="true" className="rounded-2xl border border-white/25 bg-[#14223D] w-full max-w-lg max-h-[92vh] overflow-y-auto shadow-2xl">
            {/* Modal header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/15">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#2563EB]" />
                <h3 className="text-sm font-bold text-[#FFFFFF]">{editingId ? 'Edit Cell Meeting' : 'Record Cell Meeting'}</h3>
              </div>
              <button
                onClick={() => { setShowForm(false); setEditingId(null); setError(''); }}
                className="text-[#FFFFFF]/78 hover:text-[#FFFFFF] transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form */}
            <div className="p-5 flex flex-col gap-4">
              {/* Cell name (read-only) */}
              <div>
                <label className={labelCls}>Shepherd Group</label>
                <div className="bg-[#0F172A] px-3 py-2 text-sm text-[#FFFFFF]/78">
                  {currentUser.assignedCell}
                </div>
              </div>

              {/* Date */}
              <div>
                <label className={labelCls}>Meeting Date *</label>
                <input
                  type="date"
                  className={inputCls}
                  value={form.date}
                  onChange={(e) => setForm({ ...form, date: e.target.value })}
                />
              </div>

              {/* Topic */}
              <div>
                <label className={labelCls}>Meeting Topic / Bible Study *</label>
                <input
                  type="text"
                  placeholder="e.g. Walking in the Spirit — Romans 8"
                  className={inputCls}
                  value={form.topic}
                  onChange={(e) => setForm({ ...form, topic: e.target.value })}
                />
              </div>

              {/* Member Attendance Checklist */}
              {visibleMembers.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className={labelCls}>
                      Member Attendance ({selectedAttendeeIds.length} present)
                    </label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const allIds = visibleMembers.map((m) => m.id);
                          setSelectedAttendeeIds(allIds);
                          setForm((f) => ({ ...f, attendeesCount: String(allIds.length) }));
                        }}
                        className="text-[11px] font-semibold text-[#60A5FA] hover:underline cursor-pointer"
                      >
                        Mark All Present
                      </button>
                      {selectedAttendeeIds.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedAttendeeIds([]);
                            setForm((f) => ({ ...f, attendeesCount: '0' }));
                          }}
                          className="text-[11px] font-semibold text-[#FFFFFF]/70 hover:text-[#FFFFFF] cursor-pointer"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>
                  <input
                    type="text"
                    value={memberSearch}
                    onChange={(e) => setMemberSearch(e.target.value)}
                    placeholder="Filter assigned members..."
                    className={inputCls}
                  />
                  <div className="max-h-44 overflow-y-auto rounded-xl border border-white/15 bg-[#0F172A]/80 divide-y divide-white/10">
                    {visibleMembers
                      .filter((m) => {
                        const q = memberSearch.trim().toLowerCase();
                        if (!q) return true;
                        return `${m.firstName} ${m.lastName}`.toLowerCase().includes(q);
                      })
                      .map((m) => {
                        const isPresent = selectedAttendeeIds.includes(m.id);
                        return (
                          <label
                            key={m.id}
                            className="flex items-center justify-between gap-3 px-3 py-2 hover:bg-[#14223D]/70 cursor-pointer"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <input
                                type="checkbox"
                                checked={isPresent}
                                onChange={() => toggleAttendee(m.id)}
                                className="h-4 w-4 shrink-0 cursor-pointer"
                              />
                              <span className="text-xs font-semibold text-[#FFFFFF] truncate">
                                {m.firstName} {m.lastName}
                              </span>
                            </div>
                            <span
                              className={`text-[10px] font-semibold px-2 py-0.5 rounded ${
                                isPresent
                                  ? 'bg-[#2563EB]/20 text-[#60A5FA]'
                                  : 'bg-[#17212D] text-[#FFFFFF]/60'
                              }`}
                            >
                              {isPresent ? 'Present' : 'Absent'}
                            </span>
                          </label>
                        );
                      })}
                  </div>
                </div>
              )}

              {/* Attendees + Offering */}
              <div className="flex flex-col gap-4">
                <div>
                  <label className={labelCls}>Number of Attendees *</label>
                  <input
                    type="number"
                    min="0"
                    placeholder="0"
                    className={inputCls}
                    value={form.attendeesCount}
                    onChange={(e) => setForm({ ...form, attendeesCount: e.target.value })}
                  />
                </div>
                <div>
                  <label className={labelCls}>Offering Amount (GH₵)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="0.00"
                    className={inputCls}
                    value={form.offeringAmount}
                    onChange={(e) => setForm({ ...form, offeringAmount: e.target.value })}
                  />
                </div>
              </div>

              {/* Notes */}
              <div>
                <label className={labelCls}>Notes / Observations</label>
                <textarea
                  rows={3}
                  placeholder="Prayer points, testimonies, new converts, key observations…"
                  className={`${inputCls} resize-none`}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                />
              </div>

              {error && (
                <p className="text-sm px-3 py-2 md:col-span-2" role="alert">
                  {error}
                </p>
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-end gap-3 px-5 py-4 sticky bottom-0 bg-[#0F172A]">
              <button
                onClick={() => { setShowForm(false); setError(''); }}
                className="text-xs font-medium text-[#FFFFFF]/78 hover:text-[#FFFFFF] px-4 py-2 hover:bg-[#0F172A] transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleSubmit}
                disabled={isSubmitting}
                className="flex items-center gap-2 bg-[#2563EB] hover:bg-[#2563EB] text-[#FFFFFF] text-xs font-semibold px-5 py-2 transition-colors disabled:opacity-50"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{isSubmitting ? 'Saving...' : editingId ? 'Save Changes' : 'Save Meeting Record'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};



