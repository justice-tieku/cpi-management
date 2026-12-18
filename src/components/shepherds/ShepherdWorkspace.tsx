import React, { useEffect, useState } from 'react';
import {
  Phone,
  MessageSquare,
  CheckCircle2,
  Clock,
  Send,
  AlertCircle,
  Filter,
  Trash2
} from 'lucide-react';
import { useCMS } from '../../context/CMSContext';
import { CareTouchpointType } from '../../types/cms';
import { DirectOutreachModal } from '../common/DirectOutreachModal';

const TOUCHPOINT_TYPES: CareTouchpointType[] = [
  'Phone Call',
  'Home Visit',
  'Prayer Request',
  'Welfare Check',
  'Counseling',
  'General Care Note'
];

export const ShepherdWorkspace: React.FC = () => {
  const {
    currentUser,
    visibleTasks,
    visibleMembers,
    visibleCareNotes,
    addCareNote,
    deleteCareNote,
    updateTaskStatus,
    shepherds,
    redListMembers,
    criticalAbsenteeMembers
  } = useCMS();
  const isPastor = currentUser.role === 'pastor';

  const [activeTab, setActiveTab] = useState<'tasks' | 'notes'>('tasks');
  const [selectedShepherdFilter, setSelectedShepherdFilter] = useState('all');
  const [outreachTarget, setOutreachTarget] = useState<{
    isOpen: boolean;
    name: string;
    phone: string;
    category: 'red_list_1' | 'red_list_2' | 'critical' | 'first_timer' | 'custom';
    consecutiveMissed: number;
    cellGroup?: string;
  }>({
    isOpen: false,
    name: '',
    phone: '',
    category: 'custom',
    consecutiveMissed: 0
  });
  const [newNote, setNewNote] = useState('');
  const [touchpointType, setTouchpointType] = useState<CareTouchpointType>('Phone Call');
  const [noteDate, setNoteDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [selectedMemberId, setSelectedMemberId] = useState(visibleMembers[0]?.id || '');
  const [isSavingNote, setIsSavingNote] = useState(false);

  useEffect(() => {
    if (!selectedMemberId && visibleMembers.length > 0) {
      setSelectedMemberId(visibleMembers[0].id);
    }
  }, [selectedMemberId, visibleMembers]);

  // Filter tasks if pastor wants to see a specific shepherd
  const displayedTasks = visibleTasks.filter((t) => {
    if (!isPastor || selectedShepherdFilter === 'all') return true;
    return t.shepherdId === selectedShepherdFilter;
  });

  const [noteNotice, setNoteNotice] = useState<{ message: string; isError: boolean } | null>(null);

  const openTasksCount = displayedTasks.filter((t) => t.status === 'Open').length;

  const handleToggleTask = async (taskId: string, currentStatus: string) => {
    await updateTaskStatus(
      taskId,
      currentStatus === 'Completed' ? 'Open' : 'Completed'
    );
  };

  const handleAddNote = async () => {
    if (!selectedMemberId) {
      setNoteNotice({ message: 'Select a member before adding a note.', isError: true });
      return;
    }
    if (!newNote.trim()) {
      setNoteNotice({ message: 'Note cannot be empty. Type what you want to record.', isError: true });
      return;
    }
    setIsSavingNote(true);
    setNoteNotice(null);
    const res = await addCareNote({
      memberId: selectedMemberId,
      touchpointType,
      noteDate,
      content: newNote.trim()
    });
    setIsSavingNote(false);
    if (!res.success) {
      setNoteNotice({ message: res.error || 'Unable to save touchpoint note.', isError: true });
      return;
    }
    setNewNote('');
    setNoteNotice({ message: 'Touchpoint note saved.', isError: false });
    setTimeout(() => setNoteNotice(null), 3000);
  };

  const handleDeleteNote = async (noteId: string) => {
    const res = await deleteCareNote(noteId);
    if (!res.success) {
      setNoteNotice({ message: res.error || 'Unable to delete touchpoint note.', isError: true });
    }
  };

  return (
    <div className="p-6 md:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 rounded-2xl border border-white/20 bg-[#111D35] p-5 shadow-lg">
        <div>
          <h2 className="text-xl font-bold text-[#FFFFFF] tracking-tight">
            {isPastor ? 'Church-Wide Care & Member Touchpoints' : `${currentUser.name} — Care Console`}
          </h2>
          <p className="text-xs text-[#FFFFFF]/78 mt-0.5">
            {isPastor
              ? 'Member care tasks & follow-ups'
              : `${currentUser.assignedCell} care tasks & visits`}
          </p>
        </div>

        {isPastor && (
          <div className="flex items-center gap-2">
            <Filter className="w-3.5 h-3.5 text-[#FFFFFF]/78" />
            <select
              value={selectedShepherdFilter}
              onChange={(e) => setSelectedShepherdFilter(e.target.value)}
              className="px-3 py-1.5 bg-[#0F172A] text-xs text-[#FFFFFF]/78 focus:outline-none focus:ring-2 focus:ring-[#2563EB] cursor-pointer"
            >
              <option value="all">All Shepherds</option>
              {shepherds.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.cell})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Red List Follow-up Alert Bar */}
      {redListMembers.length > 0 && (
        <div className="p-4 bg-[#0F172A] text-[#FFFFFF] text-xs flex items-center justify-between gap-3 shadow-md">
          <div className="flex items-center gap-3">
            <span className="w-2 h-2 bg-[#FFFFFF]" />
            <div>
              <p className="font-bold text-[#FFFFFF] text-sm">
                Sunday Red List ({redListMembers.length} Members Awaiting Check-in)
              </p>
              <p className="text-[#FFFFFF]/78 mt-0.5">
                {redListMembers.map((r) => `${r.memberName} (${r.consecutiveMissedSundays} missed)`).join(' • ')} — Check-in required.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div data-tour="care-tabs" className="flex flex-wrap items-center gap-3 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('tasks')}
          className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition-all cursor-pointer ${
            activeTab === 'tasks'
              ? 'border-[#2563EB] bg-[#2563EB] text-[#FFFFFF] shadow-md'
              : 'border-white/25 bg-[#17212D] text-[#FFFFFF]/90 hover:border-white/50 hover:bg-[#1E2B3A] hover:text-[#FFFFFF]'
          }`}
        >
          <CheckCircle2 className="w-4 h-4" />
          <span>Follow-Up Tasks ({openTasksCount} Pending)</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('notes')}
          className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition-all cursor-pointer ${
            activeTab === 'notes'
              ? 'border-[#2563EB] bg-[#2563EB] text-[#FFFFFF] shadow-md'
              : 'border-white/25 bg-[#17212D] text-[#FFFFFF]/90 hover:border-white/50 hover:bg-[#1E2B3A] hover:text-[#FFFFFF]'
          }`}
        >
          <MessageSquare className="w-4 h-4" />
          <span>Care Notes &amp; Touchpoints</span>
        </button>
      </div>

      {/* Content */}
      {activeTab === 'tasks' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Tasks Column */}
          <div className="lg:col-span-8 rounded-2xl border border-white/20 bg-[#111D35] p-5 shadow-lg space-y-3">
            <div className="flex items-center justify-between border-b border-white/15 pb-3">
              <h3 className="text-xs font-bold text-[#FFFFFF] uppercase tracking-wider">
                Follow-Up Queue ({displayedTasks.length})
              </h3>
              <span className="text-[11px] font-mono text-[#FFFFFF]/75">
                {openTasksCount} Open
              </span>
            </div>
            {displayedTasks.length === 0 ? (
              <div className="rounded-xl border border-white/10 p-10 bg-[#0F172A] text-center text-[#FFFFFF]/78 text-xs">
                No follow-up tasks recorded yet
              </div>
            ) : (
              displayedTasks.map((task) => (
                <div
                  key={task.id}
                  className={`rounded-xl border border-white/15 p-4 transition-colors ${
                    task.status === 'Completed'
                      ? 'bg-[#0F172A]/60 opacity-65'
                      : 'bg-[#0F172A]'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <button
                        type="button"
                        onClick={() => handleToggleTask(task.id, task.status)}
                        aria-label={`Mark ${task.memberName} task ${task.status === 'Completed' ? 'open' : 'completed'}`}
                        className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                          task.status === 'Completed'
                            ? 'border-[#2563EB] bg-[#2563EB] text-[#FFFFFF]'
                            : 'border-white/30 bg-[#17212D] hover:border-white/60'
                        }`}
                      >
                        {task.status === 'Completed' && <CheckCircle2 className="w-3.5 h-3.5" />}
                      </button>

                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-[#FFFFFF] text-xs uppercase">
                            {task.memberName}
                          </span>
                          <span className="rounded border border-white/15 text-[10px] font-semibold px-2 py-0.5 bg-[#111D35] text-[#FFFFFF]">
                            {task.taskType}
                          </span>
                          {isPastor && (
                            <span className="text-[10px] text-[#FFFFFF]/78">
                              by {task.shepherdName}
                            </span>
                          )}
                        </div>
                        {task.notes && <p className="text-xs text-[#FFFFFF]/78 mt-1">{task.notes}</p>}
                        <p className="text-[10px] text-[#FFFFFF]/78 flex items-center gap-1 mt-2">
                          <Clock className="w-3 h-3" />
                          Due: {task.dueDate || 'Not set'} • Action: {task.nextAction || 'Follow-up'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          const memberMatch = visibleMembers.find(
                            (m) => m.id === task.memberId || `${m.firstName} ${m.lastName}` === task.memberName
                          );
                          const memberPhone = memberMatch?.phone || '+233 24 123 4567';
                          const red = redListMembers.find((r) => r.memberId === task.memberId);
                          const crit = criticalAbsenteeMembers.find((c) => c.memberId === task.memberId);
                          const cat = crit
                            ? 'critical'
                            : red?.consecutiveMissedSundays === 2
                            ? 'red_list_2'
                            : red?.consecutiveMissedSundays === 1
                            ? 'red_list_1'
                            : task.taskType === 'First-Timer Welcome'
                            ? 'first_timer'
                            : 'custom';
                          setOutreachTarget({
                            isOpen: true,
                            name: task.memberName,
                            phone: memberPhone,
                            category: cat,
                            consecutiveMissed: red ? red.consecutiveMissedSundays : crit ? crit.consecutiveMissedSundays : 0,
                            cellGroup: memberMatch?.cellGroup
                          });
                        }}
                        className="rounded-md px-2.5 py-1 bg-[#2563EB] hover:bg-[#1D4ED8] text-[#FFFFFF] text-[10px] font-bold cursor-pointer transition-colors flex items-center gap-1 shadow-sm"
                        title="Send WhatsApp message"
                      >
                        <MessageSquare className="w-3 h-3" />
                        <span>WhatsApp</span>
                      </button>

                      <span className="rounded border border-white/15 bg-[#111D35] text-[10px] font-semibold px-2 py-0.5 text-[#FFFFFF]">
                        {task.status}
                      </span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Right Action Column */}
          <div className="lg:col-span-4">
            <div className="rounded-2xl border border-white/20 p-5 bg-[#111D35] shadow-lg space-y-3">
              <h3 className="text-xs font-bold text-[#FFFFFF] uppercase tracking-wider border-b border-white/15 pb-3">
                Flock Contact &amp; Quick Reach
              </h3>
              <p className="text-[11px] text-[#FFFFFF]/78">
                Call or message assigned members directly to provide encouragement and care.
              </p>

              <div className="space-y-2 pt-1 max-h-80 overflow-y-auto">
                {visibleMembers.length === 0 ? (
                  <div className="py-4 text-center text-[#FFFFFF]/78 text-xs">
                    No members assigned yet
                  </div>
                ) : (
                  visibleMembers.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-xl border border-white/15 p-3 bg-[#0F172A] flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[#FFFFFF] uppercase">
                        {m.firstName} {m.lastName}
                      </p>
                      <p className="text-[10px] text-[#FFFFFF]/78 font-mono">{m.phone}</p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          const red = redListMembers.find((r) => r.memberId === m.id);
                          const crit = criticalAbsenteeMembers.find((c) => c.memberId === m.id);
                          const cat = crit
                            ? 'critical'
                            : red?.consecutiveMissedSundays === 2
                            ? 'red_list_2'
                            : red?.consecutiveMissedSundays === 1
                            ? 'red_list_1'
                            : 'custom';
                          setOutreachTarget({
                            isOpen: true,
                            name: `${m.firstName} ${m.lastName}`,
                            phone: m.phone,
                            category: cat,
                            consecutiveMissed: red ? red.consecutiveMissedSundays : crit ? crit.consecutiveMissedSundays : 0,
                            cellGroup: m.cellGroup
                          });
                        }}
                        className="rounded-md p-1.5 bg-[#2563EB] hover:bg-[#1D4ED8] text-[#FFFFFF] transition-colors cursor-pointer"
                        title="WhatsApp Outreach"
                      >
                        <MessageSquare className="w-3 h-3" />
                      </button>
                      <a
                        href={`tel:${m.phone}`}
                        className="rounded-md border border-white/15 p-1.5 bg-[#17212D] text-[#FFFFFF]/80 hover:text-[#FFFFFF] transition-colors"
                        title="Voice Call"
                      >
                        <Phone className="w-3 h-3" />
                      </a>
                      <a
                        href={`sms:${m.phone}`}
                        className="rounded-md border border-white/15 p-1.5 bg-[#17212D] text-[#FFFFFF]/80 hover:text-[#FFFFFF] transition-colors"
                        title="SMS Message"
                      >
                        <Send className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                )))}
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Notes Tab */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 rounded-2xl border border-white/20 bg-[#111D35] p-5 shadow-lg space-y-3">
            <div className="flex items-center justify-between border-b border-white/15 pb-3">
              <h3 className="text-xs font-bold text-[#FFFFFF] uppercase tracking-wider">
                Care Notes &amp; Touchpoints ({visibleCareNotes.length})
              </h3>
            </div>
            {visibleCareNotes.length === 0 ? (
              <div className="rounded-xl border border-white/10 p-8 bg-[#0F172A] text-center text-[#FFFFFF]/78 text-xs">
                No care notes recorded yet
              </div>
            ) : (
              visibleCareNotes.map((n) => (
                <div key={n.id} className="rounded-xl border border-white/15 p-4 bg-[#0F172A] space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-[#FFFFFF] uppercase">{n.memberName}</span>
                      <span className="rounded border border-white/15 bg-[#111D35] px-2 py-0.5 text-[10px] font-semibold text-[#FFFFFF]">
                        {n.touchpointType}
                      </span>
                      <span className="text-[10px] text-[#FFFFFF]/70">by {n.shepherdName}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[10px] text-[#FFFFFF]/78 font-mono">{n.noteDate}</span>
                      <button
                        type="button"
                        onClick={() => void handleDeleteNote(n.id)}
                        className="rounded p-1 text-[#FFFFFF]/65 hover:text-red-300 transition-colors cursor-pointer"
                        title="Delete care note"
                        aria-label={`Delete note for ${n.memberName}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-[#FFFFFF]/85 leading-relaxed">{n.content}</p>
                </div>
              ))
            )}
          </div>

          <div className="lg:col-span-5 rounded-2xl border border-white/20 p-5 bg-[#111D35] shadow-lg space-y-3 h-fit">
            <h3 className="text-xs font-bold text-[#FFFFFF] uppercase tracking-wider border-b border-white/15 pb-3">
              Log Member Touchpoint / Care Note
            </h3>
            <div>
              <label className="text-[10px] font-semibold text-[#FFFFFF]/78 block mb-1">
                Select Flock Member
              </label>
              <select
                value={selectedMemberId}
                onChange={(e) => setSelectedMemberId(e.target.value)}
                className="w-full rounded-lg border border-white/20 px-3 py-2 bg-[#0F172A] text-xs text-[#FFFFFF] focus:outline-none focus:ring-2 focus:ring-[#2563EB] cursor-pointer"
              >
                {visibleMembers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.firstName} {m.lastName} ({m.cellGroup})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[10px] font-semibold text-[#FFFFFF]/78 block mb-1">
                  Touchpoint Type
                </label>
                <select
                  value={touchpointType}
                  onChange={(e) => setTouchpointType(e.target.value as CareTouchpointType)}
                  className="w-full rounded-lg border border-white/20 px-3 py-2 bg-[#0F172A] text-xs text-[#FFFFFF] focus:outline-none focus:ring-2 focus:ring-[#2563EB] cursor-pointer"
                >
                  {TOUCHPOINT_TYPES.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[10px] font-semibold text-[#FFFFFF]/78 block mb-1">
                  Date
                </label>
                <input
                  type="date"
                  value={noteDate}
                  max={new Date().toISOString().split('T')[0]}
                  onChange={(e) => setNoteDate(e.target.value)}
                  className="w-full rounded-lg border border-white/20 px-3 py-2 bg-[#0F172A] text-xs text-[#FFFFFF] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
              </div>
            </div>

            <div>
              <label className="text-[10px] font-semibold text-[#FFFFFF]/78 block mb-1">
                Touchpoint Details / Prayer Request
              </label>
              <textarea
                rows={4}
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                placeholder="Enter pastoral care notes, prayer points, visitation outcomes..."
                className="w-full rounded-lg border border-white/20 p-3 bg-[#0F172A] text-xs text-[#FFFFFF] placeholder-[#FFFFFF]/55 focus:outline-none focus:ring-2 focus:ring-[#2563EB] resize-none"
              />
            </div>

            {noteNotice && (
              <div key={noteNotice.message} data-feedback={noteNotice.isError ? 'error' : 'success'} className="rounded-lg border border-white/20 bg-[#0F172A] p-2.5 text-xs font-semibold flex items-center gap-2 text-[#FFFFFF]">
                {noteNotice.isError ? <AlertCircle className="w-4 h-4 shrink-0 text-[#FFFFFF]" /> : <CheckCircle2 className="w-4 h-4 shrink-0 text-[#FFFFFF]" />}
                <span>{noteNotice.message}</span>
              </div>
            )}

            <button
              type="button"
              disabled={isSavingNote}
              onClick={() => void handleAddNote()}
              className="w-full rounded-lg py-2.5 px-4 bg-[#2563EB] hover:bg-[#1D4ED8] text-[#FFFFFF] text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-sm disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{isSavingNote ? 'Saving...' : 'Save Touchpoint Note'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Direct Outreach Modal */}
      <DirectOutreachModal
        isOpen={outreachTarget.isOpen}
        onClose={() => setOutreachTarget((prev) => ({ ...prev, isOpen: false }))}
        recipientName={outreachTarget.name}
        phone={outreachTarget.phone}
        category={outreachTarget.category}
        consecutiveMissed={outreachTarget.consecutiveMissed}
        cellGroup={outreachTarget.cellGroup}
      />
    </div>
  );
};

export default ShepherdWorkspace;


