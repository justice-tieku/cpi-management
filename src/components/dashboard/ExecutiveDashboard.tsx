import React, { useEffect, useState } from 'react';
import {
  Users,
  CalendarCheck,
  UserPlus,
  BookOpen,
  TrendingUp,
  AlertCircle,
  CheckCircle2,
  Clock,
  ShieldAlert,
  ChevronRight,
  Eye,
  X,
  Phone,
  FileText,
  Download,
  FileSpreadsheet,
  AlertTriangle,
  UserX,
  Activity,
  Wrench
} from 'lucide-react';
import { useCMS } from '../../context/CMSContext';
import { AttendanceGrowthCharts } from './AttendanceGrowthCharts';
import { BirthdayWidget } from '../common/BirthdayWidget';
import { supabase, isSupabaseConfigured } from '../../../backend/client';
import { getGenderSummary } from '../../utils/gender';
import { exportReportExcel, exportReportPdf, ReportExport } from '../../utils/reportExport';

interface ExecutiveDashboardProps {
  onNavigate?: (screen: any) => void;
}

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
    isCloudConnected
  } = useCMS();

  const [selectedShepherdId, setSelectedShepherdId] = useState<string | null>(null);
  const [exportError, setExportError] = useState('');
  const [ppitSummaries, setPpitSummaries] = useState<{
    sessionDate: string;
    presentCount: number;
    absentCount: number;
    totalCount: number;
  }[]>([]);
  const ppitSummary = ppitSummaries[0] || null;

  useEffect(() => {
    if (!isSupabaseConfigured) return;

    const loadPpitSummary = async () => {
      const { data } = await (supabase.from('ppit_summary') as any)
        .select('*')
        .order('session_date', { ascending: false });
      if (Array.isArray(data)) {
        setPpitSummaries(data.map((row: any) => ({
          sessionDate: row.session_date,
          presentCount: row.present_count,
          absentCount: row.absent_count,
          totalCount: row.total_count
        })));
      }
    };

    loadPpitSummary();
    const channel = supabase
      .channel('ppit-dashboard-summary')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ppit_summary' }, loadPpitSummary)
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  // Derive dynamic metrics
  const totalSouls = members.length;
  const sundayRecords = attendanceRecords.filter((record) => {
    const service = (record.serviceName || '').toLowerCase();
    return service.includes('sunday');
  });
  const latestSundayDate = sundayRecords.reduce((latest, record) => record.serviceDate > latest ? record.serviceDate : latest, '');
  const sundayAttendanceCount = sundayRecords.filter((record) => record.serviceDate === latestSundayDate && record.status === 'Present').length;
  const assignedMemberCount = members.filter((member) => !!member.currentShepherdId || !!member.cellGroup).length;
  const activeVisitorsCount = visitors.filter((visitor) =>
    visitor.journeyStage !== 'Closed' && visitor.journeyStage !== 'Joined/Registered'
  ).length;
  const weeklyCellMeetingsCount = cellMeetings.length;

  const kpiData = [
    {
      title: 'Total Members',
      value: String(totalSouls),
      unit: 'members',
      change: `${assignedMemberCount} with shepherds`,
      subtext: 'Church roll',
      icon: Users
    },
    {
      title: 'Sunday Attendance',
      value: String(sundayAttendanceCount),
      unit: 'present',
      change: latestSundayDate || 'No service yet',
      subtext: '',
      icon: CalendarCheck
    },
    {
      title: 'First-Timers',
      value: String(activeVisitorsCount),
      unit: 'guests',
      change: `${visitors.filter((visitor) => visitor.journeyStage !== 'Closed' && visitor.journeyStage !== 'Joined/Registered' && !!visitor.assignedShepherdId).length} with shepherds`,
      subtext: '',
      icon: UserPlus
    },
    {
      title: 'Cell Meetings',
      value: String(weeklyCellMeetingsCount),
      unit: weeklyCellMeetingsCount === 1 ? 'report' : 'reports',
      change: 'Weekly fellowships',
      subtext: '',
      icon: BookOpen
    },
    {
      title: 'PPIT Attendance',
      value: ppitSummary ? `${ppitSummary.presentCount}/${ppitSummary.totalCount}` : '—',
      unit: 'present',
      change: ppitSummary ? ppitSummary.sessionDate : 'No session yet',
      subtext: ppitSummary ? `${ppitSummary.absentCount} absent` : '',
      icon: CalendarCheck
    }
  ];
  const genderSummary = getGenderSummary(members);
  const genderCircumference = 2 * Math.PI * 38;
  const genderSegments = [
    { label: 'Men', value: genderSummary.male, color: '#2563EB' },
    { label: 'Women', value: genderSummary.female, color: '#2563EB' },
    { label: 'Not specified', value: genderSummary.unspecified, color: '#FFFFFF' }
  ].map((segment, index, all) => ({
    ...segment,
    dash: genderSummary.total ? genderCircumference * segment.value / genderSummary.total : 0,
    offset: genderSummary.total
      ? genderCircumference * all.slice(0, index).reduce((sum, item) => sum + item.value, 0) / genderSummary.total
      : 0,
    percent: genderSummary.total ? Math.round(segment.value / genderSummary.total * 100) : 0
  }));

  const handleExport = async (format: 'excel' | 'pdf') => {
    setExportError('');
    const report: ReportExport = {
      title: 'Pastor Executive Dashboard',
      filename: `CPI_Executive_Dashboard_${new Date().toISOString().slice(0, 10)}`,
      columns: ['Section', 'Member or metric', 'Value', 'Details'],
      rows: [
        ...kpiData.map((item) => ['Dashboard metric', item.title, `${item.value} ${item.unit}`, `${item.change} — ${item.subtext}`]),
        ['Demographics', 'Male', genderSummary.male, genderSummary.maleShare],
        ['Demographics', 'Female', genderSummary.female, genderSummary.femaleShare],
        ['Demographics', 'Not specified', genderSummary.unspecified, 'Excluded from gender share'],
        ['Demographics', 'Male-to-female ratio', genderSummary.maleToFemale, 'Based on recorded gender'],
        ...redListMembers.map((record) => ['Red List', record.memberName, record.stageLabel, record.missedSundays.join(', ')]),
        ...criticalAbsenteeMembers.map((record) => ['Critical absentee', record.memberName, record.stageLabel, record.missedSundays.join(', ')])
      ],
      summary: [
        ['Prepared for', currentUser.name],
        ['Total members', genderSummary.total],
        ['Male', genderSummary.male],
        ['Female', genderSummary.female],
        ['Not specified', genderSummary.unspecified],
        ['Male share of known gender', genderSummary.maleShare],
        ['Female share of known gender', genderSummary.femaleShare],
        ['Male-to-female ratio', genderSummary.maleToFemale]
      ]
    };
    try {
      if (format === 'excel') await exportReportExcel(report);
      else await exportReportPdf(report);
    } catch (error) {
      setExportError(error instanceof Error ? error.message : 'Unable to create the report.');
    }
  };

  // Selected shepherd dossier data for modal
  const selectedShepherd = shepherds.find((s) => s.id === selectedShepherdId);
  const selectedShepherdMembers = members.filter(
    (m) => m.currentShepherdId === selectedShepherdId || m.cellGroup === selectedShepherd?.cell
  );
  const selectedShepherdMeetings = cellMeetings.filter(
    (cm) => cm.shepherdId === selectedShepherdId || cm.cellName === selectedShepherd?.cell
  );
  const selectedShepherdTasks = followUpTasks.filter((t) => t.shepherdId === selectedShepherdId);
  const selectedShepherdReports = shepherdReports.filter(
    (r) => r.shepherdId === selectedShepherdId && !r.deletedByPastor
  );

  const recentActivity = [
    ...auditLogs.slice(0, 4).map((log) => ({
      title: log.details,
      detail: `${log.actorName} • ${log.action.replace(/_/g, ' ')}`,
      time: log.timestamp,
      tone: '#2563EB'
    })),
    ...visitors.slice(0, 3).map((visitor) => ({
      title: `${visitor.name} registered as a first-timer`,
      detail: visitor.assignedShepherdName
        ? `Assigned to ${visitor.assignedShepherdName}`
        : 'Awaiting shepherd assignment',
      time: visitor.visitDate,
      tone: '#2563EB'
    })),
    ...cellMeetings.slice(0, 3).map((meeting) => ({
      title: `${meeting.cellName} submitted a fellowship report`,
      detail: `${meeting.attendeesCount} attendees • GH₵ ${meeting.offeringAmount.toFixed(2)}`,
      time: meeting.date,
      tone: '#FFFFFF'
    }))
  ].slice(0, 6);

  return (
    <div className="p-5 md:p-8 space-y-6 max-w-[1600px] mx-auto">
      {/* Top Header Card */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 rounded-2xl border border-white/20 bg-[#111D35] p-6 shadow-xl">
        <div>
          <h2 className="text-2xl md:text-3xl font-bold text-[#FFFFFF] tracking-tight">
            Church overview
          </h2>
          <p className="text-xs text-[#FFFFFF]/78 mt-1">
            Cross Passion International
          </p>
        </div>

        <div data-tour="dashboard-export" className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => void handleExport('excel')} className="rounded-lg border border-white/20 px-3.5 py-2 bg-[#17212D] hover:bg-white/10 text-[#FFFFFF] text-xs font-semibold flex items-center gap-1.5 cursor-pointer">
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Export Excel</span>
          </button>
          <button type="button" onClick={() => void handleExport('pdf')} className="rounded-lg border border-white/20 px-3.5 py-2 bg-[#17212D] hover:bg-white/10 text-[#FFFFFF] text-xs font-semibold flex items-center gap-1.5 cursor-pointer">
            <Download className="w-3.5 h-3.5" />
            <span>Download PDF</span>
          </button>
          <span className="rounded-full border border-white/20 bg-[#0F172A] px-3 py-1.5 text-xs font-bold text-[#FFFFFF]/85 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#2563EB]" />
            {shepherds.length} Shepherd Groups
          </span>
        </div>
      </div>

      {exportError && <p key={exportError} data-feedback="error" className="rounded-lg  border-[#FFFFFF]/20 bg-[#111D35] p-3 text-sm font-semibold text-[#FFFFFF]" role="alert">{exportError}</p>}

      {/* KPI Cards Grid */}
      <div data-tour="dashboard-kpis" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        {kpiData.map((kpi, idx) => {
          const Icon = kpi.icon;
          return (
            <div
              key={idx}
              className="rounded-2xl  border-white/10 bg-[#111D35] p-5 shadow-lg transition-shadow hover:shadow-xl"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-[#FFFFFF] font-light">
                  {kpi.title}
                </span>
                <div className="w-9 h-9 rounded-xl  border-white/10 bg-[#0F172A] flex items-center justify-center text-[#FFFFFF]">
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <div className="flex items-baseline gap-2 text-[#FFFFFF]">
                <span className="text-3xl font-black tracking-tight tabular-nums">{kpi.value}</span>
                <span className="text-xs font-light text-[#FFFFFF]">{kpi.unit}</span>
              </div>
              <p className="text-xs text-[#FFFFFF] font-light mt-1">
                {kpi.change}
              </p>
              {kpi.subtext && (
                <p className="text-[11px] text-[#FFFFFF] font-light mt-1.5">
                  {kpi.subtext}
                </p>
              )}
            </div>
          );
        })}
      </div>

      {/* AppDashboard-inspired operating view */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-8 space-y-6">
          <AttendanceGrowthCharts ppitSummaries={ppitSummaries} />
          <BirthdayWidget
            members={members}
            title="Church Birthday Roster"
            subtitle="Upcoming celebrations across all shepherd groups"
          />
        </div>

        <div className="xl:col-span-4 space-y-6">
          <div className="rounded-2xl  border-white/10 bg-[#111D35] p-5 shadow-lg">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#FFFFFF]">Member profile</h3>
                <p className="text-[11px] text-[#FFFFFF]/78 mt-1">Gender distribution in the church roll</p>
              </div>
              <Users className="h-4 w-4 text-[#2563EB]" />
            </div>
            <div className="mt-5 flex items-center gap-5">
              <svg viewBox="0 0 100 100" className="h-32 w-32 shrink-0 -rotate-90" role="img" aria-label={`Gender distribution across ${genderSummary.total} members`}>
                <circle cx="50" cy="50" r="38" fill="none" stroke="rgba(255,255,255,.1)" strokeWidth="12" />
                {genderSegments.map((segment) => (
                  <circle
                    key={segment.label}
                    cx="50"
                    cy="50"
                    r="38"
                    fill="none"
                    stroke={segment.color}
                    strokeWidth="12"
                    strokeDasharray={`${segment.dash} ${genderCircumference - segment.dash}`}
                    strokeDashoffset={-segment.offset}
                  >
                    <title>{`${segment.label}: ${segment.value} (${segment.percent}%)`}</title>
                  </circle>
                ))}
              </svg>
              <div className="min-w-0 flex-1">
                <p className="text-2xl font-bold text-[#FFFFFF] tabular-nums">{genderSummary.total}</p>
                <p className="text-[11px] text-[#FFFFFF]/78">members</p>
                <div className="mt-3 space-y-2">
                  {genderSegments.map((segment) => (
                    <div key={segment.label} className="flex items-center justify-between gap-2 text-xs">
                      <span className="flex min-w-0 items-center gap-2 text-[#FFFFFF]/78">
                        <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: segment.color }} />
                        <span className="truncate">{segment.label}</span>
                      </span>
              <span className="shrink-0 font-semibold text-[#FFFFFF] tabular-nums">{segment.value} <span className="text-[#FFFFFF]/78">· {segment.percent}%</span></span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-2xl  border-white/10 bg-[#111D35] p-5 shadow-lg">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-bold text-[#FFFFFF]">Recent activity</h3>
                <p className="text-[11px] text-[#FFFFFF]/78">Latest church updates</p>
              </div>
              {isCloudConnected && <span className="flex items-center gap-1.5 text-[10px] font-bold text-[#2563EB]">
                <span className="w-2 h-2 bg-[#2563EB] animate-pulse" />
                LIVE
              </span>}
            </div>
            <div className=" divide-[#0F172A]">
              {recentActivity.length === 0 ? (
                <p className="py-8 text-center text-xs text-[#FFFFFF]/78">No recent activity</p>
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

          <div className="rounded-2xl  border-white/10 bg-[#111D35] p-5 shadow-lg">
            <div className="flex items-center gap-2 mb-4">
              <Wrench className="w-4 h-4 text-[#2563EB]" />
              <div>
                <h3 className="text-sm font-bold text-[#FFFFFF]">Quick Actions</h3>
                <p className="text-[11px] text-[#FFFFFF]/78">Common pastor tasks</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {[
                { label: 'Add Member', screen: 'members', icon: UserPlus },
                { label: 'Attendance', screen: 'attendance', icon: CalendarCheck },
                { label: 'Shepherds', screen: 'shepherds', icon: ShieldAlert },
                { label: 'Reports', screen: 'reports', icon: FileText }
              ].map((action) => {
                const Icon = action.icon;
                return (
                  <button
                    key={action.label}
                    type="button"
                    onClick={() => onNavigate?.(action.screen)}
                    className="p-3 bg-[#0F172A] hover:bg-[#0F172A] text-[#FFFFFF]/78 hover:text-[#FFFFFF] text-xs font-bold flex items-center gap-2 cursor-pointer transition-colors"
                  >
                    <Icon className="w-4 h-4 text-[#2563EB]" />
                    {action.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Weekly Shepherd Activity Compilation */}
      <div className="rounded-2xl  border-white/10 bg-[#111D35] p-6 shadow-lg space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#FFFFFF] uppercase tracking-wide">
              Weekly Shepherd Activity
            </h3>
            <p className="text-xs text-[#FFFFFF]/78">
              Compiled weekly reports submitted by shepherds
            </p>
          </div>
          <span className="text-xs text-[#2563EB] bg-[#0F172A] px-3 py-1 font-bold">
            Pastoral View: All {shepherds.length} Shepherds
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="text-[10px] uppercase tracking-wider text-[#FFFFFF]/78 font-bold bg-[#0F172A]">
                <th className="py-3 px-3">Shepherd</th>
                <th className="py-3 px-3">Shepherd Group</th>
                <th className="py-3 px-3">Flock Count</th>
                <th className="py-3 px-3">Cell Meeting Held</th>
                <th className="py-3 px-3">Cell Offering</th>
                <th className="py-3 px-3">Follow-Ups</th>
                <th className="py-3 px-3">Weekly Report</th>
                <th className="py-3 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className=" divide-[#0F172A]">
              {shepherds.map((sh) => {
                const assigned = members.filter(
                  (m) => m.currentShepherdId === sh.id || m.cellGroup === sh.cell
                );
                const meetings = cellMeetings.filter(
                  (cm) => cm.shepherdId === sh.id || cm.cellName === sh.cell
                );
                const tasks = followUpTasks.filter((t) => t.shepherdId === sh.id);
                const report = shepherdReports.find((r) => r.shepherdId === sh.id && !r.deletedByPastor);
                const latestMeeting = meetings[0];
                const totalOffering = meetings.reduce((sum, m) => sum + (m.offeringAmount || 0), 0);

                return (
                  <tr key={sh.id} className="hover:bg-[#0F172A] transition-colors">
                    <td className="py-3 px-3">
                      <p className="font-bold text-[#FFFFFF]">{sh.name}</p>
                    </td>
                    <td className="py-3 px-3">
                      <span className="text-[#FFFFFF]/78">{sh.cell}</span>
                    </td>
                    <td className="py-3 px-3 font-mono">
                      <strong className="text-[#FFFFFF]">{assigned.length}</strong> / {sh.maxCapacity}
                    </td>
                    <td className="py-3 px-3">
                      {latestMeeting ? (
                        <div>
                          <p className="text-[#2563EB] font-bold flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3 shrink-0" />
                            <span>{latestMeeting.topic}</span>
                          </p>
                          <p className="text-[10px] text-[#FFFFFF]/78">
                            {latestMeeting.attendeesCount} attended • {latestMeeting.date}
                          </p>
                        </div>
                      ) : (
                        <span className="text-[#FFFFFF]/78 text-[11px]">No meeting this week</span>
                      )}
                    </td>
                    <td className="py-3 px-3 font-mono text-[#FFFFFF] font-bold">
                      GH₵ {totalOffering.toFixed(2)}
                    </td>
                    <td className="py-3 px-3">
                      <span className="text-[#FFFFFF]/78">
                        {tasks.filter((t) => t.status === 'Completed').length} done / {tasks.length} total
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      {report?.status === 'Approved' ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                          <CheckCircle2 className="w-3 h-3 shrink-0" />
                          <span>Approved</span>
                        </span>
                      ) : report?.status === 'Submitted' ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#2563EB]/50 bg-[#2563EB]/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#FFFFFF]">
                          <span>Submitted</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-full border border-white/20 bg-[#0F172A] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#FFFFFF]/78">
                          {report?.status || 'Pending'}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedShepherdId(sh.id)}
                        className="px-3 py-1.5 bg-[#0F172A] hover:bg-[#2563EB] hover:text-[#FFFFFF] text-[#FFFFFF]/78 text-xs font-bold flex items-center gap-1 ml-auto cursor-pointer transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>View Dossier</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pastoral Attention & Red List Alerts */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-2xl  border-white/10 bg-[#111D35] p-5 text-[#FFFFFF] shadow-lg flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-[#FFFFFF] shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-bold text-[#FFFFFF] uppercase tracking-wider">
              Sunday Red List ({redListMembers.length})
            </p>
            <p className="text-xs text-[#FFFFFF]/78 mt-1 leading-relaxed">
              {redListMembers.length > 0
                ? redListMembers.map((r) => `${r.memberName} (${r.consecutiveMissedSundays} missed)`).join(', ')
                : 'All members attended the latest Sunday.'}
            </p>
          </div>
        </div>

        <div className="rounded-2xl  border-white/10 bg-[#111D35] p-5 text-[#FFFFFF] shadow-lg flex items-start gap-3">
          <UserX className="w-5 h-5 text-[#FFFFFF] shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-bold text-[#FFFFFF] uppercase tracking-wider">
              Critical Absentees ({criticalAbsenteeMembers.length})
            </p>
            <p className="text-xs text-[#FFFFFF]/78 mt-1 leading-relaxed">
              {criticalAbsenteeMembers.length > 0
                ? criticalAbsenteeMembers.map((r) => `${r.memberName} (${r.consecutiveMissedSundays}+ missed)`).join(', ')
                : 'No members on critical 3+ absence roster.'}
            </p>
          </div>
        </div>

        <div className="rounded-2xl  border-white/10 bg-[#111D35] p-5 shadow-lg flex items-start gap-3">
          <Clock className="w-5 h-5 text-[#FFFFFF] shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-bold text-[#FFFFFF] uppercase tracking-wider">
              First-Timers Welcome ({activeVisitorsCount})
            </p>
            <p className="text-xs text-[#FFFFFF]/78 mt-1 leading-relaxed">
              {activeVisitorsCount} new guests registered for follow-up.
            </p>
          </div>
        </div>
      </div>

      {/* PASTOR MODAL: Individual Shepherd Full Dossier */}
      {selectedShepherd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#060B16]/80 backdrop-blur-sm">
          <div role="dialog" aria-modal="true" className="rounded-2xl border border-white/25 bg-[#14223D] w-full max-w-3xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-6 border-b border-white/15">
              <div>
                <p className="text-[10px] uppercase font-bold text-[#FFFFFF] tracking-wider">
                  Weekly Activity Breakdown
                </p>
                <h3 className="text-lg font-bold text-[#FFFFFF] mt-0.5">
                  {selectedShepherd.name}
                </h3>
                <p className="text-xs text-[#FFFFFF]/78">
                  {selectedShepherd.cell}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedShepherdId(null)}
                className="p-1.5 text-[#FFFFFF]/78 hover:text-[#FFFFFF] hover:bg-[#0F172A] transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto space-y-6 flex-1">
              {/* Section 1: Assigned Members */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-[#FFFFFF] uppercase tracking-wider flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-[#2563EB]" />
                    <span>Assigned Members ({selectedShepherdMembers.length})</span>
                  </h4>
                  <span className="text-[11px] text-[#FFFFFF]/78">
                    Capacity: {selectedShepherd.maxCapacity} Max
                  </span>
                </div>

                <div className="rounded-xl border border-white/15 bg-[#0F172A]/80 divide-y divide-white/10">
                  {selectedShepherdMembers.length === 0 ? (
                    <div className="p-4 text-xs text-[#FFFFFF]/78 text-center">
                      No data recorded yet
                    </div>
                  ) : (
                    selectedShepherdMembers.map((m) => (
                      <div key={m.id} className="p-3.5 flex items-center justify-between gap-3 text-xs">
                        <div>
                          <p className="font-bold text-[#FFFFFF]">
                            {m.firstName} {m.lastName}
                          </p>
                          <p className="text-[10px] text-[#FFFFFF]/78 font-mono">{m.phone}</p>
                        </div>
                        <div className="text-right">
                          <span className="px-2 py-0.5 text-[10px] bg-[#0F172A] text-[#2563EB] font-semibold">
                            {m.status}
                          </span>
                          <p className="text-[10px] text-[#FFFFFF]/78 mt-0.5">Enrolled: {m.registeredAt}</p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Section 2: Cell Meetings & Offerings */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-[#FFFFFF] uppercase tracking-wider flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5 text-[#FFFFFF]" />
                  <span>Cell Fellowship Meetings &amp; Offerings</span>
                </h4>

                <div className="rounded-xl border border-white/15 bg-[#0F172A]/80 divide-y divide-white/10">
                  {selectedShepherdMeetings.length === 0 ? (
                    <div className="p-4 text-xs text-[#FFFFFF]/78 text-center">
                      No data recorded yet
                    </div>
                  ) : (
                    selectedShepherdMeetings.map((cm) => (
                      <div key={cm.id} className="p-3.5 space-y-1 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-[#FFFFFF]">{cm.topic}</span>
                          <span className="font-mono text-[#FFFFFF] font-bold">GH₵ {(cm.offeringAmount || 0).toFixed(2)} Offering</span>
                        </div>
                        <p className="text-[#FFFFFF]/78 text-[11px]">{cm.notes}</p>
                        <p className="text-[10px] text-[#FFFFFF]/78">
                          Date: {cm.date} • Attendees: {cm.attendeesCount}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Section 3: Follow-Up Tasks */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-[#FFFFFF] uppercase tracking-wider flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#2563EB]" />
                  <span>Member Follow-Up Tasks ({selectedShepherdTasks.length})</span>
                </h4>

                <div className="rounded-xl border border-white/15 bg-[#0F172A]/80 divide-y divide-white/10">
                  {selectedShepherdTasks.length === 0 ? (
                    <div className="p-4 text-xs text-[#FFFFFF]/78 text-center">
                      No data recorded yet
                    </div>
                  ) : (
                    selectedShepherdTasks.map((t) => (
                      <div key={t.id} className="p-3.5 flex items-center justify-between gap-3 text-xs">
                        <div>
                          <p className="font-bold text-[#FFFFFF]">{t.memberName}</p>
                          <p className="text-[#FFFFFF]/78 text-[11px]">{t.notes}</p>
                        </div>
                        <div className="text-right">
                          <span
                            className={`px-2 py-0.5  text-[10px] font-bold ${
                              t.status === 'Completed'
                                ? 'bg-[#0F172A] text-[#2563EB]'
                                : 'bg-[#0F172A] text-[#2563EB]'
                            }`}
                          >
                            {t.status}
                          </span>
                          <p className="text-[10px] text-[#FFFFFF]/78 mt-0.5">{t.dueDate}</p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Section 4: Submitted Reports Table */}
              {selectedShepherdReports.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-[#FFFFFF] uppercase tracking-wider flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-[#FFFFFF]" />
                    <span>Monthly / Weekly Shepherd Reports ({selectedShepherdReports.length})</span>
                  </h4>
                  <div className="overflow-x-auto rounded-xl border border-white/15 bg-[#0F172A]/80">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-white/15 bg-[#0F172A] text-[10px] uppercase tracking-wider text-[#FFFFFF]/75 font-bold">
                          <th className="py-2.5 px-3">Period</th>
                          <th className="py-2.5 px-3">Status</th>
                          <th className="py-2.5 px-3">Cell Att. &amp; Offering</th>
                          <th className="py-2.5 px-3">Follow-ups</th>
                          <th className="py-2.5 px-3">Narrative</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/10">
                        {selectedShepherdReports.map((rpt) => (
                          <tr key={rpt.id} className="align-top">
                            <td className="py-2.5 px-3 font-bold text-[#FFFFFF] whitespace-nowrap">
                              <p>{rpt.period}</p>
                              <p className="text-[10px] font-normal text-[#FFFFFF]/70">{rpt.attendanceAvgRate}% Att.</p>
                            </td>
                            <td className="py-2.5 px-3">
                              {rpt.status === 'Approved' ? (
                                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                                  <CheckCircle2 className="w-3 h-3 shrink-0" />
                                  <span>Approved</span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center rounded-full border border-[#2563EB]/50 bg-[#2563EB]/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#FFFFFF]">
                                  {rpt.status}
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 font-mono text-[#FFFFFF] whitespace-nowrap">
                              <p>{rpt.cellAttendanceCount ?? 0} Att.</p>
                              <p className="text-[10px] text-[#FFFFFF]/80">GH₵ {(rpt.cellOfferingsTotal ?? 0).toFixed(2)}</p>
                            </td>
                            <td className="py-2.5 px-3 font-mono text-[#FFFFFF] whitespace-nowrap">
                              {rpt.followUpsCompleted} / {rpt.assignedSoulsCount}
                            </td>
                            <td className="py-2.5 px-3 text-[#FFFFFF]/85 max-w-[260px]">
                              {rpt.narrative}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-5 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedShepherdId(null)}
                className="px-5 py-2.5 bg-[#2563EB] hover:bg-[#2563EB] text-[#FFFFFF] text-xs font-extrabold cursor-pointer transition-colors"
              >
                Close Dossier
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ExecutiveDashboard;
