import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Users,
  CalendarCheck,
  BookOpen,
  CircleDollarSign,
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
  FileSpreadsheet,
  Calendar,
  Cake,
} from 'lucide-react';
import { useCMS } from '../../context/CMSContext';
import { SkeletonLoader } from '../ui/SkeletonLoader';
import { ErrorState } from '../ui/ErrorState';
import { BirthdayWidget } from '../common/BirthdayWidget';
import { supabase, isSupabaseConfigured } from '../../../backend/client';
import { getGenderSummary } from '../../utils/gender';
import { exportReportExcel, exportReportPdf, ReportExport } from '../../utils/reportExport';
import { formatGhanaianPhone } from '../../utils/phone';

interface ShepherdDashboardProps {
  onNavigate?: (screen: string) => void;
}

const plural = (count: number, singular: string, pluralWord: string) =>
  `${count} ${count === 1 ? singular : pluralWord}`;

const relativeTime = (dateStr: string | undefined): { label: string; full: string } => {
  const full = dateStr || 'Not recorded';
  if (!dateStr) return { label: 'Not recorded', full };
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return { label: full, full };
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);
  if (diffMins < 1) return { label: 'Just now', full };
  if (diffMins < 60) return { label: `${diffMins} minute${diffMins === 1 ? '' : 's'} ago`, full };
  if (diffHours < 24) return { label: `${diffHours} hour${diffHours === 1 ? '' : 's'} ago`, full };
  if (diffDays < 7) return { label: `${diffDays} day${diffDays === 1 ? '' : 's'} ago`, full };
  return { label: d.toLocaleDateString(), full };
};

const normalizeName = (name: string) =>
  name
    .split(' ')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(' ');

