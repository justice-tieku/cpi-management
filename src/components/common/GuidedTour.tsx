import React, { useEffect, useLayoutEffect, useRef, useState, useCallback } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Compass, Sparkles, X } from 'lucide-react';
import { ActiveScreen } from '../layout/Sidebar';

export interface TourStep {
  id: string;
  screen: ActiveScreen;
  pageLabel: string;
  target: string;
  title: string;
  description: string;
  preferredPlacement?: 'top' | 'bottom' | 'left' | 'right';
}

export const getTourStorageKey = (userId: string, role: string) =>
  `cpi_guided_tour_v2_${role}_${userId || 'default'}`;

export const getTourSteps = (isPastor: boolean): TourStep[] => {
  if (isPastor) {
    return [
      {
        id: 'dashboard-kpis',
        screen: 'dashboard',
        pageLabel: 'Dashboard',
        target: 'dashboard-kpis',
        title: 'Live Church Overview Metrics',
        description:
          'These five summary cards give you an instant pulse on total church members, latest Sunday attendance, active first-timers, cell meeting reports, and PPIT attendance. Every number updates automatically as shepherds and administrators record new activity.',
        preferredPlacement: 'bottom'
      },
      {
        id: 'dashboard-export',
        screen: 'dashboard',
        pageLabel: 'Dashboard',
        target: 'dashboard-export',
        title: 'One-Click Executive Reports',
        description:
          'Export the entire church overview, demographic breakdown, and absentee lists into formatted Excel spreadsheets or print-ready PDF reports. This makes board meetings and pastoral reviews effortless.',
        preferredPlacement: 'bottom'
      },
      {
        id: 'dashboard-analytics',
        screen: 'dashboard',
        pageLabel: 'Dashboard',
        target: 'dashboard-analytics',
        title: 'Interactive Church Analytics & Insights',
        description:
          'Switch between Attendance, Cells, PPIT, Offerings, and Demographics tabs to inspect trends over custom weeks or months. Use the period selector and month picker to compare service growth and financial stewardship.',
        preferredPlacement: 'top'
      },
      {
        id: 'birthday-roster',
        screen: 'dashboard',
        pageLabel: 'Dashboard',
        target: 'birthday-roster',
        title: 'Church Birthday Roster',
        description:
          'View upcoming member birthdays organized in a clean table with countdown badges and shepherd group details. You can call or send a birthday SMS directly from each row.',
        preferredPlacement: 'top'
      },
      {
        id: 'members-tabs',
        screen: 'members',
        pageLabel: 'Members',
        target: 'members-tabs',
        title: 'Switch Between Roster & Attendance',
        description:
          'Use this grouped bar to switch seamlessly between the full Church Membership roster and the Sunday Service Attendance roll without losing your place.',
        preferredPlacement: 'bottom'
      },
      {
        id: 'members-search',
        screen: 'members',
        pageLabel: 'Members',
        target: 'members-search',
        title: 'Search & Filter the Church Roll',
        description:
          'Quickly locate any member by name, email, or phone number, or narrow the directory to a specific shepherd group. This helps you verify contact details or check who is unassigned in seconds.',
        preferredPlacement: 'bottom'
      },
      {
        id: 'members-table',
        screen: 'members',
        pageLabel: 'Members',
        target: 'members-table',
        title: 'Member Directory & Quick Actions',
        description:
          'View each member’s contact info, location, assigned shepherd, gender, and attendance status at a glance. From each row you can call directly, send a WhatsApp outreach message, or open their full pastoral profile.',
        preferredPlacement: 'top'
      },
      {
        id: 'attendance-actions',
        screen: 'attendance',
        pageLabel: 'Attendance',
        target: 'attendance-actions',
        title: 'Export, Save & Update Past Attendance',
        description:
          'Export the roll as Excel or PDF from the Export menu, save today’s marks with Save Attendance, or open Update Attendance to load and correct any past session grouped by month and week.',
        preferredPlacement: 'bottom'
      },
      {
        id: 'attendance-tabs',
        screen: 'attendance',
        pageLabel: 'Attendance',
        target: 'attendance-tabs',
        title: 'Sunday Service, Red List & Critical Absentees',
        description:
          'Switch between the main Sunday Service roll, the Red List (1–2 missed Sundays), and Critical Absentees (3+ consecutive misses) to spot members who need immediate pastoral outreach.',
        preferredPlacement: 'bottom'
      },
      {
        id: 'attendance-service-name',
        screen: 'attendance',
        pageLabel: 'Attendance',
        target: 'attendance-service-name',
        title: 'Service Date & Customizable Session Name',
        description:
          'Choose the service date and customize the service name—such as Sunday Service or a special program—directly before marking attendance. Your custom service label is saved automatically for future sessions.',
        preferredPlacement: 'bottom'
      },
      {
        id: 'attendance-save',
        screen: 'attendance',
        pageLabel: 'Attendance',
        target: 'attendance-save',
        title: 'Fast Roll Call & Attendance Saving',
        description:
          'Mark individual members present or use Mark All Present / Mark All Absent for rapid check-ins, then save the session to the database. Shepherd marks and pastor updates sync automatically across both views.',
        preferredPlacement: 'bottom'
      },
      {
        id: 'shepherds-add',
        screen: 'shepherds',
        pageLabel: 'Shepherds',
        target: 'shepherds-add',
        title: 'Create Shepherd Accounts & Flocks',
        description:
          'Add new shepherds with their own private sign-in credentials and assign them to a shepherd group. Once created, you can copy their login details to share via WhatsApp or SMS.',
        preferredPlacement: 'bottom'
      },
      {
        id: 'shepherds-mode',
        screen: 'shepherds',
        pageLabel: 'Shepherds',
        target: 'shepherds-mode',
        title: 'All Cells vs. Individual Shepherd View',
        description:
          'Toggle between All Cells for a church-wide comparison or Individual Shepherd to inspect a single shepherd’s flock, attendance, cell meetings, and PPIT permissions. You can also assign, transfer, or unassign multiple members at once.',
        preferredPlacement: 'bottom'
      },
      {
        id: 'ppit-controls',
        screen: 'ppit',
        pageLabel: 'PPIT',
        target: 'ppit-controls',
        title: 'PPIT Membership & Responsibility',
        description:
          'Review the PPIT membership roster, export attendance sheets to Excel or PDF, and assign which shepherd is authorized to manage PPIT records. This keeps specialized ministry tracking organized and accountable.',
        preferredPlacement: 'bottom'
      },
      {
        id: 'visitors-add',
        screen: 'first-timers',
        pageLabel: 'First Timers',
        target: 'visitors-add',
        title: 'Register First-Time Guests',
        description:
          'Add new visitors right after service so they enter the pastoral follow-up pipeline immediately. Guests who attend three consecutive Sundays are automatically promoted toward full church membership.',
        preferredPlacement: 'bottom'
      },
      {
        id: 'visitors-table',
        screen: 'first-timers',
        pageLabel: 'First Timers',
        target: 'visitors-table',
        title: 'Organized Guest Attendance & Follow-Up',
        description:
          'Track each guest’s name, phone, email, Sunday attendance streak, and journey stage in structured columns. Send WhatsApp welcomes, log contact attempts, or advance their stage right from the table.',
        preferredPlacement: 'top'
      },
      {
        id: 'care-tabs',
        screen: 'care',
        pageLabel: 'Care & Follow-Ups',
        target: 'care-tabs',
        title: 'Follow-Up Tasks & Pastoral Care Notes',
        description:
          'Switch between pending follow-up tasks and persistent Care Notes & Touchpoints across all shepherd groups. Every phone call, home visit, and prayer point stays saved for the team.',
        preferredPlacement: 'bottom'
      },
      {
        id: 'reports-filters',
        screen: 'reports',
        pageLabel: 'Weekly Reports',
        target: 'reports-filters',
        title: 'Filter Shepherd Reports by Period & Shepherd',
        description:
          'Filter all submitted reports by month or by a specific shepherd to inspect their cell attendance, cell offerings, follow-ups, and pastoral narrative.',
        preferredPlacement: 'bottom'
      },
      {
        id: 'reports-table',
        screen: 'reports',
        pageLabel: 'Weekly Reports',
        target: 'reports-table',
        title: 'Review, Approve & Export Shepherd Reports',
        description:
          'Inspect every shepherd submission in an organized table. Click View for full details, Approve to archive a report, or delete it from your view while keeping the shepherd’s copy intact.',
        preferredPlacement: 'top'
      },
      {
        id: 'navbar-notifications',
        screen: 'dashboard',
        pageLabel: 'Header Tools',
        target: 'navbar-notifications',
        title: 'Real-Time Pastoral Notifications',
        description:
          'The notification bell alerts you in real time whenever shepherds submit monthly reports or member assignments change, keeping you informed without checking every page.',
        preferredPlacement: 'bottom'
      },
      {
        id: 'navbar-profile',
        screen: 'dashboard',
        pageLabel: 'Header Tools',
        target: 'navbar-profile',
        title: 'Profile, Photo & Tour Replay',
        description:
          'Click your profile pill anytime to update your display name, upload a profile photo, or change your password. You can also click Tour in the header whenever you want to replay this walkthrough.',
        preferredPlacement: 'bottom'
      }
    ];
  }

  return [
    {
      id: 'shepherd-banner',
      screen: 'dashboard',
      pageLabel: 'Shepherd Dashboard',
      target: 'shepherd-banner',
      title: 'Your Shepherd Command Center',
      description:
        'Welcome to your personal flock workspace. From here you can see your assigned shepherd group at a glance and export your cell’s attendance and care summaries to Excel or PDF.',
      preferredPlacement: 'bottom'
    },
    {
      id: 'shepherd-kpis',
      screen: 'dashboard',
      pageLabel: 'Shepherd Dashboard',
      target: 'shepherd-kpis',
      title: 'Flock Health & Weekly Metrics',
      description:
        'Track your assigned members, latest Sunday attendance rate, cell meeting attendees, cell offerings, and pending follow-up tasks in one place. These cards update automatically as you care for your flock.',
      preferredPlacement: 'bottom'
    },
    {
      id: 'shepherd-trends',
      screen: 'dashboard',
      pageLabel: 'Shepherd Dashboard',
      target: 'shepherd-trends',
      title: 'Cell & Church Trend Analysis',
      description:
        'Switch between Cell Attendance, Church Attendance, and Cell Offerings to monitor your flock’s 6-week momentum at a glance and spot weeks that need extra care.',
      preferredPlacement: 'top'
    },
    {
      id: 'birthday-roster',
      screen: 'dashboard',
      pageLabel: 'Shepherd Dashboard',
      target: 'birthday-roster',
      title: 'Flock Birthday Table',
      description:
        'See upcoming birthdays for your assigned members in an organized table and reach out with a quick birthday call or SMS in one tap.',
      preferredPlacement: 'top'
    },
    {
      id: 'members-tabs',
      screen: 'members',
      pageLabel: 'My Flock Members',
      target: 'members-tabs',
      title: 'Switch Between Roster & Attendance',
      description:
        'Toggle between your assigned flock Roster and the Sunday Attendance roll anytime from this grouped bar.',
      preferredPlacement: 'bottom'
    },
    {
      id: 'members-search',
      screen: 'members',
      pageLabel: 'My Flock Members',
      target: 'members-search',
      title: 'Find Members in Your Flock',
      description:
        'Search your assigned flock by name, email, or phone number to quickly pull up a member’s contact details or check their status before making a pastoral call.',
      preferredPlacement: 'bottom'
    },
    {
      id: 'attendance-actions',
      screen: 'attendance',
      pageLabel: 'Attendance',
      target: 'attendance-actions',
      title: 'Export, Save & Update Past Attendance',
      description:
        'Save today’s attendance, export your flock’s sheet as Excel or PDF, or click Update Attendance to load any past session by month and week and make corrections.',
      preferredPlacement: 'bottom'
    },
    {
      id: 'attendance-tabs',
      screen: 'attendance',
      pageLabel: 'Attendance',
      target: 'attendance-tabs',
      title: 'Sunday Service, Red List & Critical Absentees',
      description:
        'Switch between your Sunday Service roll, Red List (1–2 missed Sundays), and Critical Absentees (3+ consecutive misses) so no sheep slips through the cracks.',
      preferredPlacement: 'bottom'
    },
    {
      id: 'attendance-save',
      screen: 'attendance',
      pageLabel: 'Attendance',
      target: 'attendance-save',
      title: 'Mark & Save Flock Attendance',
      description:
        'Tick Present or Absent for each member, or use Mark All Present / Mark All Absent, then click Save Attendance. Your marks sync automatically to the Pastor’s dashboard.',
      preferredPlacement: 'bottom'
    },
    {
      id: 'visitors-table',
      screen: 'first-timers',
      pageLabel: 'First Timers',
      target: 'visitors-table',
      title: 'Welcome & Track Guest Attendance',
      description:
        'View first-time visitors assigned to you in columns for Names, Contact, and Attendance. Mark Sunday attendance, log contact attempts, and send WhatsApp welcomes right from the table.',
      preferredPlacement: 'top'
    },
    {
      id: 'care-tabs',
      screen: 'care',
      pageLabel: 'Care & Follow-Ups',
      target: 'care-tabs',
      title: 'Manage Tasks & Care Touchpoints',
      description:
        'Switch between Follow-Up Tasks and Care Notes & Touchpoints to log phone calls, home visits, prayer points, and welfare checks—saved permanently across sessions.',
      preferredPlacement: 'bottom'
    },
    {
      id: 'cell-meetings-main',
      screen: 'cell-meetings',
      pageLabel: 'Shepherd Meetings',
      target: 'cell-meetings-main',
      title: 'Record Cell Meetings, Attendance & Offerings',
      description:
        'Click Record Meeting to log your weekly fellowship topic, tick which assigned members attended, and record the cell offering. Offerings sync automatically to the church finance ledger.',
      preferredPlacement: 'bottom'
    },
    {
      id: 'reports-header',
      screen: 'reports',
      pageLabel: 'Submit Report',
      target: 'reports-header',
      title: 'Submit & Export Monthly Reports',
      description:
        'Click Submit Report to send your monthly summary—including flock attendance, cell attendance, cell offerings, and follow-ups—to the Senior Pastor, or export your history to Excel or PDF.',
      preferredPlacement: 'bottom'
    },
    {
      id: 'reports-table',
      screen: 'reports',
      pageLabel: 'Submit Report',
      target: 'reports-table',
      title: 'Edit, View & Manage Submitted Reports',
      description:
        'Track approval status in your reports table. You can view full details, edit or delete unapproved reports, or clear approved reports from your personal list.',
      preferredPlacement: 'top'
    },
    {
      id: 'navbar-profile',
      screen: 'dashboard',
      pageLabel: 'Header Tools',
      target: 'navbar-profile',
      title: 'Profile Settings & Tour Replay',
      description:
        'Click your profile pill to update your name, upload a photo, or change your password. Click Tour in the header anytime you want to revisit this walkthrough. God bless your ministry!',
      preferredPlacement: 'bottom'
    }
  ];
};

