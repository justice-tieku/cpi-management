import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  User,
  Member,
  ShepherdAssignment,
  AttendanceRecord,
  CellMeeting,
  FollowUpTask,
  CareNote,
  CareTouchpointType,
  VisitorRecord,
  ShepherdReport,
  FinanceRecord,
  AuditLog,
  AttendanceStatus,
  FollowUpStatus,
  ChatMessage,
  ChurchAnnouncement,
  ChurchEvent,
  SundayAbsenceReport,
  SundayAbsenceCategory,
  VisitorAttendanceRecord
} from '../types/cms';
import { supabase, isSupabaseConfigured } from '../../backend/client';
import { formatGhanaianPhone } from '../utils/phone';
import { formatPhone } from '../utils/validation';
import { getStoredSession } from '../utils/session';
import { normalizeDate } from '../utils/date';
import { mapError } from '../utils/errors';
import { getConsecutiveSundayAttendance, isSundayDate } from '../utils/visitorAttendance';
import { isSameAttendanceSession } from '../utils/attendance';
import { nextMemberId } from '../utils/memberId';

export interface CMSNotification {
  id: string;
  recipientId: string;
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  type: 'assignment' | 'general' | 'report';
  memberId?: string;
}

interface CMSContextType {
  currentUser: User;
  setCurrentUser: (user: User) => void;
  updateUserProfile: (updates: { name?: string; avatar?: string | null }) => Promise<{ success: boolean; error?: string }>;
  isCloudConnected: boolean;
  members: Member[];
  visibleMembers: Member[];
  registerMember: (member: Omit<Member, 'id' | 'registeredAt' | 'registeredBy'>) => Promise<{ success: boolean; error?: string; member?: Member }>;
  updateMember: (memberId: string, updates: Partial<Member>) => Promise<{ success: boolean; error?: string }>;
  deleteMember: (memberId: string) => Promise<{ success: boolean; error?: string }>;
  deleteShepherd: (shepherdId: string) => Promise<{ success: boolean; error?: string }>;
  setPpitShepherdPermission: (shepherdId: string, granted: boolean) => Promise<{ success: boolean; error?: string }>;
  reassignMember: (memberId: string, newShepherdId: string, reason: string) => Promise<{ success: boolean; error?: string }>;
  batchReassignMembers: (memberIds: string[], newShepherdId: string, reason: string) => Promise<{ success: boolean; error?: string; count?: number }>;
  unassignMembers: (memberIds: string[], reason?: string) => Promise<{ success: boolean; error?: string; count?: number }>;
  shepherds: { id: string; name: string; cell: string; assignedCount: number; maxCapacity: number; isPpitShepherd: boolean }[];
  assignmentsHistory: ShepherdAssignment[];
  attendanceRecords: AttendanceRecord[];
  visibleAttendance: AttendanceRecord[];
  updateAttendance: (recordId: string, status: AttendanceStatus) => void;
  recordSundayAttendance: (memberId: string, status: AttendanceStatus, date?: string, serviceName?: string, serviceCategory?: string) => Promise<{ success: boolean; error?: string }>;
  batchSaveAttendance: (records: { memberId: string; status: AttendanceStatus; date: string }[], serviceName?: string, serviceCategory?: string) => Promise<{ success: boolean; error?: string; count?: number }>;
  clearAttendanceSession: (date: string, serviceName: string, serviceCategory: string, memberIds: string[]) => Promise<{ success: boolean; error?: string; count?: number }>;
  sundayAbsenceReports: SundayAbsenceReport[];
  visibleSundayAbsenceReports: SundayAbsenceReport[];
  redListMembers: SundayAbsenceReport[];
  criticalAbsenteeMembers: SundayAbsenceReport[];
  cellMeetings: CellMeeting[];
  visibleCellMeetings: CellMeeting[];
  recordCellMeeting: (meeting: Omit<CellMeeting, 'id' | 'shepherdId' | 'shepherdName' | 'cellName'>) => Promise<{ success: boolean; error?: string }>;
  updateCellMeeting: (meetingId: string, updates: Partial<CellMeeting>) => Promise<{ success: boolean; error?: string }>;
  deleteCellMeeting: (meetingId: string) => Promise<{ success: boolean; error?: string }>;
  followUpTasks: FollowUpTask[];
  visibleTasks: FollowUpTask[];
  updateTaskStatus: (taskId: string, status: FollowUpStatus, note?: string) => Promise<{ success: boolean; error?: string }>;
  careNotes: CareNote[];
  visibleCareNotes: CareNote[];
  addCareNote: (note: { memberId: string; touchpointType: CareTouchpointType; noteDate: string; content: string; followUpNeeded?: boolean }) => Promise<{ success: boolean; error?: string }>;
  deleteCareNote: (noteId: string) => Promise<{ success: boolean; error?: string }>;
  visitors: VisitorRecord[];
  visibleVisitors: VisitorRecord[];
  visitorAttendanceRecords: VisitorAttendanceRecord[];
  recordVisitorAttendance: (visitorId: string, date: string, status: 'Present' | 'Absent') => Promise<{ success: boolean; error?: string }>;
  registerVisitor: (data: Omit<VisitorRecord, 'id' | 'contactAttempts' | 'linkedMemberId'>, linkedMemberId?: string) => Promise<{ success: boolean; error?: string; visitor?: VisitorRecord }>;
  updateVisitor: (visitorId: string, updates: Partial<VisitorRecord>) => Promise<{ success: boolean; error?: string }>;
  deleteVisitor: (visitorId: string) => Promise<{ success: boolean; error?: string }>;
  shepherdReports: ShepherdReport[];
  submitReport: (reportId: string, narrative: string) => Promise<{ success: boolean; error?: string }>;
  deleteReport: (reportId: string) => Promise<{ success: boolean; error?: string }>;
  approveReport: (reportId: string) => void;
  financeRecords: FinanceRecord[];
  visibleFinance: FinanceRecord[];
  clearFinanceRecords: () => Promise<{ success: boolean; error?: string }>;
  auditLogs: AuditLog[];
  notifications: CMSNotification[];
  visibleNotifications: CMSNotification[];
  markNotificationRead: (id: string) => void;
  messages: ChatMessage[];
  visibleMessages: ChatMessage[];
  sendMessage: (recipientId: string, content: string) => Promise<{ success: boolean; error?: string }>;
  updateMessage: (messageId: string, content: string) => Promise<{ success: boolean; error?: string }>;
  deleteMessage: (messageId: string) => Promise<{ success: boolean; error?: string }>;
  markMessageRead: (messageId: string) => void;
  announcements: ChurchAnnouncement[];
  visibleAnnouncements: ChurchAnnouncement[];
  createAnnouncement: (data: Omit<ChurchAnnouncement, 'id' | 'authorName' | 'date'>) => Promise<{ success: boolean; error?: string }>;
  updateAnnouncement: (announcementId: string, updates: Partial<ChurchAnnouncement>) => Promise<{ success: boolean; error?: string }>;
  deleteAnnouncement: (announcementId: string) => Promise<{ success: boolean; error?: string }>;
  churchEvents: ChurchEvent[];
  visibleEvents: ChurchEvent[];
  createEvent: (data: Omit<ChurchEvent, 'id' | 'createdBy' | 'createdAt'>) => Promise<{ success: boolean; error?: string }>;
  updateEvent: (eventId: string, updates: Partial<ChurchEvent>) => Promise<{ success: boolean; error?: string }>;
  deleteEvent: (eventId: string) => Promise<{ success: boolean; error?: string }>;
}

const CMSContext = createContext<CMSContextType | undefined>(undefined);

