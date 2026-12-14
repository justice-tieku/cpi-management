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
  const [ppitSummary, setPpitSummary] = useState<{
    sessionDate: string;
    presentCount: number;
    absentCount: number;
    totalCount: number;
  } | null>(null);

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
          totalCount: data.total_count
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

  const getLatestService = (category: 'sunday' | 'midweek' | 'vigil') => {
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
  };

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

  const recentActivity = [
    ...visibleCellMeetings.slice(0, 3).map((meeting) => ({
      title: `${meeting.topic}`,
      detail: `${meeting.attendeesCount} attendees • GH₵ ${meeting.offeringAmount.toFixed(2)}`,
      time: meeting.date,
      tone: '#F7F5F0'
    })),
    ...openTasks.slice(0, 3).map((task) => ({
      title: `${task.memberName}: ${task.taskType}`,
      detail: task.nextAction || task.notes || 'Care follow-up',
      time: task.dueDate || 'Open task',
      tone: '#F7F5F0'
    }))
  ].slice(0, 5);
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
      <div className="rounded-2xl  border-white/10 bg-[#364537] shadow-lg p-4 sm:p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-[#C27803] text-xs font-bold uppercase tracking-wider">
            <Shield className="w-3.5 h-3.5" />
            <span>Shepherd Dashboard</span>
          </div>
          <h2 className="text-xl font-bold text-[#F7F5F0] tracking-tight mt-0.5">
            Welcome, {currentUser.name}
          </h2>
          <p className="text-xs text-[#F7F5F0]/78 mt-0.5">
            Shepherd Group: <strong className="text-[#F7F5F0]">{currentUser.assignedCell}</strong>
          </p>
        </div>

        <div className="flex w-full sm:w-auto flex-wrap items-center gap-2">
          <button type="button" onClick={() => void handleExport('excel')} className="min-h-11 flex-1 sm:flex-none justify-center px-3.5 py-2 bg-[#364537] text-[#232E24] text-xs font-semibold flex items-center gap-1.5 cursor-pointer">
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Export Excel</span>
          </button>
          <button type="button" onClick={() => void handleExport('pdf')} className="min-h-11 flex-1 sm:flex-none justify-center px-3.5 py-2 bg-[#364537] text-[#232E24] text-xs font-semibold flex items-center gap-1.5 cursor-pointer">
            <Download className="w-3.5 h-3.5" />
            <span>Download PDF</span>
          </button>
        </div>
      </div>

      {exportError && <p className="rounded-lg  border-[#F7F5F0]/20 bg-[#364537] p-3 text-sm font-semibold text-[#F7F5F0]" role="alert">{exportError}</p>}

      {/* Red List Alert Banner for Shepherd */}
      {redListMembers.length > 0 && (
        <div role="alert" className="rounded-xl  border-[#F7F5F0]/20 p-4 bg-[#2D3A2E] text-[#F7F5F0] text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-md">
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-[#F7F5F0] shrink-0" />
            <div>
              <p className="font-bold text-[#F7F5F0] text-sm">
                Sunday Red List Alert ({redListMembers.length} member{redListMembers.length > 1 ? 's' : ''})
              </p>
              <p className="text-[#F7F5F0]/78 mt-0.5">
                {redListMembers.map((r) => `${r.memberName} (${r.consecutiveMissedSundays} missed)`).join(' • ')} — Please check in.
              </p>
            </div>
          </div>
          {onNavigate && (
            <button
              onClick={() => onNavigate('attendance')}
              className="px-3 py-1.5 bg-[#C27803] text-[#F7F5F0] text-xs font-black shrink-0 cursor-pointer transition-colors"
            >
              Open Red List
            </button>
          )}
        </div>
      )}

      {/* New Member Assignment Alert Banner */}
      {recentAssignmentNotifs.length > 0 && (
        <div role="status" aria-live="polite" className="rounded-xl  border-[#C27803]/30 p-4 bg-[#2D3A2E] text-[#C27803] text-xs flex flex-col sm:flex-row sm:items-start justify-between gap-3 shadow-md">
          <div className="flex items-start gap-3">
            <Bell className="w-5 h-5 text-[#C27803] shrink-0 mt-0.5 animate-bounce" />
            <div className="space-y-1">
              <p className="font-bold text-[#F7F5F0] text-sm">
                New Member Assigned to Your Shepherd Group!
              </p>
              <p className="text-[#F7F5F0]/78">
                {recentAssignmentNotifs[0].message}
              </p>
            </div>
          </div>
          <button
            onClick={() => markNotificationRead(recentAssignmentNotifs[0].id)}
            className="px-3 py-1.5 bg-[#2D3A2E] hover:bg-[#C27803] hover:text-[#F7F5F0] text-[#C27803] text-xs font-bold shrink-0 cursor-pointer transition-colors"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Core operational KPI cards */}
      <div className="grid grid-cols-1 min-[380px]:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
        {/* 1. Cell Flock */}
        <div className="p-5 bg-[#2D3A2E] shadow-xl space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#F7F5F0]/78 font-medium">Shepherd Group Size</span>
            <div className="w-8 h-8 bg-[#2D3A2E] flex items-center justify-center text-[#C27803]">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-[#C27803] font-mono">{flockCount} Members</div>
          <p className="text-xs text-[#F7F5F0]/78">
            Assigned to <span className="text-[#F7F5F0] font-semibold">{currentUser.assignedCell}</span>
          </p>
        </div>

        {/* 2. Sunday Service Attendance */}
        <div className="p-5 bg-[#2D3A2E] shadow-xl space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#F7F5F0]/78 font-medium">Sunday Church Attendance</span>
            <div className="w-8 h-8 bg-[#2D3A2E] flex items-center justify-center text-[#C27803]">
              <CalendarCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-[#C27803] font-mono">
            {sundayPresent} / {flockCount}
          </div>
          <p className="text-xs text-[#F7F5F0]/78">
            <span className="text-[#C27803] font-bold">{sundayRate}% attendance rate</span> • joint communion
          </p>
        </div>

        {/* 3. Cell Meetings Attendance */}
        <div className="p-5 bg-[#2D3A2E] shadow-xl space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#F7F5F0]/78 font-medium">Cell Meetings Attendance</span>
            <div className="w-8 h-8 bg-[#2D3A2E] flex items-center justify-center text-[#C27803]">
              <BookOpen className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-[#C27803] font-mono">
            {totalCellAttendees} Attendees
          </div>
          <p className="text-xs text-[#F7F5F0]/78">
            {totalCellMeetings} meetings held • Avg {avgCellAttendance} per meeting
          </p>
        </div>

        {/* 4. Cell Meeting Offerings ONLY */}
        <div className="p-5 bg-[#2D3A2E] shadow-xl space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#F7F5F0]/78 font-medium">Cell Meeting Offerings</span>
            <div className="w-8 h-8 bg-[#2D3A2E] flex items-center justify-center text-[#F7F5F0]">
              <CircleDollarSign className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-[#F7F5F0] font-mono">
            GH₵ {totalCellOfferings.toFixed(2)}
          </div>
          <p className="text-[11px] text-[#F7F5F0]/78">
            Cell fellowship offerings
          </p>
        </div>

        <div className="p-5 bg-[#2D3A2E] shadow-xl space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#F7F5F0]/78 font-medium">Active First-Timers</span>
            <div className="w-8 h-8 bg-[#2D3A2E] flex items-center justify-center text-[#C27803]">
              <Phone className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-[#C27803] font-mono">{activeVisitors}</div>
          <p className="text-xs text-[#F7F5F0]/78">
            {openTasks.length} open care tasks
          </p>
        </div>

        {currentUser.isPpitShepherd && (
          <div className="p-5 bg-[#2D3A2E] shadow-xl space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs text-[#F7F5F0]/78 font-medium">Latest PPIT Attendance</span>
              <div className="w-8 h-8 bg-[#2D3A2E] flex items-center justify-center text-[#F7F5F0]">
                <CalendarCheck className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl font-bold text-[#F7F5F0] font-mono">
              {ppitSummary ? `${ppitSummary.presentCount} / ${ppitSummary.totalCount}` : 'Not Recorded'}
            </div>
            <p className="text-xs text-[#F7F5F0]/78">
              {ppitSummary ? `${ppitSummary.sessionDate} • ${ppitSummary.absentCount} absent` : 'PPIT updates in real time'}
            </p>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl  border-white/10 bg-[#364537] p-4 sm:p-6 shadow-lg space-y-4">
          <div>
            <h3 className="text-sm font-bold text-[#F7F5F0] uppercase tracking-wider">Service Attendance Overview</h3>
            <p className="text-xs text-[#F7F5F0]/78 mt-0.5">Latest recorded session for each service</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              { label: 'Sunday', data: latestSunday, color: '#C27803' },
              { label: 'Midweek', data: latestMidweek, color: '#C27803' },
              { label: 'Friday Prayer', data: latestVigil, color: '#F7F5F0' }
            ].map((service) => (
              <div key={service.label} className="rounded-xl  border-white/10 p-4 bg-[#2D3A2E]">
                <p className="text-[10px] font-bold uppercase" style={{ color: service.color }}>{service.label}</p>
                <p className="text-xl font-bold text-[#F7F5F0] mt-1">
                  {service.data.present} Present
                </p>
                <p className="text-[11px] text-[#F7F5F0] mt-1">{service.data.absent} Absent</p>
                <p className="text-[10px] text-[#F7F5F0]/78 mt-2 font-mono">
                  {service.data.latestDate || 'No record'}
                </p>
              </div>
            ))}
          </div>
          <div className="pt-2">
            <p className="text-[10px] text-[#F7F5F0]/78 font-bold uppercase mb-2">Flock Spiritual Growth</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {stageCounts.map(({ stage, count }) => (
                <div key={stage} className="rounded-lg  border-white/10 px-3 py-2 bg-[#2D3A2E]">
                  <p className="text-[9px] text-[#F7F5F0]/78 truncate">{stage}</p>
                  <p className="text-sm font-bold text-[#F7F5F0] mt-0.5">{count}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl  border-white/10 bg-[#364537] p-4 sm:p-6 shadow-lg space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-[#F7F5F0]">Live Queue</h3>
              <p className="text-[11px] text-[#F7F5F0]/78">Recent shepherd activity</p>
            </div>
            <span className="flex items-center gap-1.5 text-[10px] font-bold text-[#C27803]">
              <span className="w-2 h-2 bg-[#C27803] animate-pulse" />
              LIVE
            </span>
          </div>
          <div className=" divide-[#2D3A2E]">
            {recentActivity.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#F7F5F0]/78" role="status" aria-live="polite">No recent activity yet. New reports and care tasks will appear here.</p>
            ) : recentActivity.map((item, index) => (
              <div key={`${item.title}-${index}`} className="py-3 flex gap-3">
                <span className="mt-1.5 w-2 h-2 shrink-0" style={{ backgroundColor: item.tone }} />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#F7F5F0] line-clamp-2">{item.title}</p>
                  <p className="text-[10px] text-[#F7F5F0]/78 mt-1">{item.detail}</p>
                  <p className="text-[10px] text-[#F7F5F0]/78 mt-1 font-mono">{item.time}</p>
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
          <div className="rounded-2xl  border-white/10 bg-[#364537] p-4 sm:p-6 shadow-lg space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#F7F5F0] uppercase tracking-wider flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-[#C27803]" />
                  <span>My Cell Fellowship Meetings</span>
                </h3>
                <p className="text-xs text-[#F7F5F0]/78 mt-0.5">
                  Recent fellowship meetings
                </p>
              </div>
              <span className="text-xs text-[#F7F5F0]/78">
                {visibleCellMeetings.length} Records
              </span>
            </div>

            {visibleCellMeetings.length === 0 ? (
              <div className="py-8 text-center text-[#F7F5F0]/78 text-xs" role="status" aria-live="polite">
                No cell meeting reports have been submitted yet.
              </div>
            ) : (
              <div className="space-y-2.5">
                {[...visibleCellMeetings].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5).map((mtg) => (
                  <div
                    key={mtg.id}
                    className="rounded-xl  border-white/10 p-4 bg-[#2D3A2E] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <p className="font-bold text-[#F7F5F0]">{mtg.topic}</p>
                      <p className="text-[#F7F5F0]/78 text-[11px] mt-0.5 line-clamp-1">{mtg.notes}</p>
                      <p className="text-[10px] text-[#F7F5F0]/78 mt-1 font-mono">Date: {mtg.date}</p>
                    </div>

                    <div className="flex items-center gap-4 shrink-0">
                      <div className="text-left sm:text-right">
                        <span className="text-[10px] uppercase text-[#F7F5F0]/78 block font-semibold">Attendees</span>
                        <span className="font-bold text-[#F7F5F0] font-mono">{mtg.attendeesCount} Souls</span>
                      </div>
                      <div className="text-left sm:text-right">
                        <span className="text-[10px] uppercase text-[#F7F5F0]/78 block font-semibold">Cell Offering</span>
                        <span className="font-bold text-[#F7F5F0] font-mono">GH₵ {(mtg.offeringAmount || 0).toFixed(2)}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Sunday Service Attendance Roll for this Cell */}
          <div className="rounded-2xl  border-white/10 bg-[#364537] p-4 sm:p-6 shadow-lg space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#F7F5F0] uppercase tracking-wider flex items-center gap-2">
                  <CalendarCheck className="w-4 h-4 text-[#C27803]" />
                  <span>Sunday Service Attendance Checklist</span>
                </h3>
                <p className="text-xs text-[#F7F5F0]/78 mt-0.5">
                  Sunday roll &amp; absences
                </p>
              </div>
              <span className="text-xs font-bold text-[#C27803] bg-[#2D3A2E] px-3 py-1">
                {sundayPresent} Present • {sundayAbsent} Absent
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="text-[10px] uppercase tracking-wider text-[#F7F5F0]/78 font-bold bg-[#2D3A2E]">
                    <th className="py-2.5 px-3">Member Name</th>
                    <th className="py-2.5 px-3">Telephone</th>
                    <th className="py-2.5 px-3">Spiritual Stage</th>
                    <th className="py-2.5 px-3 text-right">Sunday Status</th>
                  </tr>
                </thead>
                <tbody className=" divide-[#2D3A2E]">
                  {visibleMembers.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-[#F7F5F0]/78 text-xs" role="status" aria-live="polite">
                        No attendance records are available for your flock yet.
                      </td>
                    </tr>
                  ) : (
                    visibleMembers.map((m) => {
                      const record = visibleAttendance.find((a) => a.memberId === m.id);
                      const isPresent = record?.status === 'Present';
                      return (
                        <tr key={m.id} className="hover:bg-[#2D3A2E] transition-colors">
                          <td className="py-2.5 px-3 font-bold text-[#F7F5F0]">
                            {m.firstName} {m.lastName}
                          </td>
                          <td className="py-2.5 px-3 text-[#F7F5F0]/78 font-mono">
                            {m.phone}
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="px-2 py-0.5 text-[10px] bg-[#2D3A2E] text-[#C27803] font-semibold">
                              {m.spiritualStage}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <span
                              className={`px-2 py-0.5  text-[10px] font-bold ${
                                isPresent
                                  ? 'bg-[#2D3A2E] text-[#C27803]'
                                  : 'bg-[#2D3A2E] text-[#F7F5F0]'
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
            <div className="p-5 bg-[#2D3A2E] shadow-xl space-y-3">
              <h3 className="text-xs font-bold text-[#F7F5F0] uppercase tracking-wider">Quick Actions</h3>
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
                      className="p-3 bg-[#2D3A2E] hover:bg-[#2D3A2E] text-[#F7F5F0]/78 hover:text-[#F7F5F0] text-xs font-bold flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      <Icon className="w-4 h-4 text-[#C27803]" />
                      {action.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Pastor Collation Notice */}
          <div className="p-5 bg-[#2D3A2E] space-y-2">
            <div className="flex items-center gap-2 text-[#C27803] text-xs font-bold uppercase tracking-wider">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Collation Status: Active</span>
            </div>
            <p className="text-xs text-[#F7F5F0]/78 leading-relaxed">
              Everything you record here — your cell attendance, cell fellowship offerings, and member follow-ups — is automatically compiled on <strong className="text-[#F7F5F0]">the Pastor's Admin Console</strong>.
            </p>
          </div>

          {/* Shepherd Group Birthdays */}
          <BirthdayWidget
            members={visibleMembers}
            title="Shepherd Group Birthdays"
            subtitle={`Celebrations for members in ${currentUser.assignedCell || 'your flock'}`}
          />

          {/* Pending Follow-up Tasks */}
          <div className="p-5 bg-[#2D3A2E] shadow-xl space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-[#F7F5F0] uppercase tracking-wider flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#F7F5F0]" />
                <span>Pending Care Tasks ({openTasks.length})</span>
              </h3>
            </div>

            {openTasks.length === 0 ? (
              <p className="text-[#F7F5F0]/78 text-xs py-3 text-center">
                All member care tasks are up to date!
              </p>
            ) : (
              <div className="space-y-2">
                {openTasks.map((t) => (
                  <div
                    key={t.id}
                    className="p-3.5 bg-[#2D3A2E] space-y-1 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#F7F5F0]">{t.memberName}</span>
                      <span className="text-[10px] text-[#F7F5F0] font-mono font-bold">{t.dueDate}</span>
                    </div>
                    <p className="text-[#F7F5F0]/78 text-[11px]">{t.notes}</p>
                    <p className="text-[10px] text-[#C27803] font-semibold">Action: {t.nextAction}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Direct Member Reach */}
          <div className="p-5 bg-[#2D3A2E] shadow-xl space-y-3">
            <h3 className="text-xs font-bold text-[#F7F5F0] uppercase tracking-wider">
              Quick Member Contact
            </h3>
            <div className="space-y-2 max-h-56 overflow-y-auto">
              {visibleMembers.length === 0 ? (
                <div className="py-4 text-center text-[#F7F5F0]/78 text-xs">
                  No data recorded yet
                </div>
              ) : (
                visibleMembers.map((m) => (
                <div
                  key={m.id}
                  className="p-3 bg-[#2D3A2E] flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-[#F7F5F0] truncate">
                      {m.firstName} {m.lastName}
                    </p>
                    <p className="text-[10px] text-[#F7F5F0]/78 font-mono truncate">{m.phone}</p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <a
                      href={`tel:${m.phone}`}
                      className="p-2 bg-[#2D3A2E] hover:bg-[#C27803] text-[#F7F5F0]/78 hover:text-[#232E24] transition-colors"
                      title="Voice Call"
                    >
                      <Phone className="w-3.5 h-3.5" />
                    </a>
                    <a
                      href={`sms:${m.phone}`}
                      className="p-2 bg-[#2D3A2E] hover:bg-[#C27803] text-[#F7F5F0]/78 hover:text-[#F7F5F0] transition-colors"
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
