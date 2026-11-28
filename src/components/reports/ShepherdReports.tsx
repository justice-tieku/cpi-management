import React, { useState } from 'react';
import {
  CheckCircle2,
  AlertCircle,
  Send,
  Plus,
  FileCheck,
  Download,
  FileSpreadsheet,
  Filter,
  BookOpen,
  TrendingUp,
  Users,
  Clock
} from 'lucide-react';
import { useCMS } from '../../context/CMSContext';
import { exportReportExcel, exportReportPdf, ReportExport } from '../../utils/reportExport';

export const ShepherdReports: React.FC = () => {
  const { currentUser, shepherdReports, submitReport, approveReport } = useCMS();
  const [narrativeInput, setNarrativeInput] = useState('');
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [submittedNotice, setSubmittedNotice] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [exportError, setExportError] = useState('');
  const [filterPeriod, setFilterPeriod] = useState('all');
  const [filterShepherd, setFilterShepherd] = useState('all');

  const isPastor = currentUser.role === 'pastor';
  const currentMonthLabel = new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  const displayedReports = isPastor
    ? shepherdReports
    : shepherdReports.filter((r) => r.shepherdId === currentUser.id);

  // Available filter options derived from actual reports
  const availablePeriods = Array.from(
    new Set(displayedReports.map((r) => r.period || currentMonthLabel))
  ).sort((a, b) => new Date(b).getTime() - new Date(a).getTime());

  const availableShepherds = isPastor
    ? Array.from(new Set(displayedReports.map((r) => r.shepherdName))).sort()
    : [];

  const filteredReports = displayedReports.filter((r) => {
    const periodMatch = filterPeriod === 'all' || (r.period || currentMonthLabel) === filterPeriod;
    const shepherdMatch = filterShepherd === 'all' || r.shepherdName === filterShepherd;
    return periodMatch && shepherdMatch;
  });

  // Summary stats
  const totalSubmitted = filteredReports.filter((r) => r.status === 'Submitted').length;
  const totalApproved = filteredReports.filter((r) => r.status === 'Approved').length;
  const totalDraft = filteredReports.filter((r) => r.status === 'Draft').length;
  const avgAttendance = filteredReports.length > 0
    ? Math.round(filteredReports.reduce((s, r) => s + (r.attendanceAvgRate || 0), 0) / filteredReports.length)
    : 0;

  const handleExport = async (format: 'excel' | 'pdf') => {
    setExportError('');
    const report: ReportExport = {
      title: `Shepherd Reports${filterPeriod !== 'all' ? ` — ${filterPeriod}` : ''}`,
      filename: `CPI_Shepherd_Reports_${filterPeriod !== 'all' ? filterPeriod.replace(/\s/g, '_') : new Date().toISOString().slice(0, 10)}`,
      columns: ['Shepherd', 'Care Group', 'Period', 'Flock Size', 'Avg Attendance %', 'Follow-ups Done', 'Overdue Tasks', 'Status', 'Submitted On', 'Narrative Summary'],
      rows: filteredReports.map((item) => [
        item.shepherdName,
        item.cellName,
        item.period,
        item.assignedSoulsCount,
        `${item.attendanceAvgRate}%`,
        item.followUpsCompleted,
        item.overdueTasks,
        item.status,
        item.submittedAt || 'Pending',
        item.narrative
      ]),
      summary: [
        ['Period Filter', filterPeriod === 'all' ? 'All Periods' : filterPeriod],
        ['Total Reports', filteredReports.length],
        ['Submitted', totalSubmitted],
        ['Approved', totalApproved],
        ['Average Attendance', `${avgAttendance}%`]
      ]
    };
    try {
      if (format === 'excel') await exportReportExcel(report);
      else await exportReportPdf(report);
    } catch (error) {
      setExportError(error instanceof Error ? error.message : 'Unable to create the report.');
    }
  };

  const handleShepherdSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!narrativeInput.trim()) {
      setStatusError('Report narrative is required.');
      return;
    }
    if (narrativeInput.trim().length > 5000) {
      setStatusError('Report is too long. Keep it under 5000 characters.');
      return;
    }

    setStatusError(null);
    setIsSubmitting(true);

    try {
      const res = await submitReport(`RPT-${Date.now()}`, narrativeInput.trim());
      if (res.success) {
        setSubmittedNotice(true);
        setTimeout(() => {
          setSubmittedNotice(false);
          setShowSubmitModal(false);
          setNarrativeInput('');
        }, 1500);
      } else {
        setStatusError(res.error || 'Unable to save the record. Please try again.');
      }
    } catch (err: any) {
      setStatusError('Unable to save the record. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="p-6 md:p-8 space-y-6 max-w-7xl mx-auto">

      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-5 bg-[#111d44]">
        <div>
          <span className="text-[11px] font-semibold text-[#00f0ff] uppercase tracking-wider block">
            Pastoral Records
          </span>
          <h2 className="text-xl font-bold text-white tracking-tight mt-0.5">Monthly Reports</h2>
          <p className="text-xs text-[#a6c4eb] mt-0.5">
            {isPastor ? 'All shepherd submissions — review and approve' : 'Your monthly flock care report'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => void handleExport('excel')}
            className="px-3.5 py-2 bg-white text-xs text-black flex items-center gap-2 cursor-pointer hover:bg-gray-100 transition-colors">
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Export Excel</span>
          </button>
          <button type="button" onClick={() => void handleExport('pdf')}
            className="px-3.5 py-2 bg-[#111d44] border border-[#a6c4eb]/30 text-xs text-[#a6c4eb] flex items-center gap-2 cursor-pointer hover:text-white transition-colors">
            <Download className="w-3.5 h-3.5" />
            <span>Download PDF</span>
          </button>
          {!isPastor && (
            <button onClick={() => setShowSubmitModal(true)}
              className="flex items-center gap-2 px-4 py-2 bg-[#00f0ff] hover:bg-[#3bf2ff] text-[#070c1e] text-xs font-semibold transition-colors cursor-pointer">
              <Plus className="w-3.5 h-3.5" />
              <span>Submit {currentMonthLabel} Report</span>
            </button>
          )}
        </div>
      </div>

      {exportError && (
        <div className="p-3 bg-[#38141e] text-[#ff6b8b] text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{exportError}</span>
        </div>
      )}

      {/* Summary Stat Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="p-4 bg-[#111d44] space-y-1">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#00f0ff]" />
            <span className="text-[11px] font-semibold text-[#a6c4eb] uppercase tracking-wider">Total Reports</span>
          </div>
          <p className="text-2xl font-bold text-white font-mono">{filteredReports.length}</p>
        </div>
        <div className="p-4 bg-[#111d44] space-y-1">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-amber-400" />
            <span className="text-[11px] font-semibold text-[#a6c4eb] uppercase tracking-wider">Pending Review</span>
          </div>
          <p className="text-2xl font-bold text-amber-300 font-mono">{totalSubmitted}</p>
        </div>
        <div className="p-4 bg-[#111d44] space-y-1">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span className="text-[11px] font-semibold text-[#a6c4eb] uppercase tracking-wider">Approved</span>
          </div>
          <p className="text-2xl font-bold text-emerald-300 font-mono">{totalApproved}</p>
        </div>
        <div className="p-4 bg-[#111d44] space-y-1">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[#00f0ff]" />
            <span className="text-[11px] font-semibold text-[#a6c4eb] uppercase tracking-wider">Avg Attendance</span>
          </div>
          <p className="text-2xl font-bold text-[#00f0ff] font-mono">{avgAttendance}%</p>
        </div>
      </div>

      {/* Filters */}
      {displayedReports.length > 0 && (
        <div className="p-4 bg-[#111d44] space-y-3">
          <div className="flex items-center gap-2">
            <Filter className="w-3.5 h-3.5 text-[#00f0ff]" />
            <span className="text-xs font-semibold text-[#a6c4eb] uppercase tracking-wider">Filter Reports</span>
          </div>
          <div className="flex flex-wrap gap-4">
            {/* Period Filter */}
            <div className="space-y-1">
              <span className="text-[11px] text-[#a6c4eb]">Period</span>
              <div className="flex flex-wrap gap-1">
                <button onClick={() => setFilterPeriod('all')}
                  className={`px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${filterPeriod === 'all' ? 'bg-[#00f0ff] text-[#070c1e]' : 'bg-[#0a122e] text-[#a6c4eb] hover:text-white'}`}>
                  All Periods
                </button>
                {availablePeriods.map((period) => (
                  <button key={period} onClick={() => setFilterPeriod(period)}
                    className={`px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${filterPeriod === period ? 'bg-[#00f0ff] text-[#070c1e]' : 'bg-[#0a122e] text-[#a6c4eb] hover:text-white'}`}>
                    {period}
                  </button>
                ))}
              </div>
            </div>

            {/* Shepherd Filter (Pastor only) */}
            {isPastor && availableShepherds.length > 1 && (
              <div className="space-y-1">
                <span className="text-[11px] text-[#a6c4eb]">Shepherd</span>
                <div className="flex flex-wrap gap-1">
                  <button onClick={() => setFilterShepherd('all')}
                    className={`px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${filterShepherd === 'all' ? 'bg-[#00f0ff] text-[#070c1e]' : 'bg-[#0a122e] text-[#a6c4eb] hover:text-white'}`}>
                    All Shepherds
                  </button>
                  {availableShepherds.map((name) => (
                    <button key={name} onClick={() => setFilterShepherd(name)}
                      className={`px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${filterShepherd === name ? 'bg-[#00f0ff] text-[#070c1e]' : 'bg-[#0a122e] text-[#a6c4eb] hover:text-white'}`}>
                      {name.split(' ').slice(-1)[0]}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Reports List */}
      <div className="space-y-4">
        {filteredReports.length === 0 ? (
          <div className="p-12 bg-[#111d44] text-center space-y-3">
            <BookOpen className="w-10 h-10 text-[#a6c4eb]/30 mx-auto" />
            <p className="text-sm font-semibold text-[#a6c4eb]">
              {filterPeriod !== 'all' || filterShepherd !== 'all'
                ? 'No reports match the selected filters.'
                : isPastor
                  ? 'No reports submitted yet. Shepherds submit reports from their Reports page.'
                  : 'You have not submitted a report yet.'}
            </p>
            {!isPastor && filterPeriod === 'all' && (
              <button onClick={() => setShowSubmitModal(true)}
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#00f0ff] text-[#070c1e] text-xs font-semibold cursor-pointer">
                <Plus className="w-3.5 h-3.5" />
                Submit {currentMonthLabel} Report
              </button>
            )}
          </div>
        ) : (
          filteredReports.map((rpt) => (
            <div key={rpt.id} className="p-5 bg-[#111d44] space-y-4">
              {/* Report Header */}
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3 flex-wrap">
                  <div>
                    <p className="text-sm font-bold text-white">{rpt.shepherdName}</p>
                    <p className="text-xs text-[#00f0ff]">{rpt.cellName} &bull; {rpt.period}</p>
                  </div>
                  <span className={`px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                    rpt.status === 'Approved' ? 'bg-emerald-950/60 text-emerald-300'
                    : rpt.status === 'Submitted' ? 'bg-amber-950/60 text-amber-300'
                    : 'bg-[#0a122e] text-[#a6c4eb]'
                  }`}>
                    {rpt.status}
                  </span>
                </div>
                {rpt.submittedAt && (
                  <span className="text-[11px] text-[#a6c4eb]">Submitted: {rpt.submittedAt}</span>
                )}
              </div>

              {/* Metrics Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 bg-[#0a122e]">
                  <span className="text-[10px] text-[#a6c4eb] block uppercase font-medium">Assigned Flock</span>
                  <span className="text-base font-bold text-white font-mono">{rpt.assignedSoulsCount} Souls</span>
                </div>
                <div className="p-3 bg-[#0a122e]">
                  <span className="text-[10px] text-[#a6c4eb] block uppercase font-medium">Avg Attendance</span>
                  <span className={`text-base font-bold font-mono ${rpt.attendanceAvgRate >= 75 ? 'text-[#00ff9d]' : rpt.attendanceAvgRate >= 50 ? 'text-amber-300' : 'text-[#ff9caf]'}`}>
                    {rpt.attendanceAvgRate}%
                  </span>
                </div>
                <div className="p-3 bg-[#0a122e]">
                  <span className="text-[10px] text-[#a6c4eb] block uppercase font-medium">Completed Follow-Ups</span>
                  <span className="text-base font-bold text-emerald-400 font-mono">{rpt.followUpsCompleted}</span>
                </div>
                <div className="p-3 bg-[#0a122e]">
                  <span className="text-[10px] text-[#a6c4eb] block uppercase font-medium">Overdue Tasks</span>
                  <span className={`text-base font-bold font-mono ${rpt.overdueTasks > 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                    {rpt.overdueTasks}
                  </span>
                </div>
              </div>

              {/* Narrative */}
              <div className="p-3.5 bg-[#0a122e] text-xs text-slate-300 leading-relaxed">
                <span className="text-[10px] uppercase font-bold text-[#a6c4eb] block mb-1">Shepherd's Report:</span>
                &ldquo;{rpt.narrative}&rdquo;
              </div>

              {/* Pastor Approval */}
              {isPastor && rpt.status === 'Submitted' && (
                <div className="flex items-center justify-end pt-1">
                  <button onClick={() => approveReport(rpt.id)}
                    className="px-4 py-2 bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer">
                    <FileCheck className="w-3.5 h-3.5" />
                    <span>Approve &amp; Archive Report</span>
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Shepherd Submit Modal */}
      {showSubmitModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-[#111d44] p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-bold text-white">Submit Monthly Shepherd Report</h3>
                <p className="text-xs text-[#a6c4eb] mt-0.5">
                  Reporting for <strong className="text-[#00f0ff]">{currentUser.name}</strong> &bull; {currentUser.assignedCell || 'Your Cell'} &bull; <span className="text-[#00f0ff]">{currentMonthLabel}</span>
                </p>
              </div>
            </div>

            {submittedNotice && (
              <div className="p-3 bg-emerald-950/40 text-emerald-300 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Report submitted successfully to the pastor.</span>
              </div>
            )}

            <form onSubmit={handleShepherdSubmit} className="space-y-4">
              <div>
                <label className="text-xs text-slate-300 font-medium block mb-1">
                  {currentMonthLabel} Pastoral Care Summary &amp; Shepherd Notes
                </label>
                <textarea
                  rows={6}
                  value={narrativeInput}
                  onChange={(e) => setNarrativeInput(e.target.value)}
                  placeholder={`Write your ${currentMonthLabel} report — include:\n• Cell attendance summary\n• Members visited / followed up\n• Prayer requests and spiritual milestones\n• Any concerns or needs\n• Upcoming activities`}
                  className="w-full p-3 bg-[#0a122e] text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-[#00f0ff] resize-none"
                  required
                />
                <div className="flex justify-end mt-1">
                  <span className={`text-[10px] ${narrativeInput.length > 4500 ? 'text-amber-400' : 'text-[#a6c4eb]'}`}>
                    {narrativeInput.length} / 5000
                  </span>
                </div>
              </div>

              {statusError && (
                <div className="p-3 bg-[#38141e] text-[#ff6b8b] text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{statusError}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button type="button" onClick={() => { setShowSubmitModal(false); setStatusError(null); }}
                  className="px-4 py-2 bg-[#16285a] hover:bg-[#072e54] text-slate-300 text-xs font-medium cursor-pointer transition-colors">
                  Cancel
                </button>
                <button type="submit" disabled={isSubmitting}
                  className="px-4 py-2 bg-[#00f0ff] hover:bg-[#3bf2ff] text-[#070c1e] text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors">
                  <Send className="w-3.5 h-3.5" />
                  <span>{isSubmitting ? 'Submitting...' : 'Submit to Pastor'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ShepherdReports;


export const ShepherdReports: React.FC = () => {
  const { currentUser, shepherdReports, submitReport, approveReport } = useCMS();
  const [narrativeInput, setNarrativeInput] = useState('');
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [submittedNotice, setSubmittedNotice] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [exportError, setExportError] = useState('');

  const isPastor = currentUser.role === 'pastor';

  const displayedReports = isPastor
    ? shepherdReports
    : shepherdReports.filter((r) => r.shepherdId === currentUser.id);

  const handleExport = async (format: 'excel' | 'pdf') => {
    setExportError('');
    const report: ReportExport = {
      title: 'Monthly Shepherd Reports',
      filename: `CPI_Shepherd_Reports_${new Date().toISOString().slice(0, 10)}`,
      columns: ['Shepherd', 'Care group', 'Period', 'Assigned members', 'Average attendance', 'Completed follow-ups', 'Overdue tasks', 'Status', 'Submitted', 'Narrative'],
      rows: displayedReports.map((item) => [
        item.shepherdName,
        item.cellName,
        item.period,
        item.assignedSoulsCount,
        `${item.attendanceAvgRate}%`,
        item.followUpsCompleted,
        item.overdueTasks,
        item.status,
        item.submittedAt || 'Pending',
        item.narrative
      ]),
      summary: [
        ['Reports', displayedReports.length],
        ['Submitted', displayedReports.filter((item) => item.status === 'Submitted').length],
        ['Approved', displayedReports.filter((item) => item.status === 'Approved').length],
        ['Draft', displayedReports.filter((item) => item.status === 'Draft').length]
      ]
    };
    try {
      if (format === 'excel') await exportReportExcel(report);
      else await exportReportPdf(report);
    } catch (error) {
      setExportError(error instanceof Error ? error.message : 'Unable to create the report.');
    }
  };

  const handleShepherdSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!narrativeInput.trim()) {
      setStatusError('Report narrative is required.');
      return;
    }
    if (narrativeInput.trim().length > 5000) {
      setStatusError('Report is too long. Keep it under 5000 characters.');
      return;
    }

    setStatusError(null);
    setIsSubmitting(true);

    try {
      const res = await submitReport(displayedReports[0]?.id || 'RPT-OCT-01', narrativeInput.trim());
      if (res.success) {
        setSubmittedNotice(true);
        setTimeout(() => {
          setSubmittedNotice(false);
          setShowSubmitModal(false);
          setNarrativeInput('');
        }, 1500);
      } else {
        setStatusError(res.error || 'Unable to save the record. Please try again.');
      }
    } catch (err: any) {
      setStatusError('Unable to save the record. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="p-6 md:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Reasonable Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight">
            Monthly Reports
          </h2>
          <p className="text-xs text-[#a6c4eb] mt-0.5">
            {isPastor
              ? 'Compiled shepherd submissions & reviews'
              : 'Monthly flock report submission'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button type="button" onClick={() => void handleExport('excel')} className="px-3.5 py-2 bg-white text-xs text-black flex items-center gap-2 cursor-pointer">
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Export Excel</span>
          </button>
          <button type="button" onClick={() => void handleExport('pdf')} className="px-3.5 py-2 bg-white text-xs text-black flex items-center gap-2 cursor-pointer">
            <Download className="w-3.5 h-3.5" />
            <span>Download PDF</span>
          </button>

          {!isPastor && (
            <button
              onClick={() => setShowSubmitModal(true)}
              className="flex items-center gap-2 px-4 py-2 bg-[#00f0ff] hover:bg-[#3bf2ff] text-[#070c1e] text-xs font-semibold shadow-sm transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Submit This Month's Report</span>
            </button>
          )}
        </div>
      </div>

      {exportError && <p className="rounded-lg border border-red-300 bg-white p-3 text-sm text-black" role="alert">{exportError}</p>}

      {submittedNotice && (
        <div className="p-3.5 bg-emerald-950/40 text-emerald-300 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>Monthly report submitted successfully to the Senior Pastor.</span>
        </div>
      )}

      {/* Reports List */}
      <div className="space-y-4">
        {displayedReports.length === 0 ? (
          <div className="p-10 bg-[#111d44] text-center text-[#7b9dc7] text-xs">
            No data recorded yet
          </div>
        ) : (
          displayedReports.map((rpt) => (
          <div
            key={rpt.id}
            className="p-5 bg-[#111d44] shadow-sm space-y-4"
          >
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-white">
                    {rpt.shepherdName} — {rpt.cellName}
                  </h3>
                  <span className="text-[11px] font-mono text-[#00f0ff] bg-[#072e54] px-2 py-0.5">
                    {rpt.period}
                  </span>
                </div>
                <p className="text-xs text-[#a6c4eb] mt-0.5">
                  Submitted: {rpt.submittedAt || 'Pending submission'}
                </p>
              </div>

              <span
                className={`text-[10px] uppercase font-bold px-2.5 py-0.5   ${
                  rpt.status === 'Approved'
                    ? 'bg-emerald-950/40 text-emerald-300 '
                    : rpt.status === 'Submitted'
                    ? 'bg-[#072e54] text-[#00f0ff] '
                    : 'bg-amber-950/40 text-amber-300 '
                }`}
              >
                {rpt.status}
              </span>
            </div>

            {/* Metrics */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 bg-[#0a122e]">
                <span className="text-[10px] text-[#a6c4eb] block uppercase font-medium">Assigned Flock</span>
                <span className="text-base font-bold text-white font-mono">{rpt.assignedSoulsCount} Souls</span>
              </div>
              <div className="p-3 bg-[#0a122e]">
                <span className="text-[10px] text-[#a6c4eb] block uppercase font-medium">Avg Attendance</span>
                <span className="text-base font-bold text-[#00f0ff] font-mono">{rpt.attendanceAvgRate}%</span>
              </div>
              <div className="p-3 bg-[#0a122e]">
                <span className="text-[10px] text-[#a6c4eb] block uppercase font-medium">Completed Follow-Ups</span>
                <span className="text-base font-bold text-emerald-400 font-mono">{rpt.followUpsCompleted}</span>
              </div>
              <div className="p-3 bg-[#0a122e]">
                <span className="text-[10px] text-[#a6c4eb] block uppercase font-medium">Overdue Tasks</span>
                <span className="text-base font-bold text-rose-400 font-mono">{rpt.overdueTasks}</span>
              </div>
            </div>

            {/* Narrative Notes */}
            <div className="p-3.5 bg-[#0a122e] text-xs text-slate-300 leading-relaxed">
              <span className="text-[10px] uppercase font-bold text-[#a6c4eb] block mb-1">Shepherd Comments:</span>
              &ldquo;{rpt.narrative}&rdquo;
            </div>

            {/* Pastor Approval Action */}
            {isPastor && rpt.status === 'Submitted' && (
              <div className="flex items-center justify-end pt-1">
                <button
                  onClick={() => approveReport(rpt.id)}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-sm flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <FileCheck className="w-3.5 h-3.5" />
                  <span>Approve &amp; Archive Report</span>
                </button>
              </div>
            )}
          </div>
        )))}
      </div>

      {/* Shepherd Submit Modal */}
      {showSubmitModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-[#111d44] p-6 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-white">
              Submit Monthly Shepherd Report
            </h3>
            <p className="text-xs text-[#a6c4eb]">
              Reporting for <strong className="text-[#00f0ff]">{currentUser.name}</strong> • {currentUser.assignedCell || 'Assigned Cell'}
            </p>

            <form onSubmit={handleShepherdSubmit} className="space-y-4">
              <div>
                <label className="text-xs text-slate-300 font-medium block mb-1">
                  Monthly Pastoral Care Summary &amp; Shepherd Notes
                </label>
                <textarea
                  rows={4}
                  value={narrativeInput}
                  onChange={(e) => setNarrativeInput(e.target.value)}
                  placeholder="Record summary of cell attendance, prayer needs, and members visited this month..."
                  className="w-full p-3 bg-[#0a122e] text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-[#00f0ff] resize-none"
                  required
                />
              </div>

              {statusError && (
                <div className="p-3 bg-[#38141e] text-[#ff6b8b] text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{statusError}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => { setShowSubmitModal(false); setStatusError(null); }}
                  className="px-4 py-2 bg-[#16285a] hover:bg-[#072e54] text-slate-300 text-xs font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 bg-[#00f0ff] hover:bg-[#3bf2ff] text-[#070c1e] text-xs font-semibold shadow-sm flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isSubmitting ? 'Submitting...' : 'Submit to Pastor'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ShepherdReports;


