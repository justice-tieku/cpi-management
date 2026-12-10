import React, { useEffect, useState } from 'react';
import { Shield, UserPlus, FileSpreadsheet, Download, Users, CalendarCheck, Eye, Phone, MessageSquare } from 'lucide-react';
import { Member } from '../../types/cms';
import { useCMS } from '../../context/CMSContext';
import { AddPersonModal } from '../common/AddPersonModal';
import { MemberDetailModal } from './MemberDetailModal';
import { DirectOutreachModal } from '../common/DirectOutreachModal';
import { formatGhanaianPhone, getCleanDialPhone } from '../../utils/phone';
import { getGenderSummary } from '../../utils/gender';
import { exportReportExcel, exportReportPdf, ReportExport } from '../../utils/reportExport';
import { AttendanceRecording } from '../attendance/AttendanceRecording';

type MembershipTab = 'roster' | 'attendance';

export const MemberDirectory: React.FC<{
  onRegistered?: () => void;
  initialTab?: MembershipTab;
}> = ({ onRegistered, initialTab = 'roster' }) => {
  const { visibleMembers, visibleAttendance, currentUser, redListMembers, criticalAbsenteeMembers } = useCMS();
  const [activeTab, setActiveTab] = useState<MembershipTab>(initialTab);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCell, setSelectedCell] = useState('all');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [exportError, setExportError] = useState('');
  const pageSize = 25;
  const [selectedMember, setSelectedMember] = useState<Member | null>(null);
  const [outreachMember, setOutreachMember] = useState<{
    isOpen: boolean;
    name: string;
    phone: string;
    category: 'red_list_1' | 'red_list_2' | 'critical' | 'first_timer' | 'custom';
    consecutiveMissed: number;
    cellGroup?: string;
  }>({
    isOpen: false,
    name: '',
    phone: '',
    category: 'custom',
    consecutiveMissed: 0
  });

  const redMap = new Map(redListMembers.map((r) => [r.memberId, r]));
  const critMap = new Map(criticalAbsenteeMembers.map((r) => [r.memberId, r]));

  const filteredMembers = visibleMembers.filter((m) => {
    const matchesSearch =
      m.firstName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      m.lastName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      m.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      m.phone.includes(searchTerm);
    const matchesCell = selectedCell === 'all' || m.cellGroup.includes(selectedCell);
    return matchesSearch && matchesCell;
  });

  const totalPages = Math.max(1, Math.ceil(filteredMembers.length / pageSize));
  const pagedMembers = filteredMembers.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const genderSummary = getGenderSummary(filteredMembers);

  const handleExport = async (format: 'excel' | 'pdf') => {
    setExportError('');
    const report: ReportExport = {
      title: currentUser.role === 'pastor' ? 'Church Membership Roster' : 'Assigned Flock Roster',
      filename: `CPI_Flock_Roster_${new Date().toISOString().slice(0, 10)}`,
      columns: ['ID', 'First name', 'Last name', 'Phone', 'Email', 'City', 'Shepherd group', 'Shepherd', 'Stage', 'Gender', 'Date of birth'],
      rows: filteredMembers.map((member) => [
        member.id,
        member.firstName,
        member.lastName,
        formatGhanaianPhone(member.phone),
        member.email || '',
        member.city || '',
        member.cellGroup || '',
        member.currentShepherdName || '',
        member.spiritualStage || '',
        member.gender || 'Not specified',
        member.dateOfBirth || ''
      ]),
      summary: [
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

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, selectedCell]);

  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight">
            {currentUser.role === 'pastor' ? 'Church Membership' : 'My Assigned Flock'}
          </h2>
          <p className="text-xs text-[#FFFFFF]/75">
            {currentUser.role === 'pastor'
              ? `${visibleMembers.length} Members Enrolled Church-Wide`
              : `${visibleMembers.length} Souls assigned to your care`}
          </p>
        </div>

        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center">
          {activeTab === 'roster' && (
            <>
              <button type="button" onClick={() => void handleExport('excel')} className="flex min-h-11 w-full items-center justify-center rounded-lg bg-white px-4 py-2.5 text-xs font-semibold text-[#0F172A] sm:w-auto">
                <FileSpreadsheet className="mr-2 h-4 w-4" />
                Excel
              </button>
              <button type="button" onClick={() => void handleExport('pdf')} className="flex min-h-11 w-full items-center justify-center rounded-lg bg-white px-4 py-2.5 text-xs font-semibold text-[#0F172A] sm:w-auto">
                <Download className="mr-2 h-4 w-4" />
                PDF
              </button>
              <button type="button" onClick={() => setIsModalOpen(true)} className="col-span-2 flex min-h-11 w-full items-center justify-center rounded-lg bg-[#2563EB] px-4 py-2.5 text-xs font-bold text-white sm:col-span-1 sm:w-auto">
                <UserPlus className="mr-2 h-4 w-4" />
                Add member
              </button>
            </>
          )}
        </div>
      </div>
      {exportError && <p className="rounded-lg border border-red-500/60 bg-red-950/75 p-3 text-sm font-semibold text-red-300" role="alert">{exportError}</p>}

      <div className="grid w-full grid-cols-2 gap-2 sm:w-fit">
        <button
          type="button"
          onClick={() => setActiveTab('roster')}
          className={`flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-white/10 px-3 py-2.5 text-xs font-bold transition-colors ${
            activeTab === 'roster'
              ? 'bg-[#2563EB] text-[#FFFFFF]'
              : 'bg-[#0F172A] text-[#FFFFFF]/75 hover:text-white'
          }`}
        >
          <Users className="h-4 w-4" />
          Roster
          <span className="rounded-full bg-[#0F172A]/10 px-2 py-0.5">{visibleMembers.length}</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('attendance')}
          className={`flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-white/10 px-3 py-2.5 text-xs font-bold transition-colors ${
            activeTab === 'attendance'
              ? 'bg-[#2563EB] text-[#FFFFFF]'
              : 'bg-[#0F172A] text-[#FFFFFF]/75 hover:text-white'
          }`}
        >
          <CalendarCheck className="h-4 w-4" />
          Attendance
        </button>
      </div>

      {activeTab === 'attendance' ? (
        <AttendanceRecording embedded />
      ) : (
        <>
      <div className="rounded-lg border border-white/10 bg-[#0F172A] px-4 py-3 text-xs text-[#FFFFFF]/75">
        Gender totals for the current roster filter: {genderSummary.male} male ({genderSummary.maleShare}), {genderSummary.female} female ({genderSummary.femaleShare}), {genderSummary.unspecified} not specified. M:F {genderSummary.maleToFemale}.
      </div>

      {/* Search & Filter */}
      <div className="rounded-xl border border-white/10 bg-[#0F172A] p-3 sm:p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="w-full min-w-0 sm:w-80">
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by name, email, or telephone..."
            className="w-full px-3 py-2.5 bg-[#0F172A] text-sm text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2563EB] transition-all"
          />
        </div>

        {currentUser.role === 'pastor' && (
          <div className="w-full min-w-0 sm:w-auto sm:min-w-56">
            <select
              value={selectedCell}
              onChange={(e) => setSelectedCell(e.target.value)}
              className="w-full min-w-0 rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#2563EB] cursor-pointer transition-all"
            >
              <option value="all">All Shepherd Groups</option>
              <option value="Unassigned">Unassigned</option>
              <option value="Bethel">Bethel Cell (Central)</option>
              <option value="Eden">Eden Cell (South)</option>
              <option value="Moriah">Moriah Young Adults</option>
              <option value="Sharon">Sharon Cell (East)</option>
              <option value="Hebron">Hebron Cell (North)</option>
            </select>
          </div>
        )}
      </div>

      {/* Members Table */}
      {/* Members Table */}
      <div className="overflow-hidden rounded-xl border border-white/10 bg-[#0F172A] shadow-md">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs min-w-[760px]">
            <thead>
              <tr className="border-b border-white/10 bg-[#0F172A] text-[11px] uppercase tracking-wider text-[#FFFFFF]/75 font-extrabold">
                <th className="py-3.5 px-4">Name</th>
                <th className="py-3.5 px-4">Contact</th>
                <th className="py-3.5 px-4">Location</th>
                <th className="py-3.5 px-4">Shepherd</th>
                <th className="py-3.5 px-4">Gender</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filteredMembers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-[#FFFFFF]/75 text-sm">
                    No members match your search.
                  </td>
                </tr>
              ) : (
                pagedMembers.map((member) => {
                  const fullName = member.lastName === '-' ? member.firstName : `${member.firstName} ${member.lastName}`;
                  const cleanPhone = getCleanDialPhone(member.phone);
                  const formattedPhone = formatGhanaianPhone(member.phone);
                  return (
                    <tr key={member.id} className="text-white hover:bg-[#111D35]/80 transition-colors">
                      {/* Name in BLOCK LETTERS with eye button right beside the name */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedMember(member)}
                            className="font-bold text-white hover:text-[#2563EB] transition-colors cursor-pointer text-left uppercase tracking-wide"
                            title={`View full information for ${fullName.toUpperCase()}`}
                          >
                            {fullName}
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedMember(member)}
                            title={`View full information for ${fullName.toUpperCase()}`}
                            aria-label={`View full information for ${fullName.toUpperCase()}`}
                            className="p-1 rounded-md text-[#2563EB] hover:text-white hover:bg-[#2563EB] transition-colors cursor-pointer inline-flex items-center justify-center"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>

                      {/* Contact */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2 font-mono text-xs">
                          {formattedPhone ? (
                            <span className="font-semibold text-white whitespace-nowrap">
                              {formattedPhone}
                            </span>
                          ) : (
                            <span className="text-[#FFFFFF]/50 font-sans">No phone</span>
                          )}
                        </div>
                      </td>

                      {/* Location */}
                      <td className="py-3.5 px-4">
                        <span className="font-semibold text-[#FFFFFF]/85 uppercase">
                          {member.city || 'Central District'}
                        </span>
                      </td>

                      {/* Shepherd & Group */}
                      <td className="py-3.5 px-4">
                        <div>
                          {member.currentShepherdName ? (
                            <p className="text-[11px] text-[#2563EB] flex items-center gap-1 font-semibold uppercase">
                              <Shield className="w-3 h-3 shrink-0" />
                              <span className="truncate">{member.currentShepherdName}</span>
                            </p>
                          ) : (
                            <span className="text-[#FFFFFF]/75">Unassigned</span>
                          )}
                          <span className="text-[10px] text-[#FFFFFF]/60 block mt-0.5">
                            {member.cellGroup || 'Main Congregation'}
                          </span>
                        </div>
                      </td>

                      {/* Gender */}
                      <td className="py-3.5 px-4 text-[#FFFFFF]/75">
                        {member.gender || 'Not specified'}
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-4 space-y-1">
                        <div>
                          <span className="px-2 py-0.5 text-[10px] font-bold rounded bg-[#0F172A] border border-white/10 text-[#2563EB]">
                            {member.status}
                          </span>
                        </div>
                        {redMap.has(member.id) && (
                          <div>
                            <span className="px-2 py-0.5 text-[9px] font-extrabold rounded bg-red-950/80 border border-red-500/40 text-red-300">
                              Red List ({redMap.get(member.id)?.consecutiveMissedSundays} Missed)
                            </span>
                          </div>
                        )}
                        {critMap.has(member.id) && (
                          <div>
                            <span className="px-2 py-0.5 text-[9px] font-extrabold rounded bg-red-950 border border-red-500/60 text-red-200">
                              Critical ({critMap.get(member.id)?.consecutiveMissedSundays}+ Missed)
                            </span>
                          </div>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {cleanPhone && (
                            <>
                              <a
                                href={`tel:${cleanPhone}`}
                                title={`Call ${fullName}`}
                                className="p-1.5 rounded-lg border border-white/10 bg-[#0F172A] text-[#FFFFFF]/80 hover:text-white hover:border-[#2563EB] transition-colors cursor-pointer inline-flex items-center justify-center"
                              >
                                <Phone className="w-3.5 h-3.5" />
                              </a>
                              <button
                                type="button"
                                onClick={() => setOutreachMember({
                                  isOpen: true,
                                  name: fullName,
                                  phone: formattedPhone,
                                  category: redMap.has(member.id) ? 'red_list_1' : critMap.has(member.id) ? 'critical' : 'custom',
                                  consecutiveMissed: redMap.get(member.id)?.consecutiveMissedSundays || critMap.get(member.id)?.consecutiveMissedSundays || 0,
                                  cellGroup: member.cellGroup
                                })}
                                title={`Message ${fullName}`}
                                className="p-1.5 rounded-lg border border-white/10 bg-[#0F172A] text-[#2563EB] hover:bg-[#2563EB] hover:text-white transition-colors cursor-pointer inline-flex items-center justify-center"
                              >
                                <MessageSquare className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => setSelectedMember(member)}
                            title={`View full information for ${fullName.toUpperCase()}`}
                            className="flex items-center gap-1 rounded-lg border border-[#2563EB]/40 bg-[#0F172A] px-2.5 py-1.5 text-xs font-bold text-[#2563EB] hover:bg-[#2563EB] hover:text-[#FFFFFF] cursor-pointer transition-colors"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span className="hidden sm:inline">View profile</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
        {filteredMembers.length > 0 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#111D35] px-4 py-3 md:border-t-0 md:bg-transparent">
            <p className="text-[11px] text-[#FFFFFF]/75">
              Showing {(currentPage - 1) * pageSize + 1}-{Math.min(currentPage * pageSize, filteredMembers.length)} of {filteredMembers.length}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
                className="min-h-10 min-w-20 rounded-lg px-3 py-2 bg-[#0F172A] text-xs text-[#FFFFFF]/75 disabled:opacity-40"
              >
                Previous
              </button>
              <span className="text-xs font-mono text-white">Page {Math.min(currentPage, totalPages)} of {totalPages}</span>
              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))}
                className="min-h-10 min-w-20 rounded-lg px-3 py-2 bg-[#0F172A] text-xs text-[#FFFFFF]/75 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Member Profile / Edit Modal */}
      <MemberDetailModal
        member={selectedMember}
        isOpen={!!selectedMember}
        onClose={() => setSelectedMember(null)}
      />

      {/* Add Person Modal */}
      <AddPersonModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onRegistered={onRegistered}
      />

      {/* Direct Outreach Modal */}
      <DirectOutreachModal
        isOpen={outreachMember.isOpen}
        onClose={() => setOutreachMember((prev) => ({ ...prev, isOpen: false }))}
        recipientName={outreachMember.name}
        phone={outreachMember.phone}
        category={outreachMember.category}
        consecutiveMissed={outreachMember.consecutiveMissed}
        cellGroup={outreachMember.cellGroup}
      />
        </>
      )}
    </div>
  );
};

export default MemberDirectory;
