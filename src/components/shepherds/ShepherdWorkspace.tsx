import React, { useState } from 'react';
import {
  Shield,
  Phone,
  MessageSquare,
  Plus,
  CheckCircle2,
  Clock,
  UserCheck,
  Send,
  AlertCircle,
  Filter
} from 'lucide-react';
import { useCMS } from '../../context/CMSContext';
import { DirectOutreachModal } from '../common/DirectOutreachModal';

export const ShepherdWorkspace: React.FC = () => {
  const {
    currentUser,
    visibleTasks,
    visibleMembers,
    updateTaskStatus,
    shepherds,
    redListMembers,
    criticalAbsenteeMembers
  } = useCMS();
  const isPastor = currentUser.role === 'pastor';

  const [activeTab, setActiveTab] = useState<'tasks' | 'notes'>('tasks');
  const [selectedShepherdFilter, setSelectedShepherdFilter] = useState('all');
  const [showNewTaskModal, setShowNewTaskModal] = useState(false);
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
  const [selectedMemberId, setSelectedMemberId] = useState(visibleMembers[0]?.id || '');
  const [notesList, setNotesList] = useState<Array<{
    id: string;
    member: string;
    shepherd: string;
    date: string;
    text: string;
  }>>([]);

  // Filter tasks if pastor wants to see a specific shepherd
  const displayedTasks = visibleTasks.filter((t) => {
    if (!isPastor || selectedShepherdFilter === 'all') return true;
    return t.shepherdId === selectedShepherdFilter;
  });

  const [noteNotice, setNoteNotice] = useState<{ message: string; isError: boolean } | null>(null);

  const openTasksCount = displayedTasks.filter((t) => t.status === 'Open').length;
  const completedTasksCount = displayedTasks.filter((t) => t.status === 'Completed').length;

  const handleToggleTask = async (taskId: string, currentStatus: string) => {
    await updateTaskStatus(
      taskId,
      currentStatus === 'Completed' ? 'Open' : 'Completed'
    );
  };

  const handleAddNote = () => {
    if (!selectedMemberId) {
      setNoteNotice({ message: 'Select a member before adding a note.', isError: true });
      return;
    }
    if (!newNote.trim()) {
      setNoteNotice({ message: 'Note cannot be empty. Type what you want to record.', isError: true });
      return;
    }
    if (newNote.trim().length > 2000) {
      setNoteNotice({ message: 'Note is too long. Keep it under 2000 characters.', isError: true });
      return;
    }
    const member = visibleMembers.find((m) => m.id === selectedMemberId);
    setNotesList((prev) => [
      {
        id: `N-${Date.now()}`,
        member: member ? `${member.firstName} ${member.lastName}` : 'Flock Member',
        shepherd: currentUser.name,
        date: new Date().toISOString().split('T')[0],
        text: newNote.trim()
      },
      ...prev
    ]);
    setNewNote('');
    setNoteNotice({ message: 'Record saved successfully.', isError: false });
    setTimeout(() => setNoteNotice(null), 3500);
  };

  return (
    <div className="p-6 md:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-5 bg-[#0F172A]">
        <div>
          <span className="text-[11px] font-semibold text-[#2563EB] uppercase tracking-wider block">
            {isPastor ? 'Pastoral Care & Follow-Up Oversight' : 'Shepherd Care Workspace'}
          </span>
          <h2 className="text-xl font-bold text-[#FFFFFF] tracking-tight mt-0.5">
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
      <div className="flex flex-wrap items-center gap-3 pb-3">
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
          <div className="lg:col-span-8 space-y-3">
            {displayedTasks.length === 0 ? (
              <div className="p-10 bg-[#0F172A] text-center text-[#FFFFFF]/78 text-xs">
                No data recorded yet
              </div>
            ) : (
              displayedTasks.map((task) => (
                <div
                  key={task.id}
                  className={`p-4   transition-colors ${
                    task.status === 'Completed'
                      ? 'bg-[#0F172A]/60  opacity-60'
                      : 'bg-[#0F172A]  '
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <button
                        type="button"
                        onClick={() => handleToggleTask(task.id, task.status)}
                        className={`mt-0.5 w-5 h-5  flex items-center justify-center transition-colors cursor-pointer ${
                          task.status === 'Completed'
                            ? 'bg-[#2563EB] text-[#FFFFFF]'
                            : '  '
                        }`}
                      >
                        {task.status === 'Completed' && <CheckCircle2 className="w-3.5 h-3.5" />}
                      </button>

                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-[#FFFFFF] text-xs">
                            {task.memberName}
                          </span>
                          <span className="text-[10px] font-semibold px-2 py-0.5 bg-[#0F172A] text-[#2563EB]">
                            {task.taskType}
                          </span>
                          {isPastor && (
                            <span className="text-[10px] text-[#FFFFFF]/78">
                              by {task.shepherdName}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#FFFFFF]/78 mt-1">{task.notes}</p>
                        <p className="text-[10px] text-[#FFFFFF]/78 flex items-center gap-1 mt-2">
                          <Clock className="w-3 h-3" />
                          Due: {task.dueDate} • Action: {task.nextAction}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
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
                        className="px-2 py-1 bg-[#2563EB] hover:bg-[#2563EB] text-[#FFFFFF] text-[10px] font-bold cursor-pointer transition-colors flex items-center gap-1 shadow-sm"
                        title="Send WhatsApp message"
                      >
                        <MessageSquare className="w-3 h-3" />
                        <span>WhatsApp</span>
                      </button>

                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5  ${
                          task.status === 'Completed'
                            ? 'bg-[#0F172A]/40 text-[#FFFFFF]  '
                            : task.priority === 'High'
                            ? 'bg-[#0F172A]/40 text-[#FFFFFF]  '
                            : 'bg-[#0F172A] text-[#2563EB]  '
                        }`}
                      >
                        {task.status}
                      </span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Right Action Column */}
          <div className="lg:col-span-4 space-y-4">
            <div className="p-4 bg-[#0F172A] space-y-3">
              <h3 className="text-xs font-bold text-[#FFFFFF] uppercase tracking-wider">
                Flock Contact &amp; Quick Reach
              </h3>
              <p className="text-[11px] text-[#FFFFFF]/78">
                Call or message assigned members directly to provide encouragement and care.
              </p>

              <div className="space-y-2 pt-1 max-h-72 overflow-y-auto">
                {visibleMembers.length === 0 ? (
                  <div className="py-4 text-center text-[#FFFFFF]/78 text-xs">
                    No data recorded yet
                  </div>
                ) : (
                  visibleMembers.map((m) => (
                  <div
                    key={m.id}
                    className="p-2.5 bg-[#0F172A] flex items-center justify-between gap-2"
                  >
                    <div>
                      <p className="text-xs font-semibold text-[#FFFFFF]">
                        {m.firstName} {m.lastName}
                      </p>
                      <p className="text-[10px] text-[#FFFFFF]/78 font-mono">{m.phone}</p>
                    </div>
                    <div className="flex items-center gap-1">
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
                        className="p-1.5 bg-[#2563EB] hover:bg-[#2563EB] text-[#FFFFFF] transition-colors cursor-pointer"
                        title="WhatsApp Outreach"
                      >
                        <MessageSquare className="w-3 h-3" />
                      </button>
                      <a
                        href={`tel:${m.phone}`}
                        className="p-1.5 bg-[#0F172A] hover:bg-[#0F172A] text-[#FFFFFF]/78 hover:text-[#2563EB] transition-colors"
                        title="Voice Call"
                      >
                        <Phone className="w-3 h-3" />
                      </a>
                      <a
                        href={`sms:${m.phone}`}
                        className="p-1.5 bg-[#0F172A] hover:bg-[#0F172A] text-[#FFFFFF]/78 hover:text-[#2563EB] transition-colors"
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
          <div className="lg:col-span-7 space-y-3">
            {notesList.length === 0 ? (
              <div className="p-8 bg-[#0F172A] text-center text-[#FFFFFF]/78 text-xs">
                No data recorded yet
              </div>
            ) : (
              notesList.map((n) => (
                <div key={n.id} className="p-4 bg-[#0F172A] space-y-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-xs font-semibold text-[#FFFFFF]">{n.member}</span>
                      <span className="text-[10px] text-[#FFFFFF]/78 ml-2">Recorded by {n.shepherd}</span>
                    </div>
                    <span className="text-[10px] text-[#FFFFFF]/78 font-mono">{n.date}</span>
                  </div>
                  <p className="text-xs text-[#FFFFFF]/78 leading-relaxed">{n.text}</p>
                </div>
              ))
            )}
          </div>

          <div className="lg:col-span-5 p-4 bg-[#0F172A] space-y-3">
            <h3 className="text-xs font-bold text-[#FFFFFF] uppercase tracking-wider">
              Log Member Touchpoint / Care Note
            </h3>
            <div>
              <label className="text-[10px] font-semibold text-[#FFFFFF]/78 block mb-1">
                Select Flock Member
              </label>
              <select
                value={selectedMemberId}
                onChange={(e) => setSelectedMemberId(e.target.value)}
                className="w-full px-3 py-2 bg-[#0F172A] text-xs text-[#FFFFFF]/78 focus:outline-none focus:ring-2 focus:ring-[#2563EB] cursor-pointer"
              >
                {visibleMembers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.firstName} {m.lastName} ({m.cellGroup})
                  </option>
                ))}
              </select>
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
                className="w-full p-3 bg-[#0F172A] text-xs text-[#FFFFFF]/78 placeholder-[#FFFFFF]/78 focus:outline-none focus:ring-2 focus:ring-[#2563EB] resize-none"
              />
            </div>

            {noteNotice && (
              <div data-feedback={noteNotice.isError ? 'error' : 'success'} className={`rounded-lg  p-2.5 text-xs font-semibold flex items-center gap-2 ${
                noteNotice.isError ? 'border-[#FFFFFF]/20 bg-[#111D35] text-[#FFFFFF]' : 'border-[#FFFFFF]/20 bg-[#111D35] text-[#2563EB]'
              }`}>
                {noteNotice.isError ? <AlertCircle className="w-4 h-4 shrink-0 text-[#FFFFFF]" /> : <CheckCircle2 className="w-4 h-4 shrink-0 text-[#2563EB]" />}
                <span>{noteNotice.message}</span>
              </div>
            )}

            <button
              type="button"
              onClick={handleAddNote}
              className="w-full py-2 px-4 bg-[#2563EB] hover:bg-[#2563EB] text-[#FFFFFF] text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-sm"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Save Touchpoint Note</span>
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


