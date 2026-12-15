import React, { useEffect, useState } from 'react';
import {
  CalendarCheck,
  Download,
  Check,
  Save,
  Users,
  Filter,
  CheckCircle2,
  FileSpreadsheet,
  AlertTriangle,
  UserX,
  Phone,
  Shield,
  ArrowRight,
  RotateCcw,
  RefreshCw,
  AlertCircle,
  MessageSquare,
  Trash2
} from 'lucide-react';
import { useCMS } from '../../context/CMSContext';
import { DirectOutreachModal } from '../common/DirectOutreachModal';
import { formatGhanaianPhone, getCleanDialPhone } from '../../utils/phone';
import { isFutureDate } from '../../utils/date';
import { getGenderSummary } from '../../utils/gender';
import { isSameAttendanceSession } from '../../utils/attendance';
import { exportReportExcel, exportReportPdf, ReportExport } from '../../utils/reportExport';

export const AttendanceRecording: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const {
    currentUser,
    visibleMembers,
    visibleAttendance,
    batchSaveAttendance,
    clearAttendanceSession,
    redListMembers,
    criticalAbsenteeMembers
  } = useCMS();
  const isPastor = currentUser.role === 'pastor';

  // Navigation between Roster mark-up, Red List, and Critical Absentee List
  const [activeTab, setActiveTab] = useState<'roster' | 'red_list' | 'critical_absentee'>('roster');

  const serviceCategory = 'sunday';
  const [serviceDate, setServiceDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [serviceName, setServiceName] = useState(() => {
    try {
      return localStorage.getItem('cpi_custom_service_name') || 'Sunday Service';
    } catch {
      return 'Sunday Service';
    }
  });

  const handleServiceNameChange = (value: string) => {
    setServiceName(value);
    try {
      localStorage.setItem('cpi_custom_service_name', value);
    } catch {
      // Ignore storage errors
    }
  };
  const selectedSessionRecords = visibleAttendance.filter((record) =>
    isSameAttendanceSession(record, { serviceDate, serviceName, serviceCategory })
  );

  // Build list of past recorded attendance sessions (excluding cell meeting logs)
  const pastSessions = React.useMemo(() => {
    const map = new Map<string, { serviceDate: string; serviceName: string; present: number; total: number }>();
    visibleAttendance.forEach((rec) => {
      if (rec.serviceCategory === 'cell') return;
      const sName = (rec.serviceName || 'Sunday Service').trim();
      const key = `${rec.serviceDate}__${sName.toLowerCase()}`;
      const existing = map.get(key) || { serviceDate: rec.serviceDate, serviceName: sName, present: 0, total: 0 };
      existing.total += 1;
      if (rec.status === 'Present') existing.present += 1;
      map.set(key, existing);
    });
    return Array.from(map.values()).sort((a, b) => b.serviceDate.localeCompare(a.serviceDate));
  }, [visibleAttendance]);
  const [searchTerm, setSearchTerm] = useState('');
  const [cellFilter, setCellFilter] = useState('all');
  const [isSaving, setIsSaving] = useState(false);
  const [isClearing, setIsClearing] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [saveNotice, setSaveNotice] = useState<{ message: string; isError: boolean } | null>(null);
  const [outreachTarget, setOutreachTarget] = useState<{
    isOpen: boolean;
    name: string;
    phone: string;
    category: 'red_list_1' | 'red_list_2' | 'critical' | 'first_timer' | 'custom';
    consecutiveMissed: number;
    cellGroup?: string;
    lastAttended?: string;
  }>({
    isOpen: false,
    name: '',
    phone: '',
    category: 'red_list_1',
    consecutiveMissed: 1
  });

  // Local state for interactive status overrides
  const [presentMembers, setPresentMembers] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    selectedSessionRecords.forEach((rec) => {
      initial[rec.memberId] = rec.status === 'Present';
    });
    return initial;
  });

  useEffect(() => {
    const initial: Record<string, boolean> = {};
    selectedSessionRecords.forEach((rec) => {
      initial[rec.memberId] = rec.status === 'Present';
    });
    setPresentMembers(initial);
  }, [serviceDate, serviceName, serviceCategory, visibleAttendance]);

  const handlePresentChange = (memberId: string, isPresent: boolean) => {
    setPresentMembers((prev) => ({ ...prev, [memberId]: isPresent }));
    setHasUnsavedChanges(true);
  };

  const handleMarkAllPresent = () => {
    setPresentMembers((prev) => {
      const updated = { ...prev };
      displayedMembers.forEach((member) => {
        updated[member.id] = true;
      });
      return updated;
    });
    setHasUnsavedChanges(true);
  };

  const handleMarkAllAbsent = () => {
    setPresentMembers((prev) => {
      const updated = { ...prev };
      displayedMembers.forEach((member) => {
        updated[member.id] = false;
      });
      return updated;
    });
    setHasUnsavedChanges(true);
  };

  React.useEffect(() => {
    if (!hasUnsavedChanges) return;
    const protectUnsavedChanges = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener('beforeunload', protectUnsavedChanges);
    return () => window.removeEventListener('beforeunload', protectUnsavedChanges);
  }, [hasUnsavedChanges]);

  const handleSave = async () => {
    if (displayedMembers.length === 0) {
      setSaveNotice({ message: 'There is no data to save.', isError: true });
      setTimeout(() => setSaveNotice(null), 4000);
      return;
    }
    if (!serviceDate) {
      setSaveNotice({ message: 'Select a service date.', isError: true });
      return;
    }
    if (isFutureDate(serviceDate)) {
      setSaveNotice({ message: 'Service date cannot be in the future.', isError: true });
      return;
    }

    const isUpdating = selectedSessionRecords.length > 0;
    setIsSaving(true);
    setSaveNotice(null);

    const records = displayedMembers.map((m) => {
      return {
        memberId: m.id,
        status: presentMembers[m.id] ? 'Present' as const : 'Absent' as const,
        date: serviceDate
      };
    });

    const result = await batchSaveAttendance(records, serviceName, serviceCategory);
    setIsSaving(false);

    if (result.success) {
      setSaveNotice({ message: isUpdating ? 'Attendance updated successfully.' : 'Record saved successfully.', isError: false });
      setHasUnsavedChanges(false);
    } else {
      setSaveNotice({ message: result.error || 'Unable to save the record. Please try again.', isError: true });
    }
    setTimeout(() => setSaveNotice(null), 4000);
  };

  // Filter members according to search and (if pastor) cell filter
  const displayedMembers = visibleMembers.filter((m) => {
    if (m.status === 'Pending Verification') return false;
    const matchesSearch =
      `${m.firstName} ${m.lastName}`.toLowerCase().includes(searchTerm.toLowerCase()) ||
      m.phone.includes(searchTerm);
    const matchesCell = cellFilter === 'all' || m.cellGroup === cellFilter;
    return matchesSearch && matchesCell;
  });

  const clearableSessionRecords = selectedSessionRecords.filter((record) =>
    cellFilter === 'all' ||
    visibleMembers.some((member) => member.id === record.memberId && member.cellGroup === cellFilter)
  );

  const handleClearSession = async () => {
    if (clearableSessionRecords.length === 0) return;
    const discardDraft = hasUnsavedChanges ? ' Unsaved checkbox changes will also be discarded.' : '';
    const confirmed = window.confirm(
      `Permanently clear ${clearableSessionRecords.length} saved attendance mark(s) for ${serviceName} on ${serviceDate}?${discardDraft} This cannot be undone.`
    );
    if (!confirmed) return;

    setIsClearing(true);
    setSaveNotice(null);
    const result = await clearAttendanceSession(
      serviceDate,
      serviceName,
      serviceCategory,
      Array.from(new Set(clearableSessionRecords.map((record) => record.memberId)))
    );
    setIsClearing(false);

    if (result.success && (result.count || 0) > 0) {
      setHasUnsavedChanges(false);
      setSaveNotice({ message: `Cleared ${result.count} saved attendance mark(s).`, isError: false });
    } else {
      setSaveNotice({
        message: result.error || 'No saved attendance marks were removed. Refresh and try again.',
        isError: true
      });
    }
    setTimeout(() => setSaveNotice(null), 4000);
  };

  // Calculate metrics
  const totalCount = displayedMembers.length;
  const presentCount = displayedMembers.filter(
    (m) => presentMembers[m.id] === true
  ).length;
  const absentCount = displayedMembers.filter(
    (m) => presentMembers[m.id] !== true
  ).length;
  const rate = totalCount > 0 ? Math.round((presentCount / totalCount) * 100) : 0;
  const genderSummary = getGenderSummary(displayedMembers);
  const presentGender = getGenderSummary(displayedMembers.filter((member) => presentMembers[member.id]));
  const absentGender = getGenderSummary(displayedMembers.filter((member) => !presentMembers[member.id]));

  // Cells list for Pastor filter
  const uniqueCells = Array.from(new Set(visibleMembers.map((m) => m.cellGroup)));

  // Helper map for member risk labels in main table
  const redListMap = new Map(redListMembers.map((r) => [r.memberId, r]));
  const criticalMap = new Map(criticalAbsenteeMembers.map((r) => [r.memberId, r]));
  const visibleMemberMap = new Map(visibleMembers.map((member) => [member.id, member]));
  const activeRiskReports = activeTab === 'red_list' ? redListMembers : criticalAbsenteeMembers;
  const riskGenderSummary = getGenderSummary(activeRiskReports
    .map((record) => visibleMemberMap.get(record.memberId))
    .filter((member): member is (typeof visibleMembers)[number] => member !== undefined));

  const handleExport = async (format: 'excel' | 'pdf') => {
    const reportMembers = activeTab === 'roster'
      ? displayedMembers
      : (activeTab === 'red_list' ? redListMembers : criticalAbsenteeMembers)
        .map((record) => visibleMemberMap.get(record.memberId))
        .filter((member): member is (typeof visibleMembers)[number] => member !== undefined);
    const stats = getGenderSummary(reportMembers);
    const summary: ReportExport['summary'] = [
      ['Total members', stats.total],
      ['Male', stats.male],
      ['Female', stats.female],
      ['Not specified', stats.unspecified],
      ['Male share of known gender', stats.maleShare],
      ['Female share of known gender', stats.femaleShare],
      ['Male-to-female ratio', stats.maleToFemale],
      ['Service date', serviceDate],
      ['Service session', serviceName]
    ];
    let columns: string[];
    let rows: ReportExport['rows'];
    let title: string;
    if (activeTab === 'roster') {
      summary.push(
        ['Present', reportMembers.filter((member) => presentMembers[member.id]).length],
        ['Absent', reportMembers.filter((member) => !presentMembers[member.id]).length],
        ['Attendance rate', `${rate}%`],
        ['Male present', presentGender.male],
        ['Female present', presentGender.female],
        ['Male absent', absentGender.male],
        ['Female absent', absentGender.female]
      );
      title = 'Church Service Attendance';
      columns = ['Member ID', 'Member name', 'Telephone', 'Shepherd group', 'Shepherd', 'Spiritual stage', 'Gender', 'Service date', 'Service session', 'Status'];
      rows = reportMembers.map((member) => [
        member.id,
        `${member.firstName} ${member.lastName}`,
        formatGhanaianPhone(member.phone),
        member.cellGroup,
        member.currentShepherdName || '',
        member.spiritualStage,
        member.gender || 'Not specified',
        serviceDate,
        serviceName,
        presentMembers[member.id] ? 'Present' : 'Absent'
      ]);
    } else {
      const absenceReports = activeTab === 'red_list' ? redListMembers : criticalAbsenteeMembers;
      title = activeTab === 'red_list' ? 'Church Attendance Red List' : 'Church Critical Absentees';
      columns = ['Member name', 'Telephone', 'Shepherd group', 'Shepherd', 'Gender', 'Missed Sundays', 'Last attended', 'Category', 'Recommended action'];
      rows = absenceReports.map((record) => [
        record.memberName,
        formatGhanaianPhone(record.phone),
        record.cellGroup,
        record.shepherdName,
        visibleMemberMap.get(record.memberId)?.gender || 'Not specified',
        record.missedSundays.join(', '),
        record.lastAttendedSunday || 'Not recorded',
        record.stageLabel,
        record.actionPrompt
      ]);
      summary.push(['Members needing follow-up', reportMembers.length]);
    }

    try {
      const report = {
        title,
        filename: `CPI_${title.replace(/[^a-zA-Z0-9]+/g, '_')}_${serviceDate}`,
        columns,
        rows,
        summary
      };
      if (format === 'excel') await exportReportExcel(report);
      else await exportReportPdf(report);
    } catch (exportError) {
      setSaveNotice({ message: `Export failed: ${exportError instanceof Error ? exportError.message : 'Unable to create the report.'}`, isError: true });
    }
  };

  return (
    <div className={embedded ? 'space-y-5' : 'p-4 sm:p-6 space-y-5 max-w-7xl mx-auto'}>
      {/* Top Header - Shortened concise sub-description */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        {!embedded && <div>
          <h2 className="text-xl font-bold text-[#FFFFFF] tracking-tight">
            {isPastor ? 'Service Attendance & Red List' : 'Cell Service Attendance & Red List'}
          </h2>
          <p className="text-xs text-[#FFFFFF]/78 mt-0.5">
            {isPastor ? 'Sunday roll & absence tracking' : `${currentUser.assignedCell || 'Cell'} Sunday roll`}
          </p>
        </div>}

        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center sm:justify-end">
          <button type="button" onClick={() => void handleExport('excel')} className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#111D35] px-3 py-2 text-xs font-semibold text-[#FFFFFF] cursor-pointer sm:w-auto">
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Export Excel</span>
          </button>
          <button type="button" onClick={() => void handleExport('pdf')} className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#111D35] px-3 py-2 text-xs font-semibold text-[#FFFFFF] cursor-pointer sm:w-auto">
            <Download className="w-3.5 h-3.5" />
            <span>Download PDF</span>
          </button>
          <button
            data-tour="attendance-save"
            type="button"
            onClick={handleSave}
            disabled={isSaving || isClearing}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-[#FFFFFF] shadow-md shadow-black/40 transition-colors hover:bg-[#1D4ED8] disabled:opacity-50 cursor-pointer sm:w-auto"
          >
            {isSaving ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            <span>{isSaving ? 'Saving...' : hasUnsavedChanges && selectedSessionRecords.length === 0 ? 'Save Attendance *' : 'Save Attendance'}</span>
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving || isClearing || selectedSessionRecords.length === 0}
            title={selectedSessionRecords.length === 0 ? 'Select a past recorded date to update' : 'Update this recorded attendance session'}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#2563EB]/60 bg-[#17212D] hover:bg-[#2563EB] px-4 py-2 text-xs font-semibold text-[#FFFFFF] transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer sm:w-auto"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSaving ? 'animate-spin' : ''}`} />
            <span>{hasUnsavedChanges && selectedSessionRecords.length > 0 ? 'Update Attendance *' : 'Update Attendance'}</span>
          </button>
          {clearableSessionRecords.length > 0 && (
            <button
              type="button"
              onClick={() => void handleClearSession()}
              disabled={isSaving || isClearing}
              className="col-span-2 flex w-full items-center justify-center gap-2 rounded-lg  border-[#FFFFFF]/30 bg-[#0F172A] px-3 py-2 text-xs font-semibold text-[#FFFFFF] hover:bg-[#0F172A] cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 sm:col-span-1 sm:w-auto"
            >
              <Trash2 className="h-4 w-4" />
              {isClearing ? 'Clearing…' : 'Clear session'}
            </button>
          )}
        </div>
      </div>

      {saveNotice && (
        <div data-feedback={saveNotice.isError ? 'error' : 'success'} className={`flex items-center gap-2 rounded-lg  px-4 py-3 text-xs font-semibold ${
          saveNotice.isError ? 'border-[#FFFFFF]/20 bg-[#111D35] text-[#FFFFFF]' : 'border-[#FFFFFF]/20 bg-[#111D35] text-[#2563EB]'
        }`}>
          {saveNotice.isError ? <AlertCircle className="w-4 h-4 shrink-0 text-[#FFFFFF]" /> : <CheckCircle2 className="w-4 h-4 shrink-0 text-[#2563EB]" />}
          <span>{saveNotice.message}</span>
        </div>
      )}

      {/* Primary Tab Switcher: Service Roster vs Red List vs Critical Absentee List */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
        <button
          type="button"
          onClick={() => setActiveTab('roster')}
          className={`flex w-full items-center justify-start gap-2 rounded-lg px-4 py-2.5 text-left text-xs font-bold transition-colors cursor-pointer ${
            activeTab === 'roster'
              ? 'bg-[#2563EB] text-[#FFFFFF]'
                : 'bg-[#0F172A] text-[#FFFFFF]/78 hover:text-[#FFFFFF]'
          }`}
        >
          <CalendarCheck className="w-4 h-4" />
          <span className="min-w-0 flex-1">Sunday Service Roll ({displayedMembers.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('red_list')}
          className={`flex w-full items-center justify-start gap-2 rounded-lg px-4 py-2.5 text-left text-xs font-bold transition-colors cursor-pointer ${
            activeTab === 'red_list'
              ? 'bg-[#2563EB] text-[#FFFFFF]'
                : 'bg-[#0F172A] text-[#FFFFFF]/78 hover:text-[#FFFFFF]'
          }`}
        >
          <AlertTriangle className="w-4 h-4 text-[#FFFFFF]" />
          <span className="min-w-0 flex-1">Red List — 1-2 Missed Sundays</span>
          <span className="ml-auto px-2 py-0.5 text-[10px] font-mono font-black bg-[#2563EB] text-[#FFFFFF]">
            {redListMembers.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('critical_absentee')}
          className={`flex w-full items-center justify-start gap-2 rounded-lg px-4 py-2.5 text-left text-xs font-bold transition-colors cursor-pointer ${
            activeTab === 'critical_absentee'
              ? 'bg-[#2563EB] text-[#FFFFFF]'
                : 'bg-[#0F172A] text-[#FFFFFF]/78 hover:text-[#FFFFFF]'
          }`}
        >
          <UserX className="w-4 h-4 text-[#FFFFFF]" />
          <span className="min-w-0 flex-1">Critical Absentee — 3+ Missed</span>
          <span className="ml-auto px-2 py-0.5 text-[10px] font-mono font-black bg-[#2563EB] text-[#FFFFFF]">
            {criticalAbsenteeMembers.length}
          </span>
        </button>
      </div>

      {activeTab !== 'roster' && (
        <div className="rounded-lg  border-white/10 bg-[#0F172A] px-4 py-3 text-xs text-[#FFFFFF]/78">
          Gender totals on this list: {riskGenderSummary.male} male ({riskGenderSummary.maleShare}), {riskGenderSummary.female} female ({riskGenderSummary.femaleShare}), {riskGenderSummary.unspecified} not specified. M:F {riskGenderSummary.maleToFemale}.
        </div>
      )}

      {/* TAB 1: SERVICE ROSTER MARK-UP */}
      {activeTab === 'roster' && (
        <div className="space-y-6">
          {/* KPI Cards */}
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <div className="rounded-xl  border-white/5 bg-[#0F172A] p-4">
              <p className="text-[10px] text-[#FFFFFF]/78 uppercase tracking-wider">Total Members</p>
              <p className="text-xl font-bold text-[#FFFFFF] mt-1">{totalCount}</p>
            </div>
            <div className="rounded-xl  border-white/5 bg-[#0F172A] p-4">
              <p className="text-[10px] text-[#2563EB] uppercase tracking-wider">Present</p>
              <p className="text-xl font-bold text-[#2563EB] mt-1">{presentCount}</p>
            </div>
            <div className="rounded-xl  border-white/5 bg-[#0F172A] p-4">
              <p className="text-[10px] text-[#FFFFFF] uppercase tracking-wider">Absent Today</p>
              <p className="text-xl font-bold text-[#FFFFFF] mt-1">{absentCount}</p>
            </div>
            <div className="rounded-xl  border-white/5 bg-[#0F172A] p-4">
              <p className="text-[10px] text-[#2563EB] uppercase tracking-wider">Attendance Rate</p>
              <p className="text-xl font-bold text-[#2563EB] mt-1">{rate}%</p>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-white/20 bg-[#0F172A] p-4">
            <CalendarCheck className="w-5 h-5 text-[#2563EB]" />
            <span className="font-semibold text-[#FFFFFF]">{serviceName.trim() || 'Sunday Service'} Attendance</span>
          </div>

          {/* Past Recorded Attendance Dates */}
          <div className="rounded-xl border border-white/20 bg-[#111D35] p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs font-bold text-[#FFFFFF] uppercase tracking-wider">
                Past Recorded Attendance Dates ({pastSessions.length})
              </span>
              <span className="text-[11px] text-[#FFFFFF]/70">
                Click any date to load and update that session
              </span>
            </div>
            {pastSessions.length === 0 ? (
              <p className="text-xs text-[#FFFFFF]/65">
                No past attendance sessions recorded yet.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2 max-h-28 overflow-y-auto">
                {pastSessions.map((session) => {
                  const isCurrent = isSameAttendanceSession(
                    { serviceDate: session.serviceDate, serviceName: session.serviceName, serviceCategory },
                    { serviceDate, serviceName, serviceCategory }
                  );
                  return (
                    <button
                      key={`${session.serviceDate}-${session.serviceName}`}
                      type="button"
                      onClick={() => {
                        setServiceDate(session.serviceDate);
                        handleServiceNameChange(session.serviceName);
                        setHasUnsavedChanges(false);
                        setSaveNotice(null);
                      }}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer flex items-center gap-2 ${
                        isCurrent
                          ? 'border-[#2563EB] bg-[#2563EB] text-[#FFFFFF] shadow-sm'
                          : 'border-white/20 bg-[#17212D] text-[#FFFFFF]/85 hover:border-white/40 hover:bg-white/10'
                      }`}
                    >
                      <span className="font-mono">{session.serviceDate}</span>
                      <span className="opacity-80">· {session.serviceName}</span>
                      <span className={`rounded px-1.5 py-0.5 text-[10px] font-mono ${isCurrent ? 'bg-black/25 text-white' : 'bg-[#0F172A] text-[#60A5FA]'}`}>
                        {session.present}/{session.total}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Controls: Date, Service, Search, and optional Cell Filter */}
          <div data-tour="attendance-service-name" className="grid grid-cols-1 gap-3 rounded-xl  border-white/10 bg-[#0F172A] p-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="min-w-0">
              <label className="text-[10px] font-semibold text-[#FFFFFF]/78 block mb-1">Service Date</label>
              <input
                type="date"
                value={serviceDate}
                onChange={(e) => setServiceDate(e.target.value)}
                className="w-full min-w-0 max-w-full rounded-lg px-3 py-2 bg-[#0F172A] text-xs text-[#FFFFFF]/78 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
            </div>

            <div>
              <label htmlFor="attendance-service-name" className="text-[10px] font-semibold text-[#FFFFFF]/78 block mb-1">Service Name (Editable)</label>
              <input
                id="attendance-service-name"
                type="text"
                value={serviceName}
                onChange={(e) => handleServiceNameChange(e.target.value)}
                placeholder="Sunday Service"
                maxLength={80}
                className="w-full rounded-lg border border-white/20 bg-[#17212D] px-3 py-2 text-sm text-[#FFFFFF] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
            </div>

            {isPastor && (
              <div>
                <label className="text-[10px] font-semibold text-[#FFFFFF]/78 block mb-1">Shepherd Group</label>
                <select
                  value={cellFilter}
                  onChange={(e) => setCellFilter(e.target.value)}
                  className="w-full rounded-lg px-3 py-2 bg-[#0F172A] text-xs text-[#FFFFFF]/78 focus:outline-none focus:ring-2 focus:ring-[#2563EB] cursor-pointer"
                >
                  <option value="all">All Shepherd Groups</option>
                  {uniqueCells.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="min-w-0 sm:col-span-2 lg:col-span-1">
              <label className="text-[10px] font-semibold text-[#FFFFFF]/78 block mb-1">Search Member</label>
              <div className="relative">
                <input
                  type="text"
                  placeholder="Search by name or phone..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full rounded-lg px-3 py-2 bg-[#0F172A] text-xs text-[#FFFFFF]/78 placeholder-[#FFFFFF]/78 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
              </div>
            </div>
            <p className="text-xs text-[#FFFFFF]/78 sm:col-span-2 lg:col-span-4" role="status">
              {selectedSessionRecords.length > 0
                ? `Editing saved attendance for ${serviceDate} · ${serviceName}. Change the marks and choose Update Attendance.`
                : `No saved attendance for ${serviceDate} · ${serviceName}.`}
            </p>
          </div>

          {/* Clean Attendance Checklist (Names + Checkboxes) */}
          <section className="space-y-4 rounded-xl  border-white/10 bg-[#0F172A] p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3  border-white/10 pb-3">
              <span className="text-xs font-bold uppercase tracking-wider text-[#FFFFFF]/78">
                Attendance Roll ({displayedMembers.length})
              </span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleMarkAllPresent}
                  className="rounded-lg bg-[#2563EB] px-3 py-1.5 text-xs font-semibold text-[#FFFFFF] cursor-pointer"
                >
                  Mark All Present
                </button>
                <button
                  type="button"
                  onClick={handleMarkAllAbsent}
                  className="rounded-lg  border-white/20 bg-[#0F172A] px-3 py-1.5 text-xs font-semibold text-[#FFFFFF]/78 hover:text-[#FFFFFF] cursor-pointer"
                >
                  Mark All Absent
                </button>
              </div>
            </div>

            {displayedMembers.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#FFFFFF]/78">No data recorded yet</p>
            ) : (
              <div className=" divide-white/10">
                {displayedMembers.map((member) => {
                  const isPresent = presentMembers[member.id] === true;
                  const fullName = member.lastName === '-' ? member.firstName : `${member.firstName} ${member.lastName}`;
                  return (
                    <div key={member.id} className="flex min-w-0 flex-nowrap items-center justify-between gap-3 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-[#FFFFFF] uppercase">{fullName}</p>
                        <p className="mt-0.5 truncate text-xs text-[#FFFFFF]/78">
                          {member.cellGroup !== 'Unassigned' ? member.cellGroup : (member.city || 'Unassigned')}
                        </p>
                      </div>
                      <label className={`flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-bold cursor-pointer ${
                        isPresent
                          ? 'bg-[#2563EB] text-[#FFFFFF]'
                          : ' border-white/20 bg-[#0F172A] text-[#FFFFFF]/78'
                      }`}>
                        <input
                          type="checkbox"
                          checked={isPresent}
                          onChange={(event) => handlePresentChange(member.id, event.target.checked)}
                          className="h-4 w-4 accent-[#2563EB] cursor-pointer"
                          aria-label={`Present: ${fullName}`}
                        />
                        <span>{isPresent ? 'Present' : 'Absent'}</span>
                      </label>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 2: RED LIST (1 or 2 Missed Sundays) */}
      {activeTab === 'red_list' && (
        <div className="space-y-6">
          {/* Explanation Banner */}
          <div className="rounded-xl  border-[#FFFFFF]/20 p-5 bg-[#0F172A] text-[#FFFFFF] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-[#FFFFFF]" />
              <div>
                <h3 className="font-extrabold text-[#FFFFFF] text-sm">
                  Sunday Red List
                </h3>
                <p className="text-xs text-[#FFFFFF]/78 mt-0.5">
                  Members who missed 1 or 2 consecutive Sundays
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="px-3 py-1 bg-[#2563EB] text-[#FFFFFF] text-xs font-black">
                {redListMembers.length} on Red List
              </span>
            </div>
          </div>

          {/* Red List Table */}
          <div className="overflow-hidden rounded-xl  border-white/5 bg-[#0F172A]">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className=" border-white/10 bg-[#0F172A] text-[10px] uppercase tracking-wider text-[#FFFFFF]/78 font-extrabold">
                    <th className="py-3 px-4">Member Name</th>
                    <th className="py-3 px-4">Contact</th>
                    <th className="py-3 px-4">Shepherd Group</th>
                    <th className="py-3 px-4">Consecutive Misses</th>
                    <th className="py-3 px-4">Last Attended Sunday</th>
                    <th className="py-3 px-4">Recommended Action</th>
                    <th className="py-3 px-4 text-right">Quick Action</th>
                  </tr>
                </thead>
                <tbody className=" divide-white/5">
                  {redListMembers.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-[#2563EB] font-bold">
                        <CheckCircle2 className="w-8 h-8 mx-auto mb-2 opacity-80" />
                        Praise God! Zero members currently on the Sunday Red List.
                      </td>
                    </tr>
                  ) : (
                    redListMembers.map((record) => (
                      <tr key={record.memberId} className="hover:bg-[#0F172A] transition-colors">
                        <td className="py-3.5 px-4">
                          <p className="font-bold text-[#FFFFFF] text-sm uppercase">
                            {record.memberName}
                          </p>
                          <p className="text-[10px] font-mono text-[#FFFFFF]/78">{record.memberId}</p>
                        </td>

                        <td className="py-3.5 px-4 font-mono text-[#FFFFFF]/78">
                          <a
                            href={`tel:${getCleanDialPhone(record.phone)}`}
                            className="flex items-center gap-1.5 text-[#2563EB] hover:underline"
                          >
                            <Phone className="w-3 h-3" />
                            <span>{formatGhanaianPhone(record.phone)}</span>
                          </a>
                        </td>

                        <td className="py-3.5 px-4">
                          <p className="font-semibold text-[#FFFFFF]/78">{record.cellGroup}</p>
                          <p className="text-[10px] text-[#FFFFFF]/78 flex items-center gap-1">
                            <Shield className="w-3 h-3 text-[#2563EB]" />
                            <span>{record.shepherdName}</span>
                          </p>
                        </td>

                        <td className="py-3.5 px-4">
                          {record.consecutiveMissedSundays === 1 ? (
                            <span className="px-2.5 py-1 text-[10px] font-extrabold bg-[#0F172A] text-[#FFFFFF] inline-flex items-center gap-1">
                              <span className="w-1.5 h-1.5 bg-[#FFFFFF]" />
                              1 Missed Sunday (Watch)
                            </span>
                          ) : (
                            <span className="px-2.5 py-1 text-[10px] font-extrabold bg-[#0F172A] text-[#FFFFFF] inline-flex items-center gap-1">
                              <span className="w-1.5 h-1.5 bg-[#FFFFFF]" />
                              2 Consecutive Misses (Urgent)
                            </span>
                          )}
                          <p className="text-[10px] text-[#FFFFFF]/78 mt-1">
                            Missed: {record.missedSundays.join(', ')}
                          </p>
                        </td>

                        <td className="py-3.5 px-4 text-[#FFFFFF]/78">
                          <span className="font-mono text-[#FFFFFF] font-bold">
                            {record.lastAttendedSunday || 'Not Recorded'}
                          </span>
                        </td>

                        <td className="py-3.5 px-4">
                          <p className="text-xs text-[#FFFFFF] font-medium">
                            {record.actionPrompt}
                          </p>
                        </td>

                        <td className="py-3.5 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                setOutreachTarget({
                                  isOpen: true,
                                  name: record.memberName,
                                  phone: formatGhanaianPhone(record.phone),
                                  category: record.consecutiveMissedSundays === 1 ? 'red_list_1' : 'red_list_2',
                                  consecutiveMissed: record.consecutiveMissedSundays,
                                  cellGroup: record.cellGroup,
                                  lastAttended: record.lastAttendedSunday
                                })
                              }
                              className="px-3 py-1.5 bg-[#2563EB] hover:bg-[#2563EB] text-[#FFFFFF] text-xs font-bold cursor-pointer transition-colors inline-flex items-center gap-1 shadow-sm"
                              title="Send WhatsApp or SMS outreach message"
                            >
                              <MessageSquare className="w-3.5 h-3.5" />
                              <span>WhatsApp</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setPresentMembers((prev) => ({ ...prev, [record.memberId]: true }));
                                setHasUnsavedChanges(true);
                              }}
                              className="px-3 py-1.5 bg-[#2563EB] hover:bg-[#2563EB] text-[#FFFFFF] text-xs font-extrabold cursor-pointer transition-colors inline-flex items-center gap-1 shadow-sm"
                              title="Mark present for latest Sunday to immediately clear from Red List"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>Mark Present</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: CRITICAL ABSENTEE LIST (3+ Missed Sundays in a row) */}
      {activeTab === 'critical_absentee' && (
        <div className="space-y-6">
          {/* Explanation Banner */}
          <div className="p-5 bg-[#0F172A] text-[#FFFFFF] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <UserX className="w-5 h-5 shrink-0 mt-0.5 text-[#FFFFFF]" />
              <div>
                <h3 className="font-extrabold text-[#FFFFFF] text-sm">
                  Critical Absentee Roster
                </h3>
                <p className="text-xs text-[#FFFFFF]/78 mt-0.5">
                  Members who missed 3 or more consecutive Sundays
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="px-3 py-1 bg-[#2563EB] text-[#FFFFFF] text-xs font-black">
                {criticalAbsenteeMembers.length} Critical
              </span>
            </div>
          </div>

          {/* Critical Absentee Table */}
          <div className="overflow-hidden rounded-xl  border-white/5 bg-[#0F172A]">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className=" border-white/10 bg-[#0F172A] text-[10px] uppercase tracking-wider text-[#FFFFFF]/78 font-extrabold">
                    <th className="py-3 px-4">Member Name</th>
                    <th className="py-3 px-4">Contact</th>
                    <th className="py-3 px-4">Shepherd Group</th>
                    <th className="py-3 px-4">Consecutive Sunday Absences</th>
                    <th className="py-3 px-4">Last Attended Sunday</th>
                    <th className="py-3 px-4">Pastoral Action</th>
                    <th className="py-3 px-4 text-right">Intervention</th>
                  </tr>
                </thead>
                <tbody className=" divide-white/5">
                  {criticalAbsenteeMembers.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-[#2563EB] font-bold">
                        <CheckCircle2 className="w-8 h-8 mx-auto mb-2 opacity-80" />
                        Zero members currently on the Critical Absentee List!
                      </td>
                    </tr>
                  ) : (
                    criticalAbsenteeMembers.map((record) => (
                      <tr key={record.memberId} className="hover:bg-[#0F172A] transition-colors">
                        <td className="py-3.5 px-4">
                          <p className="font-bold text-[#FFFFFF] text-sm uppercase">
                            {record.memberName}
                          </p>
                          <p className="text-[10px] font-mono text-[#FFFFFF]/78">{record.memberId}</p>
                        </td>

                        <td className="py-3.5 px-4 font-mono text-[#FFFFFF]/78">
                          <a
                            href={`tel:${getCleanDialPhone(record.phone)}`}
                            className="flex items-center gap-1.5 text-[#2563EB] hover:underline"
                          >
                            <Phone className="w-3 h-3" />
                            <span>{formatGhanaianPhone(record.phone)}</span>
                          </a>
                        </td>

                        <td className="py-3.5 px-4">
                          <p className="font-semibold text-[#FFFFFF]/78">{record.cellGroup}</p>
                          <p className="text-[10px] text-[#FFFFFF]/78 flex items-center gap-1">
                            <Shield className="w-3 h-3 text-[#2563EB]" />
                            <span>{record.shepherdName}</span>
                          </p>
                        </td>

                        <td className="py-3.5 px-4">
                          <span className="px-2.5 py-1 text-[10px] font-extrabold bg-[#0F172A] text-[#FFFFFF] inline-flex items-center gap-1">
                            <span className="w-1.5 h-1.5 bg-[#FFFFFF]" />
                            {record.consecutiveMissedSundays} Consecutive Sundays Missed
                          </span>
                          <p className="text-[10px] text-[#FFFFFF]/78 mt-1">
                            Missed: {record.missedSundays.join(', ')}
                          </p>
                        </td>

                        <td className="py-3.5 px-4 text-[#FFFFFF]/78">
                          <span className="font-mono text-[#FFFFFF] font-bold">
                            {record.lastAttendedSunday || 'Over 1 Month Ago'}
                          </span>
                        </td>

                        <td className="py-3.5 px-4">
                          <p className="text-xs text-[#FFFFFF] font-medium">
                            {record.actionPrompt}
                          </p>
                        </td>

                        <td className="py-3.5 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                setOutreachTarget({
                                  isOpen: true,
                                  name: record.memberName,
                                  phone: formatGhanaianPhone(record.phone),
                                  category: 'critical',
                                  consecutiveMissed: record.consecutiveMissedSundays,
                                  cellGroup: record.cellGroup,
                                  lastAttended: record.lastAttendedSunday
                                })
                              }
                              className="px-3 py-1.5 bg-[#2563EB] hover:bg-[#2563EB] text-[#FFFFFF] text-xs font-bold cursor-pointer transition-colors inline-flex items-center gap-1 shadow-sm"
                              title="Send pastoral WhatsApp or SMS outreach message"
                            >
                              <MessageSquare className="w-3.5 h-3.5" />
                              <span>WhatsApp</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setPresentMembers((prev) => ({ ...prev, [record.memberId]: true }));
                                setHasUnsavedChanges(true);
                              }}
                              className="px-3 py-1.5 bg-[#2563EB] hover:bg-[#2563EB] text-[#FFFFFF] text-xs font-extrabold cursor-pointer transition-colors inline-flex items-center gap-1 shadow-sm"
                              title="Mark re-engaged and present to restore to Good Standing"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>Restore to Active</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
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
        lastAttended={outreachTarget.lastAttended}
      />
    </div>
  );
};
