import React, { useMemo, useState } from 'react';
import {
  TrendingUp,
  BarChart3,
  Users,
  DollarSign,
  PieChart,
  Activity,
  ArrowUpRight,
  ArrowDownRight,
  CalendarCheck
} from 'lucide-react';
import { useCMS } from '../../context/CMSContext';

export interface DashboardPpitSummary {
  sessionDate: string;
  presentCount: number;
  absentCount: number;
  totalCount: number;
}

interface AttendanceGrowthChartsProps {
  ppitSummaries?: DashboardPpitSummary[];
}

type DashboardPeriod = '2w' | '3w' | 'month' | '3m' | '6m' | '12m';

export const AttendanceGrowthCharts: React.FC<AttendanceGrowthChartsProps> = ({ ppitSummaries = [] }) => {
  const { members, shepherds, cellMeetings, attendanceRecords, financeRecords, isCloudConnected } = useCMS();
  const [activeTab, setActiveTab] = useState<'attendance' | 'offering' | 'demographics' | 'cells' | 'ppit'>('attendance');
  const [period, setPeriod] = useState<DashboardPeriod>('month');
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });

  const periodLabel = useMemo(() => {
    switch (period) {
      case '2w': return 'Last 2 Weeks';
      case '3w': return 'Last 3 Weeks';
      case 'month':
        return new Date(selectedMonth + '-01').toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
      case '3m': return 'Last 3 Months';
      case '6m': return 'Last 6 Months';
      case '12m': return 'Last 12 Months';
    }
  }, [period, selectedMonth]);

  const { weeklyTrends, periodStartStr, periodEndStr } = useMemo(() => {
    const todayDate = new Date();
    todayDate.setHours(23, 59, 59, 999);

    let buckets: { start: Date; end: Date }[] = [];

    if (period === 'month') {
      const [yearStr, monthStr] = selectedMonth.split('-');
      const year = Number(yearStr);
      const monthIdx = Number(monthStr) - 1;
      const monthStart = new Date(year, monthIdx, 1);
      const calendarMonthEnd = new Date(year, monthIdx + 1, 0, 23, 59, 59, 999);
      const monthEnd = new Date(Math.min(calendarMonthEnd.getTime(), todayDate.getTime()));
      if (monthEnd < monthStart) return { weeklyTrends: [], periodStartStr: '', periodEndStr: '' };
      let cursor = new Date(monthStart);
      while (cursor <= monthEnd) {
        const bStart = new Date(cursor);
        const bEnd = new Date(cursor);
        bEnd.setDate(bEnd.getDate() + 6);
        bEnd.setHours(23, 59, 59, 999);
        if (bEnd > monthEnd) bEnd.setTime(monthEnd.getTime());
        buckets.push({ start: bStart, end: bEnd });
        cursor = new Date(bEnd);
        cursor.setDate(cursor.getDate() + 1);
        cursor.setHours(0, 0, 0, 0);
      }
    } else {
      const numWeeks = period === '2w' ? 2 : period === '3w' ? 3 : period === '3m' ? 13 : period === '6m' ? 26 : 52;
      buckets = Array.from({ length: numWeeks }, (_, index) => {
        const end = new Date(todayDate);
        end.setDate(end.getDate() - ((numWeeks - 1 - index) * 7));
        const start = new Date(end);
        start.setDate(start.getDate() - 6);
        start.setHours(0, 0, 0, 0);
        return { start, end };
      });
    }

    const trends = buckets.map(({ start, end }, index) => {
      const startStr = start.toISOString().split('T')[0];
      const endStr = end.toISOString().split('T')[0];

      const weekRecords = attendanceRecords.filter((record) =>
        record.serviceDate >= startStr &&
        record.serviceDate <= endStr &&
        record.status === 'Present'
      );
      const sunday = weekRecords.filter((record) => {
        const name = record.serviceName.toLowerCase();
        return name.includes('sunday') || name.includes('communion');
      }).length;
      const midweek = weekRecords.filter((record) => {
        const name = record.serviceName.toLowerCase();
        return name.includes('midweek') || name.includes('wednesday');
      }).length;
      const vigil = weekRecords.filter((record) => {
        const name = record.serviceName.toLowerCase();
        return name.includes('friday') || name.includes('prayer') || name.includes('vigil');
      }).length;

      const weekCells = cellMeetings.filter((cm) => cm.date >= startStr && cm.date <= endStr);
      const cellsAttendance = weekCells.reduce((sum, cm) => sum + (cm.attendeesCount || 0), 0);
      const cellsOffering = weekCells.reduce((sum, cm) => sum + (cm.offeringAmount || 0), 0);

      const weekPpit = ppitSummaries.filter((p) => p.sessionDate >= startStr && p.sessionDate <= endStr);
      const ppitPresent = weekPpit.reduce((sum, p) => sum + p.presentCount, 0);
      const ppitTotal = weekPpit.reduce((sum, p) => sum + p.totalCount, 0);

      const offerings = financeRecords
        .filter((record) => record.date >= startStr && record.date <= endStr)
        .reduce((sum, record) => sum + record.amount, 0);

      const dateText = start.toLocaleDateString('en-GH', { month: 'short', day: 'numeric' });
      const shortDateText = buckets.length >= 13
        ? start.toLocaleDateString('en-GH', { month: 'short', year: buckets.length >= 26 ? '2-digit' : undefined })
        : dateText;

      return {
        weekNumber: index + 1,
        weekDateLabel: `Week ${index + 1} / ${dateText}`,
        label: buckets.length >= 13 ? shortDateText : `W${index + 1} · ${dateText}`,
        startStr,
        endStr,
        sunday,
        midweek,
        vigil,
        cellsCount: weekCells.length,
        cellsAttendance,
        cellsOffering,
        ppitPresent,
        ppitTotal,
        offerings,
      };
    });

    const pStart = buckets[0]?.start.toISOString().split('T')[0] || '';
    const pEnd = buckets[buckets.length - 1]?.end.toISOString().split('T')[0] || '';
    return { weeklyTrends: trends, periodStartStr: pStart, periodEndStr: pEnd };
  }, [attendanceRecords, cellMeetings, financeRecords, period, ppitSummaries, selectedMonth]);

  const totalOffering = financeRecords.reduce((sum, record) => sum + record.amount, 0);
  const offeringCategories = Array.from(
    new Map(
      financeRecords.map((record) => [
        record.category,
        (financeRecords
          .filter((item) => item.category === record.category)
          .reduce((sum, item) => sum + item.amount, 0))
      ])
    ).entries()
  ).map(([label, amount]) => ({
    label,
    amount,
    pct: totalOffering > 0 ? Math.round((amount / totalOffering) * 100) : 0,
    color: '#2563EB'
  }));

  /* ── Demographics ── */

  const now = new Date();
  const getAge = (dob?: string) => {
    if (!dob) return 30;
    return Math.floor((now.getTime() - new Date(dob).getTime()) / (1000 * 60 * 60 * 24 * 365.25));
  };
  const ageRanges = [
    { label: 'Under 18', min: 0,  max: 17,  color: '#FFFFFF' },
    { label: '18 – 25',  min: 18, max: 25,  color: '#2563EB' },
    { label: '26 – 35',  min: 26, max: 35,  color: '#2563EB' },
    { label: '36 – 45',  min: 36, max: 45,  color: '#2563EB' },
    { label: '46 – 55',  min: 46, max: 55,  color: '#2563EB' },
    { label: '56+',      min: 56, max: 999, color: '#FFFFFF' },
  ];
  const ageCounts = ageRanges.map(r => ({
    ...r,
    count: members.filter(m => { const a = getAge(m.dateOfBirth); return a >= r.min && a <= r.max; }).length,
  }));
  const maxAge = Math.max(...ageCounts.map(a => a.count), 1);

  const stages = [
    { label: 'New Convert',         color: '#FFFFFF' },
    { label: 'Water Baptized',      color: '#2563EB' },
    { label: 'Foundation Class',    color: '#2563EB' },
    { label: 'Commissioned Worker', color: '#2563EB' },
    { label: 'Deacon / Deaconess',  color: '#2563EB' },
    { label: 'Minister / Elder',    color: '#FFFFFF' },
  ];
  const stageCounts = stages.map(s => ({
    ...s,
    count: members.filter(m => m.spiritualStage === s.label).length,
  }));

  /* ── Cell stats (filtered to selected period) ── */
  const periodCellMeetings = cellMeetings.filter(
    (cm) => cm.date >= periodStartStr && cm.date <= periodEndStr
  );
  const cellStats = shepherds.map(sh => {
    const flock    = members.filter(m => m.currentShepherdId === sh.id || m.cellGroup === sh.cell);
    const meetings = periodCellMeetings.filter(cm => cm.shepherdId === sh.id || cm.cellName === sh.cell);
    const totalOff = meetings.reduce((s, m) => s + (m.offeringAmount || 0), 0);
    const totalAtt = meetings.reduce((s, m) => s + (m.attendeesCount || 0), 0);
    const avgAtt   = meetings.length > 0 ? Math.round(totalAtt / meetings.length) : 0;
    const capPct   = Math.min(100, Math.round((flock.length / sh.maxCapacity) * 100));
    return {
      name:     sh.cell.replace(' (Central)', '').replace(' (South)', '').replace(' (East)', '').replace(' (North)', ''),
      shepherd: sh.name.split(' ').slice(-1)[0],
      flock: flock.length,
      max:   sh.maxCapacity,
      capPct, avgAtt, totalAtt, totalOff,
      meetings: meetings.length,
    };
  });

  /* ── PPIT stats (filtered to selected period, chronological Week 1..N) ── */
  const periodPpitSessions = useMemo(() => {
    const filtered = ppitSummaries
      .filter((p) => p.sessionDate >= periodStartStr && p.sessionDate <= periodEndStr)
      .sort((a, b) => a.sessionDate.localeCompare(b.sessionDate));
    return filtered.map((p, index) => {
      const pct = p.totalCount > 0 ? Math.round((p.presentCount / p.totalCount) * 100) : 0;
      const dateText = new Date(p.sessionDate + 'T00:00:00').toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      });
      const prevPct = index > 0 && filtered[index - 1].totalCount > 0
        ? Math.round((filtered[index - 1].presentCount / filtered[index - 1].totalCount) * 100)
        : null;
      return {
        ...p,
        weekLabel: `Week ${index + 1}`,
        displayLabel: `Week ${index + 1} / ${dateText}`,
        pct,
        delta: prevPct !== null ? pct - prevPct : null,
      };
    });
  }, [periodEndStr, periodStartStr, ppitSummaries]);

  const ppitPeriodAvgPct = useMemo(() => {
    const totalPresent = periodPpitSessions.reduce((s, p) => s + p.presentCount, 0);
    const totalCount = periodPpitSessions.reduce((s, p) => s + p.totalCount, 0);
    return totalCount > 0 ? Math.round((totalPresent / totalCount) * 100) : null;
  }, [periodPpitSessions]);

  /* ── Chart helpers (safe for empty data — never crash) ── */
  const maxOffering = Math.max(1, ...weeklyTrends.map(w => w.offerings));
  const maxAttendance = Math.max(1, ...weeklyTrends.flatMap((week) => [week.sunday, week.midweek, week.vigil]));
  const chartMax = Math.ceil(maxAttendance / 4) * 4 || 4;
  const chartPoints = (values: number[]) => values.map((value, index) => ({
    x: 44 + (index / Math.max(weeklyTrends.length - 1, 1)) * 660,
    y: 220 - (value / chartMax) * 190,
  }));
  const chartPath = (values: number[]) => chartPoints(values)
    .map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`)
    .join(' ');
  const sundayPoints = chartPoints(weeklyTrends.map((week) => week.sunday));
  const sundayArea = sundayPoints.length
    ? `${chartPath(weeklyTrends.map((week) => week.sunday))} L ${sundayPoints[sundayPoints.length - 1].x} 222 L ${sundayPoints[0].x} 222 Z`
    : '';
  const chartTickIndexes = Array.from(new Set([0, Math.floor((weeklyTrends.length - 1) / 3), Math.floor(2 * (weeklyTrends.length - 1) / 3), weeklyTrends.length - 1]));
  const firstWeek   = weeklyTrends[0] || { label: '', sunday: 0, midweek: 0, vigil: 0, offerings: 0 };
  const latestWeek  = weeklyTrends[weeklyTrends.length - 1] || { label: '', sunday: 0, midweek: 0, vigil: 0, offerings: 0 };
  const prevWeek    = weeklyTrends[weeklyTrends.length - 2] || latestWeek;
  const sundayGrowth = latestWeek.sunday   - prevWeek.sunday;
  const sundayGrowthPct = firstWeek.sunday > 0
    ? Math.round(((latestWeek.sunday - firstWeek.sunday) / firstWeek.sunday) * 100)
    : null;
  const offerGrowth  = latestWeek.offerings - prevWeek.offerings;

  const tabs = [
    { id: 'attendance'  as const, label: 'Attendance',   icon: Activity      },
    { id: 'cells'       as const, label: 'Cells',        icon: BarChart3     },
    { id: 'ppit'        as const, label: 'PPIT',         icon: CalendarCheck },
    { id: 'offering'    as const, label: 'Offerings',    icon: DollarSign    },
    { id: 'demographics'as const, label: 'Demographics', icon: PieChart      },
  ];

  return (
    <div className="rounded-2xl border border-white/10 bg-[#111D35] shadow-xl overflow-hidden">

      {/* ── Header ── */}
      <div className="px-5 pt-5 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-[#0F172A] flex items-center justify-center text-[#2563EB]">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white tracking-wide">Church Analytics &amp; Insights</h3>
            <p className="text-[11px] text-[#FFFFFF]/75">Live metrics · {periodLabel}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <span className="flex items-center gap-1 px-2.5 py-1 bg-[#0F172A] text-[11px] font-bold text-[#2563EB]">
            <Users className="w-3 h-3" /> {members.length} Members
          </span>
          <span className="flex items-center gap-1 px-2.5 py-1 bg-[#0F172A] text-[11px] font-bold text-[#2563EB]">
            {sundayGrowth >= 0 ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3 text-[#FFFFFF]" />}
            {sundayGrowth >= 0 ? '+' : ''}{sundayGrowth} Sun
          </span>
          {/* Period Dropdown */}
          <select
            aria-label="Analytics period"
            value={period}
            onChange={(e) => setPeriod(e.target.value as DashboardPeriod)}
            className="bg-[#0F172A] border border-[#0F172A] px-2.5 py-1 text-[11px] font-bold text-white outline-none focus:ring-1 focus:ring-[#2563EB] cursor-pointer"
          >
            <option value="2w">Last 2 Weeks</option>
            <option value="3w">Last 3 Weeks</option>
            <option value="month">Monthly</option>
            <option value="3m">Last 3 Months</option>
            <option value="6m">Last 6 Months</option>
            <option value="12m">Last 12 Months</option>
          </select>
          {period === 'month' && (
            <input
              type="month"
              aria-label="Select analytics month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="bg-[#0F172A] border border-[#0F172A] px-2 py-1 text-[11px] font-bold text-white outline-none focus:ring-1 focus:ring-[#2563EB]"
            />
          )}
          {isCloudConnected && (
            <span className="px-2.5 py-1 bg-[#0F172A] text-[11px] font-bold text-[#2563EB]">
              Live synced
            </span>
          )}
        </div>
      </div>

      {/* ── Tab Nav ── */}
      <div className="flex gap-1 border-t border-white/10 px-3 pt-3">
        {tabs.map(t => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`flex-1 rounded-lg flex items-center justify-center gap-1.5 py-2.5 text-[11px] font-bold transition-colors cursor-pointer ${
                activeTab === t.id
                  ? 'bg-[#2563EB] text-[#FFFFFF]'
                  : 'bg-[#0F172A] text-[#FFFFFF]/75 hover:text-white hover:bg-[#0F172A]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t.label}</span>
            </button>
          );
        })}
      </div>

      {activeTab === 'attendance' && weeklyTrends.every((week) => week.sunday + week.midweek + week.vigil === 0) ? (
        <div className="m-5 rounded-xl border border-white/10 bg-[#0F172A] py-14 text-center text-sm text-[#FFFFFF]/75">
          No attendance recorded for {periodLabel}. Choose another period or record a service to see the trend.
        </div>
      ) : (
        <>
          {/* ── TAB 1: ATTENDANCE ── */}
      {activeTab === 'attendance' && (
        <div className="p-5 space-y-5">
          {/* Legend */}
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-4 flex-wrap">
              {[
                { label: 'Sunday Service', color: '#2563EB' },
                { label: 'Midweek',        color: '#78A7FF' },
                { label: 'Night Vigil',    color: '#FFFFFF' },
              ].map(l => (
                <span key={l.label} className="flex items-center gap-1.5 font-semibold text-[#FFFFFF]/80">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: l.color }} /> {l.label}
                </span>
              ))}
            </div>
            <span className={`flex items-center gap-1 font-extrabold font-mono ${
              sundayGrowthPct === null ? 'text-[#FFFFFF]/75' : sundayGrowthPct >= 0 ? 'text-[#2563EB]' : 'text-[#FFFFFF]'
            }`}>
              {sundayGrowthPct === null
                ? `${periodLabel} Overview`
                : `${sundayGrowthPct >= 0 ? '+' : ''}${sundayGrowthPct}% ${periodLabel} Growth`}
            </span>
          </div>

          {/* Attendance trend */}
          <div className="rounded-xl border border-white/10 bg-[#0F172A] px-3 pt-4 pb-2 sm:px-5">
            <svg viewBox="0 0 720 260" className="h-56 w-full sm:h-64" role="img" aria-label={`Weekly attendance trend for ${periodLabel}`}>
              <defs>
                <linearGradient id="sunday-area" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="#2563EB" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#2563EB" stopOpacity="0" />
                </linearGradient>
              </defs>
              {[0, 1, 2, 3, 4].map((tick) => {
                const y = 30 + tick * 47.5;
                const value = Math.round(chartMax * (4 - tick) / 4);
                return (
                  <g key={tick}>
                    <line x1="42" x2="706" y1={y} y2={y} stroke="rgba(255,255,255,.1)" strokeDasharray="4 6" />
                    <text x="34" y={y + 4} textAnchor="end" fill="rgba(255,255,255,.6)" fontSize="10">{value}</text>
                  </g>
                );
              })}
              <path d={sundayArea} fill="url(#sunday-area)" />
              {[
                { key: 'Sunday Service', values: weeklyTrends.map((week) => week.sunday), color: '#2563EB' },
                { key: 'Midweek', values: weeklyTrends.map((week) => week.midweek), color: '#78A7FF' },
                { key: 'Night Vigil', values: weeklyTrends.map((week) => week.vigil), color: '#FFFFFF' },
              ].map((series) => (
                <g key={series.key}>
                  <path d={chartPath(series.values)} fill="none" stroke={series.color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                  {chartPoints(series.values).map((point, index) => (
                    <circle key={`${series.key}-${index}`} cx={point.x} cy={point.y} r="3" fill={series.color}>
                      <title>{`${series.key}: ${series.values[index]} · ${weeklyTrends[index].weekDateLabel}`}</title>
                    </circle>
                  ))}
                </g>
              ))}
              {chartTickIndexes.map((index) => (
                <text key={index} x={44 + (index / Math.max(weeklyTrends.length - 1, 1)) * 660} y="250" textAnchor="middle" fill="rgba(255,255,255,.6)" fontSize="10">
                  {weeklyTrends[index]?.label}
                </text>
              ))}
            </svg>
          </div>

          {/* Summary row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'Avg Church (Sun)', val: Math.round(weeklyTrends.reduce((s,w)=>s+w.sunday,0)/Math.max(1, weeklyTrends.length)),  color: '#2563EB' },
              { label: 'Avg Midweek',      val: Math.round(weeklyTrends.reduce((s,w)=>s+w.midweek,0)/Math.max(1, weeklyTrends.length)), color: '#2563EB' },
              { label: 'Avg Vigil',        val: Math.round(weeklyTrends.reduce((s,w)=>s+w.vigil,0)/Math.max(1, weeklyTrends.length)),   color: '#FFFFFF' },
              { label: 'Avg Cells',        val: Math.round(weeklyTrends.reduce((s,w)=>s+w.cellsAttendance,0)/Math.max(1, weeklyTrends.length)), color: '#2563EB' },
            ].map(s => (
              <div key={s.label} className="p-3 bg-[#0F172A] text-center">
                <div className="text-xl font-extrabold font-mono" style={{ color: s.color }}>{s.val}</div>
                <div className="text-[10px] text-[#FFFFFF]/75 mt-0.5">{s.label}</div>
              </div>
            ))}
          </div>

          {/* Week-by-Week Breakdown Table (Week 1 / Date) */}
          <div className="bg-[#0F172A] p-3 overflow-x-auto">
            <p className="text-[11px] font-bold text-[#2563EB] uppercase tracking-wider mb-2.5">
              Period Breakdown — {periodLabel}
            </p>
            <table className="w-full min-w-[460px] text-left text-xs">
              <thead>
                <tr className="border-b border-[#0F172A] text-[10px] uppercase text-[#FFFFFF]/75">
                  <th className="py-2 pr-3">Week / Date</th>
                  <th className="py-2 px-2 text-[#2563EB]">Church (Sun)</th>
                  <th className="py-2 px-2 text-[#2563EB]">Midweek</th>
                  <th className="py-2 px-2 text-[#FFFFFF]">Vigil</th>
                  <th className="py-2 px-2 text-[#2563EB]">Cells</th>
                  <th className="py-2 pl-2 text-[#FFFFFF]">PPIT</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#0F172A]/60">
                {weeklyTrends.map((w) => (
                  <tr key={w.weekNumber} className="text-white">
                    <td className="py-2 pr-3 font-semibold whitespace-nowrap">{w.weekDateLabel}</td>
                    <td className="py-2 px-2 font-mono font-bold text-[#2563EB]">{w.sunday}</td>
                    <td className="py-2 px-2 font-mono font-bold text-[#2563EB]">{w.midweek}</td>
                    <td className="py-2 px-2 font-mono font-bold text-[#FFFFFF]">{w.vigil}</td>
                    <td className="py-2 px-2 font-mono font-bold text-[#2563EB]">
                      {w.cellsAttendance}
                      {w.cellsCount > 0 && <span className="text-[10px] text-[#FFFFFF]/75 font-normal ml-1">({w.cellsCount}m)</span>}
                    </td>
                    <td className="py-2 pl-2 font-mono font-bold text-[#FFFFFF]">
                      {w.ppitTotal > 0 ? `${w.ppitPresent}/${w.ppitTotal}` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── TAB 2: OFFERINGS ── */}
      {activeTab === 'offering' && (
        <div className="p-5 space-y-5">
          <div className="flex items-center justify-between text-xs flex-wrap gap-2">
            <span className="font-bold text-white">Weekly Collection Trend</span>
            <span className="font-extrabold font-mono text-[#FFFFFF]">
              {offerGrowth >= 0 ? '+' : ''}GH₵{offerGrowth.toLocaleString()} vs last week
            </span>
          </div>

          {/* Offering Bar Chart */}
          <div className="bg-[#0F172A] px-4 pt-5 pb-3">
            <div className="flex items-end gap-2 sm:gap-4 h-32 justify-between">
              {weeklyTrends.map((w, idx) => {
                const h         = Math.round((w.offerings / maxOffering) * 112);
                const isLatest  = idx === weeklyTrends.length - 1;
                return (
                  <div key={idx} className="flex-1 flex flex-col items-center gap-1 group">
                    <div className="flex items-end h-28 w-full justify-center">
                      <div
                        style={{ height: `${h}px` }}
                        className={`w-full max-w-[36px] relative transition-opacity ${isLatest ? 'bg-[#2563EB]' : 'bg-[#2563EB]/50 group-hover:bg-[#2563EB]/80'}`}
                      >
                        <div className="absolute -top-7 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity bg-[#0F172A] text-[#FFFFFF] text-[9px] px-1.5 py-0.5 whitespace-nowrap z-20 font-mono font-bold">
                          GH₵{w.offerings.toLocaleString()}
                        </div>
                      </div>
                    </div>
                    <span className={`text-[9px] font-mono text-center ${isLatest ? 'text-[#FFFFFF] font-bold' : 'text-[#FFFFFF]/75'}`}>
                      {w.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Category Breakdown */}
          <div>
            <p className="text-[11px] font-bold text-[#2563EB] uppercase tracking-wider mb-3">
              Category Breakdown — GH₵{totalOffering.toLocaleString()} MTD
            </p>
            <div className="space-y-2.5">
              {offeringCategories.map(cat => (
                <div key={cat.label}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-semibold text-white">{cat.label}</span>
                    <span className="font-mono font-bold" style={{ color: cat.color }}>
                      GH₵{cat.amount.toLocaleString()} <span className="text-[#FFFFFF]/75">({cat.pct}%)</span>
                    </span>
                  </div>
                  <div className="h-3 bg-[#0F172A] w-full">
                    <div style={{ width: `${cat.pct}%`, backgroundColor: cat.color }} className="h-full" />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Year-to-Date Card */}
          <div className="p-4 bg-[#0F172A] space-y-2 rounded-lg border border-white/5">
            <span className="text-[11px] font-semibold text-[#FFFFFF] uppercase tracking-wider">Year to Date</span>
            <p className="text-xl font-bold text-[#FFFFFF] font-mono">
              GH₵ {financeRecords
                .filter((r) => r.date.startsWith(new Date().getFullYear().toString()))
                .reduce((sum, r) => sum + r.amount, 0)
                .toLocaleString()}
            </p>
            <p className="text-[11px] text-[#FFFFFF]/75">Total giving recorded in {new Date().getFullYear()}</p>
          </div>
        </div>
      )}

      {/* ── TAB 3: DEMOGRAPHICS ── */}
      {activeTab === 'demographics' && (
        <div className="p-5 space-y-6">

          {/* Member status */}
          <div>
            <p className="text-[11px] font-bold text-[#2563EB] uppercase tracking-wider mb-3">Membership Status</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {['Pending Verification', 'New Member', 'Active', 'Inactive', 'Transferred', 'Deceased'].map((status) => {
                const count = members.filter((member) => member.status === status).length;
                return (
                  <div key={status} className="p-3 bg-[#0F172A]">
                    <p className="text-[9px] text-[#FFFFFF]/75 truncate">{status}</p>
                    <p className="text-lg font-bold text-white font-mono mt-1">{count}</p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Age Ranges */}
          <div>
            <p className="text-[11px] font-bold text-[#2563EB] uppercase tracking-wider mb-3">Age Distribution</p>
            <div className="space-y-2">
              {ageCounts.map(a => {
                const widthPct = Math.round((a.count / maxAge) * 100);
                return (
                  <div key={a.label} className="flex items-center gap-3">
                    <span className="text-[10px] text-[#FFFFFF]/75 w-16 shrink-0">{a.label}</span>
                    <div className="flex-1 h-5 bg-[#0F172A] relative">
                      <div
                        style={{ width: `${widthPct}%`, backgroundColor: a.color }}
                        className="h-full transition-all"
                      />
                      {a.count === 0 && (
                        <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[9px] text-[#FFFFFF]/75">0</span>
                      )}
                    </div>
                    <span className="text-[10px] font-mono font-bold w-5 text-right shrink-0" style={{ color: a.color }}>
                      {a.count}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Spiritual Stage */}
          <div>
            <p className="text-[11px] font-bold text-[#2563EB] uppercase tracking-wider mb-3">Spiritual Growth Stage</p>
            <div className="grid grid-cols-2 gap-2">
              {stageCounts.map(s => (
                <div key={s.label} className="p-2.5 bg-[#0F172A] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-2 h-2 shrink-0" style={{ backgroundColor: s.color }} />
                    <span className="text-[10px] text-[#FFFFFF]/75 truncate">{s.label}</span>
                  </div>
                  <span className="text-xs font-extrabold font-mono shrink-0" style={{ color: s.color }}>{s.count}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── TAB 4: CELLS ── */}
      {activeTab === 'cells' && (
        <div className="p-5 space-y-5">
          <div className="flex items-center justify-between text-xs flex-wrap gap-2">
            <span className="font-bold text-white">Shepherd Group Performance — {periodLabel}</span>
            <span className="text-[#2563EB] font-bold font-mono">{shepherds.length} Active Groups</span>
          </div>

          <div className="space-y-3">
            {cellStats.map((c, i) => (
              <div key={i} className="p-3.5 bg-[#0F172A] space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div>
                    <p className="font-bold text-white text-xs">{c.name}</p>
                    <p className="text-[10px] text-[#FFFFFF]/75">Shepherd: {c.shepherd}</p>
                  </div>
                  <div className="flex items-center gap-4 text-right">
                    {[
                      { label: 'Flock',    val: `${c.flock}/${c.max}`, color: 'text-white' },
                      { label: 'Meetings', val: String(c.meetings),    color: 'text-[#2563EB]' },
                      { label: 'Avg Att',  val: String(c.avgAtt),      color: 'text-[#2563EB]' },
                      { label: 'Offering', val: `GH₵${c.totalOff}`,    color: 'text-[#FFFFFF]' },
                    ].map(d => (
                      <div key={d.label}>
                        <p className="text-[10px] text-[#FFFFFF]/75">{d.label}</p>
                        <p className={`text-sm font-extrabold font-mono ${d.color}`}>{d.val}</p>
                      </div>
                    ))}
                  </div>
                </div>
                {/* Capacity Bar */}
                <div>
                  <div className="flex items-center justify-between text-[10px] mb-1">
                    <span className="text-[#FFFFFF]/75">Capacity</span>
                    <span
                      className="font-extrabold font-mono"
                      style={{ color: c.capPct >= 90 ? '#FFFFFF' : c.capPct >= 70 ? '#2563EB' : '#2563EB' }}
                    >
                      {c.capPct}%
                    </span>
                  </div>
                  <div className="h-2.5 bg-[#0F172A] w-full">
                    <div
                      style={{
                        width: `${c.capPct}%`,
                        backgroundColor: c.capPct >= 90 ? '#FFFFFF' : c.capPct >= 70 ? '#2563EB' : '#2563EB',
                      }}
                      className="h-full"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Week-by-Week Cell Meetings Breakdown */}
          <div className="bg-[#0F172A] p-3 overflow-x-auto">
            <p className="text-[11px] font-bold text-[#2563EB] uppercase tracking-wider mb-2.5">
              Weekly Cell Attendance — {periodLabel}
            </p>
            <table className="w-full min-w-[380px] text-left text-xs">
              <thead>
                <tr className="border-b border-[#0F172A] text-[10px] uppercase text-[#FFFFFF]/75">
                  <th className="py-2 pr-3">Week / Date</th>
                  <th className="py-2 px-2">Meetings Held</th>
                  <th className="py-2 px-2 text-[#2563EB]">Total Attendance</th>
                  <th className="py-2 pl-2 text-[#FFFFFF]">Cell Offering</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#0F172A]/60">
                {weeklyTrends.map((w) => (
                  <tr key={w.weekNumber} className="text-white">
                    <td className="py-2 pr-3 font-semibold whitespace-nowrap">{w.weekDateLabel}</td>
                    <td className="py-2 px-2 font-mono">{w.cellsCount}</td>
                    <td className="py-2 px-2 font-mono font-bold text-[#2563EB]">{w.cellsAttendance}</td>
                    <td className="py-2 pl-2 font-mono font-bold text-[#FFFFFF]">GH₵ {w.cellsOffering.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Totals */}
          <div className="grid grid-cols-3 gap-3">
            <div className="p-3 bg-[#0F172A] text-center">
              <div className="text-xl font-extrabold text-[#2563EB] font-mono">{members.length}</div>
              <div className="text-[10px] text-[#FFFFFF]/75">Total Flock</div>
            </div>
            <div className="p-3 bg-[#0F172A] text-center">
              <div className="text-xl font-extrabold text-[#2563EB] font-mono">{periodCellMeetings.length}</div>
              <div className="text-[10px] text-[#FFFFFF]/75">Meetings ({periodLabel})</div>
            </div>
            <div className="p-3 bg-[#0F172A] text-center">
              <div className="text-xl font-extrabold text-[#FFFFFF] font-mono">
                GH₵{cellStats.reduce((s, c) => s + c.totalOff, 0).toLocaleString()}
              </div>
              <div className="text-[10px] text-[#FFFFFF]/75">Offering ({periodLabel})</div>
            </div>
          </div>
        </div>
      )}

      {/* ── TAB 5: PPIT ── */}
      {activeTab === 'ppit' && (
        <div className="p-5 space-y-5">
          <div className="flex items-center justify-between text-xs flex-wrap gap-2">
            <span className="font-bold text-white">PPIT Attendance Analysis — {periodLabel}</span>
            <span className="text-[#2563EB] font-bold font-mono">{periodPpitSessions.length} Sessions</span>
          </div>

          {periodPpitSessions.length === 0 ? (
            <div className="py-12 text-center bg-[#0F172A] text-[#FFFFFF]/75 text-xs">
              No PPIT sessions recorded for {periodLabel}.
            </div>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-3">
                <div className="p-3 bg-[#0F172A] text-center">
                  <div className="text-xl font-extrabold text-[#2563EB] font-mono">{periodPpitSessions.length}</div>
                  <div className="text-[10px] text-[#FFFFFF]/75 mt-0.5">Sessions Held</div>
                </div>
                <div className="p-3 bg-[#0F172A] text-center">
                  <div className={`text-xl font-extrabold font-mono ${
                    ppitPeriodAvgPct !== null && ppitPeriodAvgPct >= 75 ? 'text-[#2563EB]' : 'text-[#FFFFFF]'
                  }`}>
                    {ppitPeriodAvgPct !== null ? `${ppitPeriodAvgPct}%` : '—'}
                  </div>
                  <div className="text-[10px] text-[#FFFFFF]/75 mt-0.5">Avg Attendance</div>
                </div>
                <div className="p-3 bg-[#0F172A] text-center">
                  <div className="text-xl font-extrabold text-white font-mono">
                    {Math.max(...periodPpitSessions.map((p) => p.presentCount))}
                  </div>
                  <div className="text-[10px] text-[#FFFFFF]/75 mt-0.5">Peak Present</div>
                </div>
              </div>

              <div className="bg-[#0F172A] p-3 overflow-x-auto">
                <table className="w-full min-w-[400px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#0F172A] text-[10px] uppercase text-[#FFFFFF]/75">
                      <th className="py-2 pr-3">Week / Date</th>
                      <th className="py-2 px-2 text-[#2563EB]">Present</th>
                      <th className="py-2 px-2 text-[#FFFFFF]">Absent</th>
                      <th className="py-2 px-2">Rate</th>
                      <th className="py-2 pl-2">Change</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#0F172A]/60">
                    {periodPpitSessions.map((s) => (
                      <tr key={s.sessionDate} className="text-white">
                        <td className="py-2.5 pr-3 font-semibold whitespace-nowrap">{s.displayLabel}</td>
                        <td className="py-2.5 px-2 font-mono font-bold text-[#2563EB]">{s.presentCount}</td>
                        <td className="py-2.5 px-2 font-mono font-bold text-[#FFFFFF]">{s.absentCount}</td>
                        <td className="py-2.5 px-2 font-mono font-bold">
                          <span className={s.pct >= 75 ? 'text-[#2563EB]' : s.pct >= 50 ? 'text-[#FFFFFF]' : 'text-[#FFFFFF]'}>
                            {s.pct}%
                          </span>
                        </td>
                        <td className="py-2.5 pl-2 font-mono">
                          {s.delta === null ? (
                            <span className="text-[#FFFFFF]/75">Baseline</span>
                          ) : s.delta > 0 ? (
                            <span className="text-[#2563EB] font-bold">+{s.delta}%</span>
                          ) : s.delta < 0 ? (
                            <span className="text-[#FFFFFF] font-bold">{s.delta}%</span>
                          ) : (
                            <span className="text-[#FFFFFF]/75">0%</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}
        </>
      )}
    </div>
  );
};

export default AttendanceGrowthCharts;
