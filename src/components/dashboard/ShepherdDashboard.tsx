import React, { useEffect, useState } from 'react';
import {
  Users,
  CalendarCheck,
  BookOpen,
  CircleDollarSign,
  TrendingUp,
  CheckCircle2,
  Clock,
  Plus,
  ArrowRight,
  Shield,
  UserPlus,
  FileText,
  Phone,
  MessageSquare,
  AlertCircle,
  AlertTriangle,
  Bell,
  Download,
  FileSpreadsheet
} from 'lucide-react';
import { useCMS } from '../../context/CMSContext';
import { BirthdayWidget } from '../common/BirthdayWidget';
import { supabase, isSupabaseConfigured } from '../../../backend/client';
import { getGenderSummary } from '../../utils/gender';
import { exportReportExcel, exportReportPdf, ReportExport } from '../../utils/reportExport';

interface ShepherdDashboardProps {
  onNavigate?: (screen: any) => void;
}

export const ShepherdDashboard: React.FC<ShepherdDashboardProps> = ({ onNavigate }) => {
  const {
    currentUser,
    visibleMembers,
    visibleAttendance,
    visibleCellMeetings,
    visibleTasks,
    visibleVisitors,
    visibleNotifications,
    markNotificationRead,
    redListMembers,
    criticalAbsenteeMembers
  } = useCMS();

  const flockCount = visibleMembers.length;
  const [exportError, setExportError] = useState('');
  const [trendTab, setTrendTab] = useState<'cell_attendance' | 'church_attendance' | 'cell_offering' | 'ppit_attendance'>('cell_attendance');
  const [ppitSummaries, setPpitSummaries] = useState<{
    sessionDate: string;
    presentCount: number;
    absentCount: number;
    totalCount: number;
  }[]>([]);
  const ppitSummary = ppitSummaries[ppitSummaries.length - 1] || null;

  useEffect(() => {
    if (!isSupabaseConfigured || !currentUser.isPpitShepherd) return;

    const loadPpitSummary = async () => {
      const { data } = await (supabase.from('ppit_summary') as any)
        .select('*')
        .order('session_date', { ascending: true });

      if (Array.isArray(data)) {
        setPpitSummaries(data.map((summary: any) => ({
          sessionDate: summary.session_date,
          presentCount: summary.present_count,
          absentCount: summary.absent_count,
          totalCount: summary.total_count
        })));
      }
    };

    loadPpitSummary();
    const channel = supabase
      .channel(`shepherd-ppit-${currentUser.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ppit_summary' }, loadPpitSummary)
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [currentUser.id, currentUser.isPpitShepherd]);

  const recentAssignmentNotifs = visibleNotifications.filter(
    (n) => n.type === 'assignment' && !n.read
  );

  const getLatestSundayService = () => {
    const records = visibleAttendance.filter((record) => (record.serviceName || '').toLowerCase().includes('sunday'));
    const latestDate = records.reduce((latest, record) =>
      record.serviceDate > latest ? record.serviceDate : latest, '');
    const latest = records.filter((record) => record.serviceDate === latestDate);
    return {
      latestDate,
      present: latest.filter((record) => record.status === 'Present').length,
      absent: latest.filter((record) => record.status === 'Absent').length
    };
  };

  const latestSunday = getLatestSundayService();
  const sundayPresent = latestSunday.present;
  const sundayAbsent = latestSunday.absent;
  const sundayRate = flockCount > 0
    ? Math.round((sundayPresent / Math.max(flockCount, sundayPresent + sundayAbsent)) * 100)
    : 0;

  const totalCellMeetings = visibleCellMeetings.length;
  const totalCellAttendees = visibleCellMeetings.reduce((sum, m) => sum + (m.attendeesCount || 0), 0);
  const avgCellAttendance = totalCellMeetings > 0 ? Math.round(totalCellAttendees / totalCellMeetings) : 0;

  const totalCellOfferings = visibleCellMeetings.reduce((sum, m) => sum + (m.offeringAmount || 0), 0);

  const openTasks = visibleTasks.filter((t) => t.status === 'Open');
  const activeVisitors = visibleVisitors.filter((visitor) =>
    visitor.journeyStage !== 'Closed' && visitor.journeyStage !== 'Joined/Registered'
  ).length;

  const recentActivity = [
    ...visibleCellMeetings.slice(0, 3).map((meeting) => ({
      title: `${meeting.topic}`,
      detail: `${meeting.attendeesCount} attendees • GH₵ ${meeting.offeringAmount.toFixed(2)}`,
      time: meeting.date,
      tone: '#FFFFFF'
    })),
    ...openTasks.slice(0, 3).map((task) => ({
      title: `${task.memberName}: ${task.taskType}`,
      detail: task.nextAction || task.notes || 'Care follow-up',
      time: task.dueDate || 'Open task',
      tone: '#FFFFFF'
    }))
  ].slice(0, 5);
  const genderSummary = getGenderSummary(visibleMembers);
  const memberById = new Map(visibleMembers.map((member) => [member.id, member]));
  const sundayRecords = visibleAttendance.filter((record) =>
    record.serviceDate === latestSunday.latestDate &&
    record.status !== 'Excused' &&
    record.status !== 'Not Recorded' &&
    (record.serviceName || '').toLowerCase().includes('sunday')
  );
  const presentGender = getGenderSummary(sundayRecords
    .filter((record) => record.status === 'Present')
    .map((record) => memberById.get(record.memberId))
    .filter((member): member is (typeof visibleMembers)[number] => member !== undefined));
  const absentGender = getGenderSummary(sundayRecords
    .filter((record) => record.status === 'Absent')
    .map((record) => memberById.get(record.memberId))
    .filter((member): member is (typeof visibleMembers)[number] => member !== undefined));

  const handleExport = async (format: 'excel' | 'pdf') => {
    setExportError('');
    const report: ReportExport = {
      title: 'Shepherd Dashboard Summary',
      filename: `CPI_Shepherd_Summary_${new Date().toISOString().slice(0, 10)}`,
      columns: ['Section', 'Member or metric', 'Value', 'Details'],
      rows: [
        ['Attendance', 'Sunday service date', latestSunday.latestDate || 'Not recorded', `${sundayPresent} present; ${sundayAbsent} absent`],
        ['Attendance gender', 'Male-to-female ratio', genderSummary.maleToFemale, `${genderSummary.male} male (${genderSummary.maleShare}); ${genderSummary.female} female (${genderSummary.femaleShare})`],
        ['Attendance gender', 'Present', `${presentGender.male} male; ${presentGender.female} female`, `${presentGender.unspecified} not specified`],
        ['Attendance gender', 'Absent', `${absentGender.male} male; ${absentGender.female} female`, `${absentGender.unspecified} not specified`],
        ...sundayRecords.map((record) => {
          const member = memberById.get(record.memberId);
          return ['Attendance roster', record.memberName, record.status, member?.gender || 'Not specified'];
        }),
        ...redListMembers.map((record) => ['Red List', record.memberName, record.stageLabel, record.missedSundays.join(', ')]),
        ...criticalAbsenteeMembers.map((record) => ['Critical absentee', record.memberName, record.stageLabel, record.missedSundays.join(', ')]),
        ...visibleCellMeetings.map((meeting) => ['Cell meeting', meeting.cellName, meeting.date, `${meeting.attendeesCount} attendees; GH₵ ${meeting.offeringAmount.toFixed(2)}`]),
        ...openTasks.map((task) => ['Open follow-up', task.memberName, task.taskType, task.dueDate || task.nextAction || ''])
      ],
      summary: [
        ['Shepherd', currentUser.name],
        ['Care group', currentUser.assignedCell || ''],
        ['Members', flockCount],
        ['Male', genderSummary.male],
        ['Female', genderSummary.female],
        ['Not specified', genderSummary.unspecified],
        ['Male share of known gender', genderSummary.maleShare],
        ['Female share of known gender', genderSummary.femaleShare],
        ['Male-to-female ratio', genderSummary.maleToFemale],
        ['Sunday attendance rate', `${sundayRate}%`],
        ['Cell meetings', totalCellMeetings],
        ['Cell offering total', `GH₵ ${totalCellOfferings.toFixed(2)}`],
        ['Open follow-ups', openTasks.length],
        ['Active first-timers', activeVisitors]
      ]
    };
    try {
      if (format === 'excel') await exportReportExcel(report);
      else await exportReportPdf(report);
    } catch (error) {
      setExportError(error instanceof Error ? error.message : 'Unable to create the report.');
    }
  };

  return (
    <div className="p-4 sm:p-6 md:p-8 space-y-5 sm:space-y-6 max-w-7xl mx-auto">
      {/* Top Banner */}
      <div data-tour="shepherd-banner" className="rounded-2xl border border-white/20 bg-[#111D35] shadow-lg p-4 sm:p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#FFFFFF] tracking-tight">
            Welcome, {currentUser.name}
          </h2>
          <p className="text-xs text-[#FFFFFF]/78 mt-1">
            Shepherd Group: <strong className="text-[#FFFFFF]">{currentUser.assignedCell}</strong>
          </p>
        </div>

        <div className="flex w-full sm:w-auto flex-wrap items-center gap-2">
          <button type="button" onClick={() => void handleExport('excel')} className="min-h-11 flex-1 sm:flex-none justify-center rounded-lg border border-white/20 px-3.5 py-2 bg-[#17212D] hover:bg-white/10 text-[#FFFFFF] text-xs font-semibold flex items-center gap-1.5 cursor-pointer">
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Export Excel</span>
          </button>
          <button type="button" onClick={() => void handleExport('pdf')} className="min-h-11 flex-1 sm:flex-none justify-center rounded-lg border border-white/20 px-3.5 py-2 bg-[#17212D] hover:bg-white/10 text-[#FFFFFF] text-xs font-semibold flex items-center gap-1.5 cursor-pointer">
            <Download className="w-3.5 h-3.5" />
            <span>Download PDF</span>
          </button>
        </div>
      </div>

      {exportError && <p key={exportError} data-feedback="error" className="rounded-lg  border-[#FFFFFF]/20 bg-[#111D35] p-3 text-sm font-semibold text-[#FFFFFF]" role="alert">{exportError}</p>}

      {/* Red List Alert Banner for Shepherd */}
      {redListMembers.length > 0 && (
        <div role="alert" className="rounded-xl  border-[#FFFFFF]/20 p-4 bg-[#0F172A] text-[#FFFFFF] text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-md">
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-[#FFFFFF] shrink-0" />
            <div>
              <p className="font-bold text-[#FFFFFF] text-sm">
                Sunday Red List Alert ({redListMembers.length} member{redListMembers.length > 1 ? 's' : ''})
              </p>
              <p className="text-[#FFFFFF]/78 mt-0.5">
                {redListMembers.map((r) => `${r.memberName} (${r.consecutiveMissedSundays} missed)`).join(' • ')} — Please check in.
              </p>
            </div>
          </div>
          {onNavigate && (
            <button
              onClick={() => onNavigate('attendance')}
              className="px-3 py-1.5 bg-[#2563EB] text-[#FFFFFF] text-xs font-black shrink-0 cursor-pointer transition-colors"
            >
              Open Red List
            </button>
          )}
        </div>
      )}

      {/* New Member Assignment Alert Banner */}
      {recentAssignmentNotifs.length > 0 && (
        <div role="status" aria-live="polite" className="rounded-xl  border-[#2563EB]/30 p-4 bg-[#0F172A] text-[#2563EB] text-xs flex flex-col sm:flex-row sm:items-start justify-between gap-3 shadow-md">
          <div className="flex items-start gap-3">
            <Bell className="w-5 h-5 text-[#2563EB] shrink-0 mt-0.5 animate-bounce" />
            <div className="space-y-1">
              <p className="font-bold text-[#FFFFFF] text-sm">
                New Member Assigned to Your Shepherd Group!
              </p>
              <p className="text-[#FFFFFF]/78">
                {recentAssignmentNotifs[0].message}
              </p>
            </div>
          </div>
          <button
            onClick={() => markNotificationRead(recentAssignmentNotifs[0].id)}
            className="px-3 py-1.5 bg-[#0F172A] hover:bg-[#2563EB] hover:text-[#FFFFFF] text-[#2563EB] text-xs font-bold shrink-0 cursor-pointer transition-colors"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Core operational KPI cards */}
      <div data-tour="shepherd-kpis" className="grid grid-cols-1 min-[380px]:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
        {/* 1. Cell Flock */}
        <div className="rounded-2xl border border-white/20 bg-[#111D35] p-5 shadow-xl space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#FFFFFF] font-light">Shepherd Group Size</span>
            <div className="w-8 h-8 rounded-lg border border-white/15 bg-[#0F172A] flex items-center justify-center text-[#FFFFFF]">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#FFFFFF] tabular-nums">{flockCount} Members</div>
          <p className="text-xs text-[#FFFFFF] font-light">
            Assigned to <span className="text-[#FFFFFF] font-normal">{currentUser.assignedCell}</span>
          </p>
        </div>

        {/* 2. Sunday Service Attendance */}
        <div className="rounded-2xl border border-white/20 bg-[#111D35] p-5 shadow-xl space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#FFFFFF] font-light">Sunday Church Attendance</span>
            <div className="w-8 h-8 rounded-lg border border-white/15 bg-[#0F172A] flex items-center justify-center text-[#FFFFFF]">
              <CalendarCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#FFFFFF] tabular-nums">
            {sundayPresent} / {flockCount}
          </div>
          <p className="text-xs text-[#FFFFFF] font-light">
            <span className="text-[#FFFFFF] font-normal">{sundayRate}% attendance rate</span> • Sunday Service
          </p>
        </div>

        {/* 3. Cell Meetings Attendance */}
        <div className="rounded-2xl border border-white/20 bg-[#111D35] p-5 shadow-xl space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#FFFFFF] font-light">Cell Meetings Attendance</span>
            <div className="w-8 h-8 rounded-lg border border-white/15 bg-[#0F172A] flex items-center justify-center text-[#FFFFFF]">
              <BookOpen className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#FFFFFF] tabular-nums">
            {totalCellAttendees} Attendees
          </div>
          <p className="text-xs text-[#FFFFFF] font-light">
            {totalCellMeetings} meetings held • Avg {avgCellAttendance} per meeting
          </p>
        </div>

        {/* 4. Cell Meeting Offerings ONLY */}
        <div className="rounded-2xl border border-white/20 bg-[#111D35] p-5 shadow-xl space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#FFFFFF] font-light">Cell Meeting Offerings</span>
            <div className="w-8 h-8 rounded-lg border border-white/15 bg-[#0F172A] flex items-center justify-center text-[#FFFFFF]">
              <CircleDollarSign className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#FFFFFF] tabular-nums">
            GH₵ {totalCellOfferings.toFixed(2)}
          </div>
          <p className="text-[11px] text-[#FFFFFF] font-light">
            Cell fellowship offerings
          </p>
        </div>

        <div className="rounded-2xl border border-white/20 bg-[#111D35] p-5 shadow-xl space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#FFFFFF] font-light">Active First-Timers</span>
            <div className="w-8 h-8 rounded-lg border border-white/15 bg-[#0F172A] flex items-center justify-center text-[#FFFFFF]">
              <Phone className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#FFFFFF] tabular-nums">{activeVisitors}</div>
          <p className="text-xs text-[#FFFFFF] font-light">
            {openTasks.length} open care tasks
          </p>
        </div>

        {currentUser.isPpitShepherd && (
          <div className="rounded-2xl border border-white/20 bg-[#111D35] p-5 shadow-xl space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs text-[#FFFFFF] font-light">Latest PPIT Attendance</span>
              <div className="w-8 h-8 rounded-lg border border-white/15 bg-[#0F172A] flex items-center justify-center text-[#FFFFFF]">
                <CalendarCheck className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl font-black text-[#FFFFFF] tabular-nums">
              {ppitSummary ? `${ppitSummary.presentCount} / ${ppitSummary.totalCount}` : 'Not Recorded'}
            </div>
            <p className="text-xs text-[#FFFFFF] font-light">
              {ppitSummary ? `${ppitSummary.sessionDate} • ${ppitSummary.absentCount} absent` : 'PPIT updates in real time'}
            </p>
          </div>
        )}
      </div>

      {/* Shepherd Trend Analysis (Cell Meetings Attendance, Church Attendance, Cell Offerings) */}
      {(() => {
        const dateKey = (date: Date) => {
          const year = date.getFullYear();
          const month = String(date.getMonth() + 1).padStart(2, '0');
          const day = String(date.getDate()).padStart(2, '0');
          return `${year}-${month}-${day}`;
        };
        const formatDateLabel = (dateKeyValue: string) => {
          const [year, month, day] = dateKeyValue.slice(0, 10).split('-').map(Number);
          return new Date(year, month - 1, day).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
        };
        const today = new Date();
        today.setHours(12, 0, 0, 0);
        const weeks = Array.from({ length: 6 }, (_, idx) => {
          const offset = 5 - idx;
          const end = new Date(today);
          end.setDate(today.getDate() - offset * 7);
          const start = new Date(end);
          start.setDate(end.getDate() - 6);
          const startStr = dateKey(start);
          const endStr = dateKey(end);
          const weekEndLabel = formatDateLabel(endStr);

          const weekMeetings = visibleCellMeetings.filter((cm) => {
            const meetingDate = cm.date.slice(0, 10);
            return meetingDate >= startStr && meetingDate <= endStr;
          });
          const cellAtt = weekMeetings.reduce((sum, cm) => sum + (cm.attendeesCount || 0), 0);
          const cellOff = weekMeetings.reduce((sum, cm) => sum + (cm.offeringAmount || 0), 0);
          const latestCellDate = weekMeetings
            .map((meeting) => meeting.date.slice(0, 10))
            .sort()
            .slice(-1)[0];

          const weekChurchAttendance = visibleAttendance.filter((record) => {
            const serviceDate = record.serviceDate.slice(0, 10);
            return serviceDate >= startStr &&
              serviceDate <= endStr &&
              record.serviceCategory !== 'cell' &&
              record.status === 'Present';
          });
          const churchAtt = weekChurchAttendance.length;
          const latestChurchDate = weekChurchAttendance
            .map((record) => record.serviceDate.slice(0, 10))
            .sort()
            .slice(-1)[0];
          const weekPpitSessions = ppitSummaries.filter((summary) => {
            const sessionDate = summary.sessionDate.slice(0, 10);
            return sessionDate >= startStr && sessionDate <= endStr;
          });
          const ppitPresent = weekPpitSessions.reduce((sum, session) => sum + session.presentCount, 0);
          const ppitTotal = weekPpitSessions.reduce((sum, session) => sum + session.totalCount, 0);
          const ppitRate = ppitTotal > 0 ? Math.round((ppitPresent / ppitTotal) * 100) : 0;
          const latestPpitDate = weekPpitSessions
            .map((session) => session.sessionDate.slice(0, 10))
            .sort()
            .slice(-1)[0];

          return {
            label: trendTab === 'church_attendance'
              ? (latestChurchDate ? formatDateLabel(latestChurchDate) : weekEndLabel)
              : trendTab === 'ppit_attendance'
                ? (latestPpitDate ? formatDateLabel(latestPpitDate) : weekEndLabel)
                : (latestCellDate ? formatDateLabel(latestCellDate) : weekEndLabel),
            churchLabel: latestChurchDate ? formatDateLabel(latestChurchDate) : weekEndLabel,
            ppitPresent,
            ppitTotal,
            ppitRate,
            cellAtt,
            churchAtt,
            cellOff,
            meetingsCount: weekMeetings.length
          };
        });

        const activeValues = weeks.map((w) =>
          trendTab === 'cell_attendance'
            ? w.cellAtt
            : trendTab === 'church_attendance'
            ? w.churchAtt
            : trendTab === 'ppit_attendance'
              ? w.ppitPresent
              : w.cellOff
        );
        const rawMax = Math.max(1, ...activeValues);
        const yMax = Math.ceil(rawMax / 4) * 4 || 4;
        const pts = activeValues.map((val, idx) => ({
          x: 52 + (idx / Math.max(activeValues.length - 1, 1)) * 650,
          y: 220 - (val / yMax) * 190
        }));
        const linePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
        const areaPath = `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} 220 L ${pts[0].x.toFixed(1)} 220 Z`;
        const gradId = `shepherd-trend-${trendTab}`;

        return (
          <div data-tour="shepherd-trends" className="rounded-2xl border border-white/20 bg-[#111D35] p-5 shadow-lg space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl border border-white/15 bg-[#0F172A] flex items-center justify-center text-[#FFFFFF]">
                  <TrendingUp className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#FFFFFF]">Trend Analysis</h3>
                  <p className="text-[11px] font-light text-[#FFFFFF]/80">Last 6 weeks • {currentUser.assignedCell}</p>
                </div>
              </div>

              <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-white/20 bg-[#0F172A] p-1">
                {[
                  { id: 'cell_attendance' as const, label: 'Cell Attendance' },
                  { id: 'church_attendance' as const, label: 'Church Attendance' },
                  { id: 'cell_offering' as const, label: 'Cell Offerings' },
                  ...(currentUser.isPpitShepherd
                    ? [{ id: 'ppit_attendance' as const, label: 'PPIT Attendance' }]
                    : [])
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setTrendTab(tab.id)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      trendTab === tab.id
                        ? 'bg-[#2563EB] text-[#FFFFFF]'
                        : 'text-[#FFFFFF]/80 hover:text-[#FFFFFF]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="w-full overflow-x-auto">
              {trendTab === 'ppit_attendance' && ppitSummaries.length === 0 ? (
                <div className="flex min-h-52 items-center justify-center rounded-xl border border-white/10 bg-[#0F172A] px-5 text-center text-sm text-white/65">
                  No PPIT attendance sessions have been recorded yet. Saved sessions will appear here.
                </div>
              ) : (
              <svg viewBox="0 0 740 255" className="w-full min-w-[460px] h-52" role="img" aria-label="Shepherd weekly trend analysis">
                <defs>
                  <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#2563EB" stopOpacity="0.38" />
                    <stop offset="100%" stopColor="#2563EB" stopOpacity="0.02" />
                  </linearGradient>
                </defs>
                {[0, 0.25, 0.5, 0.75, 1].map((t, i) => {
                  const y = 220 - t * 190;
                  const val = Math.round(t * yMax);
                  const tickLabel = trendTab === 'cell_offering' && val >= 1000 ? `${Math.round(val / 1000)}k` : String(val);
                  return (
                    <g key={i}>
                      <line x1="52" y1={y} x2="710" y2={y} stroke="rgba(255,255,255,0.1)" strokeDasharray="4 4" />
                      <text x="44" y={y + 4} textAnchor="end" fontSize="10" fill="rgba(255,255,255,0.75)">
                        {tickLabel}
                      </text>
                    </g>
                  );
                })}
                <path d={areaPath} fill={`url(#${gradId})`} />
                <path d={linePath} fill="none" stroke="#2563EB" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                {pts.map((p, idx) => (
                  <g key={idx}>
                    <circle cx={p.x} cy={p.y} r="4" fill="#3B82F6" stroke="#0F172A" strokeWidth="1.5">
                      <title>
                        {trendTab === 'cell_offering'
                          ? `${weeks[idx].label}: GH₵ ${activeValues[idx].toFixed(2)}`
                          : trendTab === 'ppit_attendance'
                            ? `${weeks[idx].label}: ${weeks[idx].ppitPresent}/${weeks[idx].ppitTotal} present (${weeks[idx].ppitRate}%)`
                            : `${trendTab === 'church_attendance' ? weeks[idx].churchLabel : weeks[idx].label}: ${activeValues[idx]}`}
                      </title>
                    </circle>
                    <text x={p.x} y="242" textAnchor="middle" fontSize="10" fill="rgba(255,255,255,0.78)">
                      W{idx + 1} · {weeks[idx].label}
                    </text>
                  </g>
                ))}
              </svg>
              )}
            </div>
          </div>
        );
      })()}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl border border-white/20 bg-[#111D35] p-4 sm:p-6 shadow-lg space-y-4">
          <div>
            <h3 className="text-sm font-bold text-[#FFFFFF] uppercase tracking-wider">Service Attendance Overview</h3>
            <p className="text-xs text-[#FFFFFF]/78 mt-0.5">Latest Sunday Service attendance</p>
          </div>
          <div className="grid grid-cols-1 gap-3">
            {[
              { label: 'Sunday Service', data: latestSunday, color: '#2563EB' }
            ].map((service) => (
              <div key={service.label} className="rounded-xl border border-white/15 p-4 bg-[#0F172A]/80">
                <p className="text-[10px] font-bold uppercase" style={{ color: service.color }}>{service.label}</p>
                <p className="text-xl font-bold text-[#FFFFFF] mt-1">
                  {service.data.present} Present
                </p>
                <p className="text-[11px] text-[#FFFFFF] mt-1">{service.data.absent} Absent</p>
                <p className="text-[10px] text-[#FFFFFF]/78 mt-2 font-mono">
                  {service.data.latestDate || 'No record'}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl border border-white/20 bg-[#111D35] p-4 sm:p-6 shadow-lg space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-[#FFFFFF]">Live Queue</h3>
              <p className="text-[11px] text-[#FFFFFF]/78">Recent shepherd activity</p>
            </div>
            <span className="flex items-center gap-1.5 text-[10px] font-bold text-[#2563EB]">
              <span className="w-2 h-2 bg-[#2563EB] animate-pulse" />
              LIVE
            </span>
          </div>
          <div className=" divide-[#0F172A]">
            {recentActivity.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#FFFFFF]/78" role="status" aria-live="polite">No recent activity yet. New reports and care tasks will appear here.</p>
            ) : recentActivity.map((item, index) => (
              <div key={`${item.title}-${index}`} className="py-3 flex gap-3">
                <span className="mt-1.5 w-2 h-2 shrink-0" style={{ backgroundColor: item.tone }} />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#FFFFFF] line-clamp-2">{item.title}</p>
                  <p className="text-[10px] text-[#FFFFFF]/78 mt-1">{item.detail}</p>
                  <p className="text-[10px] text-[#FFFFFF]/78 mt-1 font-mono">{item.time}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Main Grid: Cell Meetings & Sunday Attendance Roll */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column (8 cols): Cell Meetings & Sunday Roster */}
        <div className="lg:col-span-8 space-y-6">
          {/* Cell Fellowship Meetings Log */}
          <div className="rounded-2xl  border-white/10 bg-[#111D35] p-4 sm:p-6 shadow-lg space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#FFFFFF] uppercase tracking-wider flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-[#2563EB]" />
                  <span>My Cell Fellowship Meetings</span>
                </h3>
                <p className="text-xs text-[#FFFFFF]/78 mt-0.5">
                  Recent fellowship meetings
                </p>
              </div>
              <span className="text-xs text-[#FFFFFF]/78">
                {visibleCellMeetings.length} Records
              </span>
            </div>

            {visibleCellMeetings.length === 0 ? (
              <div className="py-8 text-center text-[#FFFFFF]/78 text-xs" role="status" aria-live="polite">
                No cell meeting reports have been submitted yet.
              </div>
            ) : (
              <div className="space-y-2.5">
                {[...visibleCellMeetings].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5).map((mtg) => (
                  <div
                    key={mtg.id}
                    className="rounded-xl  border-white/10 p-4 bg-[#0F172A] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <p className="font-bold text-[#FFFFFF]">{mtg.topic}</p>
                      <p className="text-[#FFFFFF]/78 text-[11px] mt-0.5 line-clamp-1">{mtg.notes}</p>
                      <p className="text-[10px] text-[#FFFFFF]/78 mt-1 font-mono">Date: {mtg.date}</p>
                    </div>

                    <div className="flex items-center gap-4 shrink-0">
                      <div className="text-left sm:text-right">
                        <span className="text-[10px] uppercase text-[#FFFFFF]/78 block font-semibold">Attendees</span>
                        <span className="font-bold text-[#FFFFFF] font-mono">{mtg.attendeesCount} Souls</span>
                      </div>
                      <div className="text-left sm:text-right">
                        <span className="text-[10px] uppercase text-[#FFFFFF]/78 block font-semibold">Cell Offering</span>
                        <span className="font-bold text-[#FFFFFF] font-mono">GH₵ {(mtg.offeringAmount || 0).toFixed(2)}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Sunday Service Attendance Roll for this Cell */}
          <div className="rounded-2xl border border-white/20 bg-[#111D35] p-4 sm:p-6 shadow-lg space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#FFFFFF] uppercase tracking-wider flex items-center gap-2">
                  <CalendarCheck className="w-4 h-4 text-[#2563EB]" />
                  <span>Sunday Service Attendance Checklist</span>
                </h3>
                <p className="text-xs text-[#FFFFFF]/78 mt-0.5">
                  Sunday roll &amp; absences
                </p>
              </div>
              <span className="rounded-lg border border-white/15 text-xs font-bold text-[#2563EB] bg-[#0F172A] px-3 py-1">
                {sundayPresent} Present • {sundayAbsent} Absent
              </span>
            </div>

            <div className="overflow-hidden rounded-xl border border-white/20 bg-[#0F172A]/70">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-white/20 text-[10px] uppercase tracking-wider text-[#FFFFFF]/85 font-bold bg-[#14223D]">
                      <th className="py-2.5 px-3">Member Name</th>
                      <th className="py-2.5 px-3">Telephone</th>
                      <th className="py-2.5 px-3 text-right">Sunday Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/15">
                    {visibleMembers.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="py-8 text-center text-[#FFFFFF]/78 text-xs" role="status" aria-live="polite">
                          No attendance records are available for your flock yet.
                        </td>
                      </tr>
                    ) : (
                      visibleMembers.map((m) => {
                        const record = visibleAttendance.find((a) => a.memberId === m.id);
                        const isPresent = record?.status === 'Present';
                        return (
                          <tr key={m.id} className="hover:bg-[#14223D]/60 transition-colors">
                            <td className="py-2.5 px-3 font-bold text-[#FFFFFF]">
                              {m.firstName} {m.lastName}
                            </td>
                            <td className="py-2.5 px-3 text-[#FFFFFF]/78 font-mono">
                              {m.phone}
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              <span
                                className={`rounded border border-white/15 px-2 py-0.5 text-[10px] font-bold ${
                                  isPresent
                                    ? 'bg-[#2563EB]/20 text-[#60A5FA]'
                                    : 'bg-[#17212D] text-[#FFFFFF]/85'
                                }`}
                              >
                                {record?.status || 'Not Checked'}
                              </span>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column (4 cols): Care Alerts & Collated Notice */}
        <div className="lg:col-span-4 space-y-5">
          {onNavigate && (
            <div className="rounded-2xl border border-white/20 bg-[#111D35] p-5 shadow-xl space-y-3">
              <h3 className="text-xs font-bold text-[#FFFFFF] uppercase tracking-wider">Quick Actions</h3>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { label: 'Attendance', screen: 'attendance' as const, icon: CalendarCheck },
                  { label: 'Add Guest', screen: 'first-timers' as const, icon: UserPlus },
                  { label: 'Care Tasks', screen: 'care' as const, icon: Shield },
                  { label: 'Submit Report', screen: 'reports' as const, icon: FileText }
                ].map((action) => {
                  const Icon = action.icon;
                  return (
                    <button
                      key={action.label}
                      type="button"
                      onClick={() => onNavigate(action.screen)}
                      className="rounded-xl border border-white/15 p-3 bg-[#17212D] hover:bg-white/10 text-[#FFFFFF]/90 hover:text-[#FFFFFF] text-xs font-bold flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      <Icon className="w-4 h-4 text-[#2563EB]" />
                      {action.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Pastor Collation Notice */}
          <div className="rounded-2xl border border-white/20 bg-[#111D35] p-5 shadow-lg space-y-2">
            <div className="flex items-center gap-2 text-[#2563EB] text-xs font-bold uppercase tracking-wider">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Collation Status: Active</span>
            </div>
            <p className="text-xs text-[#FFFFFF]/78 leading-relaxed">
              Everything you record here — your cell attendance, cell fellowship offerings, and member follow-ups — is automatically compiled on <strong className="text-[#FFFFFF]">the Pastor's Admin Console</strong>.
            </p>
          </div>

          {/* Shepherd Group Birthdays */}
          <BirthdayWidget
            members={visibleMembers}
            title="Shepherd Group Birthdays"
            subtitle={`Celebrations for members in ${currentUser.assignedCell || 'your flock'}`}
          />

          {/* Pending Follow-up Tasks */}
          <div className="rounded-2xl border border-white/20 bg-[#111D35] p-5 shadow-xl space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-[#FFFFFF] uppercase tracking-wider flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#FFFFFF]" />
                <span>Pending Care Tasks ({openTasks.length})</span>
              </h3>
            </div>

            {openTasks.length === 0 ? (
              <p className="text-[#FFFFFF]/78 text-xs py-3 text-center">
                All member care tasks are up to date!
              </p>
            ) : (
              <div className="space-y-2">
                {openTasks.map((t) => (
                  <div
                    key={t.id}
                    className="rounded-xl border border-white/15 p-3.5 bg-[#0F172A]/80 space-y-1 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#FFFFFF]">{t.memberName}</span>
                      <span className="text-[10px] text-[#FFFFFF] font-mono font-bold">{t.dueDate}</span>
                    </div>
                    <p className="text-[#FFFFFF]/78 text-[11px]">{t.notes}</p>
                    <p className="text-[10px] text-[#2563EB] font-semibold">Action: {t.nextAction}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Direct Member Reach */}
          <div className="rounded-2xl border border-white/20 bg-[#111D35] p-5 shadow-xl space-y-3">
            <h3 className="text-xs font-bold text-[#FFFFFF] uppercase tracking-wider">
              Quick Member Contact
            </h3>
            <div className="space-y-2 max-h-56 overflow-y-auto">
              {visibleMembers.length === 0 ? (
                <div className="py-4 text-center text-[#FFFFFF]/78 text-xs">
                  No data recorded yet
                </div>
              ) : (
                visibleMembers.map((m) => (
                <div
                  key={m.id}
                  className="rounded-xl border border-white/15 p-3 bg-[#0F172A]/80 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-[#FFFFFF] truncate">
                      {m.firstName} {m.lastName}
                    </p>
                    <p className="text-[10px] text-[#FFFFFF]/78 font-mono truncate">{m.phone}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <a
                      href={`tel:${m.phone}`}
                      className="rounded-lg border border-white/15 p-2 bg-[#17212D] hover:bg-[#2563EB] text-[#FFFFFF]/85 hover:text-[#FFFFFF] transition-colors"
                      title="Voice Call"
                    >
                      <Phone className="w-3.5 h-3.5" />
                    </a>
                    <a
                      href={`sms:${m.phone}`}
                      className="rounded-lg border border-white/15 p-2 bg-[#17212D] hover:bg-[#2563EB] text-[#FFFFFF]/85 hover:text-[#FFFFFF] transition-colors"
                      title="SMS Message"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              )))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ShepherdDashboard;
