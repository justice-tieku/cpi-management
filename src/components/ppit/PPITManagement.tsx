import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CalendarCheck,
  ChevronRight,
  Download,
  FileSpreadsheet,
  Lock,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Shield,
  ShieldCheck,
  Trash2,
  Users,
  X
} from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../../../backend/client';
import { Database } from '../../../backend/types';
import { useCMS } from '../../context/CMSContext';
import { isFutureDate } from '../../utils/date';
import { getPpitAbsenceStreaks, getPpitMobileError, getPpitRosterMembers, PPIT_MEETING_LEADER_ID } from '../../utils/ppit';
import { mapError } from '../../utils/errors';
import { getGenderSummary } from '../../utils/gender';
import { exportReportExcel, exportReportPdf, ReportExport } from '../../utils/reportExport';
import { formatPhone } from '../../utils/validation';
import { UpdateAttendanceDropdown, PastAttendanceSession } from '../common/PastAttendancePicker';
import { ExportMenu } from '../common/ExportMenu';

type PpitMember = Database['public']['Tables']['ppit_members']['Row'];
type PpitAttendance = Database['public']['Tables']['ppit_attendance_records']['Row'];
type PpitTab = 'roster' | 'attendance' | 'red-list' | 'history';
type HistoryPeriod = '2w' | '3w' | 'month';
type AttendanceMark = 'Present' | 'Absent';

const today = () => new Date().toISOString().slice(0, 10);
const meetingLeaderName = 'REV FESTUS AGYEI SARFO';