interface GuidedTourProps {
  isOpen: boolean;
  steps: TourStep[];
  stepIndex: number;
  activeScreen: ActiveScreen;
  onNavigate: (screen: ActiveScreen) => void;
  onStepChange: (index: number) => void;
  onFinish: () => void;
  onSkip: () => void;
}

interface RectBox {
  top: number;
  left: number;
  width: number;
  height: number;
}

export const GuidedTour: React.FC<GuidedTourProps> = ({
  isOpen,
  steps,
  stepIndex,
  activeScreen,
  onNavigate,
  onStepChange,
  onFinish,
  onSkip
}) => {
  const step = steps[stepIndex];
  const [targetRect, setTargetRect] = useState<RectBox | null>(null);
  const [tooltipSize, setTooltipSize] = useState<{ width: number; height: number }>({ width: 380, height: 240 });
  const tooltipRef = useRef<HTMLDivElement | null>(null);
  const scrolledStepIdRef = useRef<string | null>(null);

  const measureTarget = useCallback(() => {
    if (!isOpen || !step) return false;
    const el = document.querySelector(`[data-tour="${step.target}"]`) as HTMLElement | null;
    if (!el) return false;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return false;

    const pad = 8;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const top = Math.max(4, rect.top - pad);
    const left = Math.max(4, rect.left - pad);
    const right = Math.min(vw - 4, rect.right + pad);
    const bottom = Math.min(vh - 4, rect.bottom + pad);

    setTargetRect({
      top,
      left,
      width: Math.max(24, right - left),
      height: Math.max(24, bottom - top)
    });
    return true;
  }, [isOpen, step]);

  // Navigate to the step's screen and scroll target into view smoothly
  useEffect(() => {
    if (!isOpen || !step) return;

    if (activeScreen !== step.screen) {
      setTargetRect(null);
      onNavigate(step.screen);
      return;
    }

    let cancelled = false;
    let attempts = 0;
    const maxAttempts = 24;

    const locateAndScroll = () => {
      if (cancelled) return;
      const el = document.querySelector(`[data-tour="${step.target}"]`) as HTMLElement | null;
      if (el) {
        if (scrolledStepIdRef.current !== step.id) {
          scrolledStepIdRef.current = step.id;
          el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
        }
        measureTarget();
        window.setTimeout(() => {
          if (!cancelled) measureTarget();
        }, 320);
        return;
      }

      attempts += 1;
      if (attempts < maxAttempts) {
        window.setTimeout(locateAndScroll, 45);
      } else {
        setTargetRect(null);
      }
    };

    locateAndScroll();

    return () => {
      cancelled = true;
    };
  }, [isOpen, step, activeScreen, onNavigate, measureTarget]);

  // Re-measure on resize or scroll inside any container
  useEffect(() => {
    if (!isOpen) return;
    const handleUpdate = () => {
      measureTarget();
    };
    window.addEventListener('resize', handleUpdate);
    window.addEventListener('scroll', handleUpdate, true);
    return () => {
      window.removeEventListener('resize', handleUpdate);
      window.removeEventListener('scroll', handleUpdate, true);
    };
  }, [isOpen, measureTarget]);

  // Measure rendered tooltip size for accurate non-overlapping placement
  useLayoutEffect(() => {
    if (!isOpen || !tooltipRef.current) return;
    const rect = tooltipRef.current.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      setTooltipSize({ width: rect.width, height: rect.height });
    }
  }, [isOpen, stepIndex, targetRect]);

  // Keyboard navigation
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onSkip();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (stepIndex >= steps.length - 1) onFinish();
        else onStepChange(stepIndex + 1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (stepIndex > 0) onStepChange(stepIndex - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, stepIndex, steps.length, onFinish, onSkip, onStepChange]);

  if (!isOpen || !step) return null;

  const isLast = stepIndex === steps.length - 1;
  const progressPct = ((stepIndex + 1) / steps.length) * 100;

  // Compute smart non-overlapping tooltip coordinates
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 720;
  const margin = 12;
  const gap = 14;
  const maxTooltipW = Math.min(390, vw - margin * 2);
  const estH = tooltipSize.height || 240;
  const estW = Math.min(tooltipSize.width || maxTooltipW, maxTooltipW);

  let tooltipTop = Math.max(margin, (vh - estH) / 2);
  let tooltipLeft = Math.max(margin, (vw - estW) / 2);

  if (targetRect) {
    const spaceBelow = vh - (targetRect.top + targetRect.height) - margin;
    const spaceAbove = targetRect.top - margin;
    const spaceRight = vw - (targetRect.left + targetRect.width) - margin;
    const spaceLeft = targetRect.left - margin;

    const pref = step.preferredPlacement || 'bottom';
    const fitsBottom = spaceBelow >= estH + gap;
    const fitsTop = spaceAbove >= estH + gap;
    const fitsRight = vw >= 768 && spaceRight >= estW + gap;
    const fitsLeft = vw >= 768 && spaceLeft >= estW + gap;

    let placement: 'bottom' | 'top' | 'right' | 'left' = 'bottom';
    if (pref === 'bottom' && fitsBottom) placement = 'bottom';
    else if (pref === 'top' && fitsTop) placement = 'top';
    else if (pref === 'right' && fitsRight) placement = 'right';
    else if (pref === 'left' && fitsLeft) placement = 'left';
    else if (fitsBottom) placement = 'bottom';
    else if (fitsTop) placement = 'top';
    else if (fitsRight) placement = 'right';
    else if (fitsLeft) placement = 'left';
    else placement = spaceBelow >= spaceAbove ? 'bottom' : 'top';

    if (placement === 'bottom') {
      tooltipTop = Math.min(vh - estH - margin, targetRect.top + targetRect.height + gap);
      tooltipLeft = Math.min(
        vw - estW - margin,
        Math.max(margin, targetRect.left + targetRect.width / 2 - estW / 2)
      );
    } else if (placement === 'top') {
      tooltipTop = Math.max(margin, targetRect.top - estH - gap);
      tooltipLeft = Math.min(
        vw - estW - margin,
        Math.max(margin, targetRect.left + targetRect.width / 2 - estW / 2)
      );
    } else if (placement === 'right') {
      tooltipLeft = Math.min(vw - estW - margin, targetRect.left + targetRect.width + gap);
      tooltipTop = Math.min(
        vh - estH - margin,
        Math.max(margin, targetRect.top + targetRect.height / 2 - estH / 2)
      );
    } else {
      tooltipLeft = Math.max(margin, targetRect.left - estW - gap);
      tooltipTop = Math.min(
        vh - estH - margin,
        Math.max(margin, targetRect.top + targetRect.height / 2 - estH / 2)
      );
    }
  }

  return (
    <div className="fixed inset-0 z-50 pointer-events-none">
      {/* Dimmed Focus Backdrop with SVG Spotlight Cutout */}
      <svg
        className="fixed inset-0 h-full w-full pointer-events-auto"
        onClick={(e) => e.stopPropagation()}
        aria-hidden="true"
      >
        <defs>
          <mask id="cpi-tour-spotlight-mask">
            <rect x="0" y="0" width="100%" height="100%" fill="white" />
            {targetRect && (
              <rect
                x={targetRect.left}
                y={targetRect.top}
                width={targetRect.width}
                height={targetRect.height}
                rx="14"
                ry="14"
                fill="black"
                style={{ transition: 'all 260ms cubic-bezier(0.22, 1, 0.36, 1)' }}
              />
            )}
          </mask>
        </defs>
        <rect
          x="0"
          y="0"
          width="100%"
          height="100%"
          fill="rgba(6, 11, 22, 0.78)"
          mask="url(#cpi-tour-spotlight-mask)"
        />
      </svg>

      {/* Glowing Spotlight Ring around Target Element */}
      {targetRect && (
        <div
          className="fixed pointer-events-none rounded-[14px] border-2 border-[#3B82F6]"
          style={{
            top: targetRect.top,
            left: targetRect.left,
            width: targetRect.width,
            height: targetRect.height,
            boxShadow: '0 0 0 4px rgba(37, 99, 235, 0.25), 0 0 32px rgba(37, 99, 235, 0.45)',
            transition: 'all 260ms cubic-bezier(0.22, 1, 0.36, 1)'
          }}
        />
      )}

      {/* Floating Tour Tooltip Card */}
      <div
        ref={tooltipRef}
        role="dialog"
        aria-modal="true"
        aria-label={`Guided tour: ${step.title}`}
        className="fixed z-50 pointer-events-auto rounded-2xl border border-white/25 bg-[#14223D] shadow-2xl overflow-hidden"
        style={{
          top: tooltipTop,
          left: tooltipLeft,
          width: maxTooltipW,
          transition: 'top 260ms cubic-bezier(0.22, 1, 0.36, 1), left 260ms cubic-bezier(0.22, 1, 0.36, 1)'
        }}
      >
        {/* Top Progress Bar */}
        <div className="h-1.5 w-full bg-[#0F172A]">
          <div
            className="h-full bg-[#2563EB] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="p-5 space-y-4">
          {/* Header Row: Page Badge, Step Counter, Close */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#2563EB]/40 bg-[#2563EB]/15 px-2.5 py-0.5 text-[11px] font-bold text-[#60A5FA]">
                <Compass className="h-3 w-3" />
                {step.pageLabel}
              </span>
              <span className="text-xs font-semibold text-[#FFFFFF]/78 tabular-nums">
                {stepIndex + 1} of {steps.length}
              </span>
            </div>
            <button
              type="button"
              onClick={onSkip}
              aria-label="Skip guided tour"
              className="rounded-lg p-1.5 text-[#FFFFFF]/70 hover:bg-white/10 hover:text-[#FFFFFF] transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Step Title & Contextual Explanation */}
          <div className="space-y-1.5">
            <h3 className="text-base font-bold text-[#FFFFFF] leading-snug flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#3B82F6] shrink-0" />
              <span>{step.title}</span>
            </h3>
            <p className="text-xs sm:text-sm text-[#FFFFFF]/85 leading-relaxed">
              {step.description}
            </p>
          </div>

          {/* Step Dots Indicator */}
          <div className="flex items-center gap-1 pt-0.5" aria-hidden="true">
            {steps.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => onStepChange(idx)}
                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                  idx === stepIndex
                    ? 'w-5 bg-[#2563EB]'
                    : idx < stepIndex
                      ? 'w-2 bg-[#2563EB]/55'
                      : 'w-2 bg-white/20 hover:bg-white/40'
                }`}
                tabIndex={-1}
              />
            ))}
          </div>

          {/* Footer Controls */}
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/15">
            <button
              type="button"
              onClick={onSkip}
              className="rounded-lg px-2.5 py-2 text-xs font-semibold text-[#FFFFFF]/70 hover:text-[#FFFFFF] hover:bg-white/10 transition-colors cursor-pointer"
            >
              Skip tour
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onStepChange(stepIndex - 1)}
                disabled={stepIndex === 0}
                className="inline-flex items-center gap-1 rounded-lg border border-white/20 bg-[#17212D] px-3 py-2 text-xs font-semibold text-[#FFFFFF] hover:bg-white/10 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Previous</span>
              </button>
              <button
                type="button"
                onClick={isLast ? onFinish : () => onStepChange(stepIndex + 1)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#2563EB] bg-[#2563EB] hover:bg-[#1D4ED8] px-3.5 py-2 text-xs font-bold text-[#FFFFFF] shadow-md transition-colors cursor-pointer"
              >
                {isLast ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Finish tour</span>
                  </>
                ) : (
                  <>
                    <span>Next</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
