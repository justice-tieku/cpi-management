import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Users,
  CalendarCheck,
  UserPlus,
  BookOpen,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ShieldAlert,
  ChevronRight,
  Eye,
  Phone,
  FileText,
  Download,
  FileSpreadsheet,
  AlertCircle,
  UserX,
  Activity,
  Wrench,
  Calendar,
  Cake,
  Shield,
} from 'lucide-react';
import { useCMS } from '../../context/CMSContext';
import { AttendanceGrowthCharts } from './AttendanceGrowthCharts';
import { BirthdayWidget } from '../common/BirthdayWidget';
import { SkeletonLoader } from '../ui/SkeletonLoader';
import { ErrorState } from '../ui/ErrorState';
import { supabase, isSupabaseConfigured } from '../../../backend/client';
import { getGenderSummary } from '../../utils/gender';
import { exportReportExcel, exportReportPdf, ReportExport } from '../../utils/reportExport';
import { formatGhanaianPhone } from '../../utils/phone';

interface ExecutiveDashboardProps {
  onNavigate?: (screen: string) => void;
}

const BRANCH = 'Greater Accra Branch - Dodowa';

type KpiChange = {
  label: string;
  direction: 'up' | 'down' | 'neutral';
  pct?: number;
};

interface KpiCard {
  title: string;
  value: string;
  unit: string;
  change: KpiChange;
  subtext: string;
  icon: React.ElementType;
  href?: string;
}

const formatCurrency = (amount: number) => `GH₵ ${amount.toLocaleString()}`;

const plural = (count: number, singular: string, plural: string) =>
  `${count} ${count === 1 ? singular : plural}`;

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

const humanizeAction = (action: string): string => {
  const a = action.toLowerCase();
  if (a.includes('register_member')) return 'Registered a new member';
  if (a.includes('reassign_member') || a.includes('assign')) return 'Reassigned a member to a shepherd';
  if (a.includes('delete_member')) return 'Removed a member';
  if (a.includes('record_attendance') || a.includes('save_attendance')) return 'Recorded service attendance';
  if (a.includes('cell_meeting')) return 'Submitted a cell meeting report';
  if (a.includes('grant_ppit')) return 'Granted PPIT management permission';
  if (a.includes('revoke_ppit')) return 'Revoked PPIT management permission';
  if (a.includes('follow_up') || a.includes('task')) return 'Updated a care follow-up task';
  if (a.includes('finance') || a.includes('offering')) return 'Recorded a financial transaction';
  if (a.includes('event')) return 'Created or updated a church event';
  return action.replace(/_/g, ' ');
};