const formatCurrency = (amount: number) => `GH₵ ${amount.toLocaleString()}`;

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
    criticalAbsenteeMembers,
    isLoading,
    cloudError,
    reload,
  } = useCMS();

  const [exportError, setExportError] = useState('');
  const [ppitSummary, setPpitSummary] = useState<{
    sessionDate: string;
    presentCount: number;
    absentCount: number;
    totalCount: number;
  } | null>(null);

  const flockCount = visibleMembers.length;

  useEffect(() => {
    if (!isSupabaseConfigured || !currentUser.isPpitShepherd) return;

    const loadPpitSummary = async () => {
      const { data } = await (supabase.from('ppit_summary') as any)
        .select('*')
        .order('session_date', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (data) {
        setPpitSummary({
          sessionDate: data.session_date,
          presentCount: data.present_count,
          absentCount: data.absent_count,
          totalCount: data.total_count,
        });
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

  const getLatestService = useCallback((category: 'sunday' | 'midweek' | 'vigil') => {
    const records = visibleAttendance.filter((record) => {
      const name = record.serviceName.toLowerCase();
      if (category === 'midweek') return name.includes('midweek') || name.includes('wednesday');
      if (category === 'vigil') return name.includes('prayer') || name.includes('vigil');
      return name.includes('sunday') || name.includes('communion');
    });
    const latestDate = records.reduce((latest, record) =>
      record.serviceDate > latest ? record.serviceDate : latest, '');
    const latest = records.filter((record) => record.serviceDate === latestDate);
    return {
      latestDate,
      present: latest.filter((record) => record.status === 'Present').length,
      absent: latest.filter((record) => record.status === 'Absent').length
    };
  }, [visibleAttendance]);

  const latestSunday = getLatestService('sunday');
  const latestMidweek = getLatestService('midweek');
  const latestVigil = getLatestService('vigil');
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
  const stageCounts = [
    'New Convert',
    'Water Baptized',
    'Foundation Class',
    'Commissioned Worker',
    'Deacon / Deaconess',
    'Minister / Elder'
  ].map((stage) => ({
    stage,
    count: visibleMembers.filter((member) => member.spiritualStage === stage).length
  }));

  const recentActivity = useMemo(() => {
    const items: Array<{
      title: string;
      detail: string;
      time: string;
      fullTime: string;
      icon: React.ElementType;
      tone: 'brand' | 'success' | 'info';
    }> = [];

    visibleCellMeetings.slice(0, 3).forEach((meeting) => {
      items.push({
        title: `${meeting.topic} cell meeting`,
        detail: `${meeting.attendeesCount} attendees • ${formatCurrency(meeting.offeringAmount || 0)}`,
        time: relativeTime(meeting.date).label,
        fullTime: relativeTime(meeting.date).full,
        icon: BookOpen,
        tone: 'info',
      });
    });

    openTasks.slice(0, 3).forEach((task) => {
      items.push({
        title: `${normalizeName(task.memberName)}: ${task.taskType}`,
        detail: task.nextAction || task.notes || 'Care follow-up',
        time: relativeTime(task.dueDate || task.notes).label,
        fullTime: relativeTime(task.dueDate || task.notes).full,
        icon: Shield,
        tone: 'brand',
      });
    });

    return items
      .sort((a, b) => {
        const da = new Date(a.fullTime).getTime();
        const db = new Date(b.fullTime).getTime();
        return db - da;
      })
      .slice(0, 5);
  }, [visibleCellMeetings, openTasks]);

  const genderSummary = getGenderSummary(visibleMembers);
  const memberById = new Map(visibleMembers.map((member) => [member.id, member]));

  const sundayRecords = visibleAttendance.filter((record) =>
    record.serviceDate === latestSunday.latestDate &&
    record.status !== 'Excused' &&
    record.status !== 'Not Recorded' &&
    (record.serviceName.toLowerCase().includes('sunday') || record.serviceName.toLowerCase().includes('communion'))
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
        ...visibleCellMeetings.map((meeting) => ['Cell meeting', meeting.cellName, meeting.date, `${meeting.attendeesCount} attendees; ${formatCurrency(meeting.offeringAmount || 0)}`]),
        ...openTasks.map((task) => ['Open follow-up', task.memberName, task.taskType, task.dueDate || task.nextAction || ''])
      ],
      summary: [
        ['Shepherd', currentUser.name],
        ['Care group', currentUser.assignedCell || ''],
        ['Members', String(flockCount)],
        ['Male', String(genderSummary.male)],
        ['Female', String(genderSummary.female)],
        ['Not specified', String(genderSummary.unspecified)],
        ['Male share of known gender', genderSummary.maleShare],
        ['Female share of known gender', genderSummary.femaleShare],
        ['Male-to-female ratio', genderSummary.maleToFemale],
        ['Sunday attendance rate', `${sundayRate}%`],
        ['Cell meetings', String(totalCellMeetings)],
        ['Cell offering total', formatCurrency(totalCellOfferings)],
        ['Open follow-ups', String(openTasks.length)],
        ['Active first-timers', String(activeVisitors)]
      ],
    };
    try {
      if (format === 'excel') await exportReportExcel(report);
      else await exportReportPdf(report);
    } catch (error) {
      setExportError(error instanceof Error ? error.message : 'Unable to create the report.');
    }
  };

  if (cloudError) return <ErrorState title="Unable to load dashboard" onRetry={reload} />;
  if (isLoading) return <SkeletonLoader rows={4} />;

  return (
    <div className="p-6 md:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Top Banner */}
      <div className="p-5 bg-surface rounded-xl border border-border shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-brand text-xs font-bold uppercase tracking-wider">
            <Shield className="w-3.5 h-3.5" />
            <span>Shepherd Dashboard</span>
          </div>
          <h2 className="text-lg font-bold text-primary tracking-tight mt-0.5">
            Welcome, {normalizeName(currentUser.name)}
          </h2>
          <p className="text-xs text-secondary mt-0.5">
            Shepherd Group: <span className="font-semibold text-primary">{currentUser.assignedCell}</span>
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap sm:nowrap">
          <button
            type="button"
            onClick={() => void handleExport('excel')}
            className="flex items-center gap-2 rounded-lg border border-border bg-surface px-3.5 py-2 text-xs font-semibold text-primary cursor-pointer transition-colors hover:bg-brand hover:text-primary"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Export Excel</span>
          </button>
          <button
            type="button"
            onClick={() => void handleExport('pdf')}
            className="flex items-center gap-2 rounded-lg border border-border bg-surface px-3.5 py-2 text-xs font-semibold text-primary cursor-pointer transition-colors hover:bg-brand hover:text-primary"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Download PDF</span>
          </button>
        </div>
      </div>

      {exportError && (
        <div className="rounded-lg border border-danger/30 bg-danger/10 p-3 text-xs font-semibold text-danger" role="alert">
          {exportError}
        </div>
      )}

      {/* Red List Alert Banner for Shepherd */}
      {redListMembers.length > 0 && (
        <div className="p-4 bg-danger/10 rounded-xl border border-danger/30 text-danger text-xs flex items-center justify-between gap-3 shadow-sm">
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-danger shrink-0" />
            <div>
              <p className="font-bold text-danger text-sm">
                Sunday Red List Alert ({plural(redListMembers.length, 'member', 'members')})
              </p>
              <p className="text-secondary mt-0.5">
                {redListMembers.map((r) => `${normalizeName(r.memberName)} (${r.consecutiveMissedSundays} missed)`).join(' • ')} — Please check in.
              </p>
            </div>
          </div>
          {onNavigate && (
            <button
              onClick={() => onNavigate('attendance')}
              className="px-3 py-1.5 rounded-lg bg-danger text-primary text-xs font-bold shrink-0 cursor-pointer transition-colors"
            >
              Open Red List
            </button>
          )}
        </div>
      )}

      {/* New Member Assignment Alert Banner */}
      {recentAssignmentNotifs.length > 0 && (
        <div className="p-4 bg-brand/10 rounded-xl border border-brand/30 text-brand text-xs flex items-start justify-between gap-3 shadow-sm">
          <div className="flex items-start gap-3">
            <Bell className="w-5 h-5 text-brand shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-bold text-primary text-sm">
                New Member Assigned to Your Shepherd Group!
              </p>
              <p className="text-secondary">
                {recentAssignmentNotifs[0].message}
              </p>
            </div>
          </div>
          <button
            onClick={() => markNotificationRead(recentAssignmentNotifs[0].id)}
            className="px-3 py-1.5 rounded-lg bg-surface hover:bg-brand hover:text-primary text-brand text-xs font-bold shrink-0 cursor-pointer transition-colors"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Core operational KPI cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* 1. Cell Flock */}
        <div className="p-5 bg-surface rounded-xl border border-border shadow-sm space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-secondary uppercase tracking-wider">Shepherd Group Size</span>
            <div className="w-9 h-9 rounded-lg bg-brand/10 flex items-center justify-center text-brand">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-extrabold tabular-nums text-primary">{flockCount}</div>
          <div className="text-xs font-bold text-secondary uppercase tracking-wider">members</div>
          <p className="text-xs text-secondary">
            Assigned to <span className="font-semibold text-primary">{currentUser.assignedCell}</span>
          </p>
        </div>

        {/* 2. Sunday Service Attendance */}
        <div className="p-5 bg-surface rounded-xl border border-border shadow-sm space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-secondary uppercase tracking-wider">Sunday Church Attendance</span>
            <div className="w-9 h-9 rounded-lg bg-brand/10 flex items-center justify-center text-brand">
              <CalendarCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-bold tabular-nums text-primary">
            {sundayPresent} / {flockCount}
          </div>
          <p className="text-xs text-secondary">
            <span className={`font-bold ${sundayRate >= 75 ? 'text-success' : 'text-warning'}`}>{sundayRate}% attendance rate</span> • joint communion
          </p>
        </div>

        {/* 3. Cell Meetings Attendance */}
        <div className="p-5 bg-surface rounded-xl border border-border shadow-sm space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-secondary uppercase tracking-wider">Cell Meetings Attendance</span>
            <div className="w-9 h-9 rounded-lg bg-brand/10 flex items-center justify-center text-brand">
              <BookOpen className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-bold tabular-nums text-primary">{totalCellAttendees}</div>
          <div className="text-xs font-bold text-secondary uppercase tracking-wider">attendees</div>
          <p className="text-xs text-secondary">
            {totalCellMeetings} meetings held • Avg {avgCellAttendance} per meeting
          </p>
        </div>

        {/* 4. Cell Meeting Offerings ONLY */}
        <div className="p-5 bg-surface rounded-xl border border-border shadow-sm space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-secondary uppercase tracking-wider">Cell Meeting Offerings</span>
            <div className="w-9 h-9 rounded-lg bg-brand/10 flex items-center justify-center text-brand">
              <CircleDollarSign className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-bold tabular-nums text-primary">
            {formatCurrency(totalCellOfferings)}
          </div>
          <div className="text-xs font-bold text-secondary uppercase tracking-wider">offerings</div>
          <p className="text-[11px] text-secondary">Cell fellowship offerings</p>
        </div>

        <div className="p-5 bg-surface rounded-xl border border-border shadow-sm space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-secondary uppercase tracking-wider">Active First-Timers</span>
            <div className="w-9 h-9 rounded-lg bg-brand/10 flex items-center justify-center text-brand">
              <Phone className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-bold tabular-nums text-primary">{activeVisitors}</div>
          <div className="text-xs font-bold text-secondary uppercase tracking-wider">guests</div>
          <p className="text-xs text-secondary">
            {openTasks.length} open care tasks
          </p>
        </div>

        {currentUser.isPpitShepherd && (
          <div className="p-5 bg-surface rounded-xl border border-border shadow-sm space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-secondary uppercase tracking-wider">Latest PPIT Attendance</span>
              <div className="w-9 h-9 rounded-lg bg-brand/10 flex items-center justify-center text-brand">
                <CalendarCheck className="w-4 h-4" />
              </div>
            </div>
            <div className={`text-3xl font-bold tabular-nums text-primary`}>
              {ppitSummary ? `${ppitSummary.presentCount} / ${ppitSummary.totalCount}` : 'Not Recorded'}
            </div>
            <div className="text-xs font-bold text-secondary uppercase tracking-wider">ppit</div>
            <p className="text-xs text-secondary">
              {ppitSummary ? `${ppitSummary.sessionDate} • ${ppitSummary.absentCount} absent` : 'PPIT updates in real time'}
            </p>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 p-6 bg-surface rounded-xl border border-border shadow-sm space-y-4">
          <div>
            <h3 className="text-xs font-bold text-primary uppercase tracking-wider">Service Attendance Overview</h3>
            <p className="text-xs text-secondary mt-0.5">Latest recorded session for each service</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              { label: 'Sunday', data: latestSunday, colorClass: 'text-brand' },
              { label: 'Midweek', data: latestMidweek, colorClass: 'text-brand' },
              { label: 'Friday Prayer', data: latestVigil, colorClass: 'text-primary' }
            ].map((service) => (
              <div key={service.label} className="p-4 bg-surface-raised rounded-lg border border-border">
                <p className={`text-[10px] font-bold uppercase ${service.colorClass}`}>{service.label}</p>
                <p className={`text-xl font-bold tabular-nums text-primary mt-1`}>
                  {service.data.present} Present
                </p>
                <p className="text-[11px] text-secondary mt-1 tabular-nums">{service.data.absent} Absent</p>
                <p className="text-[10px] text-muted mt-2">{service.data.latestDate || 'No record'}</p>
              </div>
            ))}
          </div>
          <div className="pt-2">
            <p className="text-[10px] font-bold text-secondary uppercase tracking-wider mb-2">Flock Spiritual Growth</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {stageCounts.map(({ stage, count }) => (
                <div key={stage} className="px-3 py-2 bg-surface-raised rounded-lg">
                  <p className="text-[9px] text-secondary truncate">{stage}</p>
                  <p className={`text-sm font-bold tabular-nums text-primary mt-0.5`}>{count}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 p-6 bg-surface rounded-xl border border-border shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-xs font-bold text-primary uppercase tracking-wider">Recent Shepherd Activity</h3>
              <p className="text-[11px] text-secondary">Recent shepherd activity</p>
            </div>
          </div>
          <div className="divide-y divide-border">
            {recentActivity.length === 0 ? (
              <div className="py-8 text-center text-secondary text-sm">
                No recent activity recorded.
              </div>
            ) : (
              recentActivity.map((item, index) => (
                <div key={index} className="p-4 flex gap-3">
                  <div className="mt-1.5 w-2.5 h-2.5 shrink-0 rounded-full" style={{ backgroundColor: item.tone === 'brand' ? 'rgb(var(--color-brand))' : item.tone === 'success' ? 'rgb(var(--color-success))' : 'rgb(var(--color-info))' }} />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-primary line-clamp-2">{item.title}</p>
                    <p className="text-[10px] text-secondary mt-1" title={item.fullTime}>
                      {item.detail}
                    </p>
                    <p className="text-[10px] text-muted mt-1">{item.time}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Main Grid: Cell Meetings & Sunday Attendance Roll */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column (8 cols): Cell Meetings & Sunday Roster */}
        <div className="lg:col-span-8 space-y-6">
          {/* Cell Fellowship Meetings Log */}
          <div className="p-6 bg-surface rounded-xl border border-border shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xs font-bold text-primary uppercase tracking-wider flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-brand" />
                  <span>My Cell Fellowship Meetings</span>
                </h3>
                <p className="text-xs text-secondary mt-0.5">
                  Recent fellowship meetings
                </p>
              </div>
              <span className="text-xs text-secondary">
                {visibleCellMeetings.length} Records
              </span>
            </div>

            {visibleCellMeetings.length === 0 ? (
              <div className="py-8 text-center text-secondary text-xs border border-border rounded-lg bg-surface-raised">
                No cell meetings recorded yet. Record your first cell fellowship meeting to get started.
              </div>
            ) : (
              <div className="space-y-2.5">
                {[...visibleCellMeetings].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5).map((mtg) => (
                  <div
                    key={mtg.id}
                    className="p-4 bg-surface-raised rounded-lg border border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <p className="font-bold text-primary">{mtg.topic}</p>
                      <p className="text-[#a6c4eb] text-[11px] mt-0.5 line-clamp-1 text-secondary">{mtg.notes}</p>
                      <p className="text-[10px] text-secondary mt-1 tabular-nums">Date: {mtg.date}</p>
                    </div>

                    <div className="flex items-center gap-4 shrink-0">
                      <div className="text-left sm:text-right">
                        <span className="text-[10px] uppercase text-secondary block font-semibold">Attendees</span>
                        <span className={`font-bold tabular-nums text-primary`}>{mtg.attendeesCount} Souls</span>
                      </div>
                      <div className="text-left sm:text-right">
                        <span className="text-[10px] uppercase text-secondary block font-semibold">Cell Offering</span>
                        <span className={`font-bold tabular-nums text-primary`}>{formatCurrency(mtg.offeringAmount || 0)}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Sunday Service Attendance Roll for this Cell */}
          <div className="p-6 bg-surface rounded-xl border border-border shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xs font-bold text-primary uppercase tracking-wider flex items-center gap-2">
                  <CalendarCheck className="w-4 h-4 text-brand" />
                  <span>Sunday Service Attendance Checklist</span>
                </h3>
                <p className="text-xs text-secondary mt-0.5">
                  Sunday roll &amp; absences
                </p>
              </div>
              <span className="text-xs font-bold text-brand bg-brand/10 rounded px-3 py-1">
                {sundayPresent} Present • {sundayAbsent} Absent
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="text-[10px] uppercase tracking-wider font-semibold text-secondary bg-surface-raised">
                    <th className="py-2.5 px-3">Member Name</th>
                    <th className="py-2.5 px-3">Telephone</th>
                    <th className="py-2.5 px-3">Spiritual Stage</th>
                    <th className="py-2.5 px-3 text-right">Sunday Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {visibleMembers.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-secondary text-xs border border-border rounded-lg bg-surface-raised">
                        No members assigned to your flock yet. Members will appear here once assigned.
                      </td>
                    </tr>
                  ) : (
                    visibleMembers.map((m) => {
                      const record = visibleAttendance.find((a) => a.memberId === m.id);
                      const isPresent = record?.status === 'Present';
                      return (
                        <tr key={m.id} className="hover:bg-surface-raised transition-colors">
                          <td className="py-2.5 px-3 font-bold text-primary">
                            {normalizeName(`${m.firstName} ${m.lastName}`)}
                          </td>
                          <td className="py-2.5 px-3 text-secondary tabular-nums">
                            {formatGhanaianPhone(m.phone)}
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="px-2 py-0.5 text-[10px] bg-brand/10 text-brand font-bold">
                              {m.spiritualStage}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <span
                              className={`px-2 py-0.5  text-[10px] font-bold ${
                                isPresent
                                  ? 'bg-success/10 text-success'
                                  : 'bg-secondary/10 text-secondary'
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

        {/* Right Column (4 cols): Care Alerts & Collated Notice */}
        <div className="lg:col-span-4 space-y-5">
          {onNavigate && (
            <div className="p-5 bg-surface rounded-xl border border-border shadow-sm space-y-3">
              <h3 className="text-xs font-bold text-primary uppercase tracking-wider">Quick Actions</h3>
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
                      className="p-3 rounded-lg border border-border bg-surface hover:bg-brand hover:text-primary text-xs font-bold flex items-center gap-2 text-secondary cursor-pointer transition-colors"
                    >
                      <Icon className="w-4 h-4 text-brand" />
                      {action.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Pastor Collation Notice */}
          <div className="p-5 bg-surface rounded-xl border border-border space-y-2">
            <div className="flex items-center gap-2 text-brand text-xs font-bold uppercase tracking-wider">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Collation Status: Active</span>
            </div>
            <p className="text-xs text-secondary leading-relaxed">
              Everything you record here — your cell attendance, cell fellowship offerings, and member follow-ups — is automatically compiled on <span className="font-semibold text-primary">the Pastor's Admin Console</span>.
            </p>
          </div>

          {/* Shepherd Group Birthdays */}
          <BirthdayWidget
            members={visibleMembers}
            title="Shepherd Group Birthdays"
            subtitle={`Celebrations for members in ${currentUser.assignedCell || 'your flock'}`}
          />

          {/* Pending Follow-up Tasks */}
          <div className="p-5 bg-surface rounded-xl border border-border shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-primary uppercase tracking-wider flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-brand" />
                <span>Pending Care Tasks ({openTasks.length})</span>
              </h3>
            </div>

            {openTasks.length === 0 ? (
              <p className="text-secondary text-xs py-3 text-center border border-border rounded-lg bg-surface-raised">
                All member care tasks are up to date!
              </p>
            ) : (
              <div className="space-y-2">
                {openTasks.map((t) => (
                  <div
                    key={t.id}
                    className="p-3.5 bg-surface-raised rounded-lg border border-border space-y-1 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-primary">{normalizeName(t.memberName)}</span>
                      <span className={`text-[10px] font-bold tabular-nums ${t.status === 'Completed' ? 'text-success' : 'text-brand'}`}>
                        {t.dueDate}
                      </span>
                    </div>
                    <p className="text-secondary text-[11px]">{t.notes}</p>
                    <p className="text-[10px] font-bold text-brand">Action: {t.nextAction}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Direct Member Reach */}
          <div className="p-5 bg-surface rounded-xl border border-border shadow-sm space-y-3">
            <h3 className="text-xs font-bold text-primary uppercase tracking-wider">
              Quick Member Contact
            </h3>
            <div className="space-y-2 max-h-56 overflow-y-auto">
              {visibleMembers.length === 0 ? (
                <div className="py-4 text-center text-secondary text-xs border border-border rounded-lg bg-surface-raised">
                  No members to contact yet.
                </div>
              ) : (
                visibleMembers.map((m) => (
                <div
                  key={m.id}
                  className="p-3 bg-surface-raised rounded-lg border border-border flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-primary truncate">
                      {normalizeName(`${m.firstName} ${m.lastName}`)}
                    </p>
                    <p className="text-[10px] text-secondary tabular-nums truncate">{formatGhanaianPhone(m.phone)}</p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <a
                      href={`tel:${m.phone}`}
                      className="p-2 rounded-lg bg-brand/10 hover:bg-brand text-brand hover:text-primary transition-colors"
                      title="Voice Call"
                    >
                      <Phone className="w-3.5 h-3.5" />
                    </a>
                    <a
                      href={`sms:${m.phone}`}
                      className="p-2 rounded-lg bg-brand/10 hover:bg-brand text-brand hover:text-primary transition-colors"
                      title="SMS Message"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ShepherdDashboard;