export const CMSProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Current active user
  const [currentUser, setCurrentUser] = useState<User>(() => {
    const session = getStoredSession();
    if (session?.user) return session.user;
    return {
      id: '',
      name: '',
      email: '',
      role: 'pastor',
      branch: '',
    };
  });

  // Cell Shepherds definition (live from backend only)
  const [shepherds, setShepherds] = useState<{ id: string; name: string; cell: string; assignedCount: number; maxCapacity: number; isPpitShepherd: boolean }[]>([]);

  // Canonical Members Store (Family management explicitly excluded)
  const [members, setMembers] = useState<Member[]>([]);

  // Assignments History
  const [assignmentsHistory, setAssignmentsHistory] = useState<ShepherdAssignment[]>([]);

  // Church Service Attendance Records Across Consecutive Sundays
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);

  // Cell Meetings & Cell Fellowship Offerings
  const [cellMeetings, setCellMeetings] = useState<CellMeeting[]>([]);

  // Follow-Up Tasks
  const [followUpTasks, setFollowUpTasks] = useState<FollowUpTask[]>([]);

  // Care Notes & Touchpoints (persisted in Supabase + localStorage cache)
  const [careNotes, setCareNotes] = useState<CareNote[]>(() => {
    try {
      const saved = localStorage.getItem('cpi_care_notes');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [pastorProfileId, setPastorProfileId] = useState<string | null>(null);

  // Visitors
  const [visitors, setVisitors] = useState<VisitorRecord[]>([]);
  const [visitorAttendanceRecords, setVisitorAttendanceRecords] = useState<VisitorAttendanceRecord[]>([]);

  // Reports
  const [shepherdReports, setShepherdReports] = useState<ShepherdReport[]>([]);

  // Finance Records
  const [financeRecords, setFinanceRecords] = useState<FinanceRecord[]>([]);

  // Audit Logs
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

  // Notifications
  const [notifications, setNotifications] = useState<CMSNotification[]>([]);

  // Messages Store
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  // Announcements Store
  const [announcements, setAnnouncements] = useState<ChurchAnnouncement[]>([]);

  // Church Events Store (with flyer URLs)
  const [churchEvents, setChurchEvents] = useState<ChurchEvent[]>([]);

  // =========================================================================
  // LIVE SUPABASE CLOUD BACKEND SYNCHRONIZATION
  // =========================================================================
  const [isCloudConnected, setIsCloudConnected] = useState(isSupabaseConfigured);

  useEffect(() => {
    if (!isSupabaseConfigured) return;

    let isMounted = true;
    let isSyncing = false;
    let syncQueued = false;
    let realtimeRefreshTimer: number | undefined;

    const scheduleSync = () => {
      if (realtimeRefreshTimer !== undefined) window.clearTimeout(realtimeRefreshTimer);
      realtimeRefreshTimer = window.setTimeout(() => {
        realtimeRefreshTimer = undefined;
        void syncFromCloud();
      }, 250);
    };

    const syncFromCloud = async () => {
      if (!isMounted) return;
      if (isSyncing) {
        syncQueued = true;
        return;
      }
      isSyncing = true;
      try {
        // 1. Members
        const { data: dbMembers, error: mErr } = await supabase.from('members').select('*');
        if (!mErr && dbMembers && isMounted) {
          setMembers(
            dbMembers.map((m: any) => ({
              id: m.id,
              firstName: m.first_name,
              lastName: m.last_name,
              phone: formatGhanaianPhone(m.phone),
              email: m.email || '',
              city: m.city || 'Central District',
              dateOfBirth: m.date_of_birth || undefined,
              gender: m.gender || undefined,
              status: m.status,
              spiritualStage: m.spiritual_stage,
              department: m.department || undefined,
              cellGroup: m.cell_group,
              currentShepherdId: m.current_shepherd_id || undefined,
              currentShepherdName: m.current_shepherd_name || undefined,
              registeredAt: m.registered_at,
              registeredBy: m.registered_by,
              generalNotes: m.general_notes || undefined,
              confidentialNotes: m.confidential_notes || undefined
            }))
          );
        }

        // 2. Attendance
        const { data: dbAttendance } = await supabase.from('attendance_records').select('*');
        if (dbAttendance && isMounted) {
          setAttendanceRecords(
            dbAttendance.map((a: any) => ({
              id: a.id,
              serviceId: a.service_id,
              serviceName: a.service_name,
              serviceCategory: a.service_category || 'sunday',
              serviceDate: a.service_date,
              memberId: a.member_id,
              memberName: a.member_name,
              cellGroup: a.cell_group,
              shepherdId: a.shepherd_id || undefined,
              status: a.status,
              recordedBy: a.recorded_by,
              recordedAt: a.recorded_at,
              consecutiveAbsences: a.consecutive_absences || 0
            }))
          );
        }

        // 3. Cell Meetings
        const { data: dbMeetings } = await supabase.from('cell_meetings').select('*');
        if (dbMeetings && isMounted) {
          setCellMeetings(
            dbMeetings.map((cm: any) => ({
              id: cm.id,
              cellName: cm.cell_name,
              shepherdId: cm.shepherd_id || '',
              shepherdName: cm.shepherd_name,
              date: cm.meeting_date,
              topic: cm.topic,
              attendeesCount: cm.attendees_count,
              offeringAmount: Number(cm.offering_amount) || 0,
              notes: cm.notes || undefined
            }))
          );
        }

        // 4. Announcements
        const { data: dbAnnouncements } = await supabase.from('announcements').select('*');
        if (dbAnnouncements && isMounted) {
          setAnnouncements(
            dbAnnouncements.map((an: any) => ({
              id: an.id,
              title: an.title,
              content: an.content,
              authorName: an.author_name,
              date: an.created_at ? an.created_at.slice(0, 10) : new Date().toISOString().split('T')[0],
              priority: an.priority,
              target: an.target
            }))
          );
        }

        // 5. Events
        const { data: dbEvents } = await supabase.from('church_events').select('*');
        if (dbEvents && isMounted) {
          setChurchEvents(
            dbEvents.map((ev: any) => ({
              id: ev.id,
              title: ev.title,
              date: ev.event_date,
              time: ev.event_time,
              location: ev.location,
              description: ev.description,
              flyerUrl: ev.flyer_url || undefined,
              category: ev.category,
              createdBy: ev.created_by,
              createdAt: ev.created_at ? ev.created_at.slice(0, 10) : new Date().toISOString().split('T')[0]
            }))
          );
        }

        // 6. Finance
        const { data: dbFinance } = await supabase.from('finance_records').select('*');
        if (dbFinance && isMounted) {
          setFinanceRecords(
            dbFinance.map((f: any) => ({
              id: f.id,
              ref: f.ref,
              date: f.transaction_date,
              giver: f.giver,
              category: f.category,
              method: f.method,
              amount: Number(f.amount) || 0,
              cellGroup: f.cell_group || undefined,
              sourceMeetingId: f.source_meeting_id || undefined,
              status: f.status,
              recordedBy: f.recorded_by
            }))
          );
        }

        // 7. Visitors (First-Timers / Guests)
        const { data: dbVisitors } = await supabase.from('visitors').select('*');
        if (dbVisitors && isMounted) {
          setVisitors(
            dbVisitors.map((v: any) => ({
              id: v.id,
              name: v.name,
              phone: formatGhanaianPhone(v.phone),
              email: v.email || '',
              visitDate: v.visit_date,
              serviceAttended: v.service_attended,
              invitedBy: v.invited_by || undefined,
              assignedShepherdId: v.assigned_shepherd_id || undefined,
              assignedShepherdName: v.assigned_shepherd_name || undefined,
              journeyStage: v.journey_stage,
              contactAttempts: v.contact_attempts || 0,
              linkedMemberId: v.linked_member_id || undefined,
              notes: v.notes || undefined
            }))
          );
        }
        const { data: dbVisitorAttendance } = await supabase.from('visitor_attendance_records').select('*');
        if (dbVisitorAttendance && isMounted) {
          setVisitorAttendanceRecords(dbVisitorAttendance.map((record: any) => ({
            id: record.id,
            visitorId: record.visitor_id,
            attendanceDate: record.attendance_date,
            status: record.status
          })));
        }

        // 8. Shepherds & Pastor profile ID (from profiles)
        const { data: dbProfiles } = await supabase.from('profiles').select('*');
        const dbShepherds = (dbProfiles || []).filter((p: any) => p.role === 'shepherd');
        const dbPastor = (dbProfiles || []).find((p: any) => p.role === 'pastor');
        if (dbPastor && isMounted) {
          setPastorProfileId(dbPastor.id);
        }
        if (dbProfiles && isMounted) {
          setShepherds(
            dbShepherds.map((s: any) => ({
              id: s.id,
              name: s.name || s.full_name || '',
              cell: s.assigned_cell || s.cell || '',
              assignedCount: (dbMembers || []).filter((member: any) => member.current_shepherd_id === s.id).length,
              maxCapacity: 30,
              isPpitShepherd: s.is_ppit_shepherd === true
            }))
          );
          setCurrentUser((prev) => {
            if (prev.role !== 'shepherd') return prev;
            const myProfile = (dbShepherds as any[]).find((s) => s.id === prev.id);
            if (!myProfile) return prev;
            const nextPpit = myProfile.is_ppit_shepherd === true;
            if (prev.isPpitShepherd === nextPpit) return prev;
            return { ...prev, isPpitShepherd: nextPpit };
          });
        }

        const { data: dbAuditLogs } = await supabase
          .from('audit_logs')
          .select('*')
          .order('created_at', { ascending: false });
        if (dbAuditLogs && isMounted) {
          setAuditLogs(dbAuditLogs.map((log: any) => ({
            id: log.id,
            timestamp: log.created_at ? log.created_at.replace('T', ' ').slice(0, 19) : '',
            actorName: log.actor_name,
            actorRole: log.actor_role,
            action: log.action,
            entityType: log.entity_type,
            entityId: log.entity_id || '',
            details: log.details || ''
          })));
        }

        const { data: dbTasks } = await supabase.from('follow_up_tasks').select('*');
        if (dbTasks && isMounted) {
          setFollowUpTasks(dbTasks.map((task: any) => ({
            id: task.id,
            memberId: task.member_id,
            memberName: task.member_name,
            shepherdId: task.shepherd_id,
            shepherdName: task.shepherd_name,
            taskType: task.task_type,
            dueDate: task.due_date || undefined,
            priority: task.priority,
            status: task.status,
            nextAction: task.next_action || undefined,
            notes: task.notes || undefined,
            contactAttempts: task.contact_attempts || 0,
            completedAt: task.completed_at || undefined
          })) as FollowUpTask[]);
        }

        const { data: dbCareNotes, error: careNotesErr } = await (supabase.from('care_notes') as any)
          .select('*')
          .order('note_date', { ascending: false });
        if (!careNotesErr && dbCareNotes && isMounted) {
          const mappedNotes: CareNote[] = (dbCareNotes as any[]).map((n: any) => ({
            id: n.id,
            memberId: n.member_id,
            memberName: n.member_name,
            cellGroup: n.cell_group || '',
            shepherdId: n.shepherd_id || '',
            shepherdName: n.shepherd_name || '',
            touchpointType: n.touchpoint_type || 'General Care Note',
            noteDate: n.note_date,
            content: n.content,
            followUpNeeded: Boolean(n.follow_up_needed),
            createdAt: n.created_at || undefined
          }));
          setCareNotes(mappedNotes);
          try {
            localStorage.setItem('cpi_care_notes', JSON.stringify(mappedNotes));
          } catch {
            // Ignore storage errors
          }
        }

        const { data: dbMessages } = await supabase.from('chat_messages').select('*');
        if (dbMessages && isMounted) {
          setMessages(dbMessages.map((message: any) => ({
            id: message.id,
            senderId: message.sender_id,
            senderName: message.sender_name,
            senderRole: message.sender_role,
            recipientId: message.recipient_id,
            recipientName: message.recipient_name,
            content: message.content,
            timestamp: message.created_at ? message.created_at.replace('T', ' ').slice(11, 16) : '',
            read: message.is_read
          })));
        }

        const { data: dbNotifications } = await supabase.from('notifications').select('*');
        if (dbNotifications && isMounted) {
          setNotifications(dbNotifications.map((notification: any) => ({
            id: notification.id,
            recipientId: notification.recipient_id,
            title: notification.title,
            message: notification.message,
            timestamp: notification.created_at ? notification.created_at.replace('T', ' ').slice(0, 19) : '',
            read: notification.is_read,
            type: notification.notification_type === 'assignment' ? 'assignment'
              : notification.notification_type === 'report' ? 'report' : 'general',
            memberId: notification.member_id || undefined
          })));
        }

        const { data: dbAssignments } = await supabase.from('shepherd_assignments').select('*');
        if (dbAssignments && isMounted) {
          setAssignmentsHistory(dbAssignments.map((assignment: any) => ({
            id: assignment.id,
            memberId: assignment.member_id,
            memberName: assignment.member_name,
            shepherdId: assignment.shepherd_id,
            shepherdName: assignment.shepherd_name,
            cellGroup: assignment.cell_group,
            startDate: assignment.start_date,
            endDate: assignment.end_date || undefined,
            status: assignment.status,
            assignedBy: assignment.assigned_by,
            reason: assignment.reason || undefined
          })));
        }

        // Shepherd Reports (monthly narrative submissions — load full history)
        const { data: dbReports } = await (supabase.from('shepherd_reports') as any)
          .select('*')
          .order('submitted_at', { ascending: false });
        if (dbReports && isMounted) {
          setShepherdReports(
            (dbReports as any[]).map((r: any) => ({
              id: r.id,
              shepherdId: r.shepherd_id || '',
              shepherdName: r.shepherd_name || '',
              cellName: r.cell_name || '',
              period: r.period || new Date(r.submitted_at || Date.now()).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
              assignedSoulsCount: r.assigned_souls_count || 0,
              attendanceAvgRate: r.attendance_avg_rate || 0,
              cellAttendanceCount: r.cell_attendance_count || 0,
              cellOfferingsTotal: Number(r.cell_offerings_total) || 0,
              followUpsCompleted: r.follow_ups_completed || 0,
              overdueTasks: r.overdue_tasks || 0,
              narrative: r.narrative || '',
              status: (r.status as 'Draft' | 'Submitted' | 'Reviewed' | 'Approved') || 'Draft',
              submittedAt: r.submitted_at ? r.submitted_at.replace('T', ' ').slice(0, 19) : undefined,
              deletedByShepherd: Boolean(r.deleted_by_shepherd),
              deletedByPastor: Boolean(r.deleted_by_pastor)
            }))
          );
        }

        if (isMounted) setIsCloudConnected(true);
      } catch (err) {
        console.warn('[CPI Cloud Sync] Running with cached data:', err);
        if (isMounted) setIsCloudConnected(false);
      } finally {
        isSyncing = false;
        if (isMounted && syncQueued) {
          syncQueued = false;
          void syncFromCloud();
        }
      }
    };

    void syncFromCloud();

    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') void syncFromCloud();
    };
    const refreshInterval = window.setInterval(() => {
      if (document.visibilityState === 'visible') void syncFromCloud();
    }, 60_000);
    document.addEventListener('visibilitychange', refreshWhenVisible);
    window.addEventListener('online', refreshWhenVisible);

    const realtimeChannel = supabase
      .channel('cpi-live-dashboard')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'attendance_records' }, scheduleSync)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'members' }, scheduleSync)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'cell_meetings' }, scheduleSync)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'visitors' }, scheduleSync)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'finance_records' }, scheduleSync)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, scheduleSync)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'church_events' }, scheduleSync)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'announcements' }, scheduleSync)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'audit_logs' }, scheduleSync)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'follow_up_tasks' }, scheduleSync)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'care_notes' }, scheduleSync)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'chat_messages' }, scheduleSync)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications' }, scheduleSync)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'shepherd_assignments' }, scheduleSync)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'shepherd_reports' }, scheduleSync)
      .subscribe((status) => {
        if (!isMounted) return;
        if (status === 'SUBSCRIBED') setIsCloudConnected(true);
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          setIsCloudConnected(false);
          scheduleSync();
        }
      });

    return () => {
      isMounted = false;
      window.clearInterval(refreshInterval);
      if (realtimeRefreshTimer !== undefined) window.clearTimeout(realtimeRefreshTimer);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
      window.removeEventListener('online', refreshWhenVisible);
      supabase.removeChannel(realtimeChannel);
    };
  }, []);

  // =========================================================================
  // STRICT RECORD-LEVEL AUTHORIZATION PARTITIONS (Per User Instruction)
  // "a cell leader should only be entitle to view his or her cell recording
  // attendance, offerings, cell meetings and church attendance and some other
  // service and not other peoples cells"
  // =========================================================================

  const isPastor = currentUser.role === 'pastor';

  // 1. Members / Flock:
  const visibleMembers = React.useMemo(
    () =>
      isPastor
        ? members
        : members.filter(
            (m) =>
              m.currentShepherdId === currentUser.id ||
              (Boolean(currentUser.assignedCell) &&
                m.cellGroup !== 'Unassigned' &&
                m.cellGroup === currentUser.assignedCell)
          ),
    [isPastor, members, currentUser.id, currentUser.assignedCell]
  );

  const visibleMemberIdSet = React.useMemo(
    () => new Set(visibleMembers.map((m) => m.id)),
    [visibleMembers]
  );

  // 2. Service Attendance:
  const visibleAttendance = React.useMemo(
    () =>
      isPastor
        ? attendanceRecords
        : attendanceRecords.filter(
            (r) =>
              visibleMemberIdSet.has(r.memberId) &&
              (r.shepherdId === currentUser.id || r.cellGroup === currentUser.assignedCell)
          ),
    [isPastor, attendanceRecords, visibleMemberIdSet, currentUser.id, currentUser.assignedCell]
  );

  // 3. Cell Meetings & Cell Offerings:
  const visibleCellMeetings = React.useMemo(
    () =>
      isPastor
        ? cellMeetings
        : cellMeetings.filter(
            (cm) =>
              cm.shepherdId === currentUser.id ||
              cm.cellName === currentUser.assignedCell
          ),
    [isPastor, cellMeetings, currentUser.id, currentUser.assignedCell]
  );

  // 4. Follow-Up Tasks & Care Notes:
  const visibleTasks = React.useMemo(
    () =>
      isPastor
        ? followUpTasks
        : followUpTasks.filter((t) => visibleMemberIdSet.has(t.memberId) && t.shepherdId === currentUser.id),
    [isPastor, followUpTasks, visibleMemberIdSet, currentUser.id]
  );

  const visibleCareNotes = React.useMemo(
    () =>
      isPastor
        ? careNotes
        : careNotes.filter(
            (n) =>
              visibleMemberIdSet.has(n.memberId) ||
              n.shepherdId === currentUser.id ||
              (Boolean(currentUser.assignedCell) && n.cellGroup === currentUser.assignedCell)
          ),
    [isPastor, careNotes, visibleMemberIdSet, currentUser.id, currentUser.assignedCell]
  );

  // 5. Visitors:
  const visibleVisitors = React.useMemo(
    () => (isPastor ? visitors : visitors.filter((v) => v.assignedShepherdId === currentUser.id)),
    [isPastor, visitors, currentUser.id]
  );

  // 6. Cell Offerings / Finance:
  // Cell leader sees ONLY cell fellowship offerings for their cell. Pastor sees all!
  const visibleFinance = React.useMemo(
    () =>
      isPastor
        ? financeRecords
        : financeRecords.filter(
            (f) =>
              f.category === 'Cell Fellowship Offering' &&
              f.cellGroup === currentUser.assignedCell
          ),
    [isPastor, financeRecords, currentUser.assignedCell]
  );

  // 7. Notifications (show all notifications: messages, announcements, events, assignments, reports)
  const visibleNotifications = isPastor
    ? notifications
    : notifications.filter((n) => n.recipientId === currentUser.id || n.recipientId === 'all');

  const pushNotification = async (params: {
    recipientId: string;
    title: string;
    message: string;
    type: 'assignment' | 'report' | 'general';
    memberId?: string;
  }) => {
    const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    if (params.recipientId === 'all') {
      const targetIds = Array.from(
        new Set(
          shepherds
            .map((s) => s.id)
            .filter(Boolean)
        )
      );
      if (targetIds.length === 0) {
        const localBroadcast: CMSNotification = {
          id: `NTF-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          recipientId: 'all',
          title: params.title,
          message: params.message,
          timestamp,
          read: false,
          type: params.type,
          memberId: params.memberId
        };
        setNotifications((prev) => [localBroadcast, ...prev]);
        return;
      }

      const created: CMSNotification[] = targetIds.map((rid, idx) => ({
        id: `NTF-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
        recipientId: rid,
        title: params.title,
        message: params.message,
        timestamp,
        read: false,
        type: params.type,
        memberId: params.memberId
      }));
      setNotifications((prev) => [...created, ...prev]);

      if (isSupabaseConfigured) {
        try {
          const rows = created
            .map((item) => {
              const uuid = getProfileUUID(item.recipientId);
              if (!uuid) return null;
              return {
                id: item.id,
                recipient_id: uuid,
                title: item.title,
                message: item.message,
                notification_type: item.type,
                member_id: item.memberId || null,
                is_read: false
              };
            })
            .filter(Boolean);
          if (rows.length > 0) {
            await (supabase.from('notifications') as any).insert(rows);
          }
        } catch (err) {
          console.warn('[Supabase pushNotification broadcast] Error:', err);
        }
      }
      return;
    }

    const newNotif: CMSNotification = {
      id: `NTF-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      recipientId: params.recipientId,
      title: params.title,
      message: params.message,
      timestamp,
      read: false,
      type: params.type,
      memberId: params.memberId
    };
    setNotifications((prev) => [newNotif, ...prev]);

    if (isSupabaseConfigured) {
      try {
        const recipientUuid = getProfileUUID(params.recipientId, true);
        if (recipientUuid) {
          await (supabase.from('notifications') as any).insert({
            id: newNotif.id,
            recipient_id: recipientUuid,
            title: newNotif.title,
            message: newNotif.message,
            notification_type: params.type,
            member_id: params.memberId || null,
            is_read: false
          });
        }
      } catch (err) {
        console.warn('[Supabase pushNotification] Error:', err);
      }
    }
  };

  const updateUserProfile = async (updates: { name?: string; avatar?: string | null }): Promise<{ success: boolean; error?: string }> => {
    const nextName = updates.name !== undefined ? updates.name.trim() : currentUser.name;
    if (!nextName) {
      return { success: false, error: 'Display name cannot be empty.' };
    }
    const nextAvatar = updates.avatar === null ? undefined : (updates.avatar !== undefined ? updates.avatar : currentUser.avatar);
    const updatedUser: User = { ...currentUser, name: nextName, avatar: nextAvatar };
    setCurrentUser(updatedUser);

    try {
      const profileKey = `cpi_user_profile_${currentUser.id || currentUser.role}`;
      localStorage.setItem(profileKey, JSON.stringify({ name: nextName, avatar: nextAvatar || null }));
    } catch {
      // Ignore storage errors
    }

    if (isSupabaseConfigured) {
      try {
        await supabase.auth.updateUser({ data: { full_name: nextName } });
      } catch {
        // Non-blocking
      }
    }
    return { success: true };
  };

  const getProfileUUID = (userIdOrShepherdId?: string, fallback = false): string | null => {
    if (!userIdOrShepherdId) return fallback ? 'a0000000-0000-0000-0000-000000000001' : null;
    const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userIdOrShepherdId);
    if (isUUID) return userIdOrShepherdId;
    const idMap: Record<string, string> = {
      'USR-PASTOR-01': pastorProfileId || 'a0000000-0000-0000-0000-000000000001',
      'SH-01': 'a0000000-0000-0000-0000-000000000002',
      'SH-02': 'a0000000-0000-0000-0000-000000000003',
      'SH-03': 'a0000000-0000-0000-0000-000000000004',
      'SH-04': 'a0000000-0000-0000-0000-000000000005',
      'SH-05': 'a0000000-0000-0000-0000-000000000006'
    };
    return idMap[userIdOrShepherdId] || (fallback ? (pastorProfileId || 'a0000000-0000-0000-0000-000000000001') : null);
  };

  const markNotificationRead = (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );

    if (isSupabaseConfigured) {
      (supabase.from('notifications') as any)
        .update({ is_read: true })
        .eq('id', id)
        .then(({ error }: any) => {
          if (error) console.error('[Supabase markNotificationRead] Error:', error);
        });
    }
  };

  // 8. Messages — Shepherd sees only their own conversation with pastor
  const visibleMessages = isPastor
    ? messages
    : messages.filter(
        (m) => m.senderId === currentUser.id || m.recipientId === currentUser.id
      );

  const sendMessage = async (recipientId: string, content: string): Promise<{ success: boolean; error?: string }> => {
    if (!recipientId) {
      return { success: false, error: 'Select a recipient before sending.' };
    }
    const trimmedContent = content?.trim() || '';
    if (!trimmedContent) return { success: false, error: 'Message is empty. Type what you want to send.' };
    if (trimmedContent.length > 5000) return { success: false, error: 'Message is too long. Use 5000 characters or fewer.' };

    const target = shepherds.find((s) => s.id === recipientId);
    const newMsg: ChatMessage = {
      id: `MSG-${Date.now()}`,
      senderId: currentUser.id,
      senderName: currentUser.name,
      senderRole: currentUser.role as 'pastor' | 'shepherd',
      recipientId,
      recipientName: isPastor
        ? (target?.name || 'Shepherd')
        : 'Senior Pastor',
      content: trimmedContent,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' — just now',
      read: false
    };

    if (isSupabaseConfigured) {
      try {
        let recipientUuid = getProfileUUID(recipientId);
        if (!isPastor) {
          recipientUuid = getProfileUUID('USR-PASTOR-01', true);
        }
        if (!recipientUuid) {
          return { success: false, error: 'The selected recipient profile is not valid. Refresh the page and try again.' };
        }

        const { error } = await (supabase.from('chat_messages') as any)
          .insert({
            id: newMsg.id,
            sender_id: getProfileUUID(currentUser.id),
            sender_name: currentUser.name,
            sender_role: currentUser.role,
            recipient_id: recipientUuid,
            recipient_name: newMsg.recipientName,
            content: newMsg.content,
            is_read: false
          });

        if (error) {
          console.error('[Supabase sendMessage] Error:', error);
          return { success: false, error: mapError(error).message };
        }
      } catch (err: any) {
        console.error('[Supabase sendMessage] Catch:', err);
        return { success: false, error: mapError(err).message };
      }
    }

    setMessages((prev) => [...prev, newMsg]);
    const notifRecipient = isPastor
      ? recipientId
      : (pastorProfileId || 'USR-PASTOR-01');
    void pushNotification({
      recipientId: notifRecipient,
      title: `New Message from ${currentUser.name}`,
      message: trimmedContent.slice(0, 120),
      type: 'general'
    });
    return { success: true };
  };

  const updateMessage = async (messageId: string, content: string): Promise<{ success: boolean; error?: string }> => {
    const trimmedContent = content.trim();
    if (!trimmedContent || trimmedContent.length > 5000) {
      return { success: false, error: 'Message must contain 1 to 5000 characters.' };
    }
    const message = messages.find((item) => item.id === messageId);
    if (!message || message.senderId !== currentUser.id) {
      return { success: false, error: 'You can only edit messages you sent.' };
    }

    if (isSupabaseConfigured) {
      const { data, error } = await (supabase.from('chat_messages') as any)
        .update({ content: trimmedContent })
        .eq('id', messageId)
        .select('id');
      if (error) return { success: false, error: mapError(error).message };
      if (!data?.length) return { success: false, error: 'Message not found or you do not have permission to edit it.' };
    }

    setMessages((prev) => prev.map((item) => item.id === messageId ? { ...item, content: trimmedContent } : item));
    return { success: true };
  };

  const deleteMessage = async (messageId: string): Promise<{ success: boolean; error?: string }> => {
    const message = messages.find((item) => item.id === messageId);
    if (!message || message.senderId !== currentUser.id) {
      return { success: false, error: 'You can only delete messages you sent.' };
    }

    if (isSupabaseConfigured) {
      const { data, error } = await (supabase.from('chat_messages') as any)
        .delete()
        .eq('id', messageId)
        .select('id');
      if (error) return { success: false, error: mapError(error).message };
      if (!data?.length) return { success: false, error: 'Message not found or you do not have permission to delete it.' };
    }

    setMessages((prev) => prev.filter((item) => item.id !== messageId));
    return { success: true };
  };

  const markMessageRead = (messageId: string) => {
    setMessages((prev) =>
      prev.map((m) => (m.id === messageId ? { ...m, read: true } : m))
    );

    if (isSupabaseConfigured) {
      (supabase.from('chat_messages') as any)
        .update({ is_read: true })
        .eq('id', messageId)
        .then(({ error }: any) => {
          if (error) console.error('[Supabase markMessageRead] Error:', error);
        });
    }
  };

  // 9. Announcements — Pastor sees all; Shepherd sees general ('all_shepherds' / 'church_wide') or targeted to them
  const visibleAnnouncements = React.useMemo(
    () =>
      isPastor
        ? announcements
        : announcements.filter(
            (a) =>
              a.target === 'all_shepherds' ||
              a.target === 'church_wide' ||
              a.target === currentUser.id
          ),
    [isPastor, announcements, currentUser.id]
  );

  const createAnnouncement = async (data: Omit<ChurchAnnouncement, 'id' | 'authorName' | 'date'>): Promise<{ success: boolean; error?: string }> => {
    if (!data || !data.title?.trim() || !data.content?.trim()) {
      return { success: false, error: 'Please enter the required information.' };
    }

    const newAnn: ChurchAnnouncement = {
      ...data,
      id: `ANN-${Date.now()}`,
      authorName: currentUser.name,
      date: new Date().toISOString().split('T')[0]
    };

    if (isSupabaseConfigured) {
      try {
        const { error } = await (supabase.from('announcements') as any)
          .insert({
            id: newAnn.id,
            title: newAnn.title,
            content: newAnn.content,
            author_id: (await supabase.auth.getUser()).data.user?.id || getProfileUUID(currentUser.id),
            author_name: currentUser.name,
            priority: newAnn.priority,
            target: newAnn.target
          });

        if (error) {
          console.error('[Supabase createAnnouncement] Error:', error);
          return { success: false, error: mapError(error).message };
        }
      } catch (err: any) {
        console.error('[Supabase createAnnouncement] Catch:', err);
        return { success: false, error: mapError(err).message };
      }
    }

    setAnnouncements((prev) => [newAnn, ...prev]);
    const isBroadcast = newAnn.target === 'all_shepherds' || newAnn.target === 'church_wide';
    void pushNotification({
      recipientId: isBroadcast ? 'all' : newAnn.target,
      title: `New Announcement: ${newAnn.title}`,
      message: newAnn.content.slice(0, 120),
      type: 'general'
    });
    return { success: true };
  };

  const updateAnnouncement = async (announcementId: string, updates: Partial<ChurchAnnouncement>): Promise<{ success: boolean; error?: string }> => {
    if (!announcementId || !updates) return { success: false, error: 'There is no data to save.' };
    if (isSupabaseConfigured) {
      const dbPayload: any = {};
      if (updates.title !== undefined) dbPayload.title = updates.title.trim();
      if (updates.content !== undefined) dbPayload.content = updates.content.trim();
      if (updates.priority !== undefined) dbPayload.priority = updates.priority;
      if (updates.target !== undefined) dbPayload.target = updates.target;
      const { error } = await (supabase.from('announcements') as any).update(dbPayload).eq('id', announcementId);
      if (error) return { success: false, error: mapError(error).message };
    }
    setAnnouncements((prev) => prev.map((item) => item.id === announcementId ? { ...item, ...updates } : item));
    return { success: true };
  };

  const deleteAnnouncement = async (announcementId: string): Promise<{ success: boolean; error?: string }> => {
    if (!announcementId) return { success: false, error: 'Invalid announcement.' };
    const target = announcements.find((announcement) => announcement.id === announcementId);
    if (isSupabaseConfigured) {
      const { error } = await supabase.from('announcements').delete().eq('id', announcementId);
      if (error) return { success: false, error: mapError(error).message };
      await (supabase.from('audit_logs') as any).insert({
        id: `LOG-${Date.now()}`,
        actor_id: (await supabase.auth.getUser()).data.user?.id || null,
        actor_name: currentUser.name,
        actor_role: currentUser.role,
        action: 'DELETE_ANNOUNCEMENT',
        entity_type: 'Announcement',
        entity_id: announcementId,
        details: target ? `Deleted announcement ${target.title}` : `Deleted announcement ${announcementId}`
      });
    }
    setAnnouncements((prev) => prev.filter((item) => item.id !== announcementId));
    return { success: true };
  };

  // 10. Church Events — all roles see all events
  const visibleEvents = churchEvents;

  const createEvent = async (data: Omit<ChurchEvent, 'id' | 'createdBy' | 'createdAt'>): Promise<{ success: boolean; error?: string }> => {
    if (!data || !data.title?.trim() || !data.date?.trim() || !data.location?.trim()) {
      return { success: false, error: 'Please enter the required information.' };
    }

    const newEvt: ChurchEvent = {
      ...data,
      id: `EVT-${Date.now()}`,
      createdBy: currentUser.name,
      createdAt: new Date().toISOString().split('T')[0]
    };

    if (isSupabaseConfigured) {
      try {
        const { error } = await (supabase.from('church_events') as any)
          .insert({
            id: newEvt.id,
            title: newEvt.title,
            event_date: newEvt.date,
            event_time: newEvt.time,
            location: newEvt.location,
            description: newEvt.description,
            flyer_url: newEvt.flyerUrl || null,
            category: newEvt.category,
            created_by: currentUser.name
          });

        if (error) {
          console.error('[Supabase createEvent] Error:', error);
          return { success: false, error: mapError(error).message };
        }
      } catch (err: any) {
        console.error('[Supabase createEvent] Catch:', err);
        return { success: false, error: mapError(err).message };
      }
    }

    setChurchEvents((prev) => [newEvt, ...prev]);
    void pushNotification({
      recipientId: 'all',
      title: `New Church Event: ${newEvt.title}`,
      message: `${newEvt.date} • ${newEvt.location}`,
      type: 'general'
    });
    return { success: true };
  };

  const updateEvent = async (eventId: string, updates: Partial<ChurchEvent>): Promise<{ success: boolean; error?: string }> => {
    if (!eventId || !updates) return { success: false, error: 'There is no data to save.' };
    if (isSupabaseConfigured) {
      const dbPayload: any = {};
      if (updates.title !== undefined) dbPayload.title = updates.title.trim();
      if (updates.date !== undefined) dbPayload.event_date = updates.date;
      if (updates.time !== undefined) dbPayload.event_time = updates.time;
      if (updates.location !== undefined) dbPayload.location = updates.location.trim();
      if (updates.description !== undefined) dbPayload.description = updates.description.trim();
      if (updates.flyerUrl !== undefined) dbPayload.flyer_url = updates.flyerUrl || null;
      if (updates.category !== undefined) dbPayload.category = updates.category;
      const { error } = await (supabase.from('church_events') as any).update(dbPayload).eq('id', eventId);
      if (error) return { success: false, error: mapError(error).message };
    }
    setChurchEvents((prev) => prev.map((item) => item.id === eventId ? { ...item, ...updates } : item));
    return { success: true };
  };

  const deleteEvent = async (eventId: string): Promise<{ success: boolean; error?: string }> => {
    if (!eventId) return { success: false, error: 'Invalid event.' };
    const target = churchEvents.find((event) => event.id === eventId);
    if (isSupabaseConfigured) {
      const { error } = await supabase.from('church_events').delete().eq('id', eventId);
      if (error) return { success: false, error: mapError(error).message };
      await (supabase.from('audit_logs') as any).insert({
        id: `LOG-${Date.now()}`,
        actor_id: (await supabase.auth.getUser()).data.user?.id || null,
        actor_name: currentUser.name,
        actor_role: currentUser.role,
        action: 'DELETE_EVENT',
        entity_type: 'Event',
        entity_id: eventId,
        details: target ? `Deleted event ${target.title}` : `Deleted event ${eventId}`
      });
    }
    setChurchEvents((prev) => prev.filter((item) => item.id !== eventId));
    return { success: true };
  };

  // Actions
  const registerMember = async (newMemData: Omit<Member, 'id' | 'registeredAt' | 'registeredBy'>): Promise<{ success: boolean; error?: string; member?: Member }> => {
    if (currentUser.role !== 'pastor' && currentUser.role !== 'shepherd') {
      return { success: false, error: 'Only a pastor or shepherd can add members.' };
    }
    if (!newMemData || !newMemData.firstName?.trim() || !newMemData.phone?.trim()) {
      return { success: false, error: 'Please enter the required information.' };
    }

    const formattedPhone = formatPhone(newMemData.phone.trim());
    const normalizedDob = normalizeDate(newMemData.dateOfBirth);

    // Duplicate detection on normalized phone / email, naming who already has it
    const normPhone = (p: string) => p.replace(/[\s\-()]/g, '').replace(/^233/, '0').replace(/^0/, '');
    const phoneDup = members.find((m) => normPhone(m.phone) === normPhone(newMemData.phone.trim()));
    if (phoneDup) {
      return {
        success: false,
        error: `This phone number is already registered to ${phoneDup.firstName} ${phoneDup.lastName}.`
      };
    }
    if (newMemData.email?.trim()) {
      const emailDup = members.find(
        (m) => m.email && m.email.toLowerCase() === newMemData.email!.trim().toLowerCase()
      );
      if (emailDup) {
        return {
          success: false,
          error: `This email address is already registered to ${emailDup.firstName} ${emailDup.lastName}.`
        };
      }
    }

    const newId = nextMemberId(members.map((member) => member.id));
    if (!newId) return { success: false, error: 'The three-digit member ID range is full.' };

    const newMember: Member = {
      ...newMemData,
      firstName: newMemData.firstName.trim(),
      lastName: newMemData.lastName?.trim() || '—',
      phone: formattedPhone,
      email: newMemData.email?.trim() || '',
      dateOfBirth: normalizedDob || undefined,
      status: newMemData.status || 'Active',
      id: newId,
      registeredAt: new Date().toISOString().split('T')[0],
      registeredBy: currentUser.name || 'Senior Pastor'
    };

    if (isSupabaseConfigured) {
      try {
        // Resolve shepherd UUID — null is acceptable (column is nullable FK)
        const shepherdUuid = getProfileUUID(newMember.currentShepherdId) ?? null;

        const memberPayload: Record<string, any> = {
          id: newId,
          first_name: newMember.firstName,
          last_name: newMember.lastName,
          phone: newMember.phone,
          email: newMember.email || null,
          city: newMember.city || 'Central District',
          date_of_birth: normalizedDob,
          gender: newMember.gender || null,
          status: newMember.status || 'New Member',
          spiritual_stage: newMember.spiritualStage || 'New Convert',
          department: newMember.department || null,
          cell_group: newMember.cellGroup,
          current_shepherd_id: shepherdUuid,
          current_shepherd_name: newMember.currentShepherdName || null,
          registered_at: newMember.registeredAt,
          registered_by: newMember.registeredBy,
          general_notes: newMember.generalNotes || null
        };

        let { error } = await (supabase.from('members') as any).insert(memberPayload);

        // If the FK on current_shepherd_id fails (profile UUID doesn't exist in DB yet),
        // retry without the shepherd FK so the member is still saved
        if (error && (error.code === '23503' || error.message?.includes('foreign key'))) {
          console.warn('[Supabase registerMember] Shepherd FK failed, retrying without shepherd_id:', error.message);
          const retryPayload = { ...memberPayload, current_shepherd_id: null };
          const retryResult = await (supabase.from('members') as any).insert(retryPayload);
          error = retryResult.error;
        }

        if (error) {
          console.error('[Supabase registerMember] Error:', error);
          return { success: false, error: mapError(error).message };
        }
      } catch (err: any) {
        console.error('[Supabase registerMember] Catch:', err);
        return { success: false, error: mapError(err).message };
      }
    }

    setMembers((prev) => [newMember, ...prev]);

    setAuditLogs((prev) => [
      {
        id: `LOG-${Date.now()}`,
        timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19),
        actorName: currentUser.name,
        actorRole: currentUser.role,
        action: 'REGISTER_MEMBER',
        entityType: 'Member',
        entityId: newId,
        details: `Enrolled ${newMember.firstName} ${newMember.lastName} into ${newMember.cellGroup}`
      },
      ...prev
    ]);

    return { success: true, member: newMember };
  };

  const registerVisitor = async (
    data: Omit<VisitorRecord, 'id' | 'contactAttempts' | 'linkedMemberId'>,
    linkedMemberId?: string
  ): Promise<{ success: boolean; error?: string; visitor?: VisitorRecord }> => {
    if (currentUser.role !== 'pastor' && currentUser.role !== 'shepherd') {
      return { success: false, error: 'Only a pastor or shepherd can register visitors.' };
    }
    if (!data || !data.name?.trim() || !data.phone?.trim()) {
      return { success: false, error: 'Please enter the required information.' };
    }

    const formattedPhone = formatPhone(data.phone.trim());
    const newId = `VIS-${Date.now().toString().slice(-6)}`;
    const visitDate = normalizeDate(data.visitDate) || new Date().toISOString().split('T')[0];

    const newVisitor: VisitorRecord = {
      ...data,
      id: newId,
      name: data.name.trim(),
      phone: formattedPhone,
      email: data.email?.trim() || '',
      visitDate,
      serviceAttended: data.serviceAttended || 'Sunday Service',
      journeyStage: data.journeyStage || 'First Visit',
      contactAttempts: 0,
      linkedMemberId,
      notes: data.notes || ''
    };

    if (isSupabaseConfigured) {
      try {
        // Resolve shepherd UUID — column is nullable so null is acceptable
        const shepherdUuid = getProfileUUID(newVisitor.assignedShepherdId) ?? null;

        const visitorPayload: Record<string, any> = {
          id: newId,
          name: newVisitor.name,
          phone: newVisitor.phone,
          email: newVisitor.email || null,
          visit_date: newVisitor.visitDate,
          service_attended: newVisitor.serviceAttended,
          invited_by: newVisitor.invitedBy || null,
          assigned_shepherd_id: shepherdUuid,
          assigned_shepherd_name: newVisitor.assignedShepherdName || null,
          linked_member_id: linkedMemberId || null,
          journey_stage: newVisitor.journeyStage,
          contact_attempts: 0,
          notes: newVisitor.notes || null
        };

        let { error } = await (supabase.from('visitors') as any).insert(visitorPayload);

        // If shepherd FK fails (profile UUID not in DB), retry without shepherd FK
        if (error && (error.code === '23503' || error.message?.includes('foreign key'))) {
          console.warn('[Supabase registerVisitor] Shepherd FK failed, retrying without shepherd_id:', error.message);
          const retryPayload = { ...visitorPayload, assigned_shepherd_id: null };
          const retryResult = await (supabase.from('visitors') as any).insert(retryPayload);
          error = retryResult.error;
        }

        if (error) {
          console.error('[Supabase registerVisitor] Error:', error);
          return { success: false, error: mapError(error).message };
        }
      } catch (err: any) {
        console.error('[Supabase registerVisitor] Catch:', err);
        return { success: false, error: mapError(err).message };
      }
    }

    setVisitors((prev) => [newVisitor, ...prev]);

    return { success: true, visitor: newVisitor };
  };

  const updateVisitor = async (
    visitorId: string,
    updates: Partial<VisitorRecord>
  ): Promise<{ success: boolean; error?: string }> => {
    const existing = visitors.find((v) => v.id === visitorId);
    if (!existing) {
      return { success: false, error: 'Visitor record not found.' };
    }

    const updatedName = updates.name !== undefined ? updates.name.trim() : existing.name;
    const updatedPhone = updates.phone !== undefined ? formatPhone(updates.phone.trim()) : existing.phone;
    if (!updatedName || !updatedPhone) {
      return { success: false, error: 'Name and telephone are required.' };
    }

    const updatedVisitDate = updates.visitDate !== undefined
      ? normalizeDate(updates.visitDate) || existing.visitDate
      : existing.visitDate;

    const merged: VisitorRecord = {
      ...existing,
      ...updates,
      name: updatedName,
      phone: updatedPhone,
      email: updates.email !== undefined ? updates.email.trim() : existing.email,
      visitDate: updatedVisitDate,
      notes: updates.notes !== undefined ? updates.notes.trim() : existing.notes
    };

    if (isSupabaseConfigured) {
      try {
        const shepherdUuid = getProfileUUID(merged.assignedShepherdId) ?? null;
        const dbPayload: Record<string, any> = {
          name: merged.name,
          phone: merged.phone,
          email: merged.email || null,
          visit_date: merged.visitDate,
          service_attended: merged.serviceAttended,
          invited_by: merged.invitedBy || null,
          assigned_shepherd_id: shepherdUuid,
          assigned_shepherd_name: merged.assignedShepherdName || null,
          journey_stage: merged.journeyStage,
          contact_attempts: merged.contactAttempts,
          notes: merged.notes || null
        };

        const { error } = await (supabase.from('visitors') as any)
          .update(dbPayload)
          .eq('id', visitorId);

        if (error) {
          console.error('[Supabase updateVisitor] Error:', error);
          return { success: false, error: mapError(error).message };
        }
      } catch (err: any) {
        console.error('[Supabase updateVisitor] Catch:', err);
        return { success: false, error: mapError(err).message };
      }
    }

    setVisitors((prev) => prev.map((v) => (v.id === visitorId ? merged : v)));

    setAuditLogs((prev) => [
      {
        id: `LOG-${Date.now()}`,
        timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19),
        actorName: currentUser.name,
        actorRole: currentUser.role,
        action: 'UPDATE_VISITOR',
        entityType: 'Visitor',
        entityId: visitorId,
        details: `Updated visitor profile for ${merged.name}`
      },
      ...prev
    ]);

    return { success: true };
  };

  const deleteVisitor = async (visitorId: string): Promise<{ success: boolean; error?: string }> => {
    const existing = visitors.find((v) => v.id === visitorId);
    if (!existing) {
      return { success: false, error: 'Visitor record not found.' };
    }

    if (isSupabaseConfigured) {
      try {
        const { error } = await (supabase.from('visitors') as any)
          .delete()
          .eq('id', visitorId);

        if (error) {
          console.error('[Supabase deleteVisitor] Error:', error);
          return { success: false, error: mapError(error).message };
        }
      } catch (err: any) {
        console.error('[Supabase deleteVisitor] Catch:', err);
        return { success: false, error: mapError(err).message };
      }
    }

    setVisitors((prev) => prev.filter((v) => v.id !== visitorId));
    setVisitorAttendanceRecords((prev) => prev.filter((r) => r.visitorId !== visitorId));

    setAuditLogs((prev) => [
      {
        id: `LOG-${Date.now()}`,
        timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19),
        actorName: currentUser.name,
        actorRole: currentUser.role,
        action: 'DELETE_VISITOR',
        entityType: 'Visitor',
        entityId: visitorId,
        details: `Deleted visitor record for ${existing.name}`
      },
      ...prev
    ]);

    return { success: true };
  };

  const recordVisitorAttendance = async (
    visitorId: string,
    date: string,
    status: 'Present' | 'Absent'
  ): Promise<{ success: boolean; error?: string }> => {
    if (!isSundayDate(date) || new Date(`${date}T00:00:00`) > new Date()) {
      return { success: false, error: 'Choose a Sunday that is today or earlier.' };
    }
    const visitor = visibleVisitors.find((item) => item.id === visitorId);
    if (!visitor || (currentUser.role !== 'pastor' && currentUser.role !== 'shepherd')) {
      return { success: false, error: 'You do not have permission to record this visitor’s attendance.' };
    }

    const record: VisitorAttendanceRecord = {
      id: `VATT-${visitorId}-${date}`,
      visitorId,
      attendanceDate: date,
      status
    };
    const updatedRecords = [
      ...visitorAttendanceRecords.filter((item) => !(item.visitorId === visitorId && item.attendanceDate === date)),
      record
    ];

    if (isSupabaseConfigured) {
      const { data: authData } = await supabase.auth.getUser();
      const { error } = await supabase.from('visitor_attendance_records').upsert({
        visitor_id: visitorId,
        attendance_date: date,
        status,
        recorded_by: authData.user?.id || null,
        recorded_at: new Date().toISOString()
      }, { onConflict: 'visitor_id,attendance_date' });
      if (error) return { success: false, error: mapError(error).message };
    }

    setVisitorAttendanceRecords(updatedRecords);
    const attendanceStreak = getConsecutiveSundayAttendance(updatedRecords, visitorId);
    if (attendanceStreak < 3 || visitor.journeyStage === 'Joined/Registered') {
      return { success: true };
    }

    let linkedMemberId = visitor.linkedMemberId;
    let member = linkedMemberId ? members.find((item) => item.id === linkedMemberId) : undefined;
    if (!member) {
      const normalizedPhone = visitor.phone.replace(/\D/g, '').replace(/^233/, '').replace(/^0/, '');
      member = members.find((item) =>
        item.phone.replace(/\D/g, '').replace(/^233/, '').replace(/^0/, '') === normalizedPhone
      );
    }
    if (!member) {
      linkedMemberId = nextMemberId(members.map((item) => item.id));
      if (!linkedMemberId) return { success: false, error: 'The three-digit member ID range is full.' };
      const nameParts = visitor.name.split(' ');
      const assignedShepherd = shepherds.find((s) => s.id === visitor.assignedShepherdId);
      member = {
        id: linkedMemberId,
        firstName: nameParts[0] || '',
        lastName: nameParts.slice(1).join(' ') || '—',
        phone: visitor.phone,
        email: visitor.email,
        city: 'Central District',
        status: 'New Member',
        spiritualStage: 'New Convert',
        cellGroup: assignedShepherd?.cell || 'Unassigned',
        currentShepherdId: visitor.assignedShepherdId,
        currentShepherdName: visitor.assignedShepherdName,
        registeredAt: visitor.visitDate,
        registeredBy: currentUser.name,
        generalNotes: `Completed three consecutive Sunday attendances. ${visitor.notes || ''}`
      };
      if (isSupabaseConfigured) {
        const payload = {
          id: member.id,
          first_name: member.firstName,
          last_name: member.lastName,
          phone: member.phone,
          email: member.email || null,
          city: member.city,
          status: member.status,
          spiritual_stage: member.spiritualStage,
          cell_group: member.cellGroup,
          current_shepherd_id: getProfileUUID(member.currentShepherdId),
          current_shepherd_name: member.currentShepherdName || null,
          registered_at: member.registeredAt,
          registered_by: member.registeredBy,
          general_notes: member.generalNotes || null
        };
        const { error } = await (supabase.from('members') as any).insert(payload);
        if (error) return { success: false, error: `Attendance saved, but membership promotion failed: ${mapError(error).message}` };
      }
      setMembers((previous) => [member!, ...previous]);
    } else {
      linkedMemberId = member.id;
      if (member.status !== 'New Member') {
        if (isSupabaseConfigured) {
          const { error } = await supabase.from('members').update({ status: 'New Member' }).eq('id', member.id);
          if (error) return { success: false, error: `Attendance saved, but membership promotion failed: ${mapError(error).message}` };
        }
        member = { ...member, status: 'New Member' };
        setMembers((previous) => previous.map((item) => item.id === member!.id ? member! : item));
      }
    }

    if (isSupabaseConfigured) {
      const { error } = await supabase.from('visitors').update({
        linked_member_id: linkedMemberId,
        journey_stage: 'Joined/Registered'
      }).eq('id', visitorId);
      if (error) return { success: false, error: `Member was added, but the visitor record could not be updated: ${mapError(error).message}` };
    }

    setVisitors((previous) => previous.map((item) => item.id === visitorId
      ? { ...item, linkedMemberId, journeyStage: 'Joined/Registered' }
      : item));
    setAuditLogs((previous) => [{
      id: `LOG-${Date.now()}`,
      timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19),
      actorName: currentUser.name,
      actorRole: currentUser.role,
      action: 'PROMOTE_VISITOR',
      entityType: 'Member',
      entityId: linkedMemberId || '',
      details: `Moved ${visitor.name} to the member attendance list after three consecutive Sunday attendances.`
    }, ...previous]);
    return { success: true };
  };

  const updateMember = async (memberId: string, updates: Partial<Member>): Promise<{ success: boolean; error?: string }> => {
    if (!memberId || !updates || Object.keys(updates).length === 0) {
      return { success: false, error: 'There is no data to save.' };
    }

    if (isSupabaseConfigured) {
      try {
        const dbPayload: any = {};
        if (updates.firstName !== undefined) dbPayload.first_name = updates.firstName.trim();
        if (updates.lastName !== undefined) dbPayload.last_name = updates.lastName.trim();
        if (updates.phone !== undefined) {
          const gPhone = formatPhone(updates.phone.trim());
          dbPayload.phone = gPhone;
          updates.phone = gPhone;
        }
        if (updates.email !== undefined) dbPayload.email = updates.email.trim() || null;
        if (updates.city !== undefined) dbPayload.city = updates.city;
        if (updates.dateOfBirth !== undefined) {
          const norm = normalizeDate(updates.dateOfBirth);
          dbPayload.date_of_birth = norm;
          updates.dateOfBirth = norm || undefined;
        }
        if (updates.gender !== undefined) dbPayload.gender = updates.gender || null;
        if (updates.status !== undefined) dbPayload.status = updates.status;
        if (updates.spiritualStage !== undefined) dbPayload.spiritual_stage = updates.spiritualStage;
        if (updates.department !== undefined) dbPayload.department = updates.department || null;
        if (updates.cellGroup !== undefined) dbPayload.cell_group = updates.cellGroup;
        if (updates.generalNotes !== undefined) dbPayload.general_notes = updates.generalNotes || null;
        if (updates.confidentialNotes !== undefined) dbPayload.confidential_notes = updates.confidentialNotes || null;

        const { error } = await (supabase.from('members') as any)
          .update(dbPayload)
          .eq('id', memberId);

        if (error) {
          console.error('[Supabase updateMember] Error:', error);
          return { success: false, error: mapError(error).message };
        }
      } catch (err: any) {
        console.error('[Supabase updateMember] Catch:', err);
        return { success: false, error: mapError(err).message };
      }
    }

    setMembers((prev) =>
      prev.map((m) => (m.id === memberId ? { ...m, ...updates } : m))
    );
    return { success: true };
  };

  const deleteShepherd = async (shepherdId: string): Promise<{ success: boolean; error?: string }> => {
    if (currentUser.role !== 'pastor') {
      return { success: false, error: 'Only the pastor can delete shepherd accounts.' };
    }
    if (!shepherdId) return { success: false, error: 'Invalid shepherd.' };

    const target = shepherds.find((shepherd) => shepherd.id === shepherdId);
    if (!target) return { success: false, error: 'Shepherd not found.' };

    if (isSupabaseConfigured) {
      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData.session?.access_token;
      if (!accessToken) return { success: false, error: 'Your session has expired. Please log in again.' };

      try {
        const res = await fetch(`${import.meta.env.VITE_API_URL || 'https://cpi-backend-api-70zt.onrender.com'}/api/shepherds/${encodeURIComponent(shepherdId)}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${accessToken}` }
        });
        const result = await res.json();
        if (!res.ok || !result.success) {
          return { success: false, error: result.error || 'Unable to delete the shepherd.' };
        }
      } catch (err: any) {
        return { success: false, error: mapError(err).message };
      }
    }

    setShepherds((prev) => prev.filter((shepherd) => shepherd.id !== shepherdId));
    setAuditLogs((prev) => [
      {
        id: `LOG-${Date.now()}`,
        timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19),
        actorName: currentUser.name,
        actorRole: currentUser.role,
        action: 'DELETE_SHEPHERD',
        entityType: 'Shepherd',
        entityId: shepherdId,
        details: `Deleted shepherd ${target.name}`
      },
      ...prev
    ]);
    return { success: true };
  };

  const setPpitShepherdPermission = async (
    shepherdId: string,
    granted: boolean
  ): Promise<{ success: boolean; error?: string }> => {
    if (!isPastor) {
      return { success: false, error: 'Only the Pastor can manage PPIT permissions.' };
    }
    const target = shepherds.find((s) => s.id === shepherdId);
    if (!target) {
      return { success: false, error: 'Shepherd not found.' };
    }

    if (isSupabaseConfigured) {
      try {
        if (granted) {
          const { error: clearErr } = await (supabase.from('profiles') as any)
            .update({ is_ppit_shepherd: false })
            .neq('id', shepherdId);
          if (clearErr) return { success: false, error: mapError(clearErr).message };
        }

        const { error: updateErr } = await (supabase.from('profiles') as any)
          .update({ is_ppit_shepherd: granted })
          .eq('id', shepherdId);
        if (updateErr) return { success: false, error: mapError(updateErr).message };

        await (supabase.from('audit_logs') as any).insert({
          id: `LOG-${Date.now()}`,
          actor_id: (await supabase.auth.getUser()).data.user?.id || null,
          actor_name: currentUser.name,
          actor_role: currentUser.role,
          action: granted ? 'GRANT_PPIT_PERMISSION' : 'REVOKE_PPIT_PERMISSION',
          entity_type: 'Shepherd',
          entity_id: shepherdId,
          details: `${granted ? 'Granted' : 'Revoked'} PPIT management permission for ${target.name}`
        });
      } catch (err: any) {
        return { success: false, error: mapError(err).message };
      }
    }

    setShepherds((prev) =>
      prev.map((s) => ({
        ...s,
        isPpitShepherd: granted ? s.id === shepherdId : s.id === shepherdId ? false : s.isPpitShepherd
      }))
    );

    return { success: true };
  };

  const deleteMember = async (memberId: string): Promise<{ success: boolean; error?: string }> => {
    if (currentUser.role !== 'pastor' && currentUser.role !== 'shepherd') {
      return { success: false, error: 'Only a pastor or shepherd can delete members.' };
    }
    if (!memberId) return { success: false, error: 'Invalid member.' };
    const target = members.find((member) => member.id === memberId);
    if (!target || (currentUser.role === 'shepherd' && !visibleMembers.some((member) => member.id === memberId))) {
      return { success: false, error: 'You can only delete members in your assigned shepherd group.' };
    }
    if (isSupabaseConfigured) {
      try {
        const { error } = await supabase.from('members').delete().eq('id', memberId);
        if (error) return { success: false, error: mapError(error).message };
        await (supabase.from('audit_logs') as any).insert({
          id: `LOG-${Date.now()}`,
          actor_id: (await supabase.auth.getUser()).data.user?.id || null,
          actor_name: currentUser.name,
          actor_role: currentUser.role,
          action: 'DELETE_MEMBER',
          entity_type: 'Member',
          entity_id: memberId,
          details: target ? `Deleted member ${target.firstName} ${target.lastName}` : `Deleted member ${memberId}`
        });
      } catch (err: any) {
        return { success: false, error: mapError(err).message };
      }
    }
    setMembers((prev) => prev.filter((member) => member.id !== memberId));
    setVisitors((prev) => prev.map((visitor) => visitor.linkedMemberId === memberId
      ? { ...visitor, linkedMemberId: undefined }
      : visitor));
    return { success: true };
  };

  const reassignMember = async (memberId: string, newShepherdId: string, reason: string): Promise<{ success: boolean; error?: string }> => {
    if (currentUser.role !== 'pastor') {
      return { success: false, error: 'Only a pastor can assign or reassign members.' };
    }
    if (!memberId) {
      return { success: false, error: 'Please select at least one record before proceeding.' };
    }
    if (!newShepherdId) {
      return { success: false, error: 'Please select a target shepherd.' };
    }
    if (!reason?.trim()) {
      return { success: false, error: 'Enter a transfer reason.' };
    }
    if (reason.trim().length > 500) {
      return { success: false, error: 'Transfer reason must be 500 characters or fewer.' };
    }

    const targetShepherd = shepherds.find((s) => s.id === newShepherdId);
    if (!targetShepherd) {
      return { success: false, error: 'Target shepherd not found.' };
    }

    const targetMember = members.find((m) => m.id === memberId);
    if (!targetMember) {
      return { success: false, error: 'Member not found.' };
    }
    const oldShepherdId = targetMember.currentShepherdId;
    if (targetShepherd.id === oldShepherdId) {
      return { success: false, error: 'This member is already assigned to that shepherd.' };
    }
    if (targetShepherd.assignedCount >= targetShepherd.maxCapacity) {
      return { success: false, error: `${targetShepherd.name} has reached the ${targetShepherd.maxCapacity}-member capacity.` };
    }

    // Record assignment history
    const newAssignment: ShepherdAssignment = {
      id: `ASN-${Date.now()}`,
      memberId,
      memberName: `${targetMember.firstName} ${targetMember.lastName}`,
      shepherdId: targetShepherd.id,
      shepherdName: targetShepherd.name,
      cellGroup: targetShepherd.cell,
      startDate: new Date().toISOString().split('T')[0],
      status: 'Active',
      assignedBy: currentUser.name,
      reason: reason || 'Geographic relocation / Care balancing'
    };

    if (isSupabaseConfigured) {
      try {
        const shepherdUuid = getProfileUUID(targetShepherd.id);
        if (!shepherdUuid) {
          return { success: false, error: 'The selected shepherd profile is not valid. Refresh the page and try again.' };
        }
        const { data: memberRow } = await supabase
          .from('members')
          .select('id')
          .eq('id', memberId)
          .maybeSingle();
        if (!memberRow) {
          return { success: false, error: 'Member not found in the live church database. Refresh and try again.' };
        }

        // Step 1: Update the member's current shepherd assignment (critical)
        const { error: memErr } = await (supabase.from('members') as any)
          .update({
            current_shepherd_id: shepherdUuid,
            current_shepherd_name: targetShepherd.name,
            cell_group: targetShepherd.cell
          })
          .eq('id', memberId);

        if (memErr) {
          console.error('[Supabase reassignMember memErr] Error:', memErr);
          return { success: false, error: mapError(memErr).message };
        }

        // Step 2: Record assignment history — non-critical, log but don't fail user operation
        const { error: asnErr } = await (supabase.from('shepherd_assignments') as any)
          .insert({
            id: newAssignment.id,
            member_id: memberId,
            member_name: newAssignment.memberName,
            shepherd_id: shepherdUuid,
            shepherd_name: targetShepherd.name,
            cell_group: targetShepherd.cell,
            start_date: newAssignment.startDate,
            status: 'Active',
            assigned_by: currentUser.name,
            reason: newAssignment.reason
          });

        if (asnErr) {
          // Log the warning but do not block the user — the member record was already updated
          console.warn('[Supabase shepherd_assignments] Non-critical insert failed:', asnErr.message || asnErr);
        }

        const { error: notifErr } = await (supabase.from('notifications') as any).insert({
          id: `NOTIF-${Date.now()}`,
          recipient_id: shepherdUuid,
          title: 'New Member Assigned to Your Shepherd Group',
          message: `${targetMember.firstName} ${targetMember.lastName} has been assigned to ${targetShepherd.cell}. Transfer reason: ${reason.trim()}.`,
          is_read: false,
          notification_type: 'assignment',
          member_id: memberId
        });
        if (notifErr) {
          console.warn('[Supabase notifications] Assignment notification failed:', notifErr.message || notifErr);
        }
      } catch (err: any) {
        console.error('[Supabase reassignMember] Catch:', err);
        return { success: false, error: mapError(err).message };
      }
    }

    setMembers((prev) =>
      prev.map((m) =>
        m.id === memberId
          ? {
              ...m,
              currentShepherdId: targetShepherd.id,
              currentShepherdName: targetShepherd.name,
              cellGroup: targetShepherd.cell
            }
          : m
      )
    );
    setAssignmentsHistory((prev) => [newAssignment, ...prev]);

    // Send automatic notification to the recipient Shepherd
    const newNotif: CMSNotification = {
      id: `NOTIF-${Date.now()}`,
      recipientId: targetShepherd.id,
      title: 'New Member Assigned to Your Shepherd Group',
      message: `${targetMember ? `${targetMember.firstName} ${targetMember.lastName}` : 'A new member'} has been assigned to your shepherd group (${targetShepherd.cell}) by ${currentUser.name}. Transfer reason: ${reason}.`,
      timestamp: 'Just now',
      read: false,
      type: 'assignment',
      memberId
    };
    setNotifications((prev) => [newNotif, ...prev]);

    // Recalculate capacity counts
    setShepherds((prev) =>
      prev.map((s) => {
        if (s.id === targetShepherd.id) {
          return { ...s, assignedCount: s.assignedCount + 1 };
        }
        if (oldShepherdId && s.id === oldShepherdId) {
          return { ...s, assignedCount: Math.max(0, s.assignedCount - 1) };
        }
        return s;
      })
    );
    return { success: true };
  };

  const batchReassignMembers = async (
    memberIds: string[],
    newShepherdId: string,
    reason: string
  ): Promise<{ success: boolean; error?: string; count?: number }> => {
    if (currentUser.role !== 'pastor') {
      return { success: false, error: 'Only a pastor can assign or reassign members.' };
    }
    const uniqueIds = Array.from(new Set(memberIds.filter(Boolean)));
    if (uniqueIds.length === 0) {
      return { success: false, error: 'Please select at least one member.' };
    }
    if (!newShepherdId) {
      return { success: false, error: 'Please select a target shepherd.' };
    }
    const trimmedReason = reason?.trim() || 'Shepherd group assignment';
    if (trimmedReason.length > 500) {
      return { success: false, error: 'Reason must be 500 characters or fewer.' };
    }

    const targetShepherd = shepherds.find((s) => s.id === newShepherdId);
    if (!targetShepherd) {
      return { success: false, error: 'Target shepherd not found.' };
    }

    const membersToAssign = members.filter(
      (m) => uniqueIds.includes(m.id) && m.currentShepherdId !== targetShepherd.id
    );
    if (membersToAssign.length === 0) {
      return { success: false, error: `Selected members are already assigned to ${targetShepherd.name}.` };
    }
    if (targetShepherd.assignedCount + membersToAssign.length > targetShepherd.maxCapacity) {
      const remaining = Math.max(0, targetShepherd.maxCapacity - targetShepherd.assignedCount);
      return {
        success: false,
        error: `${targetShepherd.name} only has ${remaining} remaining slot${remaining === 1 ? '' : 's'} (max ${targetShepherd.maxCapacity}).`
      };
    }

    const idsToUpdate = membersToAssign.map((m) => m.id);
    const today = new Date().toISOString().split('T')[0];
    const nowTs = Date.now();
    const newAssignments: ShepherdAssignment[] = membersToAssign.map((m, idx) => ({
      id: `ASN-${nowTs}-${idx}`,
      memberId: m.id,
      memberName: `${m.firstName} ${m.lastName}`,
      shepherdId: targetShepherd.id,
      shepherdName: targetShepherd.name,
      cellGroup: targetShepherd.cell,
      startDate: today,
      status: 'Active',
      assignedBy: currentUser.name,
      reason: trimmedReason
    }));

    if (isSupabaseConfigured) {
      try {
        const shepherdUuid = getProfileUUID(targetShepherd.id);
        if (!shepherdUuid) {
          return { success: false, error: 'The selected shepherd profile is not valid. Refresh the page and try again.' };
        }
        const { error: memErr } = await (supabase.from('members') as any)
          .update({
            current_shepherd_id: shepherdUuid,
            current_shepherd_name: targetShepherd.name,
            cell_group: targetShepherd.cell
          })
          .in('id', idsToUpdate);

        if (memErr) {
          return { success: false, error: mapError(memErr).message };
        }

        const { error: asnErr } = await (supabase.from('shepherd_assignments') as any).insert(
          newAssignments.map((a) => ({
            id: a.id,
            member_id: a.memberId,
            member_name: a.memberName,
            shepherd_id: shepherdUuid,
            shepherd_name: a.shepherdName,
            cell_group: a.cellGroup,
            start_date: a.startDate,
            status: 'Active',
            assigned_by: a.assignedBy,
            reason: a.reason
          }))
        );
        if (asnErr) {
          console.warn('[Supabase batchReassignMembers] History insert warning:', asnErr.message || asnErr);
        }

        await (supabase.from('notifications') as any).insert({
          id: `NOTIF-${nowTs}`,
          recipient_id: shepherdUuid,
          title: `${membersToAssign.length} Member${membersToAssign.length === 1 ? '' : 's'} Assigned to Your Group`,
          message: `${membersToAssign.length} member${membersToAssign.length === 1 ? '' : 's'} assigned to ${targetShepherd.cell}. Reason: ${trimmedReason}.`,
          is_read: false,
          notification_type: 'assignment',
          member_id: idsToUpdate[0]
        });
      } catch (err: any) {
        return { success: false, error: mapError(err).message };
      }
    }

    const updatedMembers = members.map((m) =>
      idsToUpdate.includes(m.id)
        ? {
            ...m,
            currentShepherdId: targetShepherd.id,
            currentShepherdName: targetShepherd.name,
            cellGroup: targetShepherd.cell
          }
        : m
    );
    setMembers(updatedMembers);
    setAssignmentsHistory((prev) => [...newAssignments, ...prev]);
    setNotifications((prev) => [
      {
        id: `NOTIF-${nowTs}`,
        recipientId: targetShepherd.id,
        title: `${membersToAssign.length} Member${membersToAssign.length === 1 ? '' : 's'} Assigned to Your Group`,
        message: `${membersToAssign.length} member${membersToAssign.length === 1 ? '' : 's'} assigned to ${targetShepherd.cell} by ${currentUser.name}.`,
        timestamp: 'Just now',
        read: false,
        type: 'assignment',
        memberId: idsToUpdate[0]
      },
      ...prev
    ]);
    setShepherds((prev) =>
      prev.map((s) => ({
        ...s,
        assignedCount: updatedMembers.filter((m) => m.currentShepherdId === s.id).length
      }))
    );
    return { success: true, count: membersToAssign.length };
  };

  const unassignMembers = async (
    memberIds: string[],
    reason?: string
  ): Promise<{ success: boolean; error?: string; count?: number }> => {
    if (currentUser.role !== 'pastor') {
      return { success: false, error: 'Only a pastor can unassign members.' };
    }
    const uniqueIds = Array.from(new Set(memberIds.filter(Boolean)));
    if (uniqueIds.length === 0) {
      return { success: false, error: 'Please select at least one member to unassign.' };
    }

    const assignedTargets = members.filter(
      (m) => uniqueIds.includes(m.id) && (!!m.currentShepherdId || (m.cellGroup && m.cellGroup !== 'Unassigned'))
    );
    if (assignedTargets.length === 0) {
      return { success: false, error: 'Selected members are already unassigned.' };
    }

    const idsToUnassign = assignedTargets.map((m) => m.id);
    if (isSupabaseConfigured) {
      try {
        const { error: memErr } = await (supabase.from('members') as any)
          .update({
            current_shepherd_id: null,
            current_shepherd_name: null,
            cell_group: 'Unassigned'
          })
          .in('id', idsToUnassign);

        if (memErr) {
          return { success: false, error: mapError(memErr).message };
        }

        await (supabase.from('attendance_records') as any)
          .update({
            shepherd_id: null,
            cell_group: 'Unassigned'
          })
          .in('member_id', idsToUnassign);

        await (supabase.from('follow_up_tasks') as any)
          .update({ shepherd_id: null })
          .in('member_id', idsToUnassign);
      } catch (err: any) {
        return { success: false, error: mapError(err).message };
      }
    }

    const updatedMembers = members.map((m) =>
      idsToUnassign.includes(m.id)
        ? {
            ...m,
            currentShepherdId: undefined,
            currentShepherdName: undefined,
            cellGroup: 'Unassigned'
          }
        : m
    );
    setMembers(updatedMembers);
    setAttendanceRecords((prev) =>
      prev.map((r) =>
        idsToUnassign.includes(r.memberId)
          ? { ...r, shepherdId: '', cellGroup: 'Unassigned' }
          : r
      )
    );
    setFollowUpTasks((prev) =>
      prev.map((t) =>
        idsToUnassign.includes(t.memberId)
          ? { ...t, shepherdId: '' }
          : t
      )
    );
    setShepherds((prev) =>
      prev.map((s) => ({
        ...s,
        assignedCount: updatedMembers.filter((m) => m.currentShepherdId === s.id).length
      }))
    );

    const affectedShepherds = Array.from(
      new Set(assignedTargets.map((m) => m.currentShepherdId).filter(Boolean) as string[])
    );
    affectedShepherds.forEach((shId) => {
      const countForShepherd = assignedTargets.filter((m) => m.currentShepherdId === shId).length;
      void pushNotification({
        recipientId: shId,
        title: 'Member Unassigned from Shepherd Group',
        message: `${countForShepherd} member${countForShepherd === 1 ? '' : 's'} unassigned${reason?.trim() ? ` (${reason.trim()})` : ''}.`,
        type: 'assignment'
      });
    });

    return { success: true, count: idsToUnassign.length };
  };

  const updateAttendance = (recordId: string, status: AttendanceStatus) => {
    setAttendanceRecords((prev) =>
      prev.map((r) =>
        r.id === recordId
          ? {
              ...r,
              status,
              recordedBy: currentUser.name,
              recordedAt: new Date().toISOString().replace('T', ' ').slice(0, 19)
            }
          : r
      )
    );

    if (isSupabaseConfigured) {
      (supabase.from('attendance_records') as any)
        .update({
          status,
          recorded_by: currentUser.name,
          recorded_at: new Date().toISOString()
        })
        .eq('id', recordId)
        .then(({ error }: any) => {
          if (error) console.error('[Supabase updateAttendance] Error:', error);
        });
    }
  };

  const recordSundayAttendance = async (
    memberId: string,
    status: AttendanceStatus,
    date = new Date().toISOString().split('T')[0],
    serviceName?: string,
    serviceCategory?: string
  ): Promise<{ success: boolean; error?: string }> => {
    if (!memberId || !status) {
      return { success: false, error: 'Please enter the required information.' };
    }
    if (serviceCategory && serviceCategory !== 'sunday') {
      return { success: false, error: 'Select a valid service category.' };
    }
    const member = members.find((m) => m.id === memberId);
    if (!member) {
      return { success: false, error: 'Member not found.' };
    }

    let targetRecordId = `ATT-${date.replace(/-/g, '')}-${Date.now().toString().slice(-4)}`;
    const existing = attendanceRecords.find(
      (r) =>
        r.memberId === memberId &&
        isSameAttendanceSession(r, {
          serviceDate: date,
          serviceName: 'Sunday Service',
          serviceCategory: serviceCategory || 'sunday'
        })
    );
    if (existing) {
      targetRecordId = existing.id;
    }

    if (isSupabaseConfigured) {
      try {
        const { error } = await (supabase.from('attendance_records') as any).upsert({
          id: targetRecordId,
          service_name: 'Sunday Service',
          service_category: serviceCategory || 'sunday',
          service_date: date,
          member_id: member.id,
          member_name: `${member.firstName} ${member.lastName}`,
          cell_group: member.cellGroup,
          shepherd_id:
            (member.currentShepherdId ? getProfileUUID(member.currentShepherdId) : null) ||
            (await supabase.auth.getUser()).data.user?.id ||
            null,
          status,
          recorded_by: currentUser.name,
          recorded_at: new Date().toISOString(),
          consecutive_absences: status === 'Absent' ? 1 : 0
        });

        if (error) {
          console.error('[Supabase recordSundayAttendance] Error:', error);
          return { success: false, error: mapError(error).message };
        }
      } catch (err: any) {
        console.error('[Supabase recordSundayAttendance] Catch:', err);
        return { success: false, error: mapError(err).message };
      }
    }

    setAttendanceRecords((prev) => {
      const existingIdx = prev.findIndex(
        (r) =>
          r.memberId === memberId &&
          isSameAttendanceSession(r, {
            serviceDate: date,
            serviceName: 'Sunday Service',
            serviceCategory: serviceCategory || 'sunday'
          })
      );

      if (existingIdx >= 0) {
        const copy = [...prev];
        copy[existingIdx] = {
          ...copy[existingIdx],
          status,
          recordedBy: currentUser.name,
          recordedAt: new Date().toISOString().replace('T', ' ').slice(0, 19)
        };
        return copy;
      }

      const newRecord: AttendanceRecord = {
        id: targetRecordId,
        serviceId: 'SRV-SUN-04',
        serviceName: 'Sunday Service',
        serviceCategory: serviceCategory || 'sunday',
        serviceDate: date,
        memberId: member.id,
        memberName: `${member.firstName} ${member.lastName}`,
        cellGroup: member.cellGroup,
        shepherdId: member.currentShepherdId,
        status,
        recordedBy: currentUser.name,
        recordedAt: new Date().toISOString().replace('T', ' ').slice(0, 19),
        consecutiveAbsences: status === 'Absent' ? 1 : 0
      };

      return [newRecord, ...prev];
    });

    return { success: true };
  };

  const batchSaveAttendance = async (
    recordsToSave: { memberId: string; status: AttendanceStatus; date: string }[],
    serviceName?: string,
    serviceCategory?: string
  ): Promise<{ success: boolean; error?: string; count?: number }> => {
    if (!recordsToSave || recordsToSave.length === 0) {
      return { success: false, error: 'There is no data to save.' };
    }
    if (currentUser.role !== 'pastor') {
      const canManageAllRecords = recordsToSave.every((record) =>
        visibleMembers.some((member) => member.id === record.memberId)
      );
      if (!canManageAllRecords) {
        return { success: false, error: 'You can only save attendance for members in your assigned cell.' };
      }
    }

    const authUserId = isSupabaseConfigured
      ? (await supabase.auth.getUser()).data.user?.id || null
      : null;
    const resolvedServiceName = (serviceName || '').trim() || (serviceCategory === 'cell' ? 'Cell Meeting' : 'Sunday Service');
    const resolvedCategory = serviceCategory === 'cell' ? 'cell' : 'sunday';
    if (serviceCategory && serviceCategory !== 'sunday' && serviceCategory !== 'cell') {
      return { success: false, error: 'Select a valid service category.' };
    }
    const uniqueRecords = Array.from(
      new Map(recordsToSave.map((rec) => [rec.memberId, rec])).values()
    );
    const payload = uniqueRecords.map((rec) => {
      const member = members.find((m) => m.id === rec.memberId);
      const existing = attendanceRecords.find(
        (a) =>
          a.memberId === rec.memberId &&
          (isSameAttendanceSession(a, {
            serviceDate: rec.date,
            serviceName: resolvedServiceName,
            serviceCategory: resolvedCategory
          }) ||
            (resolvedCategory === 'sunday' &&
              a.serviceDate === rec.date &&
              a.serviceCategory !== 'cell'))
      );
      const id = existing?.id || `ATT-${rec.date.replace(/-/g, '')}-${resolvedCategory}-${rec.memberId}`;

      const memberShepherdUuid = member?.currentShepherdId ? getProfileUUID(member.currentShepherdId) : null;

      return {
        id,
        service_name: resolvedServiceName,
        service_category: resolvedCategory,
        service_date: rec.date,
        member_id: rec.memberId,
        member_name: member ? `${member.firstName} ${member.lastName}` : 'Member',
        cell_group: member?.cellGroup || 'General',
        shepherd_id: memberShepherdUuid || authUserId,
        status: rec.status,
        recorded_by: currentUser.name,
        recorded_at: new Date().toISOString(),
        consecutive_absences: rec.status === 'Absent' ? 1 : 0
      };
    });

    if (isSupabaseConfigured) {
      try {
        const memberIds = Array.from(new Set(recordsToSave.map((record) => record.memberId)));
        const { data: validMembers, error: memberLookupError } = await (supabase.from('members') as any)
          .select('id')
          .in('id', memberIds);

        if (memberLookupError) {
          return { success: false, error: mapError(memberLookupError).message };
        }

        const validIds = new Set((validMembers || []).map((member: { id: string }) => member.id));
        const missingIds = memberIds.filter((memberId) => !validIds.has(memberId));
        if (missingIds.length > 0) {
          return {
            success: false,
            error: 'One or more selected members no longer exist in the live database. Refresh the page and try again.'
          };
        }

        if (!authUserId) {
          return { success: false, error: 'Your session has expired. Please log in again.' };
        }

        const { error } = await (supabase.from('attendance_records') as any).upsert(payload);
        if (error) {
          console.error('[Supabase batchSaveAttendance] Error:', error);
          return { success: false, error: mapError(error).message };
        }

      } catch (err: any) {
        console.error('[Supabase batchSaveAttendance] Catch:', err);
        return { success: false, error: mapError(err).message };
      }
    }

    // Update local state
    setAttendanceRecords((prev) => {
      const updated = [...prev];
      payload.forEach((p) => {
        const idx = updated.findIndex((r) => r.id === p.id);
        const localRec: AttendanceRecord = {
          id: p.id,
          serviceId: undefined,
          serviceName: p.service_name,
          serviceCategory: resolvedCategory,
          serviceDate: p.service_date,
          memberId: p.member_id,
          memberName: p.member_name,
          cellGroup: p.cell_group,
          shepherdId: p.shepherd_id || undefined,
          status: p.status as AttendanceStatus,
          recordedBy: p.recorded_by,
          recordedAt: new Date().toISOString().replace('T', ' ').slice(0, 19),
          consecutiveAbsences: p.consecutive_absences
        };
        if (idx >= 0) {
          updated[idx] = localRec;
        } else {
          updated.unshift(localRec);
        }
      });
      return updated;
    });

    return { success: true, count: payload.length };
  };

  const clearAttendanceSession = async (
    date: string,
    serviceName: string,
    serviceCategory: string,
    memberIds: string[]
  ): Promise<{ success: boolean; error?: string; count?: number }> => {
    if (!date || serviceCategory !== 'sunday') {
      return { success: false, error: 'Select a valid service date and session to clear.' };
    }

    const uniqueMemberIds = Array.from(new Set(memberIds));
    if (uniqueMemberIds.length === 0) {
      return { success: false, error: 'There are no attendance records to clear.' };
    }

    if (
      currentUser.role !== 'pastor' &&
      uniqueMemberIds.some((memberId) => !visibleMembers.some((member) => member.id === memberId))
    ) {
      return { success: false, error: 'You can only clear attendance for members in your assigned cell.' };
    }

    const memberIdSet = new Set(uniqueMemberIds);
    const targetRecordIds = attendanceRecords
      .filter((record) =>
        memberIdSet.has(record.memberId) &&
        isSameAttendanceSession(record, { serviceDate: date, serviceName, serviceCategory })
      )
      .map((record) => record.id);

    if (targetRecordIds.length === 0) {
      return { success: true, count: 0 };
    }

    if (isSupabaseConfigured) {
      try {
        const { data, error } = await (supabase.from('attendance_records') as any)
          .delete()
          .in('id', targetRecordIds)
          .select('id');

        if (error) {
          console.error('[Supabase clearAttendanceSession] Error:', error);
          return { success: false, error: mapError(error).message };
        }

        const deletedIds = new Set((data || []).map((record: { id: string }) => record.id));
        setAttendanceRecords((prev) => prev.filter((record) => !deletedIds.has(record.id)));
        return { success: true, count: deletedIds.size };
      } catch (error: any) {
        console.error('[Supabase clearAttendanceSession] Catch:', error);
        return { success: false, error: mapError(error).message };
      }
    }

    const targetIdSet = new Set(targetRecordIds);
    setAttendanceRecords((prev) => prev.filter((record) => !targetIdSet.has(record.id)));
    return { success: true, count: targetRecordIds.length };
  };

  // Dynamically calculate Sunday streaks comparing all Sunday services
  const sundayAbsenceReports: SundayAbsenceReport[] = React.useMemo(() => {
    const sundayRecords = attendanceRecords.filter(
      (r) =>
        (r.serviceName || '').toLowerCase().includes('sunday') ||
        (r.serviceId || '').startsWith('SRV-SUN')
    );

    const sundayDates = Array.from(
      new Set(sundayRecords.map((r) => r.serviceDate))
    ).sort((a, b) => new Date(b).getTime() - new Date(a).getTime());

    return members.map((m) => {
      let consecutiveMissedSundays = 0;
      let lastAttendedSunday: string | undefined;
      const missedSundays: string[] = [];

      for (const sDate of sundayDates) {
        const rec = sundayRecords.find(
          (r) => r.memberId === m.id && r.serviceDate === sDate
        );
        const status = rec ? rec.status : 'Absent';

        if (status === 'Present') {
          lastAttendedSunday = sDate;
          break; // Streak stops once an attended Sunday is reached
        } else {
          consecutiveMissedSundays++;
          missedSundays.push(sDate);
        }
      }

      let category: SundayAbsenceCategory = 'regular';
      let stageLabel = 'Good Standing (Active)';
      let actionPrompt = 'Sunday service attendance';

      if (consecutiveMissedSundays === 1) {
        category = 'red_list';
        stageLabel = 'Red List • 1 Missed Sunday';
        actionPrompt = 'Prompt telephone check-in & spiritual encouragement';
      } else if (consecutiveMissedSundays === 2) {
        category = 'red_list';
        stageLabel = 'Red List • 2 Consecutive Misses';
        actionPrompt = 'High Priority: Shepherd home visitation & care check';
      } else if (consecutiveMissedSundays >= 3) {
        category = 'critical_absentee';
        stageLabel = `Critical Absentee • ${consecutiveMissedSundays} Consecutive Misses`;
        actionPrompt = 'Pastoral Office escalation & welfare intervention';
      }

      return {
        memberId: m.id,
        memberName: `${m.firstName} ${m.lastName}`,
        phone: formatGhanaianPhone(m.phone),
        cellGroup: m.cellGroup,
        shepherdName: m.currentShepherdName || 'Unassigned',
        shepherdId: m.currentShepherdId,
        consecutiveMissedSundays,
        lastAttendedSunday,
        missedSundays,
        category,
        stageLabel,
        actionPrompt
      };
    });
  }, [members, attendanceRecords]);

  // Filtered by role
  const visibleSundayAbsenceReports = React.useMemo(() => {
    if (currentUser.role === 'pastor') {
      return sundayAbsenceReports;
    }
    const assignedIds = new Set(visibleMembers.map((m) => m.id));
    return sundayAbsenceReports.filter(
      (r) =>
        assignedIds.has(r.memberId) &&
        (r.shepherdId === currentUser.id || r.cellGroup === currentUser.assignedCell)
    );
  }, [sundayAbsenceReports, currentUser, visibleMembers]);

  const redListMembers = React.useMemo(() => {
    return visibleSundayAbsenceReports.filter((r) => r.category === 'red_list');
  }, [visibleSundayAbsenceReports]);

  const criticalAbsenteeMembers = React.useMemo(() => {
    return visibleSundayAbsenceReports.filter(
      (r) => r.category === 'critical_absentee'
    );
  }, [visibleSundayAbsenceReports]);

  const recordCellMeeting = async (
    meeting: Omit<CellMeeting, 'id' | 'shepherdId' | 'shepherdName' | 'cellName'>
  ): Promise<{ success: boolean; error?: string }> => {
    if (!meeting || !meeting.topic?.trim() || !meeting.date) {
      return { success: false, error: 'Please enter the required information.' };
    }

    const newMeeting: CellMeeting = {
      ...meeting,
      topic: meeting.topic.trim(),
      notes: meeting.notes?.trim() || '',
      id: `CELL-MTG-${Date.now()}`,
      cellName: currentUser.assignedCell || 'My Cell',
      shepherdId: currentUser.id,
      shepherdName: currentUser.name
    };

    if (isSupabaseConfigured) {
      try {
        const { data: userData } = await supabase.auth.getUser();
        const authUserId = userData?.user?.id || getProfileUUID(currentUser.id);
        if (!authUserId) {
          return { success: false, error: 'Your session has expired. Please log in again.' };
        }
        const { error } = await (supabase.from('cell_meetings') as any).insert({
          id: newMeeting.id,
          cell_name: newMeeting.cellName,
          shepherd_id: authUserId,
          shepherd_name: currentUser.name,
          meeting_date: newMeeting.date,
          topic: newMeeting.topic,
          attendees_count: newMeeting.attendeesCount,
          offering_amount: newMeeting.offeringAmount,
          notes: newMeeting.notes || null
        });

        if (error) {
          console.error('[Supabase recordCellMeeting] Error:', error);
          return { success: false, error: error.code === '42501' ? 'You do not have permission to save this. Please log in again or contact an administrator.' : 'Unable to save the record. Please try again.' };
        }

        // Also register cell fellowship offering in finance ledger
        if (meeting.offeringAmount > 0) {
          const newFinanceId = `FIN-${Date.now()}`;
          await (supabase.from('finance_records') as any).insert({
            id: newFinanceId,
            ref: `CELL-${Date.now().toString().slice(-4)}`,
            transaction_date: meeting.date,
            giver: `${newMeeting.cellName} Fellowship Offering`,
            category: 'Cell Fellowship Offering',
            method: 'Cash / Envelope',
            amount: meeting.offeringAmount,
            cell_group: newMeeting.cellName,
            source_meeting_id: newMeeting.id,
            status: 'Submitted',
            recorded_by: currentUser.name
          });
        }
      } catch (err: any) {
        console.error('[Supabase recordCellMeeting] Catch:', err);
        return { success: false, error: mapError(err).message };
      }
    }

    setCellMeetings((prev) => [newMeeting, ...prev]);

    if (meeting.offeringAmount > 0) {
      const newFinanceId = `FIN-${Date.now()}`;
      const newFinance: FinanceRecord = {
        id: newFinanceId,
        ref: `CELL-${Date.now().toString().slice(-4)}`,
        date: meeting.date,
        giver: `${newMeeting.cellName} Fellowship Offering`,
        category: 'Cell Fellowship Offering',
        method: 'Cash / Envelope',
        amount: meeting.offeringAmount,
        cellGroup: newMeeting.cellName,
        sourceMeetingId: newMeeting.id,
        status: 'Submitted',
        recordedBy: currentUser.name
      };
      setFinanceRecords((prev) => [newFinance, ...prev]);
    }

    return { success: true };
  };

  const updateCellMeeting = async (meetingId: string, updates: Partial<CellMeeting>): Promise<{ success: boolean; error?: string }> => {
    if (!meetingId || !updates) return { success: false, error: 'There is no data to save.' };
    if (isSupabaseConfigured) {
      const dbPayload: any = {};
      if (updates.date !== undefined) dbPayload.meeting_date = updates.date;
      if (updates.topic !== undefined) dbPayload.topic = updates.topic.trim();
      if (updates.attendeesCount !== undefined) dbPayload.attendees_count = updates.attendeesCount;
      if (updates.offeringAmount !== undefined) dbPayload.offering_amount = updates.offeringAmount;
      if (updates.notes !== undefined) dbPayload.notes = updates.notes.trim() || null;
      const { error } = await (supabase.from('cell_meetings') as any).update(dbPayload).eq('id', meetingId);
      if (error) return { success: false, error: mapError(error).message };
    }
    setCellMeetings((prev) => prev.map((item) => item.id === meetingId ? { ...item, ...updates } : item));
    return { success: true };
  };

  const deleteCellMeeting = async (meetingId: string): Promise<{ success: boolean; error?: string }> => {
    if (!meetingId) return { success: false, error: 'Invalid meeting.' };
    const target = cellMeetings.find((meeting) => meeting.id === meetingId);
    if (isSupabaseConfigured) {
      const { data, error } = await (supabase.from('cell_meetings') as any)
        .delete()
        .eq('id', meetingId)
        .select('id');
      if (error) return { success: false, error: mapError(error).message };
      if (!data?.length) return { success: false, error: 'Meeting was not deleted. Check that you have permission, then refresh and try again.' };
      await (supabase.from('audit_logs') as any).insert({
        id: `LOG-${Date.now()}`,
        actor_id: (await supabase.auth.getUser()).data.user?.id || null,
        actor_name: currentUser.name,
        actor_role: currentUser.role,
        action: 'DELETE_CELL_MEETING',
        entity_type: 'CellMeeting',
        entity_id: meetingId,
        details: target ? `Deleted cell meeting ${target.topic}` : `Deleted cell meeting ${meetingId}`
      });
    }
    setCellMeetings((prev) => prev.filter((item) => item.id !== meetingId));
    setFinanceRecords((prev) => prev.filter((record) => record.sourceMeetingId !== meetingId));
    return { success: true };
  };

  const updateTaskStatus = async (
    taskId: string,
    status: FollowUpStatus,
    note?: string
  ): Promise<{ success: boolean; error?: string }> => {
    if (!taskId) {
      return { success: false, error: 'There is no data to save.' };
    }

    if (isSupabaseConfigured) {
      try {
        const { error } = await (supabase.from('follow_up_tasks') as any)
          .update({
            status,
            notes: note || undefined,
            completed_at: status === 'Completed' ? new Date().toISOString() : null
          })
          .eq('id', taskId);

        if (error) {
          console.error('[Supabase updateTaskStatus] Error:', error);
          return { success: false, error: mapError(error).message };
        }
      } catch (err: any) {
        console.error('[Supabase updateTaskStatus] Catch:', err);
        return { success: false, error: mapError(err).message };
      }
    }

    setFollowUpTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? {
              ...t,
              status,
              notes: note || t.notes,
              completedAt: status === 'Completed' ? new Date().toISOString().split('T')[0] : undefined
            }
          : t
      )
    );

    return { success: true };
  };

  const addCareNote = async (note: {
    memberId: string;
    touchpointType: CareTouchpointType;
    noteDate: string;
    content: string;
    followUpNeeded?: boolean;
  }): Promise<{ success: boolean; error?: string }> => {
    if (!note.memberId) {
      return { success: false, error: 'Select a member before adding a note.' };
    }
    const trimmedContent = note.content?.trim() || '';
    if (!trimmedContent) {
      return { success: false, error: 'Note cannot be empty. Type what you want to record.' };
    }
    if (trimmedContent.length > 2000) {
      return { success: false, error: 'Note is too long. Keep it under 2000 characters.' };
    }

    const member = members.find((m) => m.id === note.memberId);
    const memberName = member ? `${member.firstName} ${member.lastName}`.trim() : 'Flock Member';
    const cellGroup = member?.cellGroup || currentUser.assignedCell || '';
    const noteDate = note.noteDate || new Date().toISOString().split('T')[0];
    const id = `CN-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    let shepherdUuid = currentUser.id;
    if (isSupabaseConfigured) {
      const { data: userData } = await supabase.auth.getUser();
      const authUserId = userData?.user?.id || getProfileUUID(currentUser.id);
      if (!authUserId) {
        return { success: false, error: 'Your session has expired. Please log in again.' };
      }
      shepherdUuid = authUserId;
      const { error } = await (supabase.from('care_notes') as any).insert({
        id,
        member_id: note.memberId,
        member_name: memberName,
        cell_group: cellGroup,
        shepherd_id: authUserId,
        shepherd_name: currentUser.name,
        touchpoint_type: note.touchpointType || 'General Care Note',
        note_date: noteDate,
        content: trimmedContent,
        follow_up_needed: Boolean(note.followUpNeeded)
      });
      if (error) {
        console.error('[Supabase addCareNote] Error:', error);
        return { success: false, error: mapError(error).message };
      }
    }

    const newNote: CareNote = {
      id,
      memberId: note.memberId,
      memberName,
      cellGroup,
      shepherdId: shepherdUuid,
      shepherdName: currentUser.name,
      touchpointType: note.touchpointType || 'General Care Note',
      noteDate,
      content: trimmedContent,
      followUpNeeded: Boolean(note.followUpNeeded),
      createdAt: new Date().toISOString()
    };

    setCareNotes((prev) => {
      const next = [newNote, ...prev];
      try {
        localStorage.setItem('cpi_care_notes', JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });

    return { success: true };
  };

  const deleteCareNote = async (noteId: string): Promise<{ success: boolean; error?: string }> => {
    if (!noteId) return { success: false, error: 'Invalid note selected.' };
    if (isSupabaseConfigured) {
      const { error } = await (supabase.from('care_notes') as any).delete().eq('id', noteId);
      if (error) {
        console.error('[Supabase deleteCareNote] Error:', error);
        return { success: false, error: mapError(error).message };
      }
    }
    setCareNotes((prev) => {
      const next = prev.filter((n) => n.id !== noteId);
      try {
        localStorage.setItem('cpi_care_notes', JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
    return { success: true };
  };

  const submitReport = async (
    reportId: string,
    narrative: string
  ): Promise<{ success: boolean; error?: string }> => {
    if (!narrative || !narrative.trim()) {
      return { success: false, error: 'Please enter the required information.' };
    }

    const id = reportId || `RPT-${Date.now()}`;
    const existingReport = shepherdReports.find((r) => r.id === id);
    if (existingReport && existingReport.status === 'Approved') {
      return { success: false, error: 'Approved reports cannot be edited.' };
    }
    const targetCell = currentUser.assignedCell || 'Cell Fellowship';
    const assignedSoulsCount = visibleMembers.length;
    const followUpsCompleted = followUpTasks.filter((t) => t.shepherdId === currentUser.id && t.status === 'Completed').length;
    const overdueTasks = followUpTasks.filter((t) => t.shepherdId === currentUser.id && t.status !== 'Completed' && t.status !== 'Cancelled' && t.dueDate ? t.dueDate < new Date().toISOString().split('T')[0] : false).length;
    const cellAttendanceCount = visibleCellMeetings.reduce((sum, m) => sum + (m.attendeesCount || 0), 0);
    const cellOfferingsTotal = visibleCellMeetings.reduce((sum, m) => sum + (m.offeringAmount || 0), 0);
    const period = existingReport?.period || new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    const attendanceAvgRate = (() => {
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      const cutoff = thirtyDaysAgo.toISOString().split('T')[0];
      const myRecords = attendanceRecords.filter(
        (a) => (a.shepherdId === currentUser.id || a.cellGroup === currentUser.assignedCell) && a.serviceDate >= cutoff
      );
      if (myRecords.length === 0) return 0;
      const present = myRecords.filter((a) => a.status === 'Present').length;
      return Math.round((present / myRecords.length) * 100);
    })();

    let resolvedShepherdId = currentUser.id;
    if (isSupabaseConfigured) {
      try {
        const { data: userData } = await supabase.auth.getUser();
        const authUserId = userData?.user?.id || getProfileUUID(currentUser.id);
        if (!authUserId) {
          return { success: false, error: 'Your session has expired. Please log in again.' };
        }
        resolvedShepherdId = authUserId;
        const corePayload = {
          id,
          shepherd_id: authUserId,
          shepherd_name: currentUser.name,
          cell_name: targetCell,
          narrative: narrative.trim(),
          status: 'Submitted',
          period,
          assigned_souls_count: assignedSoulsCount,
          attendance_avg_rate: attendanceAvgRate,
          follow_ups_completed: followUpsCompleted,
          overdue_tasks: overdueTasks,
          submitted_at: new Date().toISOString()
        };

        let { error } = await (supabase.from('shepherd_reports') as any).upsert({
          ...corePayload,
          cell_attendance_count: cellAttendanceCount,
          cell_offerings_total: cellOfferingsTotal,
          deleted_by_shepherd: false,
          deleted_by_pastor: existingReport?.deletedByPastor ?? false
        }, { onConflict: 'id' });

        // Fallback if PostgREST schema cache hasn't picked up newly added columns yet
        if (error && (error.code === 'PGRST204' || error.message?.includes('column') || error.message?.includes('schema cache'))) {
          const retry = await (supabase.from('shepherd_reports') as any).upsert(corePayload, { onConflict: 'id' });
          error = retry.error;
        }

        if (error) {
          console.error('[Supabase submitReport] Error:', error);
          if (error.code === '42P01' || error.code === 'PGRST205') {
            return { success: false, error: 'Monthly reports table is not initialized in Supabase. Run backend/hardening_migration.sql in your Supabase SQL Editor.' };
          }
          return { success: false, error: error.message || mapError(error).message };
        }
      } catch (err: any) {
        console.error('[Supabase submitReport] Catch:', err);
        return { success: false, error: mapError(err).message };
      }
    }

    setShepherdReports((prev) => {
      const idx = prev.findIndex((r) => r.id === id);
      const updatedReport: ShepherdReport = {
        id,
        shepherdId: resolvedShepherdId,
        shepherdName: currentUser.name,
        cellName: targetCell,
        period,
        assignedSoulsCount,
        attendanceAvgRate,
        cellAttendanceCount,
        cellOfferingsTotal,
        followUpsCompleted,
        overdueTasks,
        narrative: narrative.trim(),
        status: 'Submitted',
        submittedAt: new Date().toISOString().replace('T', ' ').slice(0, 19),
        deletedByShepherd: false,
        deletedByPastor: existingReport?.deletedByPastor ?? false
      };

      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = {
          ...copy[idx],
          assignedSoulsCount,
          attendanceAvgRate,
          cellAttendanceCount,
          cellOfferingsTotal,
          followUpsCompleted,
          overdueTasks,
          narrative: narrative.trim(),
          status: 'Submitted',
          submittedAt: updatedReport.submittedAt,
          deletedByShepherd: false
        };
        return copy;
      }
      return [updatedReport, ...prev];
    });

    if (!existingReport && (pastorProfileId || !isSupabaseConfigured)) {
      void pushNotification({
        recipientId: pastorProfileId || 'USR-PASTOR-01',
        title: 'Monthly Report Submitted',
        message: `${currentUser.name} (${targetCell}) submitted a monthly report.`,
        type: 'report'
      });
    }
    return { success: true };
  };

  const deleteReport = async (reportId: string): Promise<{ success: boolean; error?: string }> => {
    const target = shepherdReports.find((r) => r.id === reportId);
    if (!target) {
      return { success: false, error: 'Report not found.' };
    }
    if (currentUser.role !== 'pastor' && target.shepherdId !== currentUser.id) {
      return { success: false, error: 'You can only delete your own reports.' };
    }

    const isPastorUser = currentUser.role === 'pastor';
    const isApproved = target.status === 'Approved';

    if (isSupabaseConfigured) {
      if (isPastorUser) {
        const { error } = await (supabase.from('shepherd_reports') as any)
          .update({ deleted_by_pastor: true })
          .eq('id', reportId);
        if (error) {
          console.error('[Supabase deleteReport pastor soft] Error:', error);
          return { success: false, error: mapError(error).message };
        }
      } else if (isApproved) {
        const { error } = await (supabase.from('shepherd_reports') as any)
          .update({ deleted_by_shepherd: true })
          .eq('id', reportId);
        if (error) {
          console.error('[Supabase deleteReport soft] Error:', error);
          return { success: false, error: mapError(error).message };
        }
      } else {
        const { error } = await (supabase.from('shepherd_reports') as any)
          .delete()
          .eq('id', reportId);
        if (error) {
          console.error('[Supabase deleteReport hard] Error:', error);
          return { success: false, error: mapError(error).message };
        }
      }
    }

    if (isPastorUser) {
      setShepherdReports((prev) =>
        prev.map((r) => (r.id === reportId ? { ...r, deletedByPastor: true } : r))
      );
    } else if (isApproved) {
      setShepherdReports((prev) =>
        prev.map((r) => (r.id === reportId ? { ...r, deletedByShepherd: true } : r))
      );
    } else {
      setShepherdReports((prev) => prev.filter((r) => r.id !== reportId));
    }

    return { success: true };
  };

  const clearFinanceRecords = async (): Promise<{ success: boolean; error?: string }> => {
    if (currentUser.role !== 'pastor') {
      return { success: false, error: 'Only a pastor can clear finance records.' };
    }
    if (isSupabaseConfigured) {
      const { error } = await (supabase.from('finance_records') as any).delete().neq('id', '');
      if (error) return { success: false, error: mapError(error).message };
    }
    setFinanceRecords([]);
    return { success: true };
  };

  const approveReport = (reportId: string) => {
    setShepherdReports((prev) =>
      prev.map((r) => (r.id === reportId ? { ...r, status: 'Approved' } : r))
    );
    if (isSupabaseConfigured) {
      (supabase.from('shepherd_reports') as any)
        .update({ status: 'Approved' })
        .eq('id', reportId)
        .then(({ error }: any) => {
          if (error) console.error('[Supabase approveReport] Error:', error);
        });
    }
  };

  return (
    <CMSContext.Provider
      value={{
        currentUser,
        setCurrentUser,
        updateUserProfile,
        isCloudConnected,
        members,
        visibleMembers,
        registerMember,
        updateMember,
        deleteMember,
        deleteShepherd,
        setPpitShepherdPermission,
        reassignMember,
        batchReassignMembers,
        unassignMembers,
        shepherds,
        assignmentsHistory,
        attendanceRecords,
        visibleAttendance,
        updateAttendance,
        recordSundayAttendance,
        batchSaveAttendance,
        clearAttendanceSession,
        sundayAbsenceReports,
        visibleSundayAbsenceReports,
        redListMembers,
        criticalAbsenteeMembers,
        cellMeetings,
        visibleCellMeetings,
        recordCellMeeting,
        updateCellMeeting,
        deleteCellMeeting,
        followUpTasks,
        visibleTasks,
        updateTaskStatus,
        careNotes,
        visibleCareNotes,
        addCareNote,
        deleteCareNote,
        visitors,
        visibleVisitors,
        registerVisitor,
        updateVisitor,
        deleteVisitor,
        visitorAttendanceRecords,
        recordVisitorAttendance,
        shepherdReports,
        submitReport,
        deleteReport,
        approveReport,
        financeRecords,
        visibleFinance,
        clearFinanceRecords,
        auditLogs,
        notifications,
        visibleNotifications,
        markNotificationRead,
        messages,
        visibleMessages,
        sendMessage,
        updateMessage,
        deleteMessage,
        markMessageRead,
        announcements,
        visibleAnnouncements,
        createAnnouncement,
        updateAnnouncement,
        deleteAnnouncement,
        churchEvents,
        visibleEvents,
        createEvent,
        updateEvent,
        deleteEvent
      }}
    >
      {children}
    </CMSContext.Provider>
  );
};

export const useCMS = () => {
  const context = useContext(CMSContext);
  if (!context) {
    throw new Error('useCMS must be used within a CMSProvider');
  }
  return context;
};
