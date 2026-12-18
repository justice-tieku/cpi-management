import React, { useState } from 'react';
import {
  CheckCircle2,
  AlertCircle,
  Send,
  Plus,
  FileCheck,
  Filter,
  BookOpen,
  TrendingUp,
  Clock,
  Pencil,
  Trash2,
  Eye,
  X
} from 'lucide-react';
import { useCMS } from '../../context/CMSContext';
import { ShepherdReport } from '../../types/cms';
import { exportReportExcel, exportReportPdf, ReportExport } from '../../utils/reportExport';
import { ExportMenu } from '../common/ExportMenu';

const renderStatusBadge = (status: ShepherdReport['status']) => {
  if (status === 'Approved') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
        <CheckCircle2 className="w-3 h-3 shrink-0" />
        <span>Approved</span>
      </span>
    );
  }
  if (status === 'Submitted') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-[#2563EB]/50 bg-[#2563EB]/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#FFFFFF]">
        <Clock className="w-3 h-3 shrink-0" />
        <span>Submitted</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-[#0F172A] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#FFFFFF]/80">
      <span>{status}</span>
    </span>
  );
};

export const ShepherdReports: React.FC = () => {
  const {
    currentUser,
    shepherds,
    shepherdReports,
    submitReport,
    deleteReport,
    approveReport
  } = useCMS();
  const [narrativeInput, setNarrativeInput] = useState('');
  const [editingReportId, setEditingReportId] = useState<string | null>(null);
  const [viewingReport, setViewingReport] = useState<ShepherdReport | null>(null);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [submittedNotice, setSubmittedNotice] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<{ message: string; isError: boolean } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [exportError, setExportError] = useState('');
  const [filterPeriod, setFilterPeriod] = useState('all');
  const [filterShepherd, setFilterShepherd] = useState('all');

  const isPastor = currentUser.role === 'pastor';
  const currentMonthLabel = new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  // Pastor sees non-deleted reports on pastor view (including approved ones soft-deleted by a shepherd);
  // Shepherd sees only their own non-deleted reports (including ones soft-deleted by the pastor).
  const displayedReports = isPastor
    ? shepherdReports.filter((r) => !r.deletedByPastor)
    : shepherdReports.filter((r) => r.shepherdId === currentUser.id && !r.deletedByShepherd);

  const availablePeriods = Array.from(
    new Set(displayedReports.map((r) => r.period || currentMonthLabel))
  ).sort((a, b) => new Date(b).getTime() - new Date(a).getTime());

  const availableShepherds = isPastor
    ? Array.from(
        new Set([
          ...shepherds.map((s) => s.name),
          ...displayedReports.map((r) => r.shepherdName)
        ].filter(Boolean))
      ).sort()
    : [];

  const filteredReports = displayedReports.filter((r) => {
    const periodMatch = filterPeriod === 'all' || (r.period || currentMonthLabel) === filterPeriod;
    const shepherdMatch = filterShepherd === 'all' || r.shepherdName === filterShepherd;
    return periodMatch && shepherdMatch;
  });

  const totalSubmitted = filteredReports.filter((r) => r.status === 'Submitted').length;
  const totalApproved = filteredReports.filter((r) => r.status === 'Approved').length;
  const avgAttendance = filteredReports.length > 0
    ? Math.round(filteredReports.reduce((s, r) => s + (r.attendanceAvgRate || 0), 0) / filteredReports.length)
    : 0;

  const openNewReportModal = () => {
    setEditingReportId(null);
    setNarrativeInput('');
    setStatusError(null);
    setSubmittedNotice(null);
    setShowSubmitModal(true);
  };

  const openEditReportModal = (rpt: ShepherdReport) => {
    setEditingReportId(rpt.id);
    setNarrativeInput(rpt.narrative || '');
    setStatusError(null);
    setSubmittedNotice(null);
    setShowSubmitModal(true);
  };

  const handleDeleteReport = async (rpt: ShepherdReport) => {
    const confirmMsg = isPastor
      ? "Delete this report from your view? (It will remain visible on the shepherd's page.)"
      : rpt.status === 'Approved'
        ? 'Remove this approved report from your view? (It will remain archived on the Pastor page.)'
        : 'Delete this report? Since it is not approved yet, it will also be removed from the Pastor page.';
    if (!window.confirm(confirmMsg)) return;

    setDeletingId(rpt.id);
    const res = await deleteReport(rpt.id);
    setDeletingId(null);
    if (res.success) {
      if (viewingReport?.id === rpt.id) setViewingReport(null);
      setActionNotice({
        message: isPastor
          ? "Report deleted from your view. It remains on the shepherd's page."
          : rpt.status === 'Approved'
            ? 'Report removed from your view.'
            : 'Report deleted.',
        isError: false
      });
    } else {
      setActionNotice({
        message: res.error || 'Unable to delete report.',
        isError: true
      });
    }
    setTimeout(() => setActionNotice(null), 3000);
  };

  const handleExport = async (format: 'excel' | 'pdf') => {
    setExportError('');
    const report: ReportExport = {
      title: `Shepherd Reports${filterPeriod !== 'all' ? ` — ${filterPeriod}` : ''}`,
      filename: `CPI_Shepherd_Reports_${filterPeriod !== 'all' ? filterPeriod.replace(/\s/g, '_') : new Date().toISOString().slice(0, 10)}`,
      columns: [
        'Shepherd',
        'Care Group',
        'Period',
        'Flock Size',
        'Avg Attendance %',
        'Cell Attendance',
        'Cell Offerings (GH₵)',
        'Follow-ups Done',
        'Overdue Tasks',
        'Status',
        'Submitted On',
        'Narrative Summary'
      ],
      rows: filteredReports.map((item) => [
        item.shepherdName,
        item.cellName,
        item.period,
        item.assignedSoulsCount,
        `${item.attendanceAvgRate}%`,
        item.cellAttendanceCount ?? 0,
        (item.cellOfferingsTotal ?? 0).toFixed(2),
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
      const targetId = editingReportId || `RPT-${Date.now()}`;
      const res = await submitReport(targetId, narrativeInput.trim());
      if (res.success) {
        setSubmittedNotice(
          editingReportId
            ? 'Report updated successfully.'
            : 'Report submitted successfully to the pastor.'
        );
        setTimeout(() => {
          setSubmittedNotice(null);
          setShowSubmitModal(false);
          setEditingReportId(null);
          setNarrativeInput('');
        }, 3000);
      } else {
        setStatusError(res.error || 'Unable to save the record. Please try again.');
      }
    } catch {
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
            {isPastor ? 'All shepherd submissions — filter, review, and approve' : 'Your monthly flock care, cell attendance, and cell offering reports'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ExportMenu
            onExportExcel={() => handleExport('excel')}
            onExportPdf={() => handleExport('pdf')}
          />
          {!isPastor && (
            <button
              type="button"
              onClick={openNewReportModal}
              className="flex items-center gap-2 rounded-lg px-4 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-[#FFFFFF] text-xs font-semibold transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Submit {currentMonthLabel} Report</span>
            </button>
          )}
        </div>
      </div>

      {exportError && (
        <div key={exportError} data-feedback="error" className="rounded-lg border border-white/20 bg-[#111D35] p-3 text-[#FFFFFF] text-xs font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-[#FFFFFF]" />
          <span>{exportError}</span>
        </div>
      )}

      {actionNotice && (
        <div key={actionNotice.message} data-feedback={actionNotice.isError ? 'error' : 'success'} className="rounded-lg border border-white/20 bg-[#111D35] p-3 text-[#FFFFFF] text-xs font-semibold flex items-center gap-2">
          {actionNotice.isError ? <AlertCircle className="w-4 h-4 shrink-0" /> : <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-300" />}
          <span>{actionNotice.message}</span>
        </div>
      )}

      {/* Summary Stat Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-white/20 bg-[#111D35] p-4 shadow-md space-y-1">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#FFFFFF]" />
            <span className="text-[11px] font-semibold text-[#FFFFFF] uppercase tracking-wider">Total Reports</span>
          </div>
          <p className="text-2xl font-black text-[#FFFFFF] font-mono">{filteredReports.length}</p>
        </div>
        <div className="rounded-2xl border border-white/20 bg-[#111D35] p-4 shadow-md space-y-1">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#FFFFFF]" />
            <span className="text-[11px] font-semibold text-[#FFFFFF] uppercase tracking-wider">Pending Review</span>
          </div>
          <p className="text-2xl font-black text-[#FFFFFF] font-mono">{totalSubmitted}</p>
        </div>
        <div className="rounded-2xl border border-white/20 bg-[#111D35] p-4 shadow-md space-y-1">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-300" />
            <span className="text-[11px] font-semibold text-[#FFFFFF] uppercase tracking-wider">Approved</span>
          </div>
          <p className="text-2xl font-black text-[#FFFFFF] font-mono">{totalApproved}</p>
        </div>
        <div className="rounded-2xl border border-white/20 bg-[#111D35] p-4 shadow-md space-y-1">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[#FFFFFF]" />
            <span className="text-[11px] font-semibold text-[#FFFFFF] uppercase tracking-wider">Avg Attendance</span>
          </div>
          <p className="text-2xl font-black text-[#FFFFFF] font-mono">{avgAttendance}%</p>
        </div>
      </div>

      {/* Filters */}
      {(displayedReports.length > 0 || isPastor) && (
        <div data-tour="reports-filters" className="rounded-2xl border border-white/20 bg-[#111D35] p-4 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Filter className="w-3.5 h-3.5 text-[#FFFFFF]" />
            <span className="text-xs font-semibold text-[#FFFFFF] uppercase tracking-wider">Filter Reports</span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <label htmlFor="report-period-filter" className="text-[11px] font-semibold text-[#FFFFFF]/80">Period</label>
              <select
                id="report-period-filter"
                value={filterPeriod}
                onChange={(e) => setFilterPeriod(e.target.value)}
                className="rounded-lg border border-white/20 bg-[#0F172A] px-3 py-1.5 text-xs font-semibold text-[#FFFFFF] focus:outline-none focus:ring-2 focus:ring-[#2563EB] cursor-pointer"
              >
                <option value="all">All Periods</option>
                {availablePeriods.map((period) => (
                  <option key={period} value={period}>{period}</option>
                ))}
              </select>
            </div>

            {isPastor && (
              <div className="flex items-center gap-2">
                <label htmlFor="report-shepherd-filter" className="text-[11px] font-semibold text-[#FFFFFF]/80">Shepherd</label>
                <select
                  id="report-shepherd-filter"
                  value={filterShepherd}
                  onChange={(e) => setFilterShepherd(e.target.value)}
                  className="rounded-lg border border-white/20 bg-[#0F172A] px-3 py-1.5 text-xs font-semibold text-[#FFFFFF] focus:outline-none focus:ring-2 focus:ring-[#2563EB] cursor-pointer"
                >
                  <option value="all">All Shepherds</option>
                  {availableShepherds.map((name) => (
                    <option key={name} value={name}>{name}</option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Reports Table */}
      <div data-tour="reports-table" className="overflow-hidden rounded-2xl border border-white/20 bg-[#111D35] shadow-lg">
        {filteredReports.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <BookOpen className="w-10 h-10 text-[#FFFFFF]/40 mx-auto" />
            <p className="text-sm font-semibold text-[#FFFFFF]">
              {filterPeriod !== 'all' || filterShepherd !== 'all'
                ? 'No reports match the selected filters.'
                : isPastor
                  ? 'No reports submitted yet. Shepherds submit reports from their Reports page.'
                  : 'You have not submitted a report yet.'}
            </p>
            {!isPastor && filterPeriod === 'all' && (
              <button
                type="button"
                onClick={openNewReportModal}
                className="inline-flex items-center gap-2 rounded-lg px-4 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-[#FFFFFF] text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Submit {currentMonthLabel} Report</span>
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-white/15 bg-[#0F172A] text-[10px] uppercase tracking-wider text-[#FFFFFF]/80 font-bold">
                  <th className="py-3.5 px-4">Shepherd &amp; Cell</th>
                  <th className="py-3.5 px-4">Period</th>
                  <th className="py-3.5 px-4">Flock / Att.</th>
                  <th className="py-3.5 px-4">Cell Att. &amp; Offering</th>
                  <th className="py-3.5 px-4">Follow-Ups</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4">Report Summary</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {filteredReports.map((rpt) => {
                  const canEdit = !isPastor && rpt.status !== 'Approved';
                  const canDelete = isPastor || rpt.shepherdId === currentUser.id;
                  return (
                    <tr key={rpt.id} className="hover:bg-[#0F172A]/60 transition-colors align-top">
                      <td className="py-3.5 px-4">
                        <p className="font-bold text-[#FFFFFF] text-sm">{rpt.shepherdName}</p>
                        <p className="text-[11px] text-[#FFFFFF]/75">{rpt.cellName}</p>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <p className="font-semibold text-[#FFFFFF]">{rpt.period}</p>
                      </td>
                      <td className="py-3.5 px-4 font-mono">
                        <p className="font-bold text-[#FFFFFF]">{rpt.assignedSoulsCount} Souls</p>
                        <p className="text-[11px] text-[#FFFFFF]/75">{rpt.attendanceAvgRate}% Avg</p>
                      </td>
                      <td className="py-3.5 px-4 font-mono">
                        <p className="font-bold text-[#FFFFFF]">{rpt.cellAttendanceCount ?? 0} Cell Att.</p>
                        <p className="text-[11px] text-[#FFFFFF]/80">GH₵ {(rpt.cellOfferingsTotal ?? 0).toFixed(2)}</p>
                      </td>
                      <td className="py-3.5 px-4 font-mono">
                        <p className="font-bold text-[#FFFFFF]">{rpt.followUpsCompleted} Done</p>
                        <p className="text-[11px] text-[#FFFFFF]/75">{rpt.overdueTasks} Overdue</p>
                      </td>
                      <td className="py-3.5 px-4">
                        {renderStatusBadge(rpt.status)}
                      </td>
                      <td className="py-3.5 px-4 max-w-[240px]">
                        <p className="text-[#FFFFFF]/85 line-clamp-2">{rpt.narrative}</p>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setViewingReport(rpt)}
                            className="rounded-md border border-white/20 bg-[#0F172A] hover:bg-white/10 px-2.5 py-1.5 text-[11px] font-semibold text-[#FFFFFF] cursor-pointer inline-flex items-center gap-1"
                            title="View full report details"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>View</span>
                          </button>

                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => openEditReportModal(rpt)}
                              className="rounded-md border border-white/20 bg-[#0F172A] hover:bg-white/10 p-1.5 text-[#FFFFFF] cursor-pointer"
                              title="Edit submitted report"
                              aria-label={`Edit ${rpt.period} report`}
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {canDelete && (
                            <button
                              type="button"
                              disabled={deletingId === rpt.id}
                              onClick={() => void handleDeleteReport(rpt)}
                              className="rounded-md border border-white/20 bg-[#0F172A] hover:bg-red-950/50 p-1.5 text-[#FFFFFF] cursor-pointer disabled:opacity-50"
                              title={
                                isPastor
                                  ? "Delete from Pastor view (keeps on shepherd's page)"
                                  : rpt.status === 'Approved'
                                    ? 'Remove from my view'
                                    : 'Delete report'
                              }
                              aria-label={`Delete ${rpt.period} report`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {isPastor && rpt.status === 'Submitted' && (
                            <button
                              type="button"
                              onClick={() => approveReport(rpt.id)}
                              className="rounded-md bg-[#2563EB] hover:bg-[#1D4ED8] px-2.5 py-1.5 text-[11px] font-semibold text-[#FFFFFF] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <FileCheck className="w-3.5 h-3.5" />
                              <span>Approve</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Report Details Modal */}
      {viewingReport && (
        <div className="fixed inset-0 z-50 bg-[#060B16]/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div role="dialog" aria-modal="true" className="w-full max-w-2xl rounded-2xl border border-white/25 bg-[#14223D] p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3 border-b border-white/15 pb-4">
              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h3 className="text-lg font-bold text-[#FFFFFF]">{viewingReport.shepherdName}</h3>
                  {renderStatusBadge(viewingReport.status)}
                </div>
                <p className="text-xs text-[#FFFFFF]/80 mt-1">
                  {viewingReport.cellName} &bull; {viewingReport.period}
                  {viewingReport.submittedAt ? ` • Submitted ${viewingReport.submittedAt}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewingReport(null)}
                className="p-1.5 text-[#FFFFFF]/75 hover:text-[#FFFFFF] cursor-pointer"
                aria-label="Close report details"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div className="rounded-xl border border-white/15 bg-[#0F172A] p-3">
                <span className="text-[10px] uppercase text-[#FFFFFF]/75 block">Assigned Flock</span>
                <span className="text-base font-black text-[#FFFFFF] font-mono">{viewingReport.assignedSoulsCount} Souls</span>
              </div>
              <div className="rounded-xl border border-white/15 bg-[#0F172A] p-3">
                <span className="text-[10px] uppercase text-[#FFFFFF]/75 block">Avg Attendance</span>
                <span className="text-base font-black text-[#FFFFFF] font-mono">{viewingReport.attendanceAvgRate}%</span>
              </div>
              <div className="rounded-xl border border-white/15 bg-[#0F172A] p-3">
                <span className="text-[10px] uppercase text-[#FFFFFF]/75 block">Cell Attendance</span>
                <span className="text-base font-black text-[#FFFFFF] font-mono">{viewingReport.cellAttendanceCount ?? 0}</span>
              </div>
              <div className="rounded-xl border border-white/15 bg-[#0F172A] p-3">
                <span className="text-[10px] uppercase text-[#FFFFFF]/75 block">Cell Offerings</span>
                <span className="text-base font-black text-[#FFFFFF] font-mono">GH₵ {(viewingReport.cellOfferingsTotal ?? 0).toFixed(2)}</span>
              </div>
              <div className="rounded-xl border border-white/15 bg-[#0F172A] p-3">
                <span className="text-[10px] uppercase text-[#FFFFFF]/75 block">Completed Follow-Ups</span>
                <span className="text-base font-black text-[#FFFFFF] font-mono">{viewingReport.followUpsCompleted}</span>
              </div>
              <div className="rounded-xl border border-white/15 bg-[#0F172A] p-3">
                <span className="text-[10px] uppercase text-[#FFFFFF]/75 block">Overdue Tasks</span>
                <span className="text-base font-black text-[#FFFFFF] font-mono">{viewingReport.overdueTasks}</span>
              </div>
            </div>

            <div className="rounded-xl border border-white/15 bg-[#0F172A] p-4 space-y-1.5">
              <span className="text-[10px] uppercase font-bold text-[#FFFFFF]/75 block">Shepherd&apos;s Report Narrative</span>
              <p className="text-xs text-[#FFFFFF] leading-relaxed whitespace-pre-wrap">{viewingReport.narrative}</p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              {isPastor && viewingReport.status === 'Submitted' && (
                <button
                  type="button"
                  onClick={() => {
                    approveReport(viewingReport.id);
                    setViewingReport((prev) => (prev ? { ...prev, status: 'Approved' } : null));
                  }}
                  className="rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-[#FFFFFF] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <FileCheck className="w-3.5 h-3.5" />
                  <span>Approve &amp; Archive Report</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setViewingReport(null)}
                className="rounded-lg border border-white/20 bg-[#0F172A] hover:bg-white/10 px-4 py-2 text-xs font-semibold text-[#FFFFFF] cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Shepherd Submit / Edit Modal */}
      {showSubmitModal && (
        <div className="fixed inset-0 z-50 bg-[#060B16]/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div role="dialog" aria-modal="true" className="w-full max-w-lg rounded-2xl border border-white/25 bg-[#14223D] p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-bold text-[#FFFFFF]">
                  {editingReportId ? 'Edit Submitted Report' : 'Submit Monthly Shepherd Report'}
                </h3>
                <p className="text-xs text-[#FFFFFF]/80 mt-0.5">
                  Reporting for <strong className="text-[#FFFFFF]">{currentUser.name}</strong> &bull; {currentUser.assignedCell || 'Your Cell'} &bull; <span className="text-[#FFFFFF]">{currentMonthLabel}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => { setShowSubmitModal(false); setStatusError(null); }}
                className="p-1 text-[#FFFFFF]/75 hover:text-[#FFFFFF] cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {submittedNotice && (
              <div key={submittedNotice} data-feedback="success" className="rounded-lg border border-emerald-400/40 bg-emerald-500/15 p-3 text-sm font-semibold text-emerald-200 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{submittedNotice}</span>
              </div>
            )}

            <form onSubmit={handleShepherdSubmit} className="space-y-4">
              <div>
                <label className="text-xs text-[#FFFFFF]/85 font-medium block mb-1">
                  {currentMonthLabel} Pastoral Care Summary &amp; Shepherd Notes
                </label>
                <textarea
                  rows={6}
                  value={narrativeInput}
                  onChange={(e) => setNarrativeInput(e.target.value)}
                  placeholder={`Write your ${currentMonthLabel} report — include:\n• Cell attendance & offering summary\n• Members visited / followed up\n• Prayer requests and spiritual milestones\n• Any concerns or needs`}
                  className="w-full rounded-lg border border-white/20 p-3 bg-[#0F172A] text-xs text-[#FFFFFF] placeholder-[#FFFFFF]/55 focus:outline-none focus:ring-2 focus:ring-[#2563EB] resize-none"
                  required
                />
                <div className="flex justify-end mt-1">
                  <span className="text-[10px] text-[#FFFFFF]/78">
                    {narrativeInput.length} / 5000
                  </span>
                </div>
              </div>

              {statusError && (
                <div key={statusError} data-feedback="error" className="rounded-lg border border-white/20 bg-[#111D35] p-3 text-[#FFFFFF] text-xs font-semibold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-[#FFFFFF]" />
                  <span>{statusError}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => { setShowSubmitModal(false); setStatusError(null); }}
                  className="rounded-lg border border-white/20 px-4 py-2 bg-[#0F172A] hover:bg-white/10 text-[#FFFFFF] text-xs font-medium cursor-pointer transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="rounded-lg px-4 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-[#FFFFFF] text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>
                    {isSubmitting
                      ? 'Saving...'
                      : editingReportId
                        ? 'Update Report'
                        : 'Submit to Pastor'}
                  </span>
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
