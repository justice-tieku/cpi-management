import React, { useState } from 'react';
import { Megaphone, Plus, X, ChevronDown, CheckCircle2, AlertCircle, Edit3, Trash2 } from 'lucide-react';
import { useCMS } from '../../context/CMSContext';
import { ChurchAnnouncement } from '../../types/cms';
import { validateText } from '../../utils/validation';

const priorityConfig = {
  Normal: {
    label: 'Normal',
    cardBorder: 'border-white/20',
    badge: 'border-white/20 bg-[#0F172A] text-[#FFFFFF]',
    dot: 'bg-[#FFFFFF]'
  },
  High: {
    label: 'High Priority',
    cardBorder: 'border-white/25 border-l-4 border-l-amber-400',
    badge: 'border-amber-400/40 bg-amber-500/15 text-amber-200',
    dot: 'bg-amber-400'
  },
  Urgent: {
    label: 'Urgent',
    cardBorder: 'border-white/25 border-l-4 border-l-red-400',
    badge: 'border-red-400/40 bg-red-500/15 text-red-200',
    dot: 'bg-red-400'
  }
};

export const AnnouncementsBoard: React.FC = () => {
  const { currentUser, shepherds, visibleAnnouncements, createAnnouncement, updateAnnouncement, deleteAnnouncement } = useCMS();
  const isPastor = currentUser.role === 'pastor';

  const [showModal, setShowModal] = useState(false);
  const [viewingAnnouncement, setViewingAnnouncement] = useState<ChurchAnnouncement | null>(null);
  const [filterPriority, setFilterPriority] = useState<'All' | ChurchAnnouncement['priority']>('All');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [bannerNotice, setBannerNotice] = useState<{ message: string; isError: boolean } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [errors, setErrors] = useState<{ title?: string; content?: string }>({});
  const [form, setForm] = useState({
    title: '',
    content: '',
    priority: 'Normal' as ChurchAnnouncement['priority'],
    target: 'all_shepherds' as ChurchAnnouncement['target']
  });

  const filtered = visibleAnnouncements.filter(
    (a) => filterPriority === 'All' || a.priority === filterPriority
  );

  const handleSubmit = async () => {
    const errs: { title?: string; content?: string } = {};
    const titleErr = validateText(form.title, 'Title', 2, 120);
    if (titleErr) errs.title = titleErr;
    if (!form.content.trim()) errs.content = 'Message is required.';
    else if (form.content.trim().length > 2000) errs.content = 'Message is too long. Keep it under 2000 characters.';

    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      setFormError('Please enter the required information.');
      return;
    }

    setErrors({});
    setFormError(null);
    setIsSubmitting(true);

    try {
      const payload = {
        title: form.title.trim(),
        content: form.content.trim(),
        priority: form.priority,
        target: form.target
      };
      const res = editingId
        ? await updateAnnouncement(editingId, payload)
        : await createAnnouncement(payload);

      if (res.success) {
        setForm({ title: '', content: '', priority: 'Normal', target: 'all_shepherds' });
        setEditingId(null);
        setShowModal(false);
        setBannerNotice({ message: editingId ? 'Announcement updated successfully.' : 'Information sent successfully.', isError: false });
        setTimeout(() => setBannerNotice(null), 3000);
      } else {
        setFormError(res.error || 'Unable to save the record. Please try again.');
      }
    } catch (err: any) {
      setFormError('Unable to save the record. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (announcement: ChurchAnnouncement) => {
    if (!window.confirm(`Delete "${announcement.title}"? This cannot be undone.`)) return;
    setDeletingId(announcement.id);
    const res = await deleteAnnouncement(announcement.id);
    setDeletingId(null);
    if (!res.success) setBannerNotice({ message: res.error || 'Unable to delete announcement.', isError: true });
  };

  const urgentCount = visibleAnnouncements.filter((a) => a.priority === 'Urgent').length;

  const getTargetLabel = (target: string) => {
    if (target === 'all_shepherds') return 'All Shepherds';
    if (target === 'church_wide') return 'Church-Wide';
    const match = shepherds.find((s) => s.id === target);
    return match ? `${match.name} (${match.cell})` : 'Selected Shepherd';
  };

  return (
    <div className="p-4 sm:p-6 max-w-4xl mx-auto space-y-5">
      {bannerNotice && (
        <div key={bannerNotice.message} data-feedback={bannerNotice.isError ? 'error' : 'success'} className="rounded-xl border border-white/20 bg-[#111D35] p-4 text-xs font-semibold text-[#FFFFFF] flex items-center gap-2">
          {bannerNotice.isError ? <AlertCircle className="w-4 h-4 shrink-0 text-[#FFFFFF]" /> : <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-300" />}
          <span>{bannerNotice.message}</span>
        </div>
      )}

      {/* Page Header */}
      <div className="rounded-2xl border border-white/20 bg-[#111D35] p-5 shadow-lg flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Megaphone className="w-5 h-5 text-[#2563EB]" />
            <h1 className="text-lg font-bold text-[#FFFFFF]">
              {isPastor ? 'Announcements' : 'Church Announcements'}
            </h1>
            {urgentCount > 0 && (
              <span className="rounded-full border border-red-400/40 bg-red-500/15 px-2.5 py-0.5 text-[10px] font-bold text-red-200">
                {urgentCount} urgent
              </span>
            )}
          </div>
          <p className="text-xs text-[#FFFFFF]/78 mt-0.5">
            {isPastor
              ? 'Church announcements & directives'
              : 'Official messages from the Senior Pastor'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Priority Filter */}
          <div className="relative">
            <select
              value={filterPriority}
              onChange={(e) => setFilterPriority(e.target.value as typeof filterPriority)}
              className="appearance-none rounded-lg border border-white/20 bg-[#0F172A] pl-3 pr-8 py-2 text-xs font-semibold text-[#FFFFFF] outline-none focus:ring-2 focus:ring-[#2563EB] cursor-pointer"
            >
              <option value="All">All Priorities</option>
              <option value="Urgent">Urgent</option>
              <option value="High">High</option>
              <option value="Normal">Normal</option>
            </select>
            <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#FFFFFF]/78 pointer-events-none" />
          </div>

          {isPastor && (
            <button
              onClick={() => {
                setEditingId(null);
                setForm({ title: '', content: '', priority: 'Normal', target: 'all_shepherds' });
                setShowModal(true);
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-[#FFFFFF] transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Post Announcement
            </button>
          )}
        </div>
      </div>

      {/* Announcements List */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-white/20 bg-[#111D35] flex flex-col items-center justify-center py-16 text-center">
          <Megaphone className="w-10 h-10 text-[#FFFFFF]/40 mb-3" />
          <p className="text-[#FFFFFF]/78 text-sm font-medium">No announcements posted yet</p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((ann) => {
            const cfg = priorityConfig[ann.priority];
            return (
              <article
                key={ann.id}
                onClick={() => setViewingAnnouncement(ann)}
                className={`rounded-2xl border ${cfg.cardBorder} bg-[#111D35] p-5 shadow-md space-y-3 cursor-pointer hover:bg-[#14223D] transition-colors`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1 min-w-0">
                    <h3 className="text-sm font-bold text-[#FFFFFF] leading-snug">{ann.title}</h3>
                    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${cfg.badge}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
                      {cfg.label}
                    </span>
                  </div>
                  {isPastor && (
                    <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        title="Edit announcement"
                        onClick={() => {
                          setEditingId(ann.id);
                          setForm({ title: ann.title, content: ann.content, priority: ann.priority, target: ann.target });
                          setShowModal(true);
                        }}
                        className="rounded-md border border-white/20 bg-[#0F172A] p-1.5 text-[#FFFFFF]/80 hover:text-[#FFFFFF] hover:bg-white/10 transition-colors cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Delete announcement"
                        disabled={deletingId === ann.id}
                        onClick={() => handleDelete(ann)}
                        className="rounded-md border border-white/20 bg-[#0F172A] p-1.5 text-[#FFFFFF]/80 hover:text-red-300 hover:bg-red-950/40 disabled:opacity-50 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                <p className="text-xs text-[#FFFFFF]/90 leading-relaxed line-clamp-3 whitespace-pre-wrap">{ann.content}</p>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/15 pt-3">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-full border border-white/20 bg-[#0F172A] flex items-center justify-center text-[9px] font-bold text-[#FFFFFF]">
                      {ann.authorName.split(' ').map((n) => n[0]).join('').slice(0, 2)}
                    </div>
                    <span className="text-[11px] font-semibold text-[#FFFFFF]/85">{ann.authorName}</span>
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-[#FFFFFF]/75">
                    <span className="rounded border border-white/15 bg-[#0F172A] px-2 py-0.5 text-[10px] font-semibold text-[#FFFFFF]/85">
                      {getTargetLabel(ann.target)}
                    </span>
                    <span className="font-mono">{ann.date}</span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Create Announcement Modal */}
      {showModal && isPastor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#060B16]/80 backdrop-blur-sm">
          <div role="dialog" aria-modal="true" className="w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-2xl border border-white/25 bg-[#14223D] shadow-2xl">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-5 border-b border-white/15">
              <div>
                <h2 className="text-sm font-bold text-[#FFFFFF]">{editingId ? 'Edit Announcement' : 'Post New Announcement'}</h2>
                <p className="text-xs text-[#FFFFFF]/78 mt-0.5">{editingId ? 'Update announcement details' : 'Broadcast to all shepherds'}</p>
              </div>
              <button
                onClick={() => { setShowModal(false); setErrors({}); }}
                className="p-1.5 hover:bg-[#0F172A]/40 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4 text-[#FFFFFF]/78" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 flex flex-col gap-4">
              {/* Title */}
              <div>
                <label className="block text-xs font-semibold text-[#FFFFFF]/78 mb-1.5">Announcement Title *</label>
                <input
                  type="text"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g. Special Prayer & Fasting Week"
                  className={`w-full px-3 py-2.5 bg-[#0F172A]   text-xs text-[#FFFFFF]/78 placeholder-[#FFFFFF]/78 outline-none focus:ring-2 focus:ring-[#2563EB]/60 ${errors.title ? '' : ''}`}
                />
                {errors.title && <p className="text-[#FFFFFF] text-[10px] mt-1">{errors.title}</p>}
              </div>

              {/* Message Content */}
              <div>
                <label className="block text-xs font-semibold text-[#FFFFFF]/78 mb-1.5">Message *</label>
                <textarea
                  rows={5}
                  value={form.content}
                  onChange={(e) => setForm({ ...form, content: e.target.value })}
                  placeholder="Write your announcement message here…"
                  className={`w-full px-3 py-2.5 bg-[#0F172A]   text-xs text-[#FFFFFF]/78 placeholder-[#FFFFFF]/78 outline-none focus:ring-2 focus:ring-[#2563EB]/60 resize-none leading-relaxed ${errors.content ? '' : ''}`}
                />
                {errors.content && <p className="text-[#FFFFFF] text-[10px] mt-1">{errors.content}</p>}
              </div>

              {/* Priority + Target */}
              <div className="flex flex-col gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#FFFFFF]/78 mb-1.5">Priority Level</label>
                  <select
                    value={form.priority}
                    onChange={(e) => setForm({ ...form, priority: e.target.value as ChurchAnnouncement['priority'] })}
                    className="w-full px-3 py-2.5 bg-[#0F172A] text-xs text-[#FFFFFF]/78 outline-none focus:ring-2 focus:ring-[#2563EB]/60 cursor-pointer"
                  >
                    <option value="Normal">Normal</option>
                    <option value="High">High</option>
                    <option value="Urgent">Urgent</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#FFFFFF]/78 mb-1.5">Send To</label>
                  <select
                    value={form.target}
                    onChange={(e) => setForm({ ...form, target: e.target.value })}
                    className="w-full rounded-lg border border-white/20 px-3 py-2.5 bg-[#0F172A] text-xs text-[#FFFFFF] outline-none focus:ring-2 focus:ring-[#2563EB]/60 cursor-pointer"
                  >
                    <option value="all_shepherds">All Shepherds</option>
                    <option value="church_wide">Church-Wide</option>
                    {shepherds.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.cell})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {formError && (
                <div className="p-3 text-sm flex items-center gap-2 md:col-span-2" role="alert">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-end gap-3 p-5 sticky bottom-0 bg-[#0F172A]">
              <button
                onClick={() => { setShowModal(false); setEditingId(null); setFormError(null); }}
                className="px-4 py-2 text-xs font-medium text-[#FFFFFF]/78 hover:text-[#FFFFFF]/78 hover:bg-[#0F172A]/40 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleSubmit}
                disabled={isSubmitting}
                className="px-5 py-2 bg-[#2563EB] hover:bg-[#2563EB] text-xs font-semibold text-[#FFFFFF] transition-colors cursor-pointer disabled:opacity-50"
              >
                {isSubmitting ? 'Saving...' : editingId ? 'Save Changes' : 'Post Announcement'}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Full Announcement Detail Modal */}
      {viewingAnnouncement && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#060B16]/85 backdrop-blur-sm"
          onClick={() => setViewingAnnouncement(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-white/25 bg-[#14223D] p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3 border-b border-white/15 pb-3">
              <div className="space-y-1.5">
                <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${priorityConfig[viewingAnnouncement.priority].badge}`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${priorityConfig[viewingAnnouncement.priority].dot}`} />
                  {priorityConfig[viewingAnnouncement.priority].label}
                </span>
                <h2 className="text-base font-bold text-[#FFFFFF] leading-snug">{viewingAnnouncement.title}</h2>
              </div>
              <button
                type="button"
                onClick={() => setViewingAnnouncement(null)}
                className="rounded-lg p-1.5 text-[#FFFFFF]/75 hover:text-[#FFFFFF] hover:bg-white/10 cursor-pointer"
                aria-label="Close announcement details"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-[#FFFFFF]/90 leading-relaxed whitespace-pre-wrap">
              {viewingAnnouncement.content}
            </p>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/15 pt-3 text-[11px] text-[#FFFFFF]/75">
              <span>From {viewingAnnouncement.authorName}</span>
              <div className="flex items-center gap-2">
                <span className="rounded border border-white/15 bg-[#0F172A] px-2 py-0.5 text-[10px] font-semibold text-[#FFFFFF]">
                  {getTargetLabel(viewingAnnouncement.target)}
                </span>
                <span className="font-mono">{viewingAnnouncement.date}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};



