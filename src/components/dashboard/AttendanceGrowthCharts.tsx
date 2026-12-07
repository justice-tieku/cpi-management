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
  CalendarCheck,
} from 'lucide-react';
import { useCMS } from '../../context/CMSContext';
import { SkeletonLoader } from '../ui/SkeletonLoader';
import { ErrorState } from '../ui/ErrorState';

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
  const { members, shepherds, cellMeetings, attendanceRecords, financeRecords, isLoading, cloudError, reload } = useCMS();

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
      const monthEnd = new Date(year, monthIdx + 1, 0, 23, 59, 59, 999);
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
  }));

  /* ── Demographics ── */
  const now = new Date();
  const getAge = (dob?: string) => {
    if (!dob) return 30;
    return Math.floor((now.getTime() - new Date(dob).getTime()) / (1000 * 60 * 60 * 24 * 365.25));
  };
  const ageRanges = [
    { label: 'Under 18', min: 0, max: 17 },
    { label: '18 – 25', min: 18, max: 25 },
    { label: '26 – 35', min: 26, max: 35 },
    { label: '36 – 45', min: 36, max: 45 },
    { label: '46 – 55', min: 46, max: 55 },
    { label: '56+', min: 56, max: 999 },
  ];
  const ageCounts = ageRanges.map(r => ({
    ...r,
    count: members.filter(m => { const a = getAge(m.dateOfBirth); return a >= r.min && a <= r.max; }).length,
  }));
  const maxAge = Math.max(...ageCounts.map(a => a.count), 1);

  const stages = [
    { label: 'New Convert' },
    { label: 'Water Baptized' },
    { label: 'Foundation Class' },
    { label: 'Commissioned Worker' },
    { label: 'Deacon / Deaconess' },
    { label: 'Minister / Elder' },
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

  /* ── PPIT stats ── */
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

  /* ── Chart helpers ── */
  const maxSunday   = Math.max(1, ...weeklyTrends.map(w => w.sunday));
  const maxOffering = Math.max(1, ...weeklyTrends.map(w => w.offerings));
  const firstWeek   = weeklyTrends[0] || { label: '', sunday: 0, midweek: 0, vigil: 0, offerings: 0 };
  const latestWeek  = weeklyTrends[weeklyTrends.length - 1] || { label: '', sunday: 0, midweek: 0, vigil: 0, offerings: 0 };
  const prevWeek    = weeklyTrends[weeklyTrends.length - 2] || latestWeek;
  const sundayGrowth = latestWeek.sunday - prevWeek.sunday;
  const sundayGrowthPct = firstWeek.sunday > 0
    ? Math.round(((latestWeek.sunday - firstWeek.sunday) / firstWeek.sunday) * 100)
    : null;
  const offerGrowth  = latestWeek.offerings - prevWeek.offerings;

  const tabs = [
    { id: 'attendance'  as const, label: 'Attendance',   icon: Activity },
    { id: 'cells'       as const, label: 'Cells',        icon: BarChart3 },
    { id: 'ppit'        as const, label: 'PPIT',         icon: CalendarCheck },
    { id: 'offering'    as const, label: 'Offerings',    icon: DollarSign },
    { id: 'demographics'as const, label: 'Demographics', icon: PieChart },
  ];

  const formatCurrency = (amount: number) => `GH₵ ${amount.toLocaleString()}`;

  if (cloudError) return <ErrorState title="Unable to load analytics" onRetry={reload} />;
  if (isLoading) return <SkeletonLoader rows={4} />;

  return (
    <div className="bg-surface rounded-xl border border-border shadow-sm overflow-hidden">

      {/* ── Header ── */}
      <div className="px-5 pt-5 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-brand/10 flex items-center justify-center text-brand">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-primary tracking-wide">Church Analytics &amp; Insights</h3>
            <p className="text-[11px] text-secondary">Live metrics · {periodLabel}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <span className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-raised border border-border text-[11px] font-bold text-brand">
            <Users className="w-3 h-3" /> {members.length} Members
          </span>
          <span className="flex items-center gap-1 rounded-lg bg-surface-raised border border-border text-[11px] font-bold text-brand">
            {sundayGrowth >= 0 ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3 text-primary" />}
            {sundayGrowth >= 0 ? '+' : ''}{sundayGrowth} Sun
          </span>
          <select
            aria-label="Analytics period"
            value={period}
            onChange={(e) => setPeriod(e.target.value as DashboardPeriod)}
            className="bg-surface border border-border px-2.5 py-1 text-[11px] font-bold text-primary outline-none focus:ring-1 focus:ring-brand cursor-pointer"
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
              className="bg-surface border border-border px-2 py-1 text-[11px] font-bold text-primary outline-none focus:ring-1 focus:ring-brand"
            />
          )}
          <span className="px-2.5 py-1 rounded-lg bg-surface-raised border border-border text-[11px] font-bold text-brand">
            Synced
          </span>
        </div>
      </div>

      {/* ── Tab Nav ── */}
      <div className="flex border-t border-border">
        {tabs.map(t => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 text-[11px] font-bold transition-colors cursor-pointer ${
                activeTab === t.id
                  ? 'bg-brand text-primary'
                  : 'bg-surface text-secondary hover:text-primary hover:bg-surface-raised'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t.label}</span>
            </button>
          );
        })}
      </div>

      {members.length === 0 && weeklyTrends.every((week) => week.sunday + week.midweek + week.vigil === 0) ? (
        <div className="py-16 text-center text-secondary text-sm">
          No attendance recorded for {periodLabel}. <button type="button" className="text-brand font-semibold underline underline-offset-4 hover:text-brand/80 ml-2">Record attendance</button>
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
                    { label: 'Sunday Service', color: 'text-brand', bg: 'bg-brand/10' },
                    { label: 'Midweek',        color: 'text-brand', bg: 'bg-brand/10' },
                    { label: 'Night Vigil',    color: 'text-primary', bg: 'bg-surface-raised' },
                  ].map(l => (
                    <span key={l.label} className={`flex items-center gap-1.5 font-bold ${l.color}`}>
                      <span className={`w-3 h-3 rounded ${l.bg}`} /> {l.label}
                    </span>
                  ))}
                </div>
                <span className={`flex items-center gap-1 font-extrabold tabular-nums ${
                  sundayGrowthPct === null ? 'text-muted' : sundayGrowthPct >= 0 ? 'text-success' : 'text-danger'
                }`}>
                  {sundayGrowthPct === null
                    ? `${periodLabel} Overview`
                    : `${sundayGrowthPct >= 0 ? '+' : ''}${sundayGrowthPct}% ${periodLabel} Growth`}
                </span>
              </div>

              {/* Grouped Bar Chart */}
              <div className="bg-surface px-4 pt-6 pb-3 relative">
                {[25, 50, 75, 100].map(pct => (
                  <div
                    key={pct}
                    className="absolute left-4 right-4 border-t border-border/50"
                    style={{ bottom: `${10 + pct * 0.9}%` }}
                  />
                ))}
                <div className="flex items-end gap-2 sm:gap-3 h-40 justify-between relative z-10">
                  {weeklyTrends.map((w, idx) => {
                    const sunH = Math.round((w.sunday  / maxSunday) * 130);
                    const midH = Math.round((w.midweek / maxSunday) * 130);
                    const vigH = Math.round((w.vigil   / maxSunday) * 130);
                    return (
                      <div key={idx} className="flex-1 flex flex-col items-center gap-1 group">
                        <div className="flex items-end gap-0.5 sm:gap-1 h-32 w-full justify-center">
                          {[
                            { h: sunH,  val: w.sunday,  colorClass: 'text-brand', bgClass: 'bg-brand' },
                            { h: midH,  val: w.midweek, colorClass: 'text-brand', bgClass: 'bg-brand' },
                            { h: vigH,  val: w.vigil,   colorClass: 'text-primary', bgClass: 'bg-surface-raised' },
                          ].map((bar, bi) => (
                            <div
                              key={bi}
                              style={{ height: `${bar.h}px` }}
                              className={`flex-1 max-w-[13px] transition-opacity hover:opacity-80 relative ${bar.bgClass}`}
                              title={String(bar.val)}
                            >
                              <div
                                className="absolute -top-6 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity text-[9px] px-1 py-0.5 whitespace-nowrap z-20 font-bold tabular-nums text-surface bg-primary rounded"
                                style={{ color: bar.colorClass === 'text-brand' ? 'rgb(var(--color-brand))' : 'rgb(var(--color-text-primary))' }}
                              >
                                {bar.val}
                              </div>
                            </div>
                          ))}
                        </div>
                        <span className="text-[9px] sm:text-[10px] text-secondary tabular-nums text-center">
                          {w.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Summary row */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: 'Avg Church (Sun)', val: Math.round(weeklyTrends.reduce((s,w)=>s+w.sunday,0)/Math.max(1, weeklyTrends.length)),  colorClass: 'text-brand' },
                  { label: 'Avg Midweek',      val: Math.round(weeklyTrends.reduce((s,w)=>s+w.midweek,0)/Math.max(1, weeklyTrends.length)), colorClass: 'text-brand' },
                  { label: 'Avg Vigil',        val: Math.round(weeklyTrends.reduce((s,w)=>s+w.vigil,0)/Math.max(1, weeklyTrends.length)),   colorClass: 'text-primary' },
                  { label: 'Avg Cells',        val: Math.round(weeklyTrends.reduce((s,w)=>s+w.cellsAttendance,0)/Math.max(1, weeklyTrends.length)), colorClass: 'text-brand' },
                ].map(s => (
                  <div key={s.label} className="p-3 bg-surface-raised rounded-lg text-center">
                    <div className={`text-xl font-extrabold tabular-nums ${s.colorClass}`}>{s.val}</div>
                    <div className="text-[10px] text-secondary mt-0.5">{s.label}</div>
                  </div>
                ))}
              </div>

              {/* Week-by-Week Breakdown Table */}
              <div className="bg-surface p-3 rounded-lg overflow-x-auto border border-border">
                <p className="text-[11px] font-bold text-brand uppercase tracking-wider mb-2.5">
                  Period Breakdown — {periodLabel}
                </p>
                <table className="w-full min-w-[460px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-border text-[10px] uppercase text-secondary font-bold">
                      <th className="py-2 pr-3">Week / Date</th>
                      <th className="py-2 px-2 text-brand">Church (Sun)</th>
                      <th className="py-2 px-2 text-brand">Midweek</th>
                      <th className="py-2 px-2 text-primary">Vigil</th>
                      <th className="py-2 px-2 text-brand">Cells</th>
                      <th className="py-2 pl-2 text-primary">PPIT</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {weeklyTrends.map((w) => (
                      <tr key={w.weekNumber} className="text-primary">
                        <td className="py-2 pr-3 font-semibold whitespace-nowrap">{w.weekDateLabel}</td>
                        <td className="py-2 px-2 font-bold tabular-nums text-brand">{w.sunday}</td>
                        <td className="py-2 px-2 font-bold tabular-nums text-brand">{w.midweek}</td>
                        <td className="py-2 px-2 font-bold tabular-nums text-primary">{w.vigil}</td>
                        <td className="py-2 px-2 font-bold tabular-nums text-brand">
                          {w.cellsAttendance}
                          {w.cellsCount > 0 && <span className="text-[10px] text-muted font-normal ml-1">({w.cellsCount}m)</span>}
                        </td>
                        <td className="py-2 pl-2 font-bold tabular-nums text-primary">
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
                <span className="font-bold text-primary">Weekly Collection Trend</span>
                <span className={`font-extrabold tabular-nums ${offerGrowth >= 0 ? 'text-success' : 'text-danger'}`}>
                  {offerGrowth >= 0 ? '+' : ''}{formatCurrency(offerGrowth)} vs last week
                </span>
              </div>

              {/* Offering Bar Chart */}
              <div className="bg-surface px-4 pt-5 pb-3 rounded-lg">
                <div className="flex items-end gap-2 sm:gap-4 h-32 justify-between">
                  {weeklyTrends.map((w, idx) => {
                    const h = Math.round((w.offerings / maxOffering) * 112);
                    const isLatest = idx === weeklyTrends.length - 1;
                    return (
                      <div key={idx} className="flex-1 flex flex-col items-center gap-1 group">
                        <div className="flex items-end h-28 w-full justify-center">
                          <div
                            style={{ height: `${h}px` }}
                            className={`w-full max-w-[36px] relative transition-opacity rounded-t-lg ${isLatest ? 'bg-brand' : 'bg-brand/40 group-hover:bg-brand/70'}`}
                          >
                            <div className="absolute -top-7 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity bg-primary text-surface text-[9px] px-1.5 py-0.5 whitespace-nowrap z-20 font-bold tabular-nums rounded">
                              GH₵{w.offerings.toLocaleString()}
                            </div>
                          </div>
                        </div>
                        <span className={`text-[9px] tabular-nums text-center ${isLatest ? 'text-primary font-bold' : 'text-secondary'}`}>
                          {w.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Category Breakdown */}
              <div>
                <p className="text-[11px] font-bold text-brand uppercase tracking-wider mb-3">
                  Category Breakdown — {formatCurrency(totalOffering)} MTD
                </p>
                <div className="space-y-2.5">
                  {offeringCategories.map(cat => (
                    <div key={cat.label}>
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-semibold text-primary">{cat.label}</span>
                        <span className="font-bold tabular-nums text-primary">
                          {formatCurrency(cat.amount)} <span className="text-secondary">({cat.pct}%)</span>
                        </span>
                      </div>
                      <div className="h-3 bg-surface-raised w-full rounded-full">
                        <div style={{ width: `${cat.pct}%`, backgroundColor: 'rgb(var(--color-brand))' }} className="h-full bg-brand rounded-full" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Year-to-Date Card */}
              <div className="p-4 bg-surface rounded-lg border border-border space-y-2">
                <span className="text-[11px] font-semibold text-primary uppercase tracking-wider">Year to Date</span>
                <p className={`text-xl font-bold tabular-nums text-primary`}>
                  GH₵ {financeRecords
                    .filter((r) => r.date.startsWith(new Date().getFullYear().toString()))
                    .reduce((sum, r) => sum + r.amount, 0)
                    .toLocaleString()}
                </p>
                <p className="text-[11px] text-secondary">Total giving recorded in {new Date().getFullYear()}</p>
              </div>
            </div>
          )}

          {/* ── TAB 3: DEMOGRAPHICS ── */}
          {activeTab === 'demographics' && (
            <div className="p-5 space-y-6">
              {/* Member status */}
              <div>
                <p className="text-[11px] font-bold text-brand uppercase tracking-wider mb-3">Membership Status</p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {['Pending Verification', 'New Member', 'Active', 'Inactive', 'Transferred', 'Deceased'].map((status) => {
                    const count = members.filter((member) => member.status === status).length;
                    return (
                      <div key={status} className="p-3 bg-surface-raised rounded-lg">
                        <p className="text-[9px] text-secondary truncate">{status}</p>
                        <p className={`text-lg font-bold tabular-nums text-primary mt-1`}>{count}</p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Age Ranges */}
              <div>
                <p className="text-[11px] font-bold text-brand uppercase tracking-wider mb-3">Age Distribution</p>
                <div className="space-y-2">
                  {ageCounts.map(a => {
                    const widthPct = Math.round((a.count / maxAge) * 100);
                    return (
                      <div key={a.label} className="flex items-center gap-3">
                        <span className="text-[10px] text-secondary w-16 shrink-0">{a.label}</span>
                        <div className="flex-1 h-5 bg-surface-raised rounded-full relative">
                          <div
                            style={{ width: `${widthPct}%`, backgroundColor: 'rgb(var(--color-brand))' }}
                            className="h-full bg-brand rounded-full transition-all"
                          />
                          {a.count === 0 && (
                            <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[9px] text-secondary">0</span>
                          )}
                        </div>
                        <span className={`text-[10px] font-bold tabular-nums text-right shrink-0 text-primary`}>
                          {a.count}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Spiritual Stage */}
              <div>
                <p className="text-[11px] font-bold text-brand uppercase tracking-wider mb-3">Spiritual Growth Stage</p>
                <div className="grid grid-cols-2 gap-2">
                  {stageCounts.map(s => (
                    <div key={s.label} className="p-2.5 bg-surface-raised rounded-lg flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-2 h-2 rounded-full bg-brand" />
                        <span className="text-[10px] text-secondary truncate">{s.label}</span>
                      </div>
                      <span className={`text-xs font-bold tabular-nums shrink-0 text-primary`}>{s.count}</span>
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
                <span className="font-bold text-primary">Shepherd Group Performance — {periodLabel}</span>
                <span className="text-brand font-bold tabular-nums">{shepherds.length} Active Groups</span>
              </div>

              <div className="space-y-3">
                {cellStats.map((c, i) => (
                  <div key={i} className="p-3.5 bg-surface rounded-lg border border-border space-y-2.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div>
                        <p className="font-bold text-primary text-xs">{c.name}</p>
                        <p className="text-[10px] text-secondary">Shepherd: {c.shepherd}</p>
                      </div>
                      <div className="flex items-center gap-4 text-right">
                        {[
                          { label: 'Flock',    val: `${c.flock}/${c.max}`, colorClass: 'text-primary' },
                          { label: 'Meetings', val: String(c.meetings),    colorClass: 'text-brand' },
                          { label: 'Avg Att',  val: String(c.avgAtt),      colorClass: 'text-brand' },
                          { label: 'Offering', val: formatCurrency(c.totalOff), colorClass: 'text-primary' },
                        ].map(d => (
                          <div key={d.label}>
                            <p className="text-[10px] text-secondary">{d.label}</p>
                            <p className={`text-sm font-extrabold tabular-nums ${d.colorClass}`}>{d.val}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                    {/* Capacity Bar */}
                    <div>
                      <div className="flex items-center justify-between text-[10px] mb-1">
                        <span className="text-secondary">Capacity</span>
                        <span className={`font-extrabold tabular-nums ${c.capPct >= 90 ? 'text-primary' : 'text-brand'}`}>
                          {c.capPct}%
                        </span>
                      </div>
                      <div className="h-2.5 bg-surface-raised w-full rounded-full">
                        <div
                          style={{ width: `${c.capPct}%`, backgroundColor: 'rgb(var(--color-brand))' }}
                          className="h-full bg-brand rounded-full"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Week-by-Week Cell Meetings Breakdown */}
              <div className="bg-surface p-3 rounded-lg overflow-x-auto border border-border">
                <p className="text-[11px] font-bold text-brand uppercase tracking-wider mb-2.5">
                  Weekly Cell Attendance — {periodLabel}
                </p>
                <table className="w-full min-w-[380px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-border text-[10px] uppercase text-secondary font-bold">
                      <th className="py-2 pr-3">Week / Date</th>
                      <th className="py-2 px-2">Meetings Held</th>
                      <th className="py-2 px-2 text-brand">Total Attendance</th>
                      <th className="py-2 pl-2 text-primary">Cell Offering</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {weeklyTrends.map((w) => (
                      <tr key={w.weekNumber} className="text-primary">
                        <td className="py-2 pr-3 font-semibold whitespace-nowrap">{w.weekDateLabel}</td>
                        <td className="py-2 px-2 tabular-nums">{w.cellsCount}</td>
                        <td className="py-2 px-2 font-bold tabular-nums text-brand">{w.cellsAttendance}</td>
                        <td className="py-2 pl-2 font-bold tabular-nums text-primary">GH₵ {w.cellsOffering.toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Totals */}
              <div className="grid grid-cols-3 gap-3">
                <div className="p-3 bg-surface-raised rounded-lg text-center">
                  <div className={`text-xl font-extrabold tabular-nums text-brand`}>{members.length}</div>
                  <div className="text-[10px] text-secondary">Total Flock</div>
                </div>
                <div className="p-3 bg-surface-raised rounded-lg text-center">
                  <div className={`text-xl font-extrabold tabular-nums text-brand`}>{periodCellMeetings.length}</div>
                  <div className="text-[10px] text-secondary">Meetings ({periodLabel})</div>
                </div>
                <div className="p-3 bg-surface-raised rounded-lg text-center">
                  <div className={`text-xl font-extrabold tabular-nums text-primary`}>
                    GH₵{cellStats.reduce((s, c) => s + c.totalOff, 0).toLocaleString()}
                  </div>
                  <div className="text-[10px] text-secondary">Offering ({periodLabel})</div>
                </div>
              </div>
            </div>
          )}

          {/* ── TAB 5: PPIT ── */}
          {activeTab === 'ppit' && (
            <div className="p-5 space-y-5">
              <div className="flex items-center justify-between text-xs flex-wrap gap-2">
                <span className="font-bold text-primary">PPIT Attendance Analysis — {periodLabel}</span>
                <span className="text-brand font-bold tabular-nums">{periodPpitSessions.length} Sessions</span>
              </div>

              {periodPpitSessions.length === 0 ? (
                <div className="py-12 text-center bg-surface-raised rounded-lg text-secondary text-xs border border-border">
                  No PPIT sessions recorded for {periodLabel}.
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-3 gap-3">
                    <div className="p-3 bg-surface-raised rounded-lg text-center">
                      <div className={`text-xl font-extrabold tabular-nums text-brand`}>{periodPpitSessions.length}</div>
                      <div className="text-[10px] text-secondary mt-0.5">Sessions Held</div>
                    </div>
                    <div className="p-3 bg-surface-raised rounded-lg text-center">
                      <div className={`text-xl font-extrabold tabular-nums ${ppitPeriodAvgPct !== null && ppitPeriodAvgPct >= 75 ? 'text-success' : 'text-primary'}`}>
                        {ppitPeriodAvgPct !== null ? `${ppitPeriodAvgPct}%` : '—'}
                      </div>
                      <div className="text-[10px] text-secondary mt-0.5">Avg Attendance</div>
                    </div>
                    <div className="p-3 bg-surface-raised rounded-lg text-center">
                      <div className={`text-xl font-extrabold tabular-nums text-primary`}>
                        {Math.max(...periodPpitSessions.map((p) => p.presentCount))}
                      </div>
                      <div className="text-[10px] text-secondary mt-0.5">Peak Present</div>
                    </div>
                  </div>

                  <div className="bg-surface p-3 rounded-lg overflow-x-auto border border-border">
                    <table className="w-full min-w-[400px] text-left text-xs">
                      <thead>
                        <tr className="border-b border-border text-[10px] uppercase text-secondary font-bold">
                          <th className="py-2 pr-3">Week / Date</th>
                          <th className="py-2 px-2 text-brand">Present</th>
                          <th className="py-2 px-2 text-primary">Absent</th>
                          <th className="py-2 px-2">Rate</th>
                          <th className="py-2 pl-2">Change</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/60">
                        {periodPpitSessions.map((s) => (
                          <tr key={s.sessionDate} className="text-primary">
                            <td className="py-2.5 pr-3 font-semibold whitespace-nowrap">{s.displayLabel}</td>
                            <td className="py-2.5 px-2 font-bold tabular-nums text-brand">{s.presentCount}</td>
                            <td className="py-2.5 px-2 font-bold tabular-nums text-primary">{s.absentCount}</td>
                            <td className="py-2.5 px-2 font-bold tabular-nums">
                              <span className={s.pct >= 75 ? 'text-success' : s.pct >= 50 ? 'text-warning' : 'text-danger'}>
                                {s.pct}%
                              </span>
                            </td>
                            <td className="py-2.5 pl-2 tabular-nums">
                              {s.delta === null ? (
                                <span className="text-muted">Baseline</span>
                              ) : s.delta > 0 ? (
                                <span className="text-success font-bold">+{s.delta}%</span>
                              ) : s.delta < 0 ? (
                                <span className="text-danger font-bold">{s.delta}%</span>
                              ) : (
                                <span className="text-muted">0%</span>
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
