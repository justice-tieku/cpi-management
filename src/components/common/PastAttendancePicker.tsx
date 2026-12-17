import React, { useMemo, useState, useRef, useEffect } from 'react';
import { ChevronDown, History, Check } from 'lucide-react';

export interface PastAttendanceSession {
  id: string;
  date: string;
  label: string;
  present: number;
  total: number;
}

interface MonthGroup {
  monthKey: string;
  monthLabel: string;
  sessions: Array<PastAttendanceSession & { weekLabel: string; shortDate: string }>;
}

const groupSessionsByMonth = (sessions: PastAttendanceSession[]): MonthGroup[] => {
  const byMonth = new Map<string, PastAttendanceSession[]>();
  const sorted = [...sessions].sort((a, b) => b.date.localeCompare(a.date));

  sorted.forEach((s) => {
    const monthKey = s.date.slice(0, 7); // YYYY-MM
    const list = byMonth.get(monthKey) || [];
    list.push(s);
    byMonth.set(monthKey, list);
  });

  return Array.from(byMonth.entries()).map(([monthKey, monthSessions]) => {
    const d = new Date(`${monthKey}-01T00:00:00`);
    const monthLabel = isNaN(d.getTime())
      ? monthKey
      : d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

    // Number weeks chronologically within the month (Week 1 = earliest in month)
    const chrono = [...monthSessions].sort((a, b) => a.date.localeCompare(b.date));
    const weekNumberMap = new Map<string, number>();
    chrono.forEach((s, idx) => {
      const dayOfMonth = Number(s.date.slice(8, 10)) || idx + 1;
      const weekOfMonth = Math.ceil(dayOfMonth / 7);
      weekNumberMap.set(s.id, weekOfMonth);
    });

    return {
      monthKey,
      monthLabel,
      sessions: monthSessions.map((s) => {
        const parsed = new Date(`${s.date}T00:00:00`);
        const shortDate = isNaN(parsed.getTime())
          ? s.date
          : parsed.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        const wk = weekNumberMap.get(s.id) || 1;
        return {
          ...s,
          weekLabel: `Wk ${wk}`,
          shortDate
        };
      })
    };
  });
};

interface UpdateAttendanceDropdownProps {
  sessions: PastAttendanceSession[];
  activeSessionId?: string;
  onSelectSession: (session: PastAttendanceSession) => void;
  disabled?: boolean;
}

export const UpdateAttendanceDropdown: React.FC<UpdateAttendanceDropdownProps> = ({
  sessions,
  activeSessionId,
  onSelectSession,
  disabled = false
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const groups = useMemo(() => groupSessionsByMonth(sessions), [sessions]);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        disabled={disabled || sessions.length === 0}
        onClick={() => setOpen((prev) => !prev)}
        title={sessions.length === 0 ? 'No past attendance recorded yet' : 'Select a past attendance to edit'}
        className="flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-white/25 bg-[#17212D] hover:bg-white/10 px-2.5 sm:px-3.5 text-[11px] sm:text-xs font-semibold text-[#FFFFFF] whitespace-nowrap transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer sm:w-auto"
      >
        <History className="w-3.5 h-3.5 text-[#3B82F6]" />
        <span>Update Attendance</span>
        <ChevronDown className={`w-3.5 h-3.5 text-[#FFFFFF]/70 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="fixed inset-x-3 top-20 sm:absolute sm:inset-x-auto sm:right-0 sm:top-11 sm:w-80 max-h-80 overflow-y-auto rounded-2xl border border-white/25 bg-[#14223D] p-3 shadow-2xl z-50 space-y-3">
          <div className="flex items-center justify-between border-b border-white/15 pb-2">
            <span className="text-[11px] font-bold text-[#FFFFFF] uppercase tracking-wider">
              Edit Past Attendance
            </span>
            <span className="text-[10px] text-[#FFFFFF]/65">
              {sessions.length} recorded
            </span>
          </div>

          {groups.map((group) => (
            <div key={group.monthKey} className="space-y-1.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#60A5FA] px-1">
                {group.monthLabel}
              </p>
              <div className="space-y-1">
                {group.sessions.map((s) => {
                  const isActive = s.id === activeSessionId;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        onSelectSession(s);
                        setOpen(false);
                      }}
                      className={`w-full flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left text-[11px] transition-colors cursor-pointer ${
                        isActive
                          ? 'border-[#2563EB] bg-[#2563EB]/20 text-[#FFFFFF]'
                          : 'border-white/15 bg-[#0F172A]/70 hover:bg-white/10 text-[#FFFFFF]/85'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        {isActive && <Check className="w-3 h-3 text-[#60A5FA] shrink-0" />}
                        <span className="font-mono font-bold text-[#60A5FA] shrink-0">{s.weekLabel}</span>
                        <span className="font-mono shrink-0">{s.shortDate}</span>
                        <span className="truncate text-[#FFFFFF]/70">· {s.label}</span>
                      </div>
                      <span className="rounded bg-[#0F172A] px-1.5 py-0.5 text-[10px] font-mono font-bold text-[#FFFFFF] shrink-0">
                        {s.present}/{s.total}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

interface PastAttendanceMonthlyListProps {
  sessions: PastAttendanceSession[];
  activeSessionId?: string;
  onSelectSession: (session: PastAttendanceSession) => void;
}

export const PastAttendanceMonthlyList: React.FC<PastAttendanceMonthlyListProps> = ({
  sessions,
  activeSessionId,
  onSelectSession
}) => {
  const groups = useMemo(() => groupSessionsByMonth(sessions), [sessions]);

  return (
    <div className="rounded-xl border border-white/20 bg-[#111D35] p-3.5 space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="text-[11px] font-bold text-[#FFFFFF] uppercase tracking-wider">
          Past Attendance ({sessions.length})
        </span>
        <span className="text-[11px] text-[#FFFFFF]/65">
          Grouped by month &amp; week — click to load
        </span>
      </div>

      {groups.length === 0 ? (
        <p className="text-xs text-[#FFFFFF]/65">No past attendance sessions recorded yet.</p>
      ) : (
        <div className="space-y-2.5 max-h-40 overflow-y-auto pr-1">
          {groups.map((group) => (
            <div key={group.monthKey} className="space-y-1.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#60A5FA]">
                {group.monthLabel}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {group.sessions.map((s) => {
                  const isActive = s.id === activeSessionId;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => onSelectSession(s)}
                      className={`rounded-md border px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                        isActive
                          ? 'border-[#2563EB] bg-[#2563EB] text-[#FFFFFF] shadow-sm'
                          : 'border-white/20 bg-[#17212D] text-[#FFFFFF]/85 hover:border-white/40 hover:bg-white/10'
                      }`}
                    >
                      <span className="font-mono font-bold">{s.weekLabel}</span>
                      <span className="font-mono opacity-85">{s.shortDate}</span>
                      <span className={`rounded px-1 py-0.2 text-[10px] font-mono ${isActive ? 'bg-black/25 text-white' : 'bg-[#0F172A] text-[#FFFFFF]'}`}>
                        {s.present}/{s.total}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