export const ExecutiveDashboard: React.FC<ExecutiveDashboardProps> = ({ onNavigate }) => {
  const {
    currentUser,
    members,
    shepherds,
    attendanceRecords,
    cellMeetings,
    followUpTasks,
    visitors,
    shepherdReports,
    redListMembers,
    criticalAbsenteeMembers,
    auditLogs,
    financeRecords,
    churchEvents,
    isLoading,
    cloudError,
    reload,
  } = useCMS();

  const [exportError, setExportError] = useState('');
  const [selectedShepherdId, setSelectedShepherdId] = useState<string | null>(null);
  const [dateRange, setDateRange] = useState<{ start: string; end: string }>({
    start: new Date(new Date().setDate(new Date().getDate() - 29)).toISOString().split('T')[0],
    end: new Date().toISOString().split('T')[0],
  });

  const isPastor = currentUser.role === 'pastor';
  const canSeeFinance = currentUser.role === 'pastor' || currentUser.role === 'finance_officer';

  const [ppitSummaries, setPpitSummaries] = useState<{
    sessionDate: string;
    presentCount: number;
    absentCount: number;
    totalCount: number;
  }[]>([]);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    const loadPpitSummary = async () => {
      const { data } = await (supabase.from('ppit_summary') as any)
        .select('*')
        .order('session_date', { ascending: false });
      if (Array.isArray(data)) {
        setPpitSummaries(
          data.map((row: any) => ({
            sessionDate: row.session_date,
            presentCount: row.present_count,
            absentCount: row.absent_count,
            totalCount: row.total_count,
          }))
        );
      }
    };
    void loadPpitSummary();
  }, []);

  /* ── Derived metrics (single source of truth) ── */
  const totalMembers = members.length;
  const assignedMembers = members.filter((m) => !!m.currentShepherdId).length;
  const flockCapacity = shepherds.reduce((sum, s) => sum + s.maxCapacity, 0);
  const flockPct = flockCapacity > 0 ? Math.round((assignedMembers / flockCapacity) * 100) : 0;

  const sundayRecords = attendanceRecords.filter(
    (r) => r.serviceName.toLowerCase().includes('sunday') || r.serviceName.toLowerCase().includes('communion')
  );
  const latestSundayDate = sundayRecords.length
    ? sundayRecords.reduce((max, r) => (r.serviceDate > max ? r.serviceDate : max), sundayRecords[0].serviceDate)
    : '';
  const latestSunday = sundayRecords.filter((r) => r.serviceDate === latestSundayDate);
  const sundayPresent = latestSunday.filter((r) => r.status === 'Present').length;
  const sundayAbsent = latestSunday.filter((r) => r.status === 'Absent').length;
  const sundayTotal = latestSunday.length;
  const sundayRate = sundayTotal > 0 ? Math.round((sundayPresent / sundayTotal) * 100) : 0;

  const activeVisitors = visitors.filter(
    (v) => v.journeyStage !== 'Closed' && v.journeyStage !== 'Joined/Registered'
  ).length;

  const weeklyMeetings = cellMeetings.filter(
    (cm) => cm.date >= dateRange.start && cm.date <= dateRange.end
  );
  const totalMeetings = weeklyMeetings.length;
  const totalOffering = weeklyMeetings.reduce((sum, m) => sum + (m.offeringAmount || 0), 0);

  const openTasks = followUpTasks.filter((t) => t.status === 'Open');
  const pendingReports = shepherdReports.filter(
    (r) => r.status === 'Draft' || r.status === 'Submitted'
  );

  const ppitSummary = ppitSummaries[0] || null;

  const kpiData: KpiCard[] = useMemo(
    () => [
      {
        title: 'Total Members in Care',
        value: String(totalMembers),
        unit: 'members',
        change: {
          label: `${assignedMembers} assigned to shepherds`,
          direction: 'neutral',
        },
        subtext: `As of ${new Date().toLocaleDateString()} • Canonical church roll`,
        icon: Users,
        href: 'members',
      },
      {
        title: 'Sunday Attendance',
        value: String(sundayPresent),
        unit: 'present',
        change: {
          label: `${sundayRate}% of ${plural(sundayTotal, 'service', 'services')}`,
          direction: sundayRate >= 75 ? 'up' : 'neutral',
        },
        subtext: latestSundayDate ? `Latest: ${latestSundayDate}` : 'No Sunday recorded yet',
        icon: CalendarCheck,
        href: 'attendance',
      },
      {
        title: 'Active First-Timers',
        value: String(activeVisitors),
        unit: 'guests',
        change: {
          label: 'Awaiting shepherd follow-up',
          direction: 'neutral',
        },
        subtext: 'In follow-up queue',
        icon: UserPlus,
        href: 'first-timers',
      },
      {
        title: 'Weekly Cell Meetings',
        value: String(totalMeetings),
        unit: 'meetings held',
        change: {
          label: formatCurrency(totalOffering),
          direction: 'neutral',
        },
        subtext: `Period: ${dateRange.start} to ${dateRange.end}`,
        icon: BookOpen,
        href: 'cell-meetings',
      },
    ],
    [totalMembers, assignedMembers, sundayPresent, sundayRate, sundayTotal, latestSundayDate, activeVisitors, totalMeetings, totalOffering, dateRange]
  );

  /* ── Recent activity (human-readable, no internal codes) ── */
  const recentActivity = useMemo(() => {
    const items: Array<{
      title: string;
      detail: string;
      time: string;
      fullTime: string;
      icon: React.ElementType;
      tone: 'brand' | 'success' | 'info';
    }> = [];

    auditLogs.slice(0, 4).forEach((log) => {
      const actor = normalizeName(log.actorName);
      items.push({
        title: humanizeAction(log.details || log.action),
        detail: `${log.entityType} • ${actor}`,
        time: relativeTime(log.timestamp).label,
        fullTime: relativeTime(log.timestamp).full,
        icon:
          log.action.toLowerCase().includes('member') ? Users : log.action.toLowerCase().includes('attendance')
            ? CalendarCheck
            : ShieldAlert,
        tone: 'brand',
      });
    });

    visitors.slice(0, 3).forEach((visitor) => {
      items.push({
        title: `${normalizeName(visitor.name)} registered as a first-timer`,
        detail: visitor.assignedShepherdName
          ? `Assigned to ${normalizeName(visitor.assignedShepherdName)}`
          : 'Awaiting shepherd assignment',
        time: relativeTime(visitor.visitDate).label,
        fullTime: relativeTime(visitor.visitDate).full,
        icon: UserPlus,
        tone: 'success',
      });
    });

    cellMeetings.slice(0, 3).forEach((meeting) => {
      items.push({
        title: `${meeting.cellName} submitted a fellowship report`,
        detail: `${meeting.attendeesCount} attendees • ${formatCurrency(meeting.offeringAmount || 0)}`,
        time: relativeTime(meeting.date).label,
        fullTime: relativeTime(meeting.date).full,
        icon: BookOpen,
        tone: 'info',
      });
    });

    return items
      .sort((a, b) => {
        const da = new Date(a.fullTime).getTime();
        const db = new Date(b.fullTime).getTime();
        return db - da;
      })
      .slice(0, 6);
  }, [auditLogs, visitors, cellMeetings]);

  const hasRealTimeSubscription = isSupabaseConfigured;

  const handleExport = async (format: 'excel' | 'pdf') => {
    setExportError('');
    const report: ReportExport = {
      title: 'Pastor Executive Dashboard',
      filename: `CPI_Executive_Dashboard_${new Date().toISOString().slice(0, 10)}`,
      columns: ['Metric', 'Value', 'Detail'],
      rows: kpiData.map((item) => [item.title, `${item.value} ${item.unit}`, item.subtext]),
      summary: [
        ['Prepared for', currentUser.name],
        ['Branch', BRANCH],
        ['Total members', String(totalMembers)],
        ['Assigned to shepherds', String(assignedMembers)],
        ['Sunday attendance', `${sundayPresent} / ${sundayTotal}`],
        ['Cell meetings', String(totalMeetings)],
        ['Cell offering', formatCurrency(totalOffering)],
      ],
    };
    try {
      if (format === 'excel') await exportReportExcel(report);
      else await exportReportPdf(report);
    } catch (error) {
      setExportError(error instanceof Error ? error.message : 'Unable to create the report.');
    }
  };

  const selectedShepherd = shepherds.find((s) => s.id === selectedShepherdId);
  const selectedShepherdMembers = members.filter(
    (m) => m.currentShepherdId === selectedShepherdId || m.cellGroup === selectedShepherd?.cell
  );
  const selectedShepherdMeetings = cellMeetings.filter(
    (cm) => cm.shepherdId === selectedShepherdId || cm.cellName === selectedShepherd?.cell
  );
  const selectedShepherdTasks = followUpTasks.filter((t) => t.shepherdId === selectedShepherdId);
  const selectedShepherdReports = shepherdReports.filter((r) => r.shepherdId === selectedShepherdId);

  const sortedShepherds = useMemo(
    () =>
      [...shepherds].sort((a, b) => {
        const aAssigned = members.filter((m) => m.currentShepherdId === a.id || m.cellGroup === a.cell).length;
        const bAssigned = members.filter((m) => m.currentShepherdId === b.id || m.cellGroup === b.cell).length;
        return bAssigned - aAssigned;
      }),
    [members, shepherds]
  );

  if (cloudError) return <ErrorState title="Unable to load dashboard" onRetry={reload} />;
  if (isLoading) return <SkeletonLoader rows={4} />;

  return (
    <div className="p-6 md:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-5 bg-surface rounded-xl border border-border shadow-sm">
        <div>
          <span className="text-xs font-bold text-brand uppercase tracking-wider block">
            Pastor Console • {BRANCH}
          </span>
          <h2 className="text-lg font-bold text-primary tracking-tight mt-0.5">
            Dashboard
          </h2>
          <p className="text-xs text-secondary">
            {currentUser.name} • {currentUser.role === 'pastor' ? 'Pastor' : currentUser.assignedCell || 'Shepherd'}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap sm:nowrap">
          <label className="flex items-center gap-2 px-3 py-2 bg-surface-raised rounded-lg border border-border text-xs font-semibold text-primary">
            <Calendar className="w-3.5 h-3.5 text-brand" />
            <span className="sr-only">Report period</span>
            <input
              type="date"
              aria-label="Report start date"
              value={dateRange.start}
              max={dateRange.end}
              onChange={(event) => setDateRange((range) => ({ ...range, start: event.target.value }))}
              className="w-[8.5rem] border-0 bg-transparent p-0 text-xs font-semibold text-primary"
            />
            <span aria-hidden="true">to</span>
            <input
              type="date"
              aria-label="Report end date"
              value={dateRange.end}
              min={dateRange.start}
              onChange={(event) => setDateRange((range) => ({ ...range, end: event.target.value }))}
              className="w-[8.5rem] border-0 bg-transparent p-0 text-xs font-semibold text-primary"
            />
          </label>
          <button
            type="button"
            onClick={() => void handleExport('excel')}
            className="flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-xs font-semibold text-primary cursor-pointer transition-colors hover:bg-brand hover:text-primary"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Export Excel</span>
          </button>
          <button
            type="button"
            onClick={() => void handleExport('pdf')}
            className="flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-xs font-semibold text-primary cursor-pointer transition-colors hover:bg-brand hover:text-primary"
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

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpiData.map((kpi, idx) => {
          const Icon = kpi.icon;
          const changeColor =
            kpi.change.direction === 'up' ? 'text-success' : kpi.change.direction === 'down' ? 'text-danger' : 'text-secondary';
          return (
            <button
              key={kpi.title}
              type="button"
              onClick={() => kpi.href && onNavigate?.(kpi.href)}
              className="w-full p-5 bg-surface rounded-xl border border-border shadow-sm text-left hover:border-brand/50 hover:shadow-md focus-visible:outline-brand"
              aria-label={`Open ${kpi.title}`}
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-semibold text-secondary uppercase tracking-wider">
                  {kpi.title}
                </span>
                <div className="w-9 h-9 rounded-lg bg-brand/10 flex items-center justify-center text-brand">
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <div className="text-3xl font-extrabold text-primary tabular-nums">
                {kpi.value}
                <span className="text-lg font-semibold text-secondary">{` ${kpi.unit}`}</span>
              </div>
              <p className={`text-xs font-medium ${changeColor} mt-2`}>
                {kpi.change.label}
              </p>
              <p className="text-[11px] text-muted mt-2 pt-2 border-t border-border">
                {kpi.subtext}
              </p>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Left column: charts & activity */}
        <div className="xl:col-span-8 space-y-6">
          <AttendanceGrowthCharts ppitSummaries={ppitSummaries} />
          <BirthdayWidget
            members={members}
            title="Church Birthday Roster"
            subtitle="Upcoming celebrations across all shepherd groups"
          />
        </div>

        {/* Right column: needs attention + recent activity */}
        <div className="xl:col-span-4 space-y-6">
          {/* Needs Attention */}
          <div className="bg-surface rounded-xl border border-border shadow-sm overflow-hidden">
            <div className="p-4 border-b border-border">
              <h3 className="text-xs font-bold text-primary uppercase tracking-wider flex items-center gap-2">
                <AlertTriangle className="w-3.5 h-3.5 text-warning" />
                Needs Attention
              </h3>
            </div>
            <div className="divide-y divide-border">
              <div className="p-4">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="w-4 h-4 text-danger shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-bold text-primary uppercase tracking-wider">
                      Sunday Red List ({redListMembers.length})
                    </p>
                    <p className="text-xs text-secondary mt-1 leading-relaxed">
                      {redListMembers.length > 0
                        ? redListMembers.map((r) => `${normalizeName(r.memberName)} (${r.consecutiveMissedSundays} missed)`).join(', ')
                        : 'All members attended the latest Sunday.'}
                    </p>
                  </div>
                </div>
              </div>
              <div className="p-4">
                <div className="flex items-start gap-3">
                  <UserX className="w-4 h-4 text-danger shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-bold text-primary uppercase tracking-wider">
                      Critical Absentees ({criticalAbsenteeMembers.length})
                    </p>
                    <p className="text-xs text-secondary mt-1 leading-relaxed">
                      {criticalAbsenteeMembers.length > 0
                        ? criticalAbsenteeMembers
                            .map((r) => `${normalizeName(r.memberName)} (${r.consecutiveMissedSundays}+ missed)`)
                            .join(', ')
                        : 'No members on the critical 3+ absence roster.'}
                    </p>
                  </div>
                </div>
              </div>
              <div className="p-4">
                <div className="flex items-start gap-3">
                  <UserPlus className="w-4 h-4 text-brand shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-bold text-primary uppercase tracking-wider">
                      First-Timers Awaiting Follow-Up ({activeVisitors})
                    </p>
                    <p className="text-xs text-secondary mt-1 leading-relaxed">
                      {activeVisitors > 0 ? `${activeVisitors} new guests registered for follow-up.` : 'No first-timers awaiting follow-up.'}
                    </p>
                  </div>
                </div>
              </div>
              <div className="p-4">
                <div className="flex items-start gap-3">
                  <FileText className="w-4 h-4 text-brand shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-bold text-primary uppercase tracking-wider">
                      Pending Weekly Reports ({pendingReports.length})
                    </p>
                    <p className="text-xs text-secondary mt-1 leading-relaxed">
                      {pendingReports.length > 0 ? `${pendingReports.length} report(s) awaiting review.` : 'All weekly reports are up to date.'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Recent Activity */}
          <div className="bg-surface rounded-xl border border-border shadow-sm overflow-hidden">
            <div className="p-4 border-b border-border flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h3 className="text-xs font-bold text-primary uppercase tracking-wider">
                  Recent Activity
                </h3>
                {hasRealTimeSubscription && (
                  <span className="flex items-center gap-1.5 text-[10px] font-bold text-success">
                    <span className="w-2 h-2 rounded-full bg-success animate-pulse" />
                    Live
                  </span>
                )}
              </div>
            </div>
            <div className="divide-y divide-border">
              {recentActivity.length === 0 ? (
                <div className="p-8 text-center text-secondary text-sm">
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
                      <p className="text-[10px] text-muted mt-1" title={item.fullTime}>
                        {item.time}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Weekly Shepherd Activity */}
      <div className="bg-surface rounded-xl border border-border shadow-sm overflow-hidden">
        <div className="p-5 border-b border-border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-primary uppercase tracking-wider">
              Weekly Shepherd Activity
            </h3>
            <p className="text-xs text-secondary">
              Compiled weekly reports submitted by shepherds
            </p>
          </div>
          <span className="text-xs font-bold text-brand bg-brand/10 rounded px-2.5 py-1">
            Pastoral View: {shepherds.length} Shepherd{shepherds.length === 1 ? '' : 's'}
          </span>
        </div>

        <div className="overflow-x-auto">
          {sortedShepherds.length === 0 ? (
            <div className="p-8 text-center text-secondary text-sm">
              No shepherds assigned yet. Create shepherd accounts to begin tracking flocks.
            </div>
          ) : (
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="text-[10px] uppercase tracking-wider font-semibold text-secondary bg-surface-raised">
                  <th className="py-3 px-4">Shepherd</th>
                  <th className="py-3 px-4">Group</th>
                  <th className="py-3 px-4">Flock</th>
                  <th className="py-3 px-4">Meetings Held</th>
                  <th className="py-3 px-4">Cell Offering</th>
                  <th className="py-3 px-4">Follow-Ups</th>
                  <th className="py-3 px-4">Report</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {sortedShepherds.map((sh) => {
                  const assigned = members.filter(
                    (m) => m.currentShepherdId === sh.id || m.cellGroup === sh.cell
                  );
                  const meetings = cellMeetings.filter(
                    (cm) => cm.shepherdId === sh.id || cm.cellName === sh.cell
                  );
                  const tasks = followUpTasks.filter((t) => t.shepherdId === sh.id);
                  const report = shepherdReports.find((r) => r.shepherdId === sh.id);
                  const latestMeeting = meetings[0];
                  const totalOffering = meetings.reduce((sum, m) => sum + (m.offeringAmount || 0), 0);
                  const completed = tasks.filter((t) => t.status === 'Completed').length;
                  const capPct = sh.maxCapacity > 0 ? Math.round((assigned.length / sh.maxCapacity) * 100) : 0;

                  const statusLabel = report?.status || 'Pending';
                  const statusVariant =
                    statusLabel === 'Approved' ? 'bg-success/10 text-success' : statusLabel === 'Submitted' ? 'bg-brand/10 text-brand' : 'bg-secondary/10 text-secondary';

                  return (
                    <tr key={sh.id} className="hover:bg-surface-raised transition-colors group">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-full bg-surface-raised flex items-center justify-center text-brand font-bold text-xs">
                            {sh.name
                              .split(' ')
                              .map((n) => n[0])
                              .join('')
                              .slice(0, 2)
                              .toUpperCase()}
                          </div>
                          <div>
                            <p className="font-semibold text-primary">{normalizeName(sh.name)}</p>
                            <p className="text-[10px] text-muted">{sh.cell}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-secondary">
                        {sh.cell}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-primary tabular-nums">{assigned.length}</span>
                          <span className="text-[10px] text-muted">/{sh.maxCapacity}</span>
                        </div>
                        <div className="w-full h-1.5 bg-surface-raised rounded-full mt-1">
                          <div
                            className="h-full rounded-full bg-brand"
                            style={{ width: `${Math.min(100, capPct)}%` }}
                          />
                        </div>
                        <p className="text-[10px] text-muted">{capPct}% capacity</p>
                      </td>
                      <td className="py-3 px-4 text-secondary tabular-nums">
                        {latestMeeting ? latestMeeting.topic : 'No meeting this week'}
                      </td>
                      <td className="py-3 px-4 text-primary font-semibold tabular-nums">
                        {formatCurrency(totalOffering)}
                      </td>
                      <td className="py-3 px-4 text-secondary tabular-nums">
                        {completed} of {tasks.length}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2.5 py-0.5 rounded text-[10px] font-bold ${statusVariant}`}
                        >
                          {statusLabel}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedShepherdId(sh.id)}
                          className="px-3 py-1.5 rounded-lg border border-brand text-brand text-xs font-semibold hover:bg-brand hover:text-primary transition-colors cursor-pointer"
                          title={`View profile for ${normalizeName(sh.name)}`}
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">View profile</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Shepherd dossier modal */}
      {selectedShepherd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <div className="bg-surface w-full max-w-3xl max-h-[90vh] rounded-xl shadow-2xl flex flex-col">
            <div className="flex items-center justify-between p-5 border-b border-border">
              <div>
                <p className="text-[10px] font-bold text-brand uppercase tracking-wider">
                  Shepherd Profile &amp; Weekly Activity
                </p>
                <h3 className="text-lg font-bold text-primary mt-0.5">
                  {normalizeName(selectedShepherd.name)}
                </h3>
                <p className="text-xs text-secondary">
                  {selectedShepherd.cell} • Capacity {selectedShepherd.maxCapacity}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedShepherdId(null)}
                className="p-2 rounded-lg text-secondary hover:text-primary hover:bg-surface-raised transition-colors cursor-pointer"
              >
                <Eye className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-5 flex-1">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-primary uppercase tracking-wider flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-brand" />
                    <span>Assigned Members ({selectedShepherdMembers.length})</span>
                  </h4>
                  <span className="text-[11px] text-secondary">
                    Capacity: {selectedShepherd.maxCapacity} Max
                  </span>
                </div>
                <div className="bg-surface-raised rounded-lg divide-y divide-border">
                  {selectedShepherdMembers.length === 0 ? (
                    <div className="p-4 text-center text-xs text-secondary">
                      No members assigned to this shepherd yet.
                    </div>
                  ) : (
                    selectedShepherdMembers.map((m) => (
                      <div key={m.id} className="p-3.5 flex items-center justify-between gap-3 text-xs">
                        <div className="min-w-0">
                          <p className="font-semibold text-primary">{normalizeName(`${m.firstName} ${m.lastName}`)}</p>
                          <p className="text-[10px] text-secondary">{formatGhanaianPhone(m.phone) || 'No phone'}</p>
                        </div>
                        <div className="text-right">
                          <span className="px-2 py-0.5 text-[10px] bg-brand/10 text-brand font-bold">
                            {m.spiritualStage}
                          </span>
                          <p className="text-[10px] text-secondary mt-0.5">
                            Enrolled: {m.registeredAt}
                          </p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-bold text-primary uppercase tracking-wider flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5 text-brand" />
                  <span>Cell Meetings &amp; Offerings</span>
                </h4>
                <div className="bg-surface-raised rounded-lg divide-y divide-border">
                  {selectedShepherdMeetings.length === 0 ? (
                    <div className="p-4 text-center text-xs text-secondary">
                      No cell meetings recorded yet.
                    </div>
                  ) : (
                    selectedShepherdMeetings.map((cm) => (
                      <div key={cm.id} className="p-3.5 space-y-1 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-primary">{cm.topic}</span>
                          <span className="font-bold text-primary tabular-nums">
                            {formatCurrency(cm.offeringAmount || 0)}
                          </span>
                        </div>
                        <p className="text-[10px] text-secondary">{cm.notes || 'No notes'}</p>
                        <p className="text-[10px] text-muted">
                          Date: {cm.date} • Attendees: {cm.attendeesCount}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-bold text-primary uppercase tracking-wider flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-brand" />
                  <span>Follow-Up Tasks ({selectedShepherdTasks.length})</span>
                </h4>
                <div className="bg-surface-raised rounded-lg divide-y divide-border">
                  {selectedShepherdTasks.length === 0 ? (
                    <div className="p-4 text-center text-xs text-secondary">
                      No follow-up tasks assigned.
                    </div>
                  ) : (
                    selectedShepherdTasks.map((t) => (
                      <div key={t.id} className="p-3.5 flex items-center justify-between gap-3 text-xs">
                        <div className="min-w-0">
                          <p className="font-bold text-primary">{normalizeName(t.memberName)}</p>
                          <p className="text-[10px] text-secondary">{t.notes}</p>
                        </div>
                        <div className="text-right">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              t.status === 'Completed' ? 'bg-success/10 text-success' : 'bg-warning/10 text-warning'
                            }`}
                          >
                            {t.status}
                          </span>
                          <p className="text-[10px] text-muted mt-0.5">Due: {t.dueDate}</p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {selectedShepherdReports.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-primary uppercase tracking-wider flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-brand" />
                    <span>Weekly Reports</span>
                  </h4>
                  {selectedShepherdReports.map((rpt) => (
                    <div key={rpt.id} className="p-3.5 bg-surface-raised rounded-lg space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-primary">{rpt.period}</span>
                        <span className={`text-[10px] font-bold ${rpt.status === 'Approved' ? 'text-success' : 'text-brand'}`}>
                          {rpt.status}
                        </span>
                      </div>
                      <p className="text-[11px] text-secondary">{rpt.narrative}</p>
                      <div className="flex gap-4 text-[10px] text-muted pt-1">
                        <span>Attendance: {rpt.attendanceAvgRate}%</span>
                        <span>Follow-ups: {rpt.followUpsCompleted}</span>
                        <span>Souls in care: {rpt.assignedSoulsCount}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="p-5 flex justify-end border-t border-border">
              <button
                type="button"
                onClick={() => setSelectedShepherdId(null)}
                className="px-5 py-2.5 rounded-lg bg-brand text-primary text-xs font-bold hover:bg-brand/90 transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ExecutiveDashboard;