export const PPITManagement: React.FC = () => {
  const { currentUser, setCurrentUser, shepherds, setPpitShepherdPermission } = useCMS();
  const isPastor = currentUser.role === 'pastor';
  const isShepherd = currentUser.role === 'shepherd';
  const [permissionVerified, setPermissionVerified] = useState(!isShepherd);
  const canManage = isShepherd && permissionVerified && currentUser.isPpitShepherd === true;
  const canView = isPastor || canManage;
  const isLockedShepherd = isShepherd && !canManage;
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [transferTargetId, setTransferTargetId] = useState('');
  const [isTransferring, setIsTransferring] = useState(false);
  const [transferError, setTransferError] = useState('');
  const [transferSuccess, setTransferSuccess] = useState('');
  const [historyPeriod, setHistoryPeriod] = useState<HistoryPeriod>('month');
  const [historyMonth, setHistoryMonth] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState('');
  const [members, setMembers] = useState<PpitMember[]>([]);
  const [attendance, setAttendance] = useState<PpitAttendance[]>([]);
  const [activeTab, setActiveTab] = useState<PpitTab>('roster');
  const [sessionDate, setSessionDate] = useState(today);
  const [draftMarks, setDraftMarks] = useState<Record<string, AttendanceMark>>({});
  const [hasUnsavedAttendance, setHasUnsavedAttendance] = useState(false);
  const [search, setSearch] = useState('');
  const [branchFilter, setBranchFilter] = useState('all');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isClearingSession, setIsClearingSession] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState<{ message: string; isError: boolean } | null>(null);
  const [editingMember, setEditingMember] = useState<PpitMember | null>(null);
  const [isCreatingMember, setIsCreatingMember] = useState(false);
  const [memberForm, setMemberForm] = useState({ name: '', branch: '', contact: '', gender: '' as '' | 'Male' | 'Female' });
  const [memberFormError, setMemberFormError] = useState('');
  const [isSavingMember, setIsSavingMember] = useState(false);
  const attendanceDirtyRef = useRef(false);
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const meetingLeader = members.find((member) => member.id === PPIT_MEETING_LEADER_ID);
  const rosterMembers = useMemo(
    () => getPpitRosterMembers(members),
    [members]
  );

  const verifyPpitPermission = useCallback(async () => {
    if (!isShepherd) return;
    const { data, error: permissionError } = await supabase
      .from('profiles')
      .select('role,is_ppit_shepherd')
      .eq('id', currentUser.id)
      .maybeSingle();
    if (permissionError) {
      setError(mapError(permissionError).message);
      if (currentUser.isPpitShepherd) {
        setCurrentUser({ ...currentUser, isPpitShepherd: false });
      }
    } else {
      const hasPermission = data?.role === 'shepherd' && data.is_ppit_shepherd === true;
      if (currentUser.isPpitShepherd !== hasPermission) {
        setCurrentUser({ ...currentUser, isPpitShepherd: hasPermission });
      }
    }
    setPermissionVerified(true);
  }, [currentUser, isShepherd, setCurrentUser]);

  useEffect(() => {
    if (!isShepherd) return;
    setPermissionVerified(false);
    void verifyPpitPermission();
    window.addEventListener('focus', verifyPpitPermission);
    const permissionCheck = window.setInterval(() => void verifyPpitPermission(), 30000);
    return () => {
      window.removeEventListener('focus', verifyPpitPermission);
      window.clearInterval(permissionCheck);
    };
  }, [isShepherd, verifyPpitPermission]);

  const loadData = useCallback(async (force = false, showLoading = true) => {
    if (!isSupabaseConfigured) {
      setError('Supabase is not configured. Configure the project URL and public anon key first.');
      if (showLoading) setIsLoading(false);
      return false;
    }

    if (showLoading) setIsLoading(true);
    setError('');
    try {
      const [membersResult, attendanceResult] = await Promise.all([
        supabase.from('ppit_members').select('*').order('branch').order('name'),
        supabase.from('ppit_attendance_records').select('*').order('session_date', { ascending: false })
      ]);
      if (membersResult.error) throw membersResult.error;
      if (attendanceResult.error) throw attendanceResult.error;
      setMembers(membersResult.data || []);
      if (force || !attendanceDirtyRef.current) setAttendance(attendanceResult.data || []);
      return true;
    } catch (loadError) {
      setError(mapError(loadError, 'load').message);
      return false;
    } finally {
      if (showLoading) setIsLoading(false);
    }
  }, []);

  const queueRealtimeRefresh = useCallback(() => {
    if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    refreshTimerRef.current = setTimeout(() => {
      void loadData(false, false);
    }, 150);
  }, [loadData]);

  useEffect(() => {
    if (!canView) return;
    void loadData(true);
    if (!isSupabaseConfigured) return;
    const channel = supabase
      .channel(`ppit-records-${currentUser.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ppit_members' }, queueRealtimeRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ppit_attendance_records' }, queueRealtimeRefresh)
      .subscribe();

    return () => {
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
      void supabase.removeChannel(channel);
    };
  }, [canView, currentUser.id, loadData, queueRealtimeRefresh]);

  useEffect(() => {
    const currentMarks = Object.fromEntries(
      attendance
        .filter((record) => record.session_date === sessionDate && record.ppit_member_id !== PPIT_MEETING_LEADER_ID)
        .map((record) => [record.ppit_member_id, record.status as AttendanceMark])
    );
    setDraftMarks(currentMarks);
    setHasUnsavedAttendance(false);
  }, [attendance, sessionDate]);
  useEffect(() => {
    attendanceDirtyRef.current = hasUnsavedAttendance;
  }, [hasUnsavedAttendance]);
  useEffect(() => {
    if (!hasUnsavedAttendance) return;
    const warnBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener('beforeunload', warnBeforeUnload);
    return () => window.removeEventListener('beforeunload', warnBeforeUnload);
  }, [hasUnsavedAttendance]);

  const branches = useMemo(
    () => Array.from(new Set(rosterMembers.map((member) => member.branch))).sort(),
    [rosterMembers]
  );
  const filteredMembers = useMemo(
    () => rosterMembers.filter((member) => {
      const matchesSearch = `${member.name} ${member.contact || ''}`.toLowerCase().includes(search.toLowerCase());
      return matchesSearch && (branchFilter === 'all' || member.branch === branchFilter);
    }),
    [branchFilter, rosterMembers, search]
  );
  const absenceStreaks = useMemo(() => getPpitAbsenceStreaks(
    attendance.filter((record): record is PpitAttendance & { status: AttendanceMark } =>
      record.ppit_member_id !== PPIT_MEETING_LEADER_ID && (record.status === 'Present' || record.status === 'Absent')
    )
  ), [attendance]);
  const redList = rosterMembers
    .map((member) => ({ member, streak: absenceStreaks.get(member.id) }))
    .filter((item) => item.streak && item.streak.count > 0 && item.streak.count < 3);
  const criticalAbsentees = rosterMembers
    .map((member) => ({ member, streak: absenceStreaks.get(member.id) }))
    .filter((item) => item.streak && item.streak.count >= 3);

  const historyData = useMemo(() => {
    const todayStr = today();
    const daysBack = historyPeriod === '2w' ? 14 : historyPeriod === '3w' ? 21 : 0;
    const cutoffDate = daysBack > 0
      ? (() => {
          const d = new Date();
          d.setDate(d.getDate() - (daysBack - 1));
          return d.toISOString().slice(0, 10);
        })()
      : '';

    const periodLabel = historyPeriod === '2w'
      ? 'Last 2 Weeks'
      : historyPeriod === '3w'
      ? 'Last 3 Weeks'
      : new Date(historyMonth + '-01').toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

    const periodRecords = attendance.filter((r) => {
      if (r.ppit_member_id === PPIT_MEETING_LEADER_ID) return false;
      if (historyPeriod === 'month') return r.session_date.startsWith(historyMonth);
      return r.session_date >= cutoffDate && r.session_date <= todayStr;
    });

    const sessionDates = Array.from(new Set(periodRecords.map((r) => r.session_date))).sort();
    const sessionSummaries = sessionDates.map((date, index) => {
      const dayRecords = periodRecords.filter((r) => r.session_date === date);
      const present = dayRecords.filter((r) => r.status === 'Present').length;
      const absent = dayRecords.filter((r) => r.status === 'Absent').length;
      const total = present + absent;
      const pct = total > 0 ? Math.round((present / total) * 100) : 0;
      const formattedDate = new Date(date + 'T00:00:00').toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      });
      return {
        date,
        weekLabel: `Week ${index + 1}`,
        displayLabel: `Week ${index + 1} / ${formattedDate}`,
        present,
        absent,
        total,
        pct,
        delta: 0 as number | null,
      };
    });

    sessionSummaries.forEach((s, idx) => {
      s.delta = idx > 0 ? s.pct - sessionSummaries[idx - 1].pct : null;
    });

    const memberSummaries = rosterMembers.map((member) => {
      const memberRecords = periodRecords.filter((r) => r.ppit_member_id === member.id);
      const present = memberRecords.filter((r) => r.status === 'Present').length;
      const absent = memberRecords.filter((r) => r.status === 'Absent').length;
      const sessionsRecorded = present + absent;
      return {
        member,
        present,
        absent,
        sessionsRecorded,
        pct: sessionsRecorded > 0 ? Math.round((present / sessionsRecorded) * 100) : null,
      };
    }).sort((a, b) => (a.pct ?? 101) - (b.pct ?? 101));

    const totalPresent = sessionSummaries.reduce((s, r) => s + r.present, 0);
    const totalSlots = sessionSummaries.reduce((s, r) => s + r.total, 0);
    const avgPct = totalSlots > 0 ? Math.round((totalPresent / totalSlots) * 100) : null;
    const bestSession = sessionSummaries.length > 0
      ? sessionSummaries.reduce((best, cur) => (cur.pct > best.pct ? cur : best), sessionSummaries[0])
      : null;
    const lowestSession = sessionSummaries.length > 0
      ? sessionSummaries.reduce((low, cur) => (cur.pct < low.pct ? cur : low), sessionSummaries[0])
      : null;
    const trendDelta = sessionSummaries.length >= 2
      ? sessionSummaries[sessionSummaries.length - 1].pct - sessionSummaries[0].pct
      : null;
    const consistentCount = memberSummaries.filter((m) => m.pct !== null && m.pct >= 75).length;
    const atRiskCount = memberSummaries.filter((m) => m.pct !== null && m.pct < 50).length;
    const perfectCount = memberSummaries.filter((m) => m.pct === 100).length;

    return {
      periodLabel,
      sessionDates,
      sessionSummaries,
      memberSummaries,
      avgPct,
      totalSessions: sessionDates.length,
      bestSession,
      lowestSession,
      trendDelta,
      consistentCount,
      atRiskCount,
      perfectCount,
    };
  }, [attendance, historyMonth, historyPeriod, rosterMembers]);

  const ppitPastSessions: PastAttendanceSession[] = useMemo(() => {
    const map = new Map<string, PastAttendanceSession>();
    attendance.forEach((rec) => {
      if (rec.ppit_member_id === PPIT_MEETING_LEADER_ID) return;
      const existing = map.get(rec.session_date) || {
        id: rec.session_date,
        date: rec.session_date,
        label: 'PPIT Session',
        present: 0,
        total: 0
      };
      existing.total += 1;
      if (rec.status === 'Present') existing.present += 1;
      map.set(rec.session_date, existing);
    });
    return Array.from(map.values()).sort((a, b) => b.date.localeCompare(a.date));
  }, [attendance]);
  const activeReportMembers = activeTab === 'roster'
    ? filteredMembers
    : activeTab === 'attendance'
      ? rosterMembers
      : [...redList, ...criticalAbsentees].map(({ member }) => member);
  const genderSummary = getGenderSummary(activeReportMembers);

  const handleExport = async (format: 'excel' | 'pdf') => {
    const redListItems = [...redList, ...criticalAbsentees];
    const reportMembers = activeTab === 'roster'
      ? filteredMembers
      : activeTab === 'attendance'
        ? rosterMembers
        : redListItems.map(({ member }) => member);
    const stats = getGenderSummary(reportMembers);
    const summary: ReportExport['summary'] = [
      ['Total members', stats.total],
      ['Male', stats.male],
      ['Female', stats.female],
      ['Not specified', stats.unspecified],
      ['Male share of known gender', stats.maleShare],
      ['Female share of known gender', stats.femaleShare],
      ['Male-to-female ratio', stats.maleToFemale]
    ];
    let columns: string[];
    let rows: ReportExport['rows'];
    let title: string;
    if (activeTab === 'roster') {
      title = 'PPIT Membership Roster';
      columns = ['Name', 'Contact', 'Branch', 'Gender'];
      rows = filteredMembers.map((member) => [member.name, member.contact || '', member.branch, member.gender || 'Not specified']);
    } else if (activeTab === 'attendance') {
      const sessionRecords = attendance.filter((record) => record.session_date === sessionDate);
      const presentMembers = rosterMembers.filter((member) => draftMarks[member.id] === 'Present');
      const absentMembers = rosterMembers.filter((member) => draftMarks[member.id] === 'Absent');
      const presentGender = getGenderSummary(presentMembers);
      const absentGender = getGenderSummary(absentMembers);
      summary.push(
        ['Session date', sessionDate],
        ['Present', presentMembers.length],
        ['Absent', absentMembers.length],
        ['Not recorded', rosterMembers.length - presentMembers.length - absentMembers.length],
        ['Male present', presentGender.male],
        ['Female present', presentGender.female],
        ['Male absent', absentGender.male],
        ['Female absent', absentGender.female],
        ['Recorded session entries', sessionRecords.length]
      );
      title = `PPIT Attendance — ${sessionDate}`;
      columns = ['Name', 'Branch', 'Gender', 'Attendance status'];
      rows = rosterMembers.map((member) => [member.name, member.branch, member.gender || 'Not specified', draftMarks[member.id] || 'Not recorded']);
    } else {
      title = 'PPIT Red List and Critical Absentees';
      columns = ['Name', 'Branch', 'Gender', 'Risk category', 'Consecutive sessions missed', 'Missed session dates'];
      rows = redListItems.map(({ member, streak }) => [
        member.name,
        member.branch,
        member.gender || 'Not specified',
        (streak?.count || 0) >= 3 ? 'Critical absentee' : 'Red List',
        streak?.count || 0,
        streak?.missedDates.join(', ') || ''
      ]);
    }

    try {
      const report = {
        title,
        filename: `CPI_${title.replace(/[^a-zA-Z0-9]+/g, '_')}_${today()}`,
        columns,
        rows,
        summary
      };
      if (format === 'excel') await exportReportExcel(report);
      else await exportReportPdf(report);
    } catch (exportError) {
      setNotice({ message: mapError(exportError).message, isError: true });
    }
  };

  const handleHistoryExport = async (format: 'excel' | 'pdf') => {
    setIsExporting(true);
    setExportError('');
    try {
      const periodKey = historyPeriod === 'month' ? historyMonth : historyPeriod;
      const report: ReportExport = {
        title: `PPIT Past Report — ${historyData.periodLabel}`,
        filename: `CPI_PPIT_Past_Report_${periodKey}`,
        columns: ['Member', 'Branch', 'Sessions Present', 'Sessions Absent', 'Attendance %', 'Status'],
        rows: historyData.memberSummaries.map((item) => [
          item.member.name,
          item.member.branch,
          item.present,
          item.absent,
          item.pct !== null ? `${item.pct}%` : '—',
          item.pct === null ? 'Not recorded' : item.pct >= 75 ? 'Consistent' : item.pct >= 50 ? 'Irregular' : 'At Risk',
        ]),
        summary: [
          ['Period', historyData.periodLabel],
          ['Total Sessions', historyData.totalSessions],
          ['Average Attendance', historyData.avgPct !== null ? `${historyData.avgPct}%` : '—'],
          ['Consistent Members (>=75%)', historyData.consistentCount],
          ['At-Risk Members (<50%)', historyData.atRiskCount],
          ['Roster Size', rosterMembers.length],
          ...historyData.sessionSummaries.map((s): [string, string] => [s.displayLabel, `${s.present} Present / ${s.absent} Absent (${s.pct}%)`]),
        ],
      };
      if (format === 'excel') await exportReportExcel(report);
      else await exportReportPdf(report);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Unable to create the report.');
    } finally {
      setIsExporting(false);
    }
  };

  const openNewMember = () => {
    setEditingMember(null);
    setMemberForm({ name: '', branch: '', contact: '', gender: '' });
    setMemberFormError('');
    setIsCreatingMember(true);
  };

  const openEditMember = (member: PpitMember) => {
    setEditingMember(member);
    setMemberForm({ name: member.name, branch: member.branch, contact: member.contact || '', gender: member.gender || '' });
    setMemberFormError('');
    setIsCreatingMember(true);
  };

  const handleSaveMember = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!canManage) {
      setMemberFormError('Only the assigned PPIT shepherd can manage this roster.');
      return;
    }
    const name = memberForm.name.trim();
    const branch = memberForm.branch.trim();
    if (name.length < 2 || branch.length < 2) {
      setMemberFormError('Enter the member name and branch.');
      return;
    }
    const rawContact = memberForm.contact.trim();
    const phoneError = getPpitMobileError(rawContact, members, editingMember?.id);
    if (phoneError) {
      setMemberFormError(phoneError);
      return;
    }

    setIsSavingMember(true);
    setMemberFormError('');
    setNotice(null);
    try {
      const payload = {
        name,
        branch,
        contact: rawContact ? formatPhone(rawContact) : null,
        gender: memberForm.gender || null,
        updated_at: new Date().toISOString()
      };
      const result = editingMember
        ? await supabase.from('ppit_members').update(payload).eq('id', editingMember.id)
        : await supabase.from('ppit_members').insert({
            id: `PPIT-${crypto.randomUUID()}`,
            ...payload
          });
      if (result.error) throw result.error;

      setIsCreatingMember(false);
      const refreshed = await loadData(true);
      setNotice({
        message: refreshed
          ? (editingMember ? 'PPIT member updated.' : 'PPIT member added.')
          : 'Saved, but the roster could not be refreshed. Use Refresh to reload it.',
        isError: !refreshed
      });
    } catch (saveError) {
      setMemberFormError(mapError(saveError).message);
    } finally {
      setIsSavingMember(false);
    }
  };

  const handleDeleteMember = async (member: PpitMember) => {
    if (!canManage || !window.confirm(`Delete ${member.name} from the PPIT roster? This cannot be undone.`)) return;
    setIsSavingMember(true);
    setNotice(null);
    try {
      const { error: deleteError } = await supabase.from('ppit_members').delete().eq('id', member.id);
      if (deleteError) throw deleteError;
      const refreshed = await loadData(true);
      setNotice({
        message: refreshed ? `${member.name} was deleted.` : 'Member deleted, but the roster could not be refreshed. Use Refresh to reload it.',
        isError: !refreshed
      });
    } catch (deleteError) {
      setNotice({ message: mapError(deleteError).message, isError: true });
    } finally {
      setIsSavingMember(false);
    }
  };

  const markAll = (status: AttendanceMark) => {
    setDraftMarks(Object.fromEntries(rosterMembers.map((member) => [member.id, status])));
    setHasUnsavedAttendance(true);
  };

  const handleSessionDateChange = (nextDate: string) => {
    if (hasUnsavedAttendance && !window.confirm('Discard unsaved attendance changes?')) return;
    setSessionDate(nextDate);
  };

  const handleClearPpitSession = async () => {
    if (!canManage) return;
    if (!window.confirm(`Clear recorded PPIT attendance for ${sessionDate}? This cannot be undone.`)) return;
    setIsClearingSession(true);
    setNotice(null);
    try {
      const { data: deletedRows, error: recErr } = await supabase
        .from('ppit_attendance_records')
        .delete()
        .eq('session_date', sessionDate)
        .select('id');
      if (recErr) throw recErr;
      if (!deletedRows || deletedRows.length === 0) {
        throw new Error('Could not clear this PPIT session. Ensure your PPIT delete policy SQL has been applied in Supabase.');
      }

      const { error: sumErr } = await supabase
        .from('ppit_summary')
        .delete()
        .eq('session_date', sessionDate);
      if (sumErr) {
        console.warn('[PPIT clear session summary]', sumErr);
      }

      setDraftMarks({});
      setHasUnsavedAttendance(false);
      await loadData(true);
      setNotice({ message: `Cleared PPIT attendance for ${sessionDate}.`, isError: false });
    } catch (err) {
      setNotice({ message: mapError(err).message, isError: true });
    } finally {
      setIsClearingSession(false);
    }
  };

  const handleSaveAttendance = async () => {
    if (!canManage) return;
    if (rosterMembers.length === 0) {
      setNotice({ message: 'The PPIT roster is empty.', isError: true });
      return;
    }
    if (isFutureDate(sessionDate)) {
      setNotice({ message: 'Attendance date cannot be in the future.', isError: true });
      return;
    }

    setIsSaving(true);
    setNotice(null);
    try {
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!authData.user) {
        setNotice({ message: 'Your session has expired. Please sign in again.', isError: true });
        return;
      }

      const records = rosterMembers.map((member) => ({
        ppit_member_id: member.id,
        session_date: sessionDate,
        status: draftMarks[member.id] === 'Present' ? ('Present' as const) : ('Absent' as const),
        recorded_by: authData.user.id,
        recorded_at: new Date().toISOString()
      }));
      const { error: saveError } = await supabase
        .from('ppit_attendance_records')
        .upsert(records, { onConflict: 'ppit_member_id,session_date' });
      if (saveError) throw saveError;

      const presentCount = records.filter((record) => record.status === 'Present').length;
      const { error: summaryError } = await supabase.from('ppit_summary').upsert({
        session_date: sessionDate,
        present_count: presentCount,
        absent_count: records.length - presentCount,
        total_count: records.length,
        recorded_by: authData.user.id,
        updated_at: new Date().toISOString()
      }, { onConflict: 'session_date' });

      setHasUnsavedAttendance(false);
      const refreshed = await loadData(true);
      if (summaryError) {
        setNotice({
          message: `Attendance saved, but the dashboard summary did not update: ${mapError(summaryError).message}`,
          isError: true
        });
      } else {
        setNotice({
          message: refreshed
            ? 'PPIT attendance saved.'
            : 'Attendance saved, but the roster could not be refreshed. Use Refresh to reload it.',
          isError: !refreshed
        });
      }
    } catch (saveError) {
      setNotice({ message: mapError(saveError).message, isError: true });
    } finally {
      setIsSaving(false);
    }
  };

  if (!canView && !isLockedShepherd) {
    return (
      <div className="p-6 text-sm text-[#FFFFFF]" role="alert">
        PPIT records are available only to the Pastor and designated PPIT shepherd.
      </div>
    );
  }

  if (isLockedShepherd) {
    return (
      <section className="mx-auto max-w-2xl p-6 sm:p-10">
        <div className="rounded-2xl  border-[#2563EB]/20 bg-gradient-to-br from-[#0F172A] to-[#0F172A] p-8 text-center shadow-xl">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#2563EB]/10 text-[#2563EB]">
            <Lock className="h-7 w-7" aria-hidden="true" />
          </div>
          <h1 className="mt-5 text-xl font-bold text-[#FFFFFF]">PPIT access is restricted</h1>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#FFFFFF]/78">
            {error
              ? 'We could not verify your PPIT access. Please try again or contact the Pastor.'
              : permissionVerified
              ? 'Your account has not been granted permission to manage PPIT. Ask the Pastor to grant access before using this page.'
              : 'Checking your PPIT access…'}
          </p>
          {error && <p className="mt-4 rounded-lg bg-[#0F172A] p-3 text-left text-sm text-[#FFFFFF]" role="alert">{error}</p>}
          <div className="mt-6 inline-flex items-center gap-2 rounded-lg  border-white/10 bg-[#0F172A]/60 px-4 py-2 text-xs font-semibold text-[#FFFFFF]/78">
            <Shield className="h-4 w-4" />
            PPIT roster and attendance are hidden until access is granted
          </div>
        </div>
      </section>
    );
  }

  // ── Shepherd Transfer handlers (pastor only) ─────────────────────────────
  const handleOpenTransfer = () => {
    const currentPpit = shepherds.find((s) => s.isPpitShepherd);
    const nextCandidate = shepherds.find((s) => !s.isPpitShepherd && s.id);
    setTransferTargetId(nextCandidate?.id || currentPpit?.id || shepherds[0]?.id || '');
    setTransferError('');
    setTransferSuccess('');
    setShowTransferModal(true);
  };

  const handleConfirmTransfer = async () => {
    if (!transferTargetId) {
      setTransferError('Please select a shepherd to transfer the PPIT role to.');
      return;
    }
    setIsTransferring(true);
    setTransferError('');
    const result = await setPpitShepherdPermission(transferTargetId, true);
    setIsTransferring(false);
    if (result.success) {
      const target = shepherds.find((s) => s.id === transferTargetId);
      setTransferSuccess(`PPIT role transferred to ${target?.name || 'the selected shepherd'} successfully.`);
      setTimeout(() => {
        setShowTransferModal(false);
        setTransferSuccess('');
      }, 2500);
    } else {
      setTransferError(result.error || 'Unable to transfer PPIT role. Please try again.');
    }
  };

  const tabButton = (tab: PpitTab, label: string, icon: React.ElementType, count?: number) => {
    const Icon = icon;
    return (
      <button
        key={tab}
        type="button"
        onClick={() => setActiveTab(tab)}
        className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold transition-colors ${
          activeTab === tab ? 'bg-[#2563EB] text-[#FFFFFF]' : 'bg-[#0F172A] text-[#FFFFFF]/78 hover:text-[#FFFFFF]'
        }`}
      >
        <Icon className="h-4 w-4" />
        {label}
        {count !== undefined && <span className="rounded-full bg-[#0F172A]/10 px-2 py-0.5">{count}</span>}
      </button>
    );
  };

  return (
    <div className="space-y-5 p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#FFFFFF]">PPIT Full Membership</h1>
        </div>
        <div data-tour="ppit-controls" className="flex flex-wrap items-center gap-2">
          <ExportMenu
            onExportExcel={() => handleExport('excel')}
            onExportPdf={() => handleExport('pdf')}
          />
          {isPastor && (
            <button
              type="button"
              onClick={handleOpenTransfer}
              disabled={shepherds.length === 0}
              className="flex items-center gap-2 rounded-lg  border-[#2563EB]/30 bg-[#0F172A] px-3 py-2 text-xs font-semibold text-[#FFFFFF]/78 transition hover:border-[#2563EB] hover:text-[#FFFFFF] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Shield className="h-4 w-4 text-[#2563EB]" />
              Assign / transfer PPIT
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          )}
          {canManage && activeTab === 'roster' && (
            <button type="button" onClick={openNewMember} className="flex items-center gap-2 rounded-lg bg-[#2563EB] px-3 py-2 text-xs font-bold text-[#FFFFFF]">
              <Plus className="h-4 w-4" /> Add member
            </button>
          )}
          {showTransferModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#060B16]/80 backdrop-blur-sm p-4">
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  void handleConfirmTransfer();
                }}
                className="w-full max-w-md space-y-5 rounded-2xl border border-white/25 bg-[#14223D] p-6 shadow-2xl"
                role="dialog"
                aria-modal="true"
                aria-labelledby="ppit-transfer-title"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h2 id="ppit-transfer-title" className="text-lg font-bold text-[#FFFFFF]">Assign PPIT responsibility</h2>
                    <p className="mt-1 text-sm text-[#FFFFFF]/78">Choose the shepherd who will manage the PPIT roster and attendance.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowTransferModal(false)}
                    disabled={isTransferring}
                    aria-label="Close dialog"
                    className="rounded-lg p-2 text-[#FFFFFF]/78 hover:bg-[#0F172A] disabled:opacity-50"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <label htmlFor="ppit-transfer-shepherd" className="block text-xs font-semibold text-[#FFFFFF]/78">
                  Shepherd
                  <select
                    id="ppit-transfer-shepherd"
                    required
                    value={transferTargetId}
                    onChange={(event) => setTransferTargetId(event.target.value)}
                    disabled={isTransferring || shepherds.length === 0}
                    className="mt-2 w-full rounded-lg bg-[#0F172A] px-3 py-3 text-sm text-[#FFFFFF] disabled:opacity-50"
                  >
                    <option value="">Select a shepherd</option>
                    {shepherds.map((shepherd) => (
                      <option key={shepherd.id} value={shepherd.id}>
                        {shepherd.name}{shepherd.isPpitShepherd ? ' — currently assigned' : ''}
                      </option>
                    ))}
                  </select>
                </label>
                {transferError && <p className="rounded-lg  border-[#FFFFFF]/20 bg-[#111D35] p-3 text-sm font-semibold text-[#FFFFFF]" role="alert">{transferError}</p>}
                {transferSuccess && <p className="rounded-lg  border-[#FFFFFF]/20 bg-[#111D35] p-3 text-sm font-semibold text-[#2563EB]" role="status">{transferSuccess}</p>}
                {shepherds.length === 0 && <p className="text-sm text-[#FFFFFF]">Create a shepherd account before assigning PPIT responsibility.</p>}
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowTransferModal(false)}
                    disabled={isTransferring}
                    className="rounded-lg bg-[#0F172A] px-4 py-2.5 text-xs font-semibold text-[#FFFFFF]/78 disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isTransferring || !transferTargetId || shepherds.length === 0}
                    className="rounded-lg bg-[#2563EB] px-4 py-2.5 text-xs font-bold text-[#FFFFFF] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isTransferring ? 'Updating…' : 'Confirm assignment'}
                  </button>
                </div>
              </form>
            </div>
          )}
          <button type="button" onClick={() => void loadData()} disabled={isLoading} className="flex items-center gap-2 rounded-lg bg-[#0F172A] px-3 py-2 text-xs font-semibold text-[#FFFFFF]/78 disabled:opacity-50">
            <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>
      </div>

      <p className="rounded-lg border border-white/20 bg-[#111D35] px-3 py-2 text-sm text-[#FFFFFF]/78">
        <span className="font-semibold text-[#FFFFFF]">Pastor:</span> {meetingLeader?.name || meetingLeaderName}
      </p>
      {error && <div className="rounded-lg  border-[#FFFFFF]/20 bg-[#111D35] p-3 text-sm font-semibold text-[#FFFFFF]" role="alert">{error}</div>}
      {notice && (
        <div data-feedback={notice.isError ? 'error' : 'success'} className={`rounded-lg p-3 text-sm font-semibold ${notice.isError ? 'border-[#FFFFFF]/20 bg-[#111D35] text-[#FFFFFF]' : 'border-[#FFFFFF]/20 bg-[#111D35] text-[#2563EB]'}`} role={notice.isError ? 'alert' : 'status'}>
          {notice.message}
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl  border-white/5 bg-[#0F172A] p-4">
          <div className="flex items-center gap-2 text-xs text-[#FFFFFF]/78"><Users className="h-4 w-4 text-[#2563EB]" /> Roster</div>
          <p className="mt-2 text-2xl font-bold text-[#FFFFFF]">{rosterMembers.length}</p>
        </div>
        <div className="rounded-xl  border-white/5 bg-[#0F172A] p-4">
          <div className="flex items-center gap-2 text-xs text-[#FFFFFF]/78"><AlertTriangle className="h-4 w-4 text-[#FFFFFF]" /> Red List</div>
          <p className="mt-2 text-2xl font-bold text-[#FFFFFF]">{redList.length}</p>
        </div>
        <div className="rounded-xl  border-white/5 bg-[#0F172A] p-4">
          <div className="flex items-center gap-2 text-xs text-[#FFFFFF]/78"><AlertTriangle className="h-4 w-4 text-[#FFFFFF]" /> Critical (3+ missed)</div>
          <p className="mt-2 text-2xl font-bold text-[#FFFFFF]">{criticalAbsentees.length}</p>
        </div>
        <div className="rounded-xl  border-white/5 bg-[#0F172A] p-4">
          <div className="text-xs text-[#FFFFFF]/78">Gender breakdown</div>
          <p className="mt-2 text-sm font-bold text-[#FFFFFF]">{genderSummary.male} male · {genderSummary.female} female</p>
          <p className="mt-1 text-xs text-[#FFFFFF]/78">M:F {genderSummary.maleToFemale} · {genderSummary.maleShare}/{genderSummary.femaleShare} · {genderSummary.unspecified} not specified</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 rounded-xl border border-white/20 bg-[#111D35] p-1">
          {tabButton('roster', 'Roster', Users, rosterMembers.length)}
          {tabButton('attendance', 'Attendance', CalendarCheck)}
        </div>
        <div className="inline-flex items-center gap-1 rounded-xl border border-white/20 bg-[#111D35] p-1">
          {tabButton('red-list', 'Red List', AlertTriangle, redList.length + criticalAbsentees.length)}
          {tabButton('history', 'Past Reports', Calendar)}
        </div>
      </div>

      {isLoading ? (
        <div className="rounded-xl bg-[#0F172A] p-8 text-center text-sm text-[#FFFFFF]/78">Loading PPIT records…</div>
      ) : activeTab === 'roster' ? (
        <section className="space-y-3 rounded-xl  border-white/5 bg-[#0F172A] p-4 sm:p-5">
          <div className="flex flex-wrap gap-3">
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search name or contact"
              aria-label="Search PPIT roster"
              className="min-w-[220px] flex-1 rounded-lg bg-[#0F172A] px-3 py-2 text-sm text-[#FFFFFF] outline-none focus:ring-2 focus:ring-[#2563EB]"
            />
            <select value={branchFilter} onChange={(event) => setBranchFilter(event.target.value)} aria-label="Filter by branch" className="rounded-lg bg-[#0F172A] px-3 py-2 text-sm text-[#FFFFFF]">
              <option value="all">All branches</option>
              {branches.map((branch) => <option key={branch}>{branch}</option>)}
            </select>
          </div>
          {filteredMembers.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#FFFFFF]/78">
              {rosterMembers.length
                ? 'No matching PPIT members.'
                : members.length
                  ? 'There are no regular PPIT members in the roster.'
                  : 'No PPIT members loaded. Run the PPIT migration in Supabase.'}
            </p>
          ) : (
            <div className="overflow-x-auto rounded-lg">
              <table className="w-full min-w-[420px] text-left text-sm">
                <thead className=" border-white/10 bg-[#0F172A] text-xs uppercase text-[#FFFFFF]/78">
                  <tr>
                    <th scope="col" className="px-3 py-3">Name</th>
                    <th scope="col" className="px-3 py-3">Contact</th>
                    <th scope="col" className="px-3 py-3">Branch</th>
                    <th scope="col" className="px-3 py-3">Gender</th>
                    {canManage && <th scope="col" className="px-3 py-3">Actions</th>}
                  </tr>
                </thead>
                <tbody className=" divide-white/5">
                  {filteredMembers.map((member) => (
                    <tr key={member.id} className="text-[#FFFFFF]">
                      <td className="max-w-[220px] px-3 py-3 font-semibold">{member.name}</td>
                      <td className="whitespace-nowrap px-3 py-3 text-[#FFFFFF]/78">{member.contact || '—'}</td>
                      <td className="whitespace-nowrap px-3 py-3 text-[#FFFFFF]/78">{member.branch}</td>
                      <td className="whitespace-nowrap px-3 py-3 text-[#FFFFFF]/78">{member.gender || 'Not specified'}</td>
                      {canManage && (
                        <td className="whitespace-nowrap px-3 py-3 text-right">
                          <button type="button" onClick={() => openEditMember(member)} aria-label={`Edit ${member.name}`} className="mr-2 rounded-lg bg-[#0F172A] p-2 text-[#2563EB] hover:bg-[#0F172A]">
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button type="button" onClick={() => void handleDeleteMember(member)} disabled={isSavingMember} aria-label={`Delete ${member.name}`} className="rounded-lg bg-[#0F172A] p-2 text-[#FFFFFF] hover:bg-[#0F172A] disabled:opacity-50">
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : activeTab === 'attendance' ? (
        <section className="space-y-4 rounded-xl  border-white/5 bg-[#0F172A] p-4 sm:p-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <label htmlFor="ppit-session-date" className="mb-1 block text-xs font-semibold text-[#FFFFFF]/78">PPIT session date</label>
              <input id="ppit-session-date" type="date" value={sessionDate} onChange={(event) => handleSessionDateChange(event.target.value)} className="rounded-lg bg-[#0F172A] px-3 py-2 text-sm text-[#FFFFFF]" />
            </div>
            {canManage && (
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex flex-wrap items-center gap-2 rounded-xl border border-white/15 bg-[#111D35] p-1">
                  <button type="button" onClick={() => void handleSaveAttendance()} disabled={isSaving || isClearingSession || isFutureDate(sessionDate) || rosterMembers.length === 0} className="flex items-center gap-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] px-3.5 py-2 text-xs font-bold text-[#FFFFFF] disabled:opacity-50 cursor-pointer">
                    <Save className="h-3.5 w-3.5" /> {isSaving ? 'Saving…' : 'Save Attendance'}
                  </button>
                  <UpdateAttendanceDropdown
                    sessions={ppitPastSessions}
                    activeSessionId={ppitPastSessions.some((s) => s.date === sessionDate) ? sessionDate : undefined}
                    onSelectSession={(s) => handleSessionDateChange(s.date)}
                    disabled={isSaving}
                  />
                </div>
                <button type="button" onClick={() => markAll('Present')} className="rounded-lg border border-white/20 bg-[#17212D] hover:bg-white/10 px-3 py-2 text-xs font-semibold text-[#FFFFFF]">Mark all present</button>
                <button type="button" onClick={() => markAll('Absent')} className="rounded-lg border border-white/20 bg-[#17212D] hover:bg-white/10 px-3 py-2 text-xs font-semibold text-[#FFFFFF]">Mark all absent</button>
                {ppitPastSessions.some((s) => s.date === sessionDate) && (
                  <button
                    type="button"
                    onClick={() => void handleClearPpitSession()}
                    disabled={isSaving || isClearingSession}
                    className="flex items-center gap-2 rounded-lg border border-red-400/40 bg-red-950/30 hover:bg-red-950/50 px-3 py-2 text-xs font-semibold text-red-300 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="h-4 w-4" />
                    <span>{isClearingSession ? 'Clearing…' : 'Clear session'}</span>
                  </button>
                )}
              </div>
            )}
          </div>
          {isFutureDate(sessionDate) && <p className="text-xs text-[#FFFFFF]">Choose today or an earlier date to record attendance.</p>}
          <div className=" divide-white/5">
            {rosterMembers.map((member) => {
              const isPresent = draftMarks[member.id] === 'Present';
              return (
                <div key={member.id} className="flex min-w-0 flex-nowrap items-center gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-[#FFFFFF]">{member.name}</p>
                    <p className="mt-1 text-xs text-[#FFFFFF]/78">{member.branch}</p>
                  </div>
                  <label className={`flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-bold ${
                    canManage ? 'cursor-pointer' : 'cursor-default'
                  } ${isPresent ? 'bg-[#0F172A] text-[#FFFFFF]' : 'bg-[#0F172A] text-[#FFFFFF]/78'}`}>
                    <input
                      type="checkbox"
                      checked={isPresent}
                      disabled={!canManage}
                      onChange={(event) => {
                        setDraftMarks((previous) => ({
                          ...previous,
                          [member.id]: event.target.checked ? 'Present' : 'Absent'
                        }));
                        setHasUnsavedAttendance(true);
                      }}
                      className="h-4 w-4 accent-[#2563EB] cursor-pointer disabled:cursor-default"
                      aria-label={`Present: ${member.name}`}
                    />
                    <span>{isPresent ? 'Present' : 'Absent'}</span>
                  </label>
                </div>
              );
            })}
          </div>
          {rosterMembers.length === 0 && <p className="py-6 text-center text-sm text-[#FFFFFF]/78">The PPIT roster is empty.</p>}
          {canManage && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/15 pt-4">
              <div>
                {hasUnsavedAttendance && <span className="text-xs text-[#FFFFFF]/78">Unsaved attendance changes</span>}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {ppitPastSessions.some((s) => s.date === sessionDate) && (
                  <button
                    type="button"
                    onClick={() => void handleClearPpitSession()}
                    disabled={isSaving || isClearingSession}
                    className="flex items-center gap-2 rounded-lg border border-white/25 bg-[#17212D] hover:bg-red-950/40 hover:border-red-400/40 hover:text-red-200 px-3 py-2.5 text-xs font-semibold text-[#FFFFFF] transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="h-4 w-4" />
                    <span>{isClearingSession ? 'Clearing…' : 'Clear session'}</span>
                  </button>
                )}
                <button type="button" onClick={() => void handleSaveAttendance()} disabled={isSaving || isClearingSession || isFutureDate(sessionDate) || rosterMembers.length === 0} className="flex items-center gap-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] px-4 py-2.5 text-xs font-bold text-[#FFFFFF] disabled:opacity-50 cursor-pointer">
                  <Save className="h-4 w-4" /> {isSaving ? 'Saving…' : 'Save attendance'}
                </button>
              </div>
            </div>
          )}
        </section>
      ) : activeTab === 'history' ? (
        <section className="space-y-5 rounded-xl  border-white/5 bg-[#0F172A] p-4 sm:p-5">
          {/* Controls */}
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label htmlFor="ppit-history-period" className="mb-1 block text-xs font-semibold text-[#FFFFFF]/78">Report Period</label>
                <select
                  id="ppit-history-period"
                  value={historyPeriod}
                  onChange={(e) => setHistoryPeriod(e.target.value as HistoryPeriod)}
                  className="rounded-lg bg-[#0F172A] px-3 py-2 text-sm font-semibold text-[#FFFFFF] outline-none focus:ring-2 focus:ring-[#2563EB]"
                >
                  <option value="2w">Last 2 Weeks</option>
                  <option value="3w">Last 3 Weeks</option>
                  <option value="month">Monthly</option>
                </select>
              </div>
              {historyPeriod === 'month' && (
                <div>
                  <label htmlFor="history-month" className="mb-1 block text-xs font-semibold text-[#FFFFFF]/78">Select Month</label>
                  <input
                    id="history-month"
                    type="month"
                    value={historyMonth}
                    onChange={(e) => setHistoryMonth(e.target.value)}
                    className="rounded-lg bg-[#0F172A] px-3 py-2 text-sm text-[#FFFFFF] outline-none focus:ring-2 focus:ring-[#2563EB]"
                  />
                </div>
              )}
            </div>
            {(canManage || isPastor) && (
              <div className="flex items-center gap-2">
                {exportError && <span className="text-xs text-[#FFFFFF]">{exportError}</span>}
                <button
                  type="button"
                  onClick={() => void handleHistoryExport('excel')}
                  disabled={isExporting || historyData.totalSessions === 0}
                  className="flex items-center gap-2 rounded-lg bg-[#111D35] px-3 py-2 text-xs font-semibold text-[#FFFFFF] disabled:opacity-50"
                >
                  <FileSpreadsheet className="h-4 w-4" /> Export Excel
                </button>
                <button
                  type="button"
                  onClick={() => void handleHistoryExport('pdf')}
                  disabled={isExporting || historyData.totalSessions === 0}
                  className="flex items-center gap-2 rounded-lg bg-[#0F172A] px-3 py-2 text-xs font-semibold text-[#FFFFFF]/78  border-white/10 disabled:opacity-50"
                >
                  <Download className="h-4 w-4" /> Download PDF
                </button>
              </div>
            )}
          </div>

          {historyData.totalSessions === 0 ? (
            <p className="py-8 text-center text-sm text-[#FFFFFF]/78">
              No PPIT sessions recorded for {historyData.periodLabel}.
            </p>
          ) : (
            <>
              {/* Period Analysis Summary Cards */}
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl  border-white/5 bg-[#0F172A] p-4">
                  <div className="flex items-center gap-2 text-xs text-[#FFFFFF]/78">
                    <Calendar className="h-4 w-4 text-[#2563EB]" /> Sessions Held
                  </div>
                  <p className="mt-2 text-2xl font-bold text-[#FFFFFF] font-mono">{historyData.totalSessions}</p>
                  <p className="text-[11px] text-[#FFFFFF]/78 mt-1">{historyData.periodLabel}</p>
                </div>
                <div className="rounded-xl  border-white/5 bg-[#0F172A] p-4">
                  <div className="flex items-center gap-2 text-xs text-[#FFFFFF]/78">
                    <Users className="h-4 w-4 text-[#2563EB]" /> Avg Attendance
                  </div>
                  <div className="mt-2 flex items-baseline gap-2">
                    <p className={`text-2xl font-bold font-mono ${
                      historyData.avgPct !== null && historyData.avgPct >= 75 ? 'text-[#2563EB]' : historyData.avgPct !== null && historyData.avgPct >= 50 ? 'text-[#FFFFFF]' : 'text-[#FFFFFF]'
                    }`}>
                      {historyData.avgPct !== null ? `${historyData.avgPct}%` : '—'}
                    </p>
                    {historyData.trendDelta !== null && (
                      <span className={`text-[11px] font-bold font-mono ${
                        historyData.trendDelta > 0 ? 'text-[#2563EB]' : historyData.trendDelta < 0 ? 'text-[#FFFFFF]' : 'text-[#FFFFFF]/78'
                      }`}>
                        {historyData.trendDelta > 0 ? `+${historyData.trendDelta}%` : historyData.trendDelta < 0 ? `${historyData.trendDelta}%` : '0%'} trend
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-[#FFFFFF]/78 mt-1">Across {historyData.totalSessions} session{historyData.totalSessions === 1 ? '' : 's'}</p>
                </div>
                <div className="rounded-xl  border-white/5 bg-[#0F172A] p-4">
                  <div className="flex items-center gap-2 text-xs text-[#FFFFFF]/78">
                    <ShieldCheck className="h-4 w-4 text-[#2563EB]" /> Peak vs Lowest
                  </div>
                  <p className="mt-2 text-sm font-bold text-[#FFFFFF] font-mono">
                    {historyData.bestSession ? `${historyData.bestSession.weekLabel} (${historyData.bestSession.pct}%)` : '—'}
                  </p>
                  <p className="text-[11px] text-[#FFFFFF]/78 mt-1">
                    {historyData.lowestSession && historyData.totalSessions > 1
                      ? `Lowest: ${historyData.lowestSession.weekLabel} (${historyData.lowestSession.pct}%)`
                      : 'Single session recorded'}
                  </p>
                </div>
                <div className="rounded-xl  border-white/5 bg-[#0F172A] p-4">
                  <div className="flex items-center gap-2 text-xs text-[#FFFFFF]/78">
                    <AlertTriangle className="h-4 w-4 text-[#FFFFFF]" /> Member Consistency
                  </div>
                  <p className="mt-2 text-sm font-bold text-[#FFFFFF] font-mono">
                    {historyData.consistentCount} Consistent <span className="text-xs font-normal text-[#FFFFFF]/78">(≥75%)</span>
                  </p>
                  <p className="text-[11px] text-[#FFFFFF] mt-1">
                    {historyData.atRiskCount} needing follow-up (&lt;50%) · {historyData.perfectCount} at 100%
                  </p>
                </div>
              </div>

              {/* Plain-English Period Analysis */}
              <div className="rounded-xl  border-[#2563EB]/20 bg-[#0F172A] p-4 text-xs leading-relaxed text-[#FFFFFF]/78">
                <span className="font-bold text-[#2563EB] uppercase tracking-wider mr-2">Period Analysis:</span>
                Over <strong className="text-[#FFFFFF]">{historyData.periodLabel}</strong>, PPIT held{' '}
                <strong className="text-[#FFFFFF]">{historyData.totalSessions}</strong> session{historyData.totalSessions === 1 ? '' : 's'} with an average attendance of{' '}
                <strong className="text-[#FFFFFF]">{historyData.avgPct ?? 0}%</strong>.{' '}
                {historyData.trendDelta !== null && (
                  <>
                    Attendance {historyData.trendDelta > 0 ? `improved by +${historyData.trendDelta}%` : historyData.trendDelta < 0 ? `dropped by ${Math.abs(historyData.trendDelta)}%` : 'remained steady'} from{' '}
                    <strong className="text-[#FFFFFF]">{historyData.sessionSummaries[0].weekLabel}</strong> to{' '}
                    <strong className="text-[#FFFFFF]">{historyData.sessionSummaries[historyData.sessionSummaries.length - 1].weekLabel}</strong>.{' '}
                  </>
                )}
                <strong className="text-[#2563EB]">{historyData.consistentCount}</strong> member{historyData.consistentCount === 1 ? '' : 's'} maintained ≥75% attendance
                {historyData.atRiskCount > 0 ? `, while ${historyData.atRiskCount} member${historyData.atRiskCount === 1 ? '' : 's'} fell below 50% and may need pastoral follow-up.` : '.'}
              </div>

              {/* Session Breakdown */}
              <div>
                <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-[#FFFFFF]/78">Session Breakdown — {historyData.periodLabel}</h3>
                <div className="overflow-x-auto rounded-lg">
                  <table className="w-full min-w-[460px] text-left text-sm">
                    <thead className=" border-white/10 bg-[#0F172A] text-xs uppercase text-[#FFFFFF]/78">
                      <tr>
                        <th className="px-3 py-3">Week / Date</th>
                        <th className="px-3 py-3 text-[#2563EB]">Present</th>
                        <th className="px-3 py-3 text-[#FFFFFF]">Absent</th>
                        <th className="px-3 py-3">Attendance %</th>
                        <th className="px-3 py-3">Change</th>
                      </tr>
                    </thead>
                    <tbody className=" divide-white/5">
                      {historyData.sessionSummaries.map((s) => (
                        <tr key={s.date} className="text-[#FFFFFF]">
                          <td className="px-3 py-3 font-semibold whitespace-nowrap">{s.displayLabel}</td>
                          <td className="px-3 py-3 font-mono text-[#2563EB] font-bold">{s.present}</td>
                          <td className="px-3 py-3 font-mono text-[#FFFFFF] font-bold">{s.absent}</td>
                          <td className="px-3 py-3">
                            <div className="flex items-center gap-2.5">
                              <span className={`font-bold font-mono w-10 ${
                                s.pct >= 75 ? 'text-[#2563EB]' : s.pct >= 50 ? 'text-[#FFFFFF]' : 'text-[#FFFFFF]'
                              }`}>{s.pct}%</span>
                              <div className="h-2 w-24 rounded-full bg-[#0F172A] overflow-hidden hidden sm:block">
                                <div
                                  className="h-full"
                                  style={{
                                    width: `${s.pct}%`,
                                    backgroundColor: s.pct >= 75 ? '#2563EB' : s.pct >= 50 ? '#2563EB' : '#FFFFFF',
                                  }}
                                />
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-3 text-xs font-mono">
                            {s.delta === null ? (
                              <span className="text-[#FFFFFF]/78">Baseline</span>
                            ) : s.delta > 0 ? (
                              <span className="text-[#2563EB] font-bold">+{s.delta}%</span>
                            ) : s.delta < 0 ? (
                              <span className="text-[#FFFFFF] font-bold">{s.delta}%</span>
                            ) : (
                              <span className="text-[#FFFFFF]/78">0%</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Member Breakdown */}
              <div>
                <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-[#FFFFFF]/78">
                  Member Attendance — {historyData.periodLabel}
                </h3>
                <div className="overflow-x-auto rounded-lg">
                  <table className="w-full min-w-[480px] text-left text-sm">
                    <thead className=" border-white/10 bg-[#0F172A] text-xs uppercase text-[#FFFFFF]/78">
                      <tr>
                        <th className="px-3 py-3">Member</th>
                        <th className="px-3 py-3">Branch</th>
                        <th className="px-3 py-3 text-[#2563EB]">Present</th>
                        <th className="px-3 py-3 text-[#FFFFFF]">Absent</th>
                        <th className="px-3 py-3">Attendance %</th>
                        <th className="px-3 py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className=" divide-white/5">
                      {historyData.memberSummaries.map(({ member, present, absent, pct }) => (
                        <tr key={member.id} className="text-[#FFFFFF]">
                          <td className="px-3 py-3 font-semibold">{member.name}</td>
                          <td className="px-3 py-3 text-[#FFFFFF]/78 text-xs">{member.branch}</td>
                          <td className="px-3 py-3 font-mono text-[#2563EB] font-bold">{present}</td>
                          <td className="px-3 py-3 font-mono text-[#FFFFFF] font-bold">{absent}</td>
                          <td className="px-3 py-3">
                            {pct !== null ? (
                              <span className={`font-bold font-mono ${
                                pct >= 75 ? 'text-[#2563EB]' : pct >= 50 ? 'text-[#FFFFFF]' : 'text-[#FFFFFF]'
                              }`}>{pct}%</span>
                            ) : (
                              <span className="text-[#FFFFFF]/78 text-xs">Not recorded</span>
                            )}
                          </td>
                          <td className="px-3 py-3 text-xs">
                            {pct === null ? (
                              <span className="rounded px-2 py-0.5 bg-[#0F172A] text-[#FFFFFF]/78">No data</span>
                            ) : pct >= 75 ? (
                              <span className="rounded px-2 py-0.5 bg-[#0F172A] text-[#FFFFFF] font-semibold">Consistent</span>
                            ) : pct >= 50 ? (
                              <span className="rounded px-2 py-0.5 bg-[#0F172A]/60 text-[#FFFFFF] font-semibold">Irregular</span>
                            ) : (
                              <span className="rounded px-2 py-0.5 bg-[#0F172A] text-[#FFFFFF] font-semibold">Needs Follow-up</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </section>
      ) : (
        <section className="space-y-5 rounded-xl  border-white/5 bg-[#0F172A] p-4 sm:p-5">
          <div>
            <h2 className="text-sm font-bold text-[#FFFFFF]">Red List — 1–2 consecutive PPIT sessions missed</h2>
            {redList.length === 0 ? <p className="mt-3 text-sm text-[#FFFFFF]/78">No PPIT members are currently on the Red List.</p> : (
              <div className="mt-3  divide-white/5">
                {redList.map(({ member, streak }) => (
                  <div key={member.id} className="flex flex-wrap justify-between gap-2 py-3">
                    <div><p className="text-sm font-semibold text-[#FFFFFF]">{member.name}</p><p className="mt-1 text-xs text-[#FFFFFF]/78">{member.branch}</p></div>
                    <p className="text-xs text-[#FFFFFF]">{streak?.count} missed: {streak?.missedDates.join(', ')}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className=" border-white/5 pt-4">
            <h2 className="text-sm font-bold text-[#FFFFFF]">Critical Absentees — 3+ consecutive PPIT sessions missed</h2>
            {criticalAbsentees.length === 0 ? <p className="mt-3 text-sm text-[#FFFFFF]/78">No PPIT members are currently critical absentees.</p> : (
              <div className="mt-3  divide-white/5">
                {criticalAbsentees.map(({ member, streak }) => (
                  <div key={member.id} className="flex flex-wrap justify-between gap-2 py-3">
                    <div><p className="text-sm font-semibold text-[#FFFFFF]">{member.name}</p><p className="mt-1 text-xs text-[#FFFFFF]/78">{member.branch}</p></div>
                    <p className="text-xs text-[#FFFFFF]">{streak?.count} missed: {streak?.missedDates.join(', ')}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {isCreatingMember && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#060B16]/80 backdrop-blur-sm p-4" role="presentation">
          <form onSubmit={handleSaveMember} className="w-full max-w-lg max-h-[92vh] overflow-y-auto flex flex-col gap-4 rounded-2xl border border-white/25 bg-[#14223D] p-6 shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="ppit-member-modal-title">
            <div className="flex items-center justify-between border-b border-white/15 pb-3">
              <h2 id="ppit-member-modal-title" className="text-base font-bold text-[#FFFFFF]">{editingMember ? 'Edit PPIT member' : 'Add PPIT member'}</h2>
              <button type="button" onClick={() => setIsCreatingMember(false)} aria-label="Close dialog" className="rounded-lg p-2 text-[#FFFFFF]/78 hover:bg-white/10"><X className="h-4 w-4" /></button>
            </div>
            {memberFormError && <div className="rounded-lg border p-3 text-sm font-semibold" role="alert">{memberFormError}</div>}
            <label className="block text-xs text-[#FFFFFF]/78">
              Full name
              <input required minLength={2} maxLength={120} value={memberForm.name} onChange={(event) => { setMemberForm((form) => ({ ...form, name: event.target.value })); setMemberFormError(''); }} className="mt-1 w-full rounded-lg bg-[#17212D] px-3 py-2.5 text-sm text-[#FFFFFF] outline-none focus:ring-2 focus:ring-[#2563EB]" />
            </label>
            <label className="block text-xs text-[#FFFFFF]/78">
              Branch
              <input required minLength={2} maxLength={120} value={memberForm.branch} onChange={(event) => { setMemberForm((form) => ({ ...form, branch: event.target.value })); setMemberFormError(''); }} className="mt-1 w-full rounded-lg bg-[#17212D] px-3 py-2.5 text-sm text-[#FFFFFF] outline-none focus:ring-2 focus:ring-[#2563EB]" />
            </label>
            <label className="block text-xs text-[#FFFFFF]/78">
              Mobile number (optional)
              <input type="tel" inputMode="tel" maxLength={18} value={memberForm.contact} onChange={(event) => { setMemberForm((form) => ({ ...form, contact: event.target.value })); setMemberFormError(''); }} placeholder="e.g. 024 123 4567" className="mt-1 w-full rounded-lg bg-[#17212D] px-3 py-2.5 text-sm text-[#FFFFFF] outline-none focus:ring-2 focus:ring-[#2563EB]" />
            </label>
            <label className="block text-xs text-[#FFFFFF]/78">
              Gender (optional)
              <select value={memberForm.gender} onChange={(event) => setMemberForm((form) => ({ ...form, gender: event.target.value as '' | 'Male' | 'Female' }))} className="mt-1 w-full rounded-lg bg-[#17212D] px-3 py-2.5 text-sm text-[#FFFFFF]">
                <option value="">Not specified</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
              </select>
            </label>
            <div className="sticky bottom-0 flex justify-end gap-2 pt-3 border-t border-white/15 bg-[#14223D]">
              <button type="button" onClick={() => setIsCreatingMember(false)} className="rounded-lg border border-white/20 bg-[#17212D] px-4 py-2.5 text-xs font-semibold text-[#FFFFFF]/90 hover:bg-white/10">Cancel</button>
              <button type="submit" disabled={isSavingMember} className="rounded-lg bg-[#2563EB] px-4 py-2.5 text-xs font-bold text-[#FFFFFF] disabled:opacity-50">{isSavingMember ? 'Saving…' : 'Save member'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
