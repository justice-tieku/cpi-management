import React, { useState } from 'react';
import {
  UserCheck,
  Users,
  Shield,
  ArrowRight,
  Clock,
  CheckCircle2,
  Filter,
  BookOpen,
  CircleDollarSign,
  CalendarCheck,
  TrendingUp,
  UserPlus,
  RefreshCw,
  Phone,
  Layers,
  ChevronRight,
  AlertCircle,
  Copy,
  Check,
  Mail,
  Lock,
  X,
  Trash2,
  UserMinus
} from 'lucide-react';
import { useCMS } from '../../context/CMSContext';
import { apiClient } from '../../services/apiClient';
import { formatGhanaianPhone } from '../../utils/phone';
import { validateName, validateEmail, validatePhone, validateText, formatPhone } from '../../utils/validation';

export const ShepherdAssignmentManagement: React.FC = () => {
  const {
    members,
    shepherds,
    attendanceRecords,
    cellMeetings,
    followUpTasks,
    reassignMember,
    batchReassignMembers,
    unassignMembers,
    deleteShepherd,
    setPpitShepherdPermission,
    assignmentsHistory
  } = useCMS();

  // Mode: 'categories' (overview of all cells) or 'deep-dive' (individual shepherd)
  const [viewMode, setViewMode] = useState<'categories' | 'deep-dive'>('categories');
  const [selectedShepherdId, setSelectedShepherdId] = useState<string>(shepherds[0]?.id || '');

  // Reassignment / Bulk Assignment Modal State
  const [showReassignModal, setShowReassignModal] = useState(false);
  const [selectedModalMemberIds, setSelectedModalMemberIds] = useState<string[]>([]);
  const [modalMemberSearch, setModalMemberSearch] = useState('');
  const [modalMemberFilter, setModalMemberFilter] = useState<'all' | 'unassigned' | 'assigned'>('all');
  const [modalActionMode, setModalActionMode] = useState<'assign' | 'unassign'>('assign');
  const [targetShepherdId, setTargetShepherdId] = useState<string>(shepherds[0]?.id || '');
  const [transferReason, setTransferReason] = useState('Shepherd group assignment');
  const [isTransferring, setIsTransferring] = useState(false);
  const [reassignError, setReassignError] = useState<string | null>(null);
  const [tableSelectedIds, setTableSelectedIds] = useState<string[]>([]);
  const [isUnassigningId, setIsUnassigningId] = useState<string | null>(null);
  const [shepherdActionError, setShepherdActionError] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState('');
  const [isDeletingShepherd, setIsDeletingShepherd] = useState(false);
  const [isUpdatingPpit, setIsUpdatingPpit] = useState(false);

  // Invite / Create Shepherd Modal State
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [newShepherdName, setNewShepherdName] = useState('');
  const [newShepherdEmail, setNewShepherdEmail] = useState('');
  const [newShepherdPhone, setNewShepherdPhone] = useState('');
  const [newShepherdCell, setNewShepherdCell] = useState('');
  const [newShepherdPassword, setNewShepherdPassword] = useState('');
  const [isPpitShepherd, setIsPpitShepherd] = useState(false);
  const [isCreatingShepherd, setIsCreatingShepherd] = useState(false);
  const [inviteError, setInviteError] = useState('');
  const [shepherdPhoneError, setShepherdPhoneError] = useState('');
  const [createdCredentials, setCreatedCredentials] = useState<{
    name: string;
    email: string;
    cell: string;
    password: string;
    requiresEmailVerification: boolean;
    verificationEmailSent: boolean;
  } | null>(null);
  const [copiedNotice, setCopiedNotice] = useState(false);

  const handleCreateShepherd = async (e: React.FormEvent) => {
    e.preventDefault();
    const errors: string[] = [];
    const nameErr = validateName(newShepherdName, 'Name');
    if (nameErr) errors.push(nameErr);
    if (!newShepherdEmail.trim()) errors.push('Email is required.');
    else {
      const emailErr = validateEmail(newShepherdEmail.trim());
      if (emailErr) errors.push(emailErr);
    }
    const phoneErr = newShepherdPhone.trim() ? validatePhone(newShepherdPhone) : null;
    setShepherdPhoneError(phoneErr || '');
    if (phoneErr) errors.push(phoneErr);
    const cellErr = validateText(newShepherdCell, 'Cell name', 2, 120);
    if (cellErr) errors.push(cellErr);
    if (newShepherdPassword.trim().length < 6) errors.push('Password must be at least 6 characters.');
    if (errors.length > 0) {
      setInviteError(errors.filter((error) => error !== phoneErr).join(' '));
      return;
    }

    setInviteError('');
    setIsCreatingShepherd(true);

    try {
      const res = await apiClient.createShepherd({
        name: newShepherdName.trim(),
        email: newShepherdEmail.trim(),
        phone: newShepherdPhone.trim() ? formatPhone(newShepherdPhone.trim()) : undefined,
        cellName: newShepherdCell.trim(),
        password: newShepherdPassword.trim(),
        isPpitShepherd
      });

      if (!res.success) {
        console.error('[Shepherd account creation failed]', res.error);
        const rawErr = typeof res.error === 'string' && res.error.trim() ? res.error : 'Could not add shepherd.';
        setInviteError(rawErr.replace(/supabase/gi, 'database'));
        return;
      }

      setCreatedCredentials({
        name: newShepherdName.trim(),
        email: newShepherdEmail.trim(),
        cell: newShepherdCell.trim(),
        password: newShepherdPassword.trim(),
        requiresEmailVerification: res.requiresEmailVerification === true,
        verificationEmailSent: res.requiresEmailVerification === true && res.confirmationEmailSent === true
      });

      setNewShepherdName('');
      setNewShepherdEmail('');
      setNewShepherdPhone('');
      setShepherdPhoneError('');
      setNewShepherdCell('');
      setNewShepherdPassword('');
      setIsPpitShepherd(false);

      // Success is shown inside the modal via createdCredentials panel
    } catch (error) {
      console.error('[Shepherd account creation request failed]', error);
      setInviteError('Could not add shepherd.');
    } finally {
      setIsCreatingShepherd(false);
    }
  };

  const copyCredentialsForShare = () => {
    if (!createdCredentials) return;
    const text = `Shalom ${createdCredentials.name},

Your Shepherd portal access for Cross Passion International is ready:
• Website: https://cpi-management.vercel.app
• Email: ${createdCredentials.email}
• Password: ${createdCredentials.password}
• Assigned Cell: ${createdCredentials.cell}

${createdCredentials.requiresEmailVerification ? 'New shepherd accounts must first verify their email using the separate verification link sent to their inbox.' : ''}

Please sign in and lead your flock in prayer and discipleship. God bless you!`;

    navigator.clipboard.writeText(text);
    setCopiedNotice(true);
    setTimeout(() => setCopiedNotice(false), 3000);
  };

  // Active Shepherd for Deep Dive
  const activeShepherd = shepherds.find((s) => s.id === selectedShepherdId) || shepherds[0] || {
    id: '',
    name: 'No shepherd yet',
    cell: '—',
    assignedCount: 0,
    maxCapacity: 30,
    isPpitShepherd: false
  };
  const activeMembers = members.filter(
    (m) => activeShepherd && (
      m.currentShepherdId === activeShepherd.id ||
      (!m.currentShepherdId && m.cellGroup === activeShepherd.cell)
    )
  );
  const activeMeetings = cellMeetings.filter(
    (cm) => activeShepherd && (cm.shepherdId === activeShepherd.id || cm.cellName === activeShepherd.cell)
  );
  const activeMemberIds = new Set(activeMembers.map((member) => member.id));
  const activeAttendance = attendanceRecords.filter(
    (record) => activeMemberIds.has(record.memberId) && record.serviceCategory !== 'cell'
  );
  const activeTasks = followUpTasks.filter((t) => activeShepherd && t.shepherdId === activeShepherd.id);

  // Cell Category Stats (Calculated across all cells)
  const cellStats = shepherds.map((sh) => {
    const shMembers = members.filter(
      (m) => m.currentShepherdId === sh.id || (!m.currentShepherdId && m.cellGroup === sh.cell)
    );
    const shMemberIds = new Set(shMembers.map((member) => member.id));
    const shMeetings = cellMeetings.filter(
      (cm) => cm.shepherdId === sh.id || cm.cellName === sh.cell
    );
    const shAttendance = attendanceRecords.filter(
      (record) => shMemberIds.has(record.memberId) && record.serviceCategory !== 'cell'
    );
    const presentCount = shAttendance.filter((a) => a.status === 'Present').length;
    const totalOffering = shMeetings.reduce((sum, m) => sum + (m.offeringAmount || 0), 0);
    const totalCellAttendees = shMeetings.reduce((sum, m) => sum + (m.attendeesCount || 0), 0);
    const avgMeetingAttendees = shMeetings.length > 0 ? Math.round(totalCellAttendees / shMeetings.length) : 0;
    const loadPercent = Math.round((shMembers.length / sh.maxCapacity) * 100);
    const sundayRate = shMembers.length > 0 ? Math.round((presentCount / shMembers.length) * 100) : 0;

    return {
      ...sh,
      actualCount: shMembers.length,
      loadPercent,
      totalOffering,
      totalMeetings: shMeetings.length,
      avgMeetingAttendees,
      sundayRate,
      presentCount
    };
  });

  const handleTogglePpitPermission = async () => {
    if (!activeShepherd.id) return;
    const nextGranted = !activeShepherd.isPpitShepherd;
    setIsUpdatingPpit(true);
    setReassignError(null);
    const result = await setPpitShepherdPermission(activeShepherd.id, nextGranted);
    setIsUpdatingPpit(false);
    if (result.success) {
      setSuccessNotice(
        nextGranted
          ? `PPIT permission granted to ${activeShepherd.name}.`
          : `PPIT permission revoked from ${activeShepherd.name}.`
      );
      setTimeout(() => setSuccessNotice(''), 3000);
    } else {
      setReassignError(result.error || 'Unable to update PPIT permission.');
    }
  };

  const handleDeleteShepherd = async () => {
    if (!activeShepherd.id) return;
    if (!window.confirm(`Delete ${activeShepherd.name}? This removes their login and leaves assigned members unassigned. This cannot be undone.`)) return;
    setIsDeletingShepherd(true);
    setShepherdActionError(null);
    try {
      const result = await deleteShepherd(activeShepherd.id);
      if (result.success) {
        setSuccessNotice('Shepherd deleted successfully.');
        setTimeout(() => setSuccessNotice(''), 3000);
      } else {
        setShepherdActionError(result.error || 'Unable to delete the shepherd.');
      }
    } catch (error) {
      console.error('[Shepherd deletion] Unexpected error:', error);
      setShepherdActionError('Unable to delete the shepherd. Please try again.');
    } finally {
      setIsDeletingShepherd(false);
    }
  };

  const handleOpenTransfer = (memberIds?: string | string[], defaultMode: 'assign' | 'unassign' = 'assign') => {
    const initialIds = Array.isArray(memberIds)
      ? memberIds
      : memberIds
        ? [memberIds]
        : [];
    setSelectedModalMemberIds(initialIds);
    setModalMemberSearch('');
    setModalMemberFilter(initialIds.length > 0 ? 'all' : 'unassigned');
    setModalActionMode(defaultMode);
    const firstMember = initialIds.length > 0 ? members.find((m) => m.id === initialIds[0]) : undefined;
    const nextShepherd =
      shepherds.find((shepherd) => shepherd.id !== firstMember?.currentShepherdId) ||
      shepherds[0];
    if (nextShepherd) setTargetShepherdId(nextShepherd.id);
    setReassignError(null);
    setShowReassignModal(true);
  };

  const handleUnassignSingle = async (memberId: string, memberName: string) => {
    setIsUnassigningId(memberId);
    setShepherdActionError(null);
    const res = await unassignMembers([memberId], 'Unassigned by Pastor');
    setIsUnassigningId(null);
    if (res.success) {
      setTableSelectedIds((prev) => prev.filter((id) => id !== memberId));
      setSuccessNotice(`${memberName} has been unassigned.`);
      setTimeout(() => setSuccessNotice(''), 3000);
    } else {
      setShepherdActionError(res.error || 'Unable to unassign member.');
    }
  };

  const handleExecuteTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedModalMemberIds.length === 0) {
      setReassignError('Please select at least one member.');
      return;
    }

    if (modalActionMode === 'unassign') {
      setReassignError(null);
      setIsTransferring(true);
      try {
        const res = await unassignMembers(selectedModalMemberIds, transferReason);
        if (res.success) {
          setTableSelectedIds([]);
          setSuccessNotice(`Unassigned ${res.count || selectedModalMemberIds.length} member(s) successfully.`);
          setShowReassignModal(false);
          setTimeout(() => setSuccessNotice(''), 3000);
        } else {
          setReassignError(res.error || 'Unable to unassign selected members.');
        }
      } catch {
        setReassignError('Unable to unassign selected members. Please try again.');
      } finally {
        setIsTransferring(false);
      }
      return;
    }

    if (!targetShepherdId) {
      setReassignError('Please select a target shepherd.');
      return;
    }
    const reasonErr = validateText(transferReason, 'Assignment reason', 2, 500);
    if (reasonErr) {
      setReassignError(reasonErr);
      return;
    }

    setReassignError(null);
    setIsTransferring(true);

    try {
      const res =
        selectedModalMemberIds.length === 1
          ? await reassignMember(selectedModalMemberIds[0], targetShepherdId, transferReason)
          : await batchReassignMembers(selectedModalMemberIds, targetShepherdId, transferReason);
      if (res.success) {
        setTableSelectedIds([]);
        setSuccessNotice(
          selectedModalMemberIds.length === 1
            ? 'Member assigned successfully.'
            : `${('count' in res && res.count) || selectedModalMemberIds.length} members assigned successfully.`
        );
        setShowReassignModal(false);
        setTimeout(() => setSuccessNotice(''), 3000);
      } else {
        setReassignError(res.error || 'Unable to assign selected members. Please try again.');
      }
    } catch {
      setReassignError('Unable to assign selected members. Please try again.');
    } finally {
      setIsTransferring(false);
    }
  };

  return (
    <div className="p-5 md:p-8 space-y-6 max-w-[1600px] mx-auto">
      {/* Header */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 rounded-2xl border border-white/20 bg-[#111D35] p-6 shadow-xl">
        <div>
          <h2 className="text-2xl md:text-3xl font-bold text-[#FFFFFF] tracking-tight">
            Shepherds Management
          </h2>
          <p className="text-xs text-[#FFFFFF]/78 mt-1">
            Manage shepherd groups, assignments, and flock activity
          </p>
        </div>

        {/* Actions & View Mode Switcher */}
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => handleOpenTransfer()}
            className="rounded-lg border border-white/25 px-3.5 py-2 bg-[#17212D] hover:bg-white/10 text-[#FFFFFF] text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 shadow-sm"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#3B82F6]" />
            <span>Assign / Unassign Members</span>
          </button>

          <button
            data-tour="shepherds-add"
            onClick={() => {
              setCreatedCredentials(null);
              setInviteError('');
              setShepherdPhoneError('');
              setShowInviteModal(true);
            }}
            className="rounded-lg px-3.5 py-2 bg-[#2563EB] hover:bg-[#2563EB] text-[#FFFFFF] text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 shadow-sm"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>+ Add New Shepherd</span>
          </button>

          <div data-tour="shepherds-mode" className="flex items-center gap-2 rounded-lg border border-white/20 bg-[#0F172A] p-1">
            <button
              onClick={() => setViewMode('categories')}
              className={`px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                viewMode === 'categories'
                  ? 'rounded-md bg-[#2563EB] text-[#FFFFFF] shadow-sm'
                  : 'text-[#FFFFFF]/78 hover:text-[#FFFFFF]'
              }`}
            >
              All Cells
            </button>
            <button
              onClick={() => setViewMode('deep-dive')}
              className={`px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                viewMode === 'deep-dive'
                  ? 'rounded-md bg-[#2563EB] text-[#FFFFFF] shadow-sm'
                  : 'text-[#FFFFFF]/78 hover:text-[#FFFFFF]'
              }`}
            >
              Individual Shepherd
            </button>
          </div>
        </div>
      </div>

      {/* Success Notification Alert */}
      {successNotice && (
        <div key={successNotice} data-feedback="success" className="rounded-lg border p-4 text-xs font-semibold flex items-center gap-2 shadow-sm">
          <CheckCircle2 className="w-4 h-4 text-[#2563EB] shrink-0" />
          <span>{successNotice}</span>
        </div>
      )}
      {shepherdActionError && (
        <div key={shepherdActionError} data-feedback="error" className="rounded-lg  border-[#FFFFFF]/20 bg-[#111D35] p-4 text-[#FFFFFF] text-xs font-semibold flex items-center gap-2 shadow-sm" role="alert">
          <AlertCircle className="w-4 h-4 shrink-0 text-[#FFFFFF]" />
          <span>{shepherdActionError}</span>
        </div>
      )}

      {/* MODE 1: ALL CELLS IN CATEGORIES */}
      {viewMode === 'categories' && (
        <div className="space-y-6">
          {/* Category Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Category A: Sunday Attendance */}
            <div className="rounded-2xl border border-white/25 bg-[#111D35] p-5 shadow-lg space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-[#FFFFFF] uppercase tracking-wider">
                  Attendance
                </span>
                <CalendarCheck className="w-4 h-4 text-[#FFFFFF]" />
              </div>
              <p className="text-xl font-black text-[#FFFFFF] font-mono">
                {Math.round(cellStats.reduce((sum, s) => sum + s.sundayRate, 0) / cellStats.length)}% Avg
              </p>
              <p className="text-[11px] text-[#FFFFFF]">
                Sunday attendance across {cellStats.length} groups
              </p>
            </div>

            {/* Category B: Cell Offerings */}
            <div className="rounded-2xl border border-white/25 bg-[#111D35] p-5 shadow-lg space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-[#FFFFFF] uppercase tracking-wider">
                  Cell Offerings
                </span>
                <CircleDollarSign className="w-4 h-4 text-[#FFFFFF]" />
              </div>
              <p className="text-xl font-black text-[#FFFFFF] font-mono">
                GH₵ {cellStats.reduce((sum, s) => sum + s.totalOffering, 0).toFixed(2)}
              </p>
              <p className="text-[11px] text-[#FFFFFF]">
                Total cell offerings
              </p>
            </div>

            {/* Category C: Growth & Capacity */}
            <div className="rounded-2xl border border-white/25 bg-[#111D35] p-5 shadow-lg space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-[#FFFFFF] uppercase tracking-wider">
                  Growth &amp; Capacity
                </span>
                <Users className="w-4 h-4 text-[#FFFFFF]" />
              </div>
              <p className="text-xl font-black text-[#FFFFFF] font-mono">
                {members.length} Members
              </p>
              <p className="text-[11px] text-[#FFFFFF]">
                {cellStats.length} groups • {Math.round((members.length / 150) * 100)}% capacity
              </p>
            </div>

            {/* Category D: Cell Meetings */}
            <div className="rounded-2xl border border-white/25 bg-[#111D35] p-5 shadow-lg space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-[#FFFFFF] uppercase tracking-wider">
                  Cell Meetings
                </span>
                <BookOpen className="w-4 h-4 text-[#FFFFFF]" />
              </div>
              <p className="text-xl font-black text-[#FFFFFF] font-mono">
                {cellMeetings.length} Held
              </p>
              <p className="text-[11px] text-[#FFFFFF]">
                Reported by shepherds
              </p>
            </div>
          </div>

          {/* Collated Category Table of All Cells */}
          <div className="rounded-2xl border border-white/20 bg-[#111D35] p-5 shadow-lg space-y-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-[#FFFFFF] uppercase tracking-wider">
                  All Shepherd Groups — Category Breakdown
                </h3>
                <p className="text-xs text-[#FFFFFF]/78 mt-0.5">
                  Click any shepherd group to view members
                </p>
              </div>

              <button
                onClick={() => handleOpenTransfer()}
                className="px-3.5 py-1.5 bg-[#2563EB] hover:bg-[#2563EB] text-[#FFFFFF] text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors shadow-sm"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Reassign / Transfer Member</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="text-[10px] uppercase tracking-wider text-[#FFFFFF]/78 font-semibold bg-[#0F172A]">
                    <th className="py-3 px-3">Shepherd &amp; Group</th>
                    <th className="py-3 px-3 font-mono">Flock / Capacity</th>
                    <th className="py-3 px-3">Sunday Attendance</th>
                    <th className="py-3 px-3">Cell Meeting Rate</th>
                    <th className="py-3 px-3">Cell Offerings</th>
                    <th className="py-3 px-3">Growth Status</th>
                    <th className="py-3 px-3 text-right">Deep Dive</th>
                  </tr>
                </thead>
                <tbody className=" divide-[#0F172A]">
                  {cellStats.map((cs) => (
                    <tr
                      key={cs.id}
                      onClick={() => {
                        setSelectedShepherdId(cs.id);
                        setViewMode('deep-dive');
                      }}
                      className="hover:bg-[#0F172A] transition-colors cursor-pointer"
                    >
                      <td className="py-3 px-3">
                        <p className="font-semibold text-[#FFFFFF]">{cs.name}</p>
                        <p className="text-[11px] text-[#2563EB] font-medium">{cs.cell}</p>
                      </td>
                      <td className="py-3 px-3 font-mono">
                        <span className="font-bold text-[#FFFFFF]">{cs.actualCount}</span> / {cs.maxCapacity} Souls
                      </td>
                      <td className="py-3 px-3">
                        <span className="font-bold text-[#FFFFFF] font-mono">{cs.sundayRate}%</span>
                        <span className="text-[#FFFFFF]/78 text-[10px] ml-1.5">({cs.presentCount} present)</span>
                      </td>
                      <td className="py-3 px-3">
                        <span className="font-semibold text-[#FFFFFF]">{cs.totalMeetings} meetings</span>
                        <span className="text-[#FFFFFF]/78 text-[10px] ml-1">avg {cs.avgMeetingAttendees}</span>
                      </td>
                      <td className="py-3 px-3 font-mono text-[#FFFFFF] font-bold">
                        GH₵ {cs.totalOffering.toFixed(2)}
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`px-2 py-0.5  text-[10px] font-semibold ${
                            cs.loadPercent >= 100
                              ? 'bg-[#0F172A]/40 text-[#FFFFFF]  '
                              : cs.loadPercent >= 85
                              ? 'bg-[#0F172A]/40 text-[#FFFFFF]  '
                              : 'bg-[#0F172A]/40 text-[#FFFFFF]  '
                          }`}
                        >
                          {cs.loadPercent >= 100
                            ? 'Capacity Reached'
                            : cs.loadPercent >= 85
                            ? 'Near Limit'
                            : 'Optimal Growth'}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right">
                        <span className="inline-flex items-center gap-1 text-[#2563EB] hover:text-[#2563EB] font-semibold text-xs">
                          <span>Inspect</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* MODE 2: INDIVIDUAL SHEPHERD & CELL DEEP DIVE */}
      {viewMode === 'deep-dive' && (
        <div className="space-y-6">
          {/* Shepherd Selection Pills */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {shepherds.map((sh) => (
              <button
                key={sh.id}
                type="button"
                onClick={() => setSelectedShepherdId(sh.id)}
                className={`rounded-xl border px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                  selectedShepherdId === sh.id
                    ? 'border-[#2563EB] bg-[#2563EB] text-[#FFFFFF] shadow-md'
                    : 'border-white/25 bg-[#17212D] text-[#FFFFFF]/85 hover:border-white/50 hover:bg-[#1E2B3A] hover:text-[#FFFFFF]'
                }`}
              >
                {sh.name} ({sh.cell.split(' ')[0]})
              </button>
            ))}
          </div>

          {/* Deep Dive Dossier Card */}
          <div className="rounded-2xl border border-white/20 bg-[#111D35] p-6 shadow-xl space-y-6">
            {/* Top Shepherd Identity Row */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-5 border-b border-white/15">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-lg font-bold text-[#FFFFFF]">{activeShepherd.name}</h3>
                  {activeShepherd.isPpitShepherd && (
                    <span className="rounded text-[10px] font-bold uppercase tracking-wider text-[#FFFFFF] bg-[#2563EB] px-2 py-0.5">
                      PPIT Permitted
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#FFFFFF]/78 mt-1">
                  Shepherd Group: <strong className="text-[#FFFFFF]">{activeShepherd.cell}</strong>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleTogglePpitPermission}
                  disabled={isUpdatingPpit || !activeShepherd.id}
                  className={`rounded-lg border px-3.5 py-2 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50 ${
                    activeShepherd.isPpitShepherd
                      ? 'border-[#2563EB]/50 bg-[#17212D] hover:bg-[#2563EB]/20 text-[#60A5FA]'
                      : 'border-white/25 bg-[#17212D] hover:bg-white/10 text-[#FFFFFF]'
                  }`}
                >
                  <Shield className="w-3.5 h-3.5" />
                  <span>
                    {isUpdatingPpit
                      ? 'Updating...'
                      : activeShepherd.isPpitShepherd
                        ? 'Revoke PPIT Permission'
                        : 'Grant PPIT Permission'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleDeleteShepherd}
                  disabled={isDeletingShepherd}
                  className="rounded-lg border border-red-400/40 bg-red-950/30 hover:bg-red-950/50 text-red-300 px-3.5 py-2 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{isDeletingShepherd ? 'Deleting...' : 'Delete Shepherd'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenTransfer()}
                  className="rounded-lg border border-[#2563EB] px-3.5 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-[#FFFFFF] text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors shadow-sm"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Assign / Transfer Soul</span>
                </button>
              </div>
            </div>

            {/* Quick Stats Grid for this Shepherd */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="rounded-xl border border-white/20 bg-[#0F172A]/80 p-4">
                <span className="text-[10px] uppercase text-[#FFFFFF]/78 block font-medium">Assigned Flock</span>
                <span className="text-lg font-bold text-[#FFFFFF] font-mono mt-0.5 block">
                  {activeMembers.length} / {activeShepherd.maxCapacity} Souls
                </span>
              </div>
              <div className="rounded-xl border border-white/20 bg-[#0F172A]/80 p-4">
                <span className="text-[10px] uppercase text-[#FFFFFF]/78 block font-medium">Sunday Attendance</span>
                <span className="text-lg font-bold text-[#FFFFFF] font-mono mt-0.5 block">
                  {activeAttendance.filter((a) => a.status === 'Present').length} Present
                </span>
              </div>
              <div className="rounded-xl border border-white/20 bg-[#0F172A]/80 p-4">
                <span className="text-[10px] uppercase text-[#FFFFFF]/78 block font-medium">Cell Meetings</span>
                <span className="text-lg font-bold text-[#FFFFFF] font-mono mt-0.5 block">
                  {activeMeetings.length} Held
                </span>
              </div>
              <div className="rounded-xl border border-white/20 bg-[#0F172A]/80 p-4">
                <span className="text-[10px] uppercase text-[#FFFFFF]/78 block font-medium">Cell Offering Remitted</span>
                <span className="text-lg font-bold text-[#FFFFFF] font-mono mt-0.5 block">
                  GH₵ {activeMeetings.reduce((sum, m) => sum + (m.offeringAmount || 0), 0).toFixed(2)}
                </span>
              </div>
            </div>

            {/* Section 1: Assigned Members in this Cell */}
            <div className="space-y-3 pt-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-xs font-bold text-[#FFFFFF] uppercase tracking-wider flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#2563EB]" />
                  <span>Members Assigned to {activeShepherd.cell} ({activeMembers.length})</span>
                </h4>
                <div className="flex flex-wrap items-center gap-2">
                  {tableSelectedIds.length > 0 ? (
                    <>
                      <span className="text-xs font-semibold text-[#60A5FA]">
                        {tableSelectedIds.length} selected
                      </span>
                      <button
                        type="button"
                        onClick={() => handleOpenTransfer(tableSelectedIds, 'assign')}
                        className="rounded-lg border border-[#2563EB] bg-[#2563EB] hover:bg-[#1D4ED8] px-3 py-1.5 text-xs font-semibold text-[#FFFFFF] cursor-pointer"
                      >
                        Transfer Selected
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenTransfer(tableSelectedIds, 'unassign')}
                        className="rounded-lg border border-red-400/40 bg-red-950/30 hover:bg-red-950/50 px-3 py-1.5 text-xs font-semibold text-red-300 cursor-pointer"
                      >
                        Unassign Selected
                      </button>
                    </>
                  ) : (
                    <span className="text-xs text-[#FFFFFF]/78">
                      Select members to transfer or unassign in bulk
                    </span>
                  )}
                </div>
              </div>

              <div className="overflow-hidden rounded-xl border border-white/20 bg-[#0F172A]/70">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-white/20 text-[10px] uppercase tracking-wider text-[#FFFFFF]/85 font-semibold bg-[#14223D]">
                        <th className="py-2.5 px-3 w-9">
                          <input
                            type="checkbox"
                            aria-label="Select all assigned members"
                            checked={activeMembers.length > 0 && activeMembers.every((m) => tableSelectedIds.includes(m.id))}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setTableSelectedIds(activeMembers.map((m) => m.id));
                              } else {
                                setTableSelectedIds([]);
                              }
                            }}
                            className="h-4 w-4 cursor-pointer"
                          />
                        </th>
                        <th className="py-2.5 px-3">Member Name</th>
                        <th className="py-2.5 px-3">Telephone</th>
                        <th className="py-2.5 px-3">Enrolled Date</th>
                        <th className="py-2.5 px-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/15">
                      {activeMembers.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-6 text-center text-[#FFFFFF]/78">
                            No data recorded yet
                          </td>
                        </tr>
                      ) : (
                        activeMembers.map((m) => {
                          const fullName = `${m.firstName} ${m.lastName}`;
                          const isChecked = tableSelectedIds.includes(m.id);
                          return (
                            <tr key={m.id} className="hover:bg-[#14223D]/60 transition-colors">
                              <td className="py-2.5 px-3">
                                <input
                                  type="checkbox"
                                  aria-label={`Select ${fullName}`}
                                  checked={isChecked}
                                  onChange={(e) => {
                                    if (e.target.checked) {
                                      setTableSelectedIds((prev) => [...prev, m.id]);
                                    } else {
                                      setTableSelectedIds((prev) => prev.filter((id) => id !== m.id));
                                    }
                                  }}
                                  className="h-4 w-4 cursor-pointer"
                                />
                              </td>
                              <td className="py-2.5 px-3 font-semibold text-[#FFFFFF]">
                                {fullName}
                              </td>
                              <td className="py-2.5 px-3 text-[#FFFFFF]/78 font-mono">{formatGhanaianPhone(m.phone)}</td>
                              <td className="py-2.5 px-3 text-[#FFFFFF]/78 font-mono text-[11px]">
                                {m.registeredAt}
                              </td>
                              <td className="py-2.5 px-3 text-right">
                                <div className="inline-flex items-center justify-end gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => handleOpenTransfer(m.id, 'assign')}
                                    className="rounded-lg border border-white/20 px-2.5 py-1 bg-[#17212D] hover:bg-[#2563EB] hover:border-[#2563EB] text-[#FFFFFF]/90 hover:text-[#FFFFFF] text-xs font-medium cursor-pointer transition-colors"
                                  >
                                    Transfer
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isUnassigningId === m.id}
                                    onClick={() => void handleUnassignSingle(m.id, fullName)}
                                    className="rounded-lg border border-red-400/40 bg-red-950/30 hover:bg-red-950/50 px-2.5 py-1 text-red-300 text-xs font-medium cursor-pointer transition-colors disabled:opacity-50"
                                  >
                                    {isUnassigningId === m.id ? 'Removing...' : 'Unassign'}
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
            </div>

            {/* Section 2: Cell Fellowship Meetings Log */}
            <div className="space-y-3 pt-2">
              <h4 className="text-xs font-bold text-[#FFFFFF] uppercase tracking-wider flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#FFFFFF]" />
                <span>Cell Meetings Log for {activeShepherd.cell}</span>
              </h4>

              <div className="overflow-hidden rounded-xl border border-white/20 bg-[#0F172A]/70 divide-y divide-white/15">
                {activeMeetings.length === 0 ? (
                  <p className="p-5 text-center text-[#FFFFFF]/78 text-xs">
                    No data recorded yet
                  </p>
                ) : (
                  activeMeetings.map((cm) => (
                    <div key={cm.id} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                      <div>
                        <p className="font-semibold text-[#FFFFFF]">{cm.topic}</p>
                        <p className="text-[#FFFFFF]/78 text-[11px] mt-0.5">{cm.notes}</p>
                        <p className="text-[10px] text-[#FFFFFF]/78 mt-1 font-mono">Date: {cm.date}</p>
                      </div>
                      <div className="flex items-center gap-4 shrink-0 text-left sm:text-right">
                        <div>
                          <span className="text-[10px] text-[#FFFFFF]/78 uppercase block">Attendees</span>
                          <span className="font-bold text-[#FFFFFF] font-mono">{cm.attendeesCount} Souls</span>
                        </div>
                        <div>
                          <span className="text-[10px] text-[#FFFFFF]/78 uppercase block">Offering</span>
                          <span className="font-bold text-[#FFFFFF] font-mono">GH₵ {(cm.offeringAmount || 0).toFixed(2)}</span>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {viewMode === 'categories' && assignmentsHistory.length > 0 && (
        <div className="rounded-2xl border border-white/20 bg-[#111D35] p-5 shadow-lg space-y-4">
          <div>
            <h3 className="text-sm font-bold text-[#FFFFFF] uppercase tracking-wider">Recent Assignment History</h3>
            <p className="text-xs text-[#FFFFFF]/78 mt-0.5">Pastor review of recent member transfers</p>
          </div>
          <div className="overflow-hidden rounded-xl border border-white/20 bg-[#0F172A]/70">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-white/20 text-[10px] uppercase tracking-wider text-[#FFFFFF]/85 font-semibold bg-[#14223D]">
                    <th className="py-2.5 px-3">Member</th>
                    <th className="py-2.5 px-3">Assigned Shepherd</th>
                    <th className="py-2.5 px-3">Cell</th>
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 px-3">Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/15">
                  {assignmentsHistory.slice(0, 10).map((assignment) => (
                    <tr key={assignment.id} className="hover:bg-[#14223D]/60 transition-colors">
                      <td className="py-2.5 px-3 font-semibold text-[#FFFFFF]">{assignment.memberName}</td>
                      <td className="py-2.5 px-3 text-[#FFFFFF]/78">{assignment.shepherdName}</td>
                      <td className="py-2.5 px-3 text-[#2563EB]">{assignment.cellGroup}</td>
                      <td className="py-2.5 px-3 text-[#FFFFFF]/78">{assignment.startDate}</td>
                      <td className="py-2.5 px-3 text-[#FFFFFF]/78">{assignment.reason || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* BULK ASSIGN / UNASSIGN MEMBERS MODAL */}
      {showReassignModal && (() => {
        const filteredModalMembers = members.filter((m) => {
          const isAssigned = !!m.currentShepherdId || (!!m.cellGroup && m.cellGroup !== 'Unassigned');
          if (modalMemberFilter === 'unassigned' && isAssigned) return false;
          if (modalMemberFilter === 'assigned' && !isAssigned) return false;
          const q = modalMemberSearch.trim().toLowerCase();
          if (!q) return true;
          const name = `${m.firstName} ${m.lastName}`.toLowerCase();
          const cell = (m.cellGroup || '').toLowerCase();
          return name.includes(q) || m.phone.includes(q) || cell.includes(q);
        });
        const allVisibleSelected =
          filteredModalMembers.length > 0 &&
          filteredModalMembers.every((m) => selectedModalMemberIds.includes(m.id));

        return (
          <div className="fixed inset-0 z-50 bg-[#060B16]/80 backdrop-blur-sm flex items-center justify-center p-4">
            <div role="dialog" aria-modal="true" className="w-full max-w-lg max-h-[92vh] rounded-2xl border border-white/25 bg-[#14223D] shadow-2xl overflow-hidden flex flex-col">
              <div className="px-5 py-4 flex items-center justify-between border-b border-white/15">
                <div className="flex items-center gap-2">
                  <RefreshCw className="w-4 h-4 text-[#2563EB]" />
                  <div>
                    <h3 className="text-sm font-bold text-[#FFFFFF]">
                      Assign or Unassign Members
                    </h3>
                    <p className="text-[11px] text-[#FFFFFF]/70">
                      Select one or multiple members at once
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowReassignModal(false)}
                  className="rounded-lg p-1.5 text-[#FFFFFF]/78 hover:bg-white/10 hover:text-[#FFFFFF] cursor-pointer"
                  aria-label="Close modal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleExecuteTransfer} className="p-5 flex flex-col gap-4 text-sm overflow-y-auto flex-1">
                {/* Action Mode Toggle */}
                <div className="grid grid-cols-2 gap-2 rounded-xl border border-white/15 bg-[#0F172A] p-1">
                  <button
                    type="button"
                    onClick={() => { setModalActionMode('assign'); setReassignError(null); }}
                    className={`rounded-lg py-2 px-3 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      modalActionMode === 'assign'
                        ? 'bg-[#2563EB] text-[#FFFFFF] shadow-sm'
                        : 'text-[#FFFFFF]/75 hover:text-[#FFFFFF]'
                    }`}
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    <span>Assign to Shepherd</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setModalActionMode('unassign'); setModalMemberFilter('assigned'); setReassignError(null); }}
                    className={`rounded-lg py-2 px-3 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      modalActionMode === 'unassign'
                        ? 'bg-[#EF4444] text-[#FFFFFF] shadow-sm'
                        : 'text-[#FFFFFF]/75 hover:text-[#FFFFFF]'
                    }`}
                  >
                    <UserMinus className="w-3.5 h-3.5" />
                    <span>Unassign Members</span>
                  </button>
                </div>

                {/* Multi-select Member Picker */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-[11px] font-semibold text-[#FFFFFF]/85">
                      Select Members ({selectedModalMemberIds.length} selected)
                    </label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (allVisibleSelected) {
                            const visibleIds = new Set(filteredModalMembers.map((m) => m.id));
                            setSelectedModalMemberIds((prev) => prev.filter((id) => !visibleIds.has(id)));
                          } else {
                            setSelectedModalMemberIds((prev) =>
                              Array.from(new Set([...prev, ...filteredModalMembers.map((m) => m.id)]))
                            );
                          }
                        }}
                        className="text-[11px] font-semibold text-[#60A5FA] hover:underline cursor-pointer"
                      >
                        {allVisibleSelected ? 'Deselect visible' : 'Select all visible'}
                      </button>
                      {selectedModalMemberIds.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setSelectedModalMemberIds([])}
                          className="text-[11px] font-semibold text-[#FFFFFF]/65 hover:text-[#FFFFFF] cursor-pointer"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>

                  <input
                    type="text"
                    value={modalMemberSearch}
                    onChange={(e) => setModalMemberSearch(e.target.value)}
                    placeholder="Search by name, phone, or group..."
                    className="w-full px-3 py-2 bg-[#17212D] text-xs text-[#FFFFFF] placeholder-[#FFFFFF]/60 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                  />

                  <div className="flex flex-wrap gap-1.5">
                    {([
                      { id: 'all', label: 'All' },
                      { id: 'unassigned', label: 'Unassigned Only' },
                      { id: 'assigned', label: 'Assigned Only' }
                    ] as const).map((chip) => (
                      <button
                        key={chip.id}
                        type="button"
                        onClick={() => setModalMemberFilter(chip.id)}
                        className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold cursor-pointer transition-colors ${
                          modalMemberFilter === chip.id
                            ? 'border-[#2563EB] bg-[#2563EB]/20 text-[#60A5FA]'
                            : 'border-white/15 bg-[#0F172A]/70 text-[#FFFFFF]/70 hover:text-[#FFFFFF]'
                        }`}
                      >
                        {chip.label}
                      </button>
                    ))}
                  </div>

                  <div className="max-h-48 overflow-y-auto rounded-xl border border-white/15 bg-[#0F172A]/80 divide-y divide-white/10">
                    {filteredModalMembers.length === 0 ? (
                      <p className="py-6 text-center text-xs text-[#FFFFFF]/65">
                        No members match this filter.
                      </p>
                    ) : (
                      filteredModalMembers.map((m) => {
                        const checked = selectedModalMemberIds.includes(m.id);
                        return (
                          <label
                            key={m.id}
                            className="flex items-center justify-between gap-3 px-3 py-2.5 hover:bg-[#14223D]/70 cursor-pointer"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setSelectedModalMemberIds((prev) => [...prev, m.id]);
                                  } else {
                                    setSelectedModalMemberIds((prev) => prev.filter((id) => id !== m.id));
                                  }
                                }}
                                className="h-4 w-4 shrink-0 cursor-pointer"
                              />
                              <span className="text-xs font-semibold text-[#FFFFFF] truncate">
                                {m.firstName} {m.lastName}
                              </span>
                            </div>
                            <span className="text-[10px] text-[#FFFFFF]/70 shrink-0 rounded border border-white/15 bg-[#17212D] px-2 py-0.5">
                              {m.cellGroup || 'Unassigned'}
                            </span>
                          </label>
                        );
                      })
                    )}
                  </div>
                </div>

                {modalActionMode === 'assign' && (
                  <div>
                    <label className="text-[11px] font-semibold text-[#FFFFFF]/78 block mb-1">
                      Assign to Target Shepherd &amp; Cell
                    </label>
                    <select
                      value={targetShepherdId}
                      onChange={(e) => setTargetShepherdId(e.target.value)}
                      className="w-full px-3 py-2 bg-[#17212D] text-xs text-[#FFFFFF] focus:outline-none focus:ring-2 focus:ring-[#2563EB] cursor-pointer"
                    >
                      {shepherds.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} — {s.cell} ({s.assignedCount}/{s.maxCapacity} full)
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="text-[11px] font-semibold text-[#FFFFFF]/78 block mb-1">
                    {modalActionMode === 'assign' ? 'Assignment Reason' : 'Unassignment Reason (optional)'}
                  </label>
                  <input
                    type="text"
                    value={transferReason}
                    onChange={(e) => setTransferReason(e.target.value)}
                    placeholder={modalActionMode === 'assign' ? 'e.g. Geographic relocation / Care balancing' : 'e.g. Pending group reassignment'}
                    className="w-full px-3 py-2 bg-[#17212D] text-xs text-[#FFFFFF] placeholder-[#FFFFFF]/60 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                  />
                </div>

                {reassignError && (
                  <div key={reassignError} data-feedback="error" className="rounded-lg border p-3 text-xs font-semibold flex items-center gap-2" role="alert">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{reassignError}</span>
                  </div>
                )}

                <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-white/15 sticky bottom-0 bg-[#14223D]">
                  <button
                    type="button"
                    onClick={() => { setShowReassignModal(false); setReassignError(null); }}
                    className="rounded-lg border border-white/20 px-3.5 py-2 bg-[#17212D] hover:bg-white/10 text-[#FFFFFF]/90 text-xs font-semibold cursor-pointer transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isTransferring || selectedModalMemberIds.length === 0}
                    className={`rounded-lg px-4 py-2 text-[#FFFFFF] text-xs font-bold shadow-md cursor-pointer transition-colors disabled:opacity-50 ${
                      modalActionMode === 'unassign'
                        ? 'bg-[#EF4444] hover:bg-[#DC2626]'
                        : 'bg-[#2563EB] hover:bg-[#1D4ED8]'
                    }`}
                  >
                    {isTransferring
                      ? 'Saving...'
                      : modalActionMode === 'unassign'
                        ? `Unassign (${selectedModalMemberIds.length})`
                        : `Assign (${selectedModalMemberIds.length})`}
                  </button>
                </div>
              </form>
            </div>
          </div>
        );
      })()}
      {/* Invite / Add Shepherd Modal */}
      {showInviteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#060B16]/80 backdrop-blur-sm">
          <div role="dialog" aria-modal="true" className="w-full max-w-lg max-h-[92vh] rounded-2xl border border-white/25 bg-[#14223D] shadow-2xl overflow-y-auto flex flex-col p-6 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-white/15">
              <div className="flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-[#2563EB]" />
                <div>
                  <h3 className="text-base font-bold text-[#FFFFFF]">Add New Shepherd</h3>
                  <p className="text-[11px] text-[#FFFFFF]/78">Provide private credentials and assign a flock</p>
                </div>
              </div>
              <button
                onClick={() => setShowInviteModal(false)}
                className="text-[#FFFFFF]/78 hover:text-[#FFFFFF]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {createdCredentials ? (
              <div className="space-y-4 py-2">
                <div className={`p-4 flex items-start gap-2 rounded-lg ${!createdCredentials.requiresEmailVerification || createdCredentials.verificationEmailSent ? 'bg-[#0F172A] text-[#93C5FD]' : 'bg-amber-950/30 text-amber-200 border border-amber-400/30'}`} role="status">
                  <CheckCircle2 className="w-5 h-5 shrink-0" />
                  <span className="text-xs font-bold leading-relaxed">
                    {!createdCredentials.requiresEmailVerification
                      ? `Account updated for ${createdCredentials.name}. Existing email verification status is unchanged.`
                      : createdCredentials.verificationEmailSent
                      ? `Account created for ${createdCredentials.name}. A verification link was sent to their email; they must verify before signing in.`
                      : `Account created for ${createdCredentials.name}, but the verification email could not be sent. Check Supabase email settings; the shepherd can request another link from the login page.`}
                  </span>
                </div>

                <div className="bg-[#0F172A] p-4 space-y-2.5 font-mono text-xs text-[#FFFFFF]">
                  <div>
                    <span className="text-[#FFFFFF]/78 block text-[10px] uppercase font-sans">Name</span>
                    <span className="font-bold">{createdCredentials.name}</span>
                  </div>
                  <div>
                    <span className="text-[#FFFFFF]/78 block text-[10px] uppercase font-sans">Email</span>
                    <span className="text-[#2563EB]">{createdCredentials.email}</span>
                  </div>
                  <div>
                    <span className="text-[#FFFFFF]/78 block text-[10px] uppercase font-sans">Temporary Password</span>
                    <span className="text-[#2563EB]">{createdCredentials.password}</span>
                  </div>
                  <div>
                    <span className="text-[#FFFFFF]/78 block text-[10px] uppercase font-sans">Assigned Cell</span>
                    <span>{createdCredentials.cell}</span>
                  </div>
                </div>

                <div className="flex items-center gap-3 pt-2">
                  <button
                    onClick={copyCredentialsForShare}
                    className="flex-1 py-3 px-4 bg-[#2563EB] hover:bg-[#2563EB] text-[#FFFFFF] text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer transition-colors"
                  >
                    {copiedNotice ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    <span>{copiedNotice ? 'Copied to Clipboard!' : 'Copy Credentials for WhatsApp / SMS'}</span>
                  </button>
                  <button
                    onClick={() => {
                      setShowInviteModal(false);
                      setCreatedCredentials(null);
                    }}
                    className="py-3 px-4 bg-[#0F172A] hover:bg-[#0F172A] text-[#FFFFFF] text-xs font-bold cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleCreateShepherd} className="flex flex-col gap-4">
                <div>
                  <label className="text-[11px] font-semibold text-[#FFFFFF]/78 block mb-1">
                    Shepherd Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={newShepherdName}
                    onChange={(e) => setNewShepherdName(e.target.value)}
                    placeholder="e.g. Sister Chloe Mensah"
                    className="w-full px-3 py-2 bg-[#0F172A] text-xs text-[#FFFFFF] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-[#FFFFFF]/78 block mb-1">
                    Personal Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    value={newShepherdEmail}
                    onChange={(e) => setNewShepherdEmail(e.target.value)}
                    placeholder="e.g. chloe.mensah@gmail.com"
                    className="w-full px-3 py-2 bg-[#0F172A] text-xs text-[#FFFFFF] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
                  />
                </div>

                <div className="flex flex-col gap-4">
                  <div>
                    <label className="text-[11px] font-semibold text-[#FFFFFF]/78 block mb-1">
                      Phone Number (optional)
                    </label>
                    <input
                      type="tel"
                      value={newShepherdPhone}
                      onChange={(e) => {
                        setNewShepherdPhone(e.target.value);
                        if (shepherdPhoneError) setShepherdPhoneError(e.target.value.trim() ? validatePhone(e.target.value) || '' : '');
                      }}
                      onBlur={() => setShepherdPhoneError(newShepherdPhone.trim() ? validatePhone(newShepherdPhone) || '' : '')}
                      aria-invalid={!!shepherdPhoneError}
                      aria-describedby={shepherdPhoneError ? 'shepherd-phone-error' : undefined}
                      placeholder="+233 54 000 0000"
                      className={`w-full px-3 py-2 bg-[#0F172A] text-xs text-[#FFFFFF] focus:outline-none focus:ring-1 focus:ring-[#2563EB] ${shepherdPhoneError ? 'ring-1 ring-[#FFFFFF]' : ''}`}
                    />
                    {shepherdPhoneError && <p id="shepherd-phone-error" className="mt-1 text-[10px] text-[#FFFFFF]" role="alert">{shepherdPhoneError}</p>}
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-[#FFFFFF]/78 block mb-1">
                      Shepherd Group Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={newShepherdCell}
                      onChange={(e) => setNewShepherdCell(e.target.value)}
                      placeholder="e.g. Mount Zion Cell (West)"
                      className="w-full px-3 py-2 bg-[#0F172A] text-xs text-[#FFFFFF] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-[#FFFFFF]/78 block mb-1">
                    Initial Private Password
                  </label>
                  <input
                    type="text"
                    autoComplete="new-password"
                    value={newShepherdPassword}
                    onChange={(e) => setNewShepherdPassword(e.target.value)}
                    placeholder="Enter a private password"
                    className="w-full px-3 py-2 bg-[#0F172A] text-xs text-[#FFFFFF] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
                  />
                  <p className="text-[10px] text-[#FFFFFF]/78 mt-1">
                    The shepherd will use this password to sign in. They can change it anytime in their profile.
                  </p>
                </div>

                <label className="flex items-start gap-3 p-3 bg-[#0F172A] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isPpitShepherd}
                    onChange={(event) => setIsPpitShepherd(event.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[#2563EB]"
                  />
                  <span>
                    <span className="block text-xs font-bold text-[#FFFFFF]">PPIT Shepherd</span>
                    <span className="block text-[10px] text-[#FFFFFF]/78 mt-0.5">
                      Assign PPIT attendance responsibility to this shepherd only.
                    </span>
                  </span>
                </label>

                {inviteError && (
                  <div key={inviteError} data-feedback="error" className="p-3 text-sm flex items-center gap-2 md:col-span-2" role="alert">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{inviteError}</span>
                  </div>
                )}

                <div className="sticky bottom-0 bg-[#0F172A] flex items-center justify-end gap-2.5 pt-3 md:col-span-2">
                  <button
                    type="button"
                    onClick={() => setShowInviteModal(false)}
                    className="px-4 py-2 bg-[#0F172A] hover:bg-[#0F172A] text-[#FFFFFF]/78 text-xs font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isCreatingShepherd}
                    className="px-5 py-2 bg-[#2563EB] hover:bg-[#2563EB] text-[#FFFFFF] text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    {isCreatingShepherd ? 'Creating Account...' : 'Create Shepherd Account'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default ShepherdAssignmentManagement;


