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
      <div data-tour="reports-header" className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 rounded-2xl border border-white/20 bg-[#111D35] p-5 shadow-lg">
        <div>
          <h2 className="text-xl font-bold text-[#FFFFFF] tracking-tight">Monthly Reports</h2>
          <p className="text-xs text-[#FFFFFF]/78 mt-0.5">
            {isPastor ? 'All shepherd submissions — review and approve' : 'Your monthly flock care report'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => void handleExport('excel')}
            className="rounded-lg border border-white/20 bg-[#17212D] px-3.5 py-2 text-xs font-semibold text-[#FFFFFF] flex items-center gap-2 cursor-pointer hover:bg-white/10 transition-colors">
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Export Excel</span>
          </button>
          <button type="button" onClick={() => void handleExport('pdf')}
            className="rounded-lg border border-white/20 bg-[#17212D] px-3.5 py-2 text-xs font-semibold text-[#FFFFFF] flex items-center gap-2 cursor-pointer hover:bg-white/10 transition-colors">
            <Download className="w-3.5 h-3.5" />
            <span>Download PDF</span>
          </button>
          {!isPastor && (
            <button onClick={() => setShowSubmitModal(true)}
              className="flex items-center gap-2 rounded-lg px-4 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-[#FFFFFF] text-xs font-semibold transition-colors cursor-pointer">
              <Plus className="w-3.5 h-3.5" />
              <span>Submit {currentMonthLabel} Report</span>
            </button>
          )}
        </div>
      </div>

      {exportError && (
        <div className="rounded-lg  border-[#FFFFFF]/20 bg-[#111D35] p-3 text-[#FFFFFF] text-xs font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-[#FFFFFF]" />
          <span>{exportError}</span>
        </div>
      )}

      {/* Summary Stat Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-white/20 bg-[#111D35] p-4 shadow-md space-y-1">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#2563EB]" />
            <span className="text-[11px] font-semibold text-[#FFFFFF]/78 uppercase tracking-wider">Total Reports</span>
          </div>
          <p className="text-2xl font-bold text-[#FFFFFF] font-mono">{filteredReports.length}</p>
        </div>
        <div className="rounded-2xl border border-white/20 bg-[#111D35] p-4 shadow-md space-y-1">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#FFFFFF]" />
            <span className="text-[11px] font-semibold text-[#FFFFFF]/78 uppercase tracking-wider">Pending Review</span>
          </div>
          <p className="text-2xl font-bold text-[#FFFFFF] font-mono">{totalSubmitted}</p>
        </div>
        <div className="rounded-2xl border border-white/20 bg-[#111D35] p-4 shadow-md space-y-1">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#FFFFFF]" />
            <span className="text-[11px] font-semibold text-[#FFFFFF]/78 uppercase tracking-wider">Approved</span>
          </div>
          <p className="text-2xl font-bold text-[#FFFFFF] font-mono">{totalApproved}</p>
        </div>
        <div className="rounded-2xl border border-white/20 bg-[#111D35] p-4 shadow-md space-y-1">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[#2563EB]" />
            <span className="text-[11px] font-semibold text-[#FFFFFF]/78 uppercase tracking-wider">Avg Attendance</span>
          </div>
          <p className="text-2xl font-bold text-[#FFFFFF] font-mono">{avgAttendance}%</p>
        </div>
      </div>

      {/* Filters */}
      {displayedReports.length > 0 && (
        <div className="rounded-2xl border border-white/20 bg-[#111D35] p-4 shadow-md space-y-3">
          <div className="flex items-center gap-2">
            <Filter className="w-3.5 h-3.5 text-[#2563EB]" />
            <span className="text-xs font-semibold text-[#FFFFFF]/78 uppercase tracking-wider">Filter Reports</span>
          </div>
          <div className="flex flex-wrap gap-4">
            {/* Period Filter */}
            <div className="space-y-1">
              <span className="text-[11px] text-[#FFFFFF]/78">Period</span>
              <div className="flex flex-wrap gap-1">
                <button onClick={() => setFilterPeriod('all')}
                  className={`px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${filterPeriod === 'all' ? 'bg-[#2563EB] text-[#FFFFFF]' : 'bg-[#0F172A] text-[#FFFFFF]/78 hover:text-[#FFFFFF]'}`}>
                  All Periods
                </button>
                {availablePeriods.map((period) => (
                  <button key={period} onClick={() => setFilterPeriod(period)}
                    className={`px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${filterPeriod === period ? 'bg-[#2563EB] text-[#FFFFFF]' : 'bg-[#0F172A] text-[#FFFFFF]/78 hover:text-[#FFFFFF]'}`}>
                    {period}
                  </button>
                ))}
              </div>
            </div>

            {/* Shepherd Filter (Pastor only) */}
            {isPastor && availableShepherds.length > 1 && (
              <div className="space-y-1">
                <span className="text-[11px] text-[#FFFFFF]/78">Shepherd</span>
                <div className="flex flex-wrap gap-1">
                  <button onClick={() => setFilterShepherd('all')}
                    className={`px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${filterShepherd === 'all' ? 'bg-[#2563EB] text-[#FFFFFF]' : 'bg-[#0F172A] text-[#FFFFFF]/78 hover:text-[#FFFFFF]'}`}>
                    All Shepherds
                  </button>
                  {availableShepherds.map((name) => (
                    <button key={name} onClick={() => setFilterShepherd(name)}
                      className={`px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${filterShepherd === name ? 'bg-[#2563EB] text-[#FFFFFF]' : 'bg-[#0F172A] text-[#FFFFFF]/78 hover:text-[#FFFFFF]'}`}>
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
          <div className="rounded-2xl border border-white/20 bg-[#111D35] p-12 text-center shadow-md space-y-3">
            <BookOpen className="w-10 h-10 text-[#FFFFFF]/78/30 mx-auto" />
            <p className="text-sm font-semibold text-[#FFFFFF]/78">
              {filterPeriod !== 'all' || filterShepherd !== 'all'
                ? 'No reports match the selected filters.'
                : isPastor
                  ? 'No reports submitted yet. Shepherds submit reports from their Reports page.'
                  : 'You have not submitted a report yet.'}
            </p>
            {!isPastor && filterPeriod === 'all' && (
              <button onClick={() => setShowSubmitModal(true)}
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#2563EB] text-[#FFFFFF] text-xs font-semibold cursor-pointer">
                <Plus className="w-3.5 h-3.5" />
                Submit {currentMonthLabel} Report
              </button>
            )}
          </div>
        ) : (
          filteredReports.map((rpt) => (
            <div key={rpt.id} className="p-5 bg-[#0F172A] space-y-4">
              {/* Report Header */}
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3 flex-wrap">
                  <div>
                    <p className="text-sm font-bold text-[#FFFFFF]">{rpt.shepherdName}</p>
                    <p className="text-xs text-[#2563EB]">{rpt.cellName} &bull; {rpt.period}</p>
                  </div>
                  <span className={`px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                    rpt.status === 'Approved' ? 'bg-[#0F172A]/60 text-[#FFFFFF]'
                    : rpt.status === 'Submitted' ? 'bg-[#0F172A]/60 text-[#FFFFFF]'
                    : 'bg-[#0F172A] text-[#FFFFFF]/78'
                  }`}>
                    {rpt.status}
                  </span>
                </div>
                {rpt.submittedAt && (
                  <span className="text-[11px] text-[#FFFFFF]/78">Submitted: {rpt.submittedAt}</span>
                )}
              </div>

              {/* Metrics Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 bg-[#0F172A]">
                  <span className="text-[10px] text-[#FFFFFF]/78 block uppercase font-medium">Assigned Flock</span>
                  <span className="text-base font-bold text-[#FFFFFF] font-mono">{rpt.assignedSoulsCount} Souls</span>
                </div>
                <div className="p-3 bg-[#0F172A]">
                  <span className="text-[10px] text-[#FFFFFF]/78 block uppercase font-medium">Avg Attendance</span>
                  <span className={`text-base font-bold font-mono ${rpt.attendanceAvgRate >= 75 ? 'text-[#2563EB]' : rpt.attendanceAvgRate >= 50 ? 'text-[#FFFFFF]' : 'text-[#FFFFFF]'}`}>
                    {rpt.attendanceAvgRate}%
                  </span>
                </div>
                <div className="p-3 bg-[#0F172A]">
                  <span className="text-[10px] text-[#FFFFFF]/78 block uppercase font-medium">Completed Follow-Ups</span>
                  <span className="text-base font-bold text-[#FFFFFF] font-mono">{rpt.followUpsCompleted}</span>
                </div>
                <div className="p-3 bg-[#0F172A]">
                  <span className="text-[10px] text-[#FFFFFF]/78 block uppercase font-medium">Overdue Tasks</span>
                  <span className={`text-base font-bold font-mono ${rpt.overdueTasks > 0 ? 'text-[#FFFFFF]' : 'text-[#FFFFFF]'}`}>
                    {rpt.overdueTasks}
                  </span>
                </div>
              </div>

              {/* Narrative */}
              <div className="p-3.5 bg-[#0F172A] text-xs text-[#FFFFFF]/78 leading-relaxed">
                <span className="text-[10px] uppercase font-bold text-[#FFFFFF]/78 block mb-1">Shepherd's Report:</span>
                &ldquo;{rpt.narrative}&rdquo;
              </div>

              {/* Pastor Approval */}
              {isPastor && rpt.status === 'Submitted' && (
                <div className="flex items-center justify-end pt-1">
                  <button onClick={() => approveReport(rpt.id)}
                    className="px-4 py-2 bg-[#2563EB] hover:bg-[#2563EB] text-[#FFFFFF] text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer">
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
        <div className="fixed inset-0 z-50 bg-[#060B16]/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div role="dialog" aria-modal="true" className="w-full max-w-lg rounded-2xl border border-white/25 bg-[#14223D] p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-bold text-[#FFFFFF]">Submit Monthly Shepherd Report</h3>
                <p className="text-xs text-[#FFFFFF]/78 mt-0.5">
                  Reporting for <strong className="text-[#2563EB]">{currentUser.name}</strong> &bull; {currentUser.assignedCell || 'Your Cell'} &bull; <span className="text-[#2563EB]">{currentMonthLabel}</span>
                </p>
              </div>
            </div>

            {submittedNotice && (
              <div data-feedback="success" className="rounded-lg border p-3 text-sm font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-[#2563EB]" />
                <span>Report submitted successfully to the pastor.</span>
              </div>
            )}

            <form onSubmit={handleShepherdSubmit} className="space-y-4">
              <div>
                <label className="text-xs text-[#FFFFFF]/78 font-medium block mb-1">
                  {currentMonthLabel} Pastoral Care Summary &amp; Shepherd Notes
                </label>
                <textarea
                  rows={6}
                  value={narrativeInput}
                  onChange={(e) => setNarrativeInput(e.target.value)}
                  placeholder={`Write your ${currentMonthLabel} report — include:\n• Cell attendance summary\n• Members visited / followed up\n• Prayer requests and spiritual milestones\n• Any concerns or needs\n• Upcoming activities`}
                  className="w-full p-3 bg-[#0F172A] text-xs text-[#FFFFFF]/78 placeholder-[#FFFFFF]/78 focus:outline-none focus:ring-2 focus:ring-[#2563EB] resize-none"
                  required
                />
                <div className="flex justify-end mt-1">
                  <span className={`text-[10px] ${narrativeInput.length > 4500 ? 'text-[#FFFFFF]' : 'text-[#FFFFFF]/78'}`}>
                    {narrativeInput.length} / 5000
                  </span>
                </div>
              </div>

              {statusError && (
                <div className="rounded-lg  border-[#FFFFFF]/20 bg-[#111D35] p-3 text-[#FFFFFF] text-xs font-semibold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-[#FFFFFF]" />
                  <span>{statusError}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button type="button" onClick={() => { setShowSubmitModal(false); setStatusError(null); }}
                  className="px-4 py-2 bg-[#0F172A] hover:bg-[#0F172A] text-[#FFFFFF]/78 text-xs font-medium cursor-pointer transition-colors">
                  Cancel
                </button>
                <button type="submit" disabled={isSubmitting}
                  className="px-4 py-2 bg-[#2563EB] hover:bg-[#2563EB] text-[#FFFFFF] text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors">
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

