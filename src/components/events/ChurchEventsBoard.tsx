import React, { useRef, useState } from 'react';
import { CalendarDays, Plus, X, MapPin, Clock, Tag, Image, CheckCircle2, AlertCircle, Edit3, Trash2, Upload } from 'lucide-react';
import { useCMS } from '../../context/CMSContext';
import { ChurchEvent } from '../../types/cms';
import { validateText } from '../../utils/validation';
import { supabase, isSupabaseConfigured } from '../../../backend/client';

const categoryColors: Record<string, { bg: string; text: string }> = {
  Conference: { bg: 'bg-[#0F172A]', text: 'text-[#2563EB]' },
  Revival: { bg: 'bg-[#0F172A]', text: 'text-[#FFFFFF]' },
  'Cell Outreach': { bg: 'bg-[#0F172A]', text: 'text-[#2563EB]' },
  Youth: { bg: 'bg-[#0F172A]', text: 'text-[#2563EB]' },
  'Special Service': { bg: 'bg-[#0F172A]', text: 'text-[#FFFFFF]' }
};

const categories: ChurchEvent['category'][] = [
  'Conference', 'Revival', 'Cell Outreach', 'Youth', 'Special Service'
];

export const ChurchEventsBoard: React.FC = () => {
  const { currentUser, visibleEvents, createEvent, updateEvent, deleteEvent } = useCMS();
  const isPastor = currentUser.role === 'pastor';

  const [showModal, setShowModal] = useState(false);
  const [filterCategory, setFilterCategory] = useState<'All' | ChurchEvent['category']>('All');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [bannerNotice, setBannerNotice] = useState<{ message: string; isError: boolean } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isUploadingFlyer, setIsUploadingFlyer] = useState(false);
  const flyerInputRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState({
    title: '',
    date: '',
    time: '',
    location: '',
    description: '',
    flyerUrl: '',
    category: 'Conference' as ChurchEvent['category']
  });

  const filtered = visibleEvents.filter(
    (e) => filterCategory === 'All' || e.category === filterCategory
  );

  // Sort: upcoming events first
  const sorted = [...filtered].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  const handleFlyerUpload = async (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrors((prev) => ({ ...prev, flyerUrl: 'Select a valid image file.' }));
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setErrors((prev) => ({ ...prev, flyerUrl: 'The flyer must be 5 MB or smaller.' }));
      return;
    }
    if (!isSupabaseConfigured) {
      setErrors((prev) => ({ ...prev, flyerUrl: 'Connect Supabase before uploading flyers.' }));
      return;
    }

    setIsUploadingFlyer(true);
    setErrors((prev) => ({ ...prev, flyerUrl: '' }));
    try {
      const extension = file.name.split('.').pop()?.toLowerCase() || 'jpg';
      const path = `events/${Date.now()}-${crypto.randomUUID()}.${extension}`;
      const { error } = await supabase.storage
        .from('event-flyers')
        .upload(path, file, { cacheControl: '3600', upsert: false });
      if (error) throw error;

      const { data } = supabase.storage.from('event-flyers').getPublicUrl(path);
      setForm((prev) => ({ ...prev, flyerUrl: data.publicUrl }));
    } catch (error: any) {
      setErrors((prev) => ({
        ...prev,
        flyerUrl: error?.message?.includes('Bucket')
          ? 'The event-flyers storage bucket is not available. Run the storage migration.'
          : 'Unable to upload the flyer. Please try again.'
      }));
    } finally {
      setIsUploadingFlyer(false);
      if (flyerInputRef.current) flyerInputRef.current.value = '';
    }
  };

  const handleSubmit = async () => {
    const errs: Record<string, string> = {};
    const titleErr = validateText(form.title, 'Event title', 2, 120);
    if (titleErr) errs.title = titleErr;
    if (!form.date.trim()) errs.date = 'Event date is required.';
    else if (Number.isNaN(new Date(form.date).getTime())) errs.date = 'Enter a valid event date.';
    const locationErr = validateText(form.location, 'Location', 2, 160);
    if (locationErr) errs.location = locationErr;
    if (form.flyerUrl.trim() && !/^https?:\/\/.+/i.test(form.flyerUrl.trim())) {
      errs.flyerUrl = 'Enter a valid image URL starting with http:// or https://.';
    }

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
        date: form.date.trim(),
        time: form.time.trim() || '18:00',
        location: form.location.trim(),
        description: form.description.trim() || form.title.trim(),
        flyerUrl: form.flyerUrl.trim() || undefined,
        category: form.category
      };
      const res = editingId
        ? await updateEvent(editingId, payload)
        : await createEvent(payload);

      if (res.success) {
        setForm({ title: '', date: '', time: '', location: '', description: '', flyerUrl: '', category: 'Conference' });
        setEditingId(null);
        setShowModal(false);
        setBannerNotice({ message: 'Record saved successfully.', isError: false });
        setTimeout(() => setBannerNotice(null), 4000);
      } else {
        setFormError(res.error || 'Unable to save the record. Please try again.');
      }
    } catch (err: any) {
      setFormError('Unable to save the record. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const formatDate = (dateStr: string) => {
    try {
      const d = new Date(dateStr + 'T00:00:00');
      return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
    } catch {
      return dateStr;
    }
  };

  const isUpcoming = (dateStr: string) => {
    try {
      return new Date(dateStr + 'T23:59:59') >= new Date();
    } catch {
      return true;
    }
  };

  const handleDelete = async (event: ChurchEvent) => {
    if (!window.confirm(`Delete "${event.title}"? This cannot be undone.`)) return;
    setDeletingId(event.id);
    const res = await deleteEvent(event.id);
    setDeletingId(null);
    if (!res.success) setBannerNotice({ message: res.error || 'Unable to delete event.', isError: true });
  };

  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto space-y-5">
      {bannerNotice && (
        <div data-feedback={bannerNotice.isError ? 'error' : 'success'} className="rounded-xl border border-white/20 bg-[#111D35] p-4 text-xs font-semibold text-[#FFFFFF] flex items-center gap-2">
          {bannerNotice.isError ? <AlertCircle className="w-4 h-4 shrink-0 text-[#FFFFFF]" /> : <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-300" />}
          <span>{bannerNotice.message}</span>
        </div>
      )}

      {/* Page Header */}
      <div className="rounded-2xl border border-white/20 bg-[#111D35] p-5 shadow-lg flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <CalendarDays className="w-5 h-5 text-[#2563EB]" />
            <h1 className="text-lg font-bold text-[#FFFFFF]">Church Events</h1>
            <span className="rounded-full border border-white/20 bg-[#0F172A] px-2.5 py-0.5 text-[10px] font-bold text-[#FFFFFF]">
              {sorted.filter((e) => isUpcoming(e.date)).length} upcoming
            </span>
          </div>
          <p className="text-xs text-[#FFFFFF]/78 mt-0.5">
            {isPastor ? 'Church programs & flyers' : 'Upcoming church programs & activities'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Category Filter */}
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value as typeof filterCategory)}
            className="rounded-lg border border-white/20 bg-[#0F172A] px-3 py-2 text-xs font-semibold text-[#FFFFFF] outline-none focus:ring-2 focus:ring-[#2563EB] cursor-pointer"
          >
            <option value="All">All Categories</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>{cat}</option>
            ))}
          </select>

          {isPastor && (
            <button
              onClick={() => {
                setEditingId(null);
                setForm({ title: '', date: '', time: '', location: '', description: '', flyerUrl: '', category: 'Conference' });
                setShowModal(true);
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-[#FFFFFF] transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Create Event
            </button>
          )}
        </div>
      </div>

      {/* Events Grid */}
      {sorted.length === 0 ? (
        <div className="rounded-2xl border border-white/20 bg-[#111D35] flex flex-col items-center justify-center py-16 text-center">
          <CalendarDays className="w-10 h-10 text-[#FFFFFF]/40 mb-3" />
          <p className="text-[#FFFFFF]/78 text-sm font-medium">No events scheduled yet</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {sorted.map((event) => {
            const catColor = categoryColors[event.category] || categoryColors.Conference;
            const upcoming = isUpcoming(event.date);

            return (
              <article
                key={event.id}
                className={`rounded-2xl border border-white/20 bg-[#111D35] overflow-hidden shadow-md flex flex-col justify-between transition-all ${
                  upcoming ? '' : 'opacity-75'
                }`}
              >
                <div>
                  {/* Flyer Image */}
                  {event.flyerUrl ? (
                    <div className="relative h-44 w-full overflow-hidden border-b border-white/15 bg-[#0F172A]">
                      <img
                        src={event.flyerUrl}
                        alt={event.title}
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          (e.target as HTMLImageElement).style.display = 'none';
                        }}
                      />
                      <div className="absolute top-3 left-3">
                        <span className={`rounded-full border border-white/20 px-2.5 py-1 text-[10px] font-bold ${catColor.bg} text-[#FFFFFF] backdrop-blur-sm`}>
                          {event.category}
                        </span>
                      </div>
                      {!upcoming && (
                        <div className="absolute top-3 right-3 rounded-full border border-white/20 px-2.5 py-1 bg-[#0F172A]/85 text-[#FFFFFF]/85 text-[10px] font-bold">
                          Past Event
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="relative h-24 w-full border-b border-white/15 bg-[#0F172A] flex items-center justify-center">
                      <CalendarDays className="w-7 h-7 text-[#FFFFFF]/40" />
                      <div className="absolute top-3 left-3">
                        <span className="rounded-full border border-white/20 bg-[#111D35] px-2.5 py-1 text-[10px] font-bold text-[#FFFFFF]">
                          {event.category}
                        </span>
                      </div>
                      {!upcoming && (
                        <div className="absolute top-3 right-3 rounded-full border border-white/20 px-2.5 py-1 bg-[#111D35] text-[#FFFFFF]/85 text-[10px] font-bold">
                          Past Event
                        </div>
                      )}
                    </div>
                  )}

                  {/* Event Details */}
                  <div className="p-5 space-y-3">
                    <h3 className="text-base font-bold text-[#FFFFFF] leading-snug">{event.title}</h3>

                    <div className="rounded-xl border border-white/10 bg-[#0F172A] p-3 space-y-2">
                      <div className="flex items-center gap-2">
                        <CalendarDays className="w-3.5 h-3.5 text-[#FFFFFF]/80 shrink-0" />
                        <span className="text-xs font-medium text-[#FFFFFF]">{formatDate(event.date)}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Clock className="w-3.5 h-3.5 text-[#FFFFFF]/80 shrink-0" />
                        <span className="text-xs text-[#FFFFFF]/85">{event.time}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <MapPin className="w-3.5 h-3.5 text-[#FFFFFF]/80 shrink-0" />
                        <span className="text-xs text-[#FFFFFF]/85">{event.location}</span>
                      </div>
                    </div>

                    <p className="text-xs text-[#FFFFFF]/85 leading-relaxed line-clamp-3">{event.description}</p>
                  </div>
                </div>

                <div className="px-5 pb-4 pt-3 border-t border-white/15 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-full border border-white/20 bg-[#0F172A] flex items-center justify-center text-[9px] font-bold text-[#FFFFFF]">
                      {event.createdBy.split(' ').map((n) => n[0]).join('').slice(0, 2)}
                    </div>
                    <span className="text-[11px] font-semibold text-[#FFFFFF]/85">{event.createdBy}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {isPastor && (
                      <>
                        <button
                          type="button"
                          title="Edit event"
                          onClick={() => {
                            setEditingId(event.id);
                            setForm({
                              title: event.title,
                              date: event.date,
                              time: event.time,
                              location: event.location,
                              description: event.description,
                              flyerUrl: event.flyerUrl || '',
                              category: event.category
                            });
                            setShowModal(true);
                          }}
                          className="rounded-md border border-white/20 bg-[#0F172A] p-1.5 text-[#FFFFFF]/80 hover:text-[#FFFFFF] hover:bg-white/10 transition-colors cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Delete event"
                          disabled={deletingId === event.id}
                          onClick={() => handleDelete(event)}
                          className="rounded-md border border-white/20 bg-[#0F172A] p-1.5 text-[#FFFFFF]/80 hover:text-red-300 hover:bg-red-950/40 disabled:opacity-50 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                    <span className="text-[10px] font-mono text-[#FFFFFF]/70 ml-1">Posted {event.createdAt}</span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* =========== Create Event Modal =========== */}
      {showModal && isPastor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#060B16]/80 backdrop-blur-sm">
          <div role="dialog" aria-modal="true" className="w-full max-w-lg rounded-2xl border border-white/25 bg-[#14223D] shadow-2xl max-h-[92vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-5 sticky top-0 bg-[#14223D] border-b border-white/15 z-10">
              <div>
                <h2 className="text-sm font-bold text-[#FFFFFF]">{editingId ? 'Edit Event' : 'Create New Event'}</h2>
                <p className="text-xs text-[#FFFFFF]/78 mt-0.5">{editingId ? 'Update event details' : 'Visible to all shepherds'}</p>
              </div>
              <button
                onClick={() => { setShowModal(false); setEditingId(null); setErrors({}); }}
                className="p-1.5 hover:bg-[#0F172A]/40 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4 text-[#FFFFFF]/78" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 flex flex-col gap-4">
              {/* Event Title */}
              <div>
                <label className="block text-xs font-semibold text-[#FFFFFF]/78 mb-1.5">Event Title *</label>
                <input
                  type="text"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g. Annual Kingdom Harvest Convention"
                  className={`w-full px-3 py-2.5 bg-[#0F172A]   text-xs text-[#FFFFFF]/78 placeholder-[#FFFFFF]/78 outline-none focus:ring-2 focus:ring-[#2563EB]/60 ${errors.title ? '' : ''}`}
                />
                {errors.title && <p className="text-[#FFFFFF] text-[10px] mt-1">{errors.title}</p>}
              </div>

              {/* Date + Time */}
              <div className="flex flex-col gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#FFFFFF]/78 mb-1.5">Event Date *</label>
                  <input
                    type="date"
                    value={form.date}
                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                    className={`w-full px-3 py-2.5 bg-[#0F172A]   text-xs text-[#FFFFFF]/78 outline-none focus:ring-2 focus:ring-[#2563EB]/60 cursor-pointer ${errors.date ? '' : ''}`}
                  />
                  {errors.date && <p className="text-[#FFFFFF] text-[10px] mt-1">{errors.date}</p>}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#FFFFFF]/78 mb-1.5">Time *</label>
                  <input
                    type="text"
                    value={form.time}
                    onChange={(e) => setForm({ ...form, time: e.target.value })}
                    placeholder="e.g. 6:00 PM - 9:00 PM"
                    className={`w-full px-3 py-2.5 bg-[#0F172A]   text-xs text-[#FFFFFF]/78 placeholder-[#FFFFFF]/78 outline-none focus:ring-2 focus:ring-[#2563EB]/60 ${errors.time ? '' : ''}`}
                  />
                  {errors.time && <p className="text-[#FFFFFF] text-[10px] mt-1">{errors.time}</p>}
                </div>
              </div>

              {/* Location */}
              <div>
                <label className="block text-xs font-semibold text-[#FFFFFF]/78 mb-1.5">Location *</label>
                <input
                  type="text"
                  value={form.location}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
                  placeholder="e.g. Central Cathedral — Main Sanctuary"
                  className={`w-full px-3 py-2.5 bg-[#0F172A]   text-xs text-[#FFFFFF]/78 placeholder-[#FFFFFF]/78 outline-none focus:ring-2 focus:ring-[#2563EB]/60 ${errors.location ? '' : ''}`}
                />
                {errors.location && <p className="text-[#FFFFFF] text-[10px] mt-1">{errors.location}</p>}
              </div>

              {/* Category */}
              <div>
                <label className="block text-xs font-semibold text-[#FFFFFF]/78 mb-1.5">Category</label>
                <div className="flex flex-wrap gap-2">
                  {categories.map((cat) => {
                    const catColor = categoryColors[cat] || categoryColors.Conference;
                    const selected = form.category === cat;
                    return (
                      <button
                        key={cat}
                        onClick={() => setForm({ ...form, category: cat })}
                        className={`px-3 py-1.5 text-[10px] font-bold transition-colors cursor-pointer ${
                          selected
                            ? `${catColor.bg} ${catColor.text} ring-1 ring-[#2563EB]/30`
                            : 'bg-[#0F172A] text-[#FFFFFF]/78'
                        }`}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-semibold text-[#FFFFFF]/78 mb-1.5">Description *</label>
                <textarea
                  rows={4}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Describe the event details, what to expect, who should attend…"
                  className={`w-full px-3 py-2.5 bg-[#0F172A]   text-xs text-[#FFFFFF]/78 placeholder-[#FFFFFF]/78 outline-none focus:ring-2 focus:ring-[#2563EB]/60 resize-none leading-relaxed ${errors.description ? '' : ''}`}
                />
                {errors.description && <p className="text-[#FFFFFF] text-[10px] mt-1">{errors.description}</p>}
              </div>

              {/* Flyer URL */}
              <div>
                <label className="block text-xs font-semibold text-[#FFFFFF]/78 mb-1.5">
                  <span className="flex items-center gap-1.5">
                    <Image className="w-3 h-3" />
                    Event Flyer
                    <span className="text-[#FFFFFF]/78 font-normal">(optional)</span>
                  </span>
                </label>
                <input
                  ref={flyerInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(event) => handleFlyerUpload(event.target.files?.[0])}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => flyerInputRef.current?.click()}
                  disabled={isUploadingFlyer}
                  className="w-full min-h-11 px-3 py-3  border-dashed border-[#2563EB] bg-[#0F172A] text-xs text-[#FFFFFF]/78 hover:border-[#2563EB] hover:text-[#FFFFFF] flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <Upload className="w-4 h-4 text-[#2563EB]" />
                  {isUploadingFlyer ? 'Uploading flyer…' : form.flyerUrl ? 'Replace Flyer Image' : 'Choose Flyer Image'}
                </button>
                <p className="text-[10px] text-[#FFFFFF]/78 mt-1">PNG, JPG or WebP · Maximum 5 MB</p>
                {errors.flyerUrl && <p className="text-[#FFFFFF] text-[10px] mt-1">{errors.flyerUrl}</p>}

                {/* Flyer Preview */}
                {form.flyerUrl.trim() && (
                  <div className="mt-3 overflow-hidden h-32">
                    <img
                      src={form.flyerUrl}
                      alt="Flyer preview"
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        (e.target as HTMLImageElement).style.display = 'none';
                      }}
                    />
                  </div>
                )}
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
                {isSubmitting ? 'Saving...' : editingId ? 'Save Changes' : 'Create Event'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};



