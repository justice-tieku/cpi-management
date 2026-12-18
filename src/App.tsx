import React, { useState, useEffect, useRef } from 'react';
import { CMSProvider, useCMS } from './context/CMSContext';
import { MinisterialTerminal } from './components/MinisterialTerminal';
import { PasswordRecovery } from './components/PasswordRecovery';
import { Sidebar, ActiveScreen } from './components/layout/Sidebar';
import { Navbar } from './components/layout/Navbar';
import { ExecutiveDashboard } from './components/dashboard/ExecutiveDashboard';
import { ShepherdDashboard } from './components/dashboard/ShepherdDashboard';
import { MemberDirectory } from './components/members/MemberDirectory';
import { ShepherdWorkspace } from './components/shepherds/ShepherdWorkspace';
import { ShepherdAssignmentManagement } from './components/assignments/ShepherdAssignmentManagement';
import { FirstTimersTracking } from './components/visitors/FirstTimersTracking';
import { ShepherdReports } from './components/reports/ShepherdReports';
import { AddPersonModal } from './components/common/AddPersonModal';
import { CellMeetingsView } from './components/cell/CellMeetingsView';
import { MessagingCenter } from './components/communications/MessagingCenter';
import { AnnouncementsBoard } from './components/communications/AnnouncementsBoard';
import { ChurchEventsBoard } from './components/events/ChurchEventsBoard';
import { PPITManagement } from './components/ppit/PPITManagement';
import { ArrowRight, HelpCircle, X, ShieldCheck, UsersRound, HeartHandshake } from 'lucide-react';
import { GuidedTour, getTourSteps, getTourStorageKey } from './components/common/GuidedTour';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import {
  getStoredSession,
  saveStoredSession,
  clearStoredSession,
  touchSessionActivity
} from './utils/session';
import { supabase } from '../backend/client';
import { User } from './types/cms';
import cpiLogo from './assets/cpi-logo.png';

const CMSApp: React.FC = () => {
  const { currentUser, setCurrentUser } = useCMS();
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    const session = getStoredSession();
    return !!session;
  });
  const [showLogin, setShowLogin] = useState(false);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(() =>
    typeof window !== 'undefined' && (window.location.hash.includes('type=recovery') || new URLSearchParams(window.location.search).get('type') === 'recovery')
  );
  const [activeScreen, setActiveScreen] = useState<ActiveScreen>('dashboard');
  const [isAddPersonOpen, setIsAddPersonOpen] = useState(false);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const [showTourPrompt, setShowTourPrompt] = useState(false);
  const [tourStepIndex, setTourStepIndex] = useState<number | null>(null);
  const lastTouchRef = useRef<number>(Date.now());

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true);
        setIsAuthenticated(false);
        window.history.replaceState(null, document.title, window.location.pathname);
      }
    });
    return () => subscription.unsubscribe();
  }, []);

  // Restore session on initial load if present and valid
  useEffect(() => {
    const session = getStoredSession();
    if (session) {
      let hydratedUser = session.user;
      try {
        const saved = localStorage.getItem(`cpi_user_profile_${session.user.id || session.user.role}`);
        if (saved) {
          const parsed = JSON.parse(saved);
          hydratedUser = {
            ...hydratedUser,
            name: parsed.name || hydratedUser.name,
            avatar: parsed.avatar || undefined
          };
        }
      } catch {
        // Ignore storage errors
      }
      setCurrentUser(hydratedUser);
      setIsAuthenticated(true);
      try {
        const key = getTourStorageKey(session.user.id, session.user.role);
        setShowTourPrompt(!localStorage.getItem(key));
      } catch {
        setShowTourPrompt(false);
      }
    } else {
      setIsAuthenticated(false);
    }
  }, [setCurrentUser]);

  // Handle explicit logout
  const handleLogout = () => {
    clearStoredSession();
    supabase.auth.signOut().catch(() => {});
    setIsAuthenticated(false);
    setShowTourPrompt(false);
    setTourStepIndex(null);
  };

  // 15-Minute Inactivity Tracker:
  // Listens to user interactions and logs out automatically if inactive for 15+ minutes
  useEffect(() => {
    if (!isAuthenticated) return;

    const handleUserActivity = () => {
      const now = Date.now();
      // Throttle localStorage updates to at most once every 10 seconds
      if (now - lastTouchRef.current > 10000) {
        lastTouchRef.current = now;
        touchSessionActivity();
      }
    };

    const events: Array<keyof WindowEventMap> = [
      'mousedown',
      'mousemove',
      'keydown',
      'scroll',
      'touchstart',
      'click'
    ];

    events.forEach((evt) => {
      window.addEventListener(evt, handleUserActivity, { passive: true });
    });

    // Check inactivity every 10 seconds
    const interval = setInterval(() => {
      const session = getStoredSession();
      if (!session) {
        // Session expired after 15 minutes of inactivity
        console.warn('Session expired due to 15 minutes of inactivity.');
        handleLogout();
      }
    }, 10000);

    return () => {
      events.forEach((evt) => {
        window.removeEventListener(evt, handleUserActivity);
      });
      clearInterval(interval);
    };
  }, [isAuthenticated]);

  if (isPasswordRecovery) {
    return (
      <PasswordRecovery
        onComplete={() => {
          clearStoredSession();
          setIsPasswordRecovery(false);
          setIsAuthenticated(false);
        }}
      />
    );
  }

  if (!isAuthenticated) {
    if (!showLogin) return <WelcomeScreen onSignIn={() => setShowLogin(true)} />;

    return (
      <div className="w-full min-h-screen bg-[#0F172A]">
        <MinisterialTerminal
          onBack={() => setShowLogin(false)}
          onSuccess={(role, profile) => {
            let newUser: User;
            if (role === 'pastor') {
              newUser = {
              id: profile.id || '',
                name: profile.name,
                email: profile.email,
                role: 'pastor',
                branch: 'Main Sanctuary — Central Cathedral'
              };
            } else {
              newUser = {
                id: profile.id || '',
                name: profile.name,
                email: profile.email,
                role: 'shepherd',
                assignedCell: profile.assignedCell,
                isPpitShepherd: profile.isPpitShepherd === true,
                branch: 'Main Sanctuary — Central Cathedral'
              };
            }

            let hydratedUser = newUser;
            try {
              const saved = localStorage.getItem(`cpi_user_profile_${newUser.id || newUser.role}`);
              if (saved) {
                const parsed = JSON.parse(saved);
                hydratedUser = {
                  ...hydratedUser,
                  name: parsed.name || hydratedUser.name,
                  avatar: parsed.avatar || undefined
                };
              }
            } catch {
              // Ignore storage errors
            }
            setCurrentUser(hydratedUser);
            saveStoredSession(hydratedUser, role);
            setIsAuthenticated(true);
            setActiveScreen('dashboard');
            try {
              const key = getTourStorageKey(newUser.id, newUser.role);
              setShowTourPrompt(!localStorage.getItem(key));
            } catch {
              setShowTourPrompt(true);
            }
          }}
        />
      </div>
    );
  }

  const isPastor = currentUser.role === 'pastor';
  const tourSteps = getTourSteps(isPastor);
  const activeTourStep = tourStepIndex === null ? null : tourSteps[tourStepIndex];
  const markTourCompleted = () => {
    try {
      localStorage.setItem(getTourStorageKey(currentUser.id, currentUser.role), 'done');
    } catch {
      // Ignore storage errors
    }
  };
  const goToTourStep = (index: number) => {
    const step = tourSteps[index];
    if (!step) return;
    setTourStepIndex(index);
    setActiveScreen(step.screen);
    setIsMobileNavOpen(false);
  };
  const handleStartTour = () => {
    setShowTourPrompt(false);
    goToTourStep(0);
  };
  const handleEndTour = () => {
    markTourCompleted();
    setTourStepIndex(null);
  };
  const handleDismissPrompt = () => {
    markTourCompleted();
    setShowTourPrompt(false);
  };

  // Simple, clean, short titles & descriptions with "Shepherd" terminology
  const screenTitles: Record<ActiveScreen, { title: string; subtitle: string }> = {
    dashboard: {
      title: isPastor ? 'Dashboard' : 'Shepherd Dashboard',
      subtitle: isPastor ? 'Overview & key metrics' : 'Flock overview & status'
    },
    members: {
      title: isPastor ? 'Members' : 'My Flock Members',
      subtitle: isPastor ? 'Church directory' : 'Flock member roster'
    },
    shepherds: {
      title: 'Shepherds',
      subtitle: 'Shepherd assignments & flocks'
    },
    attendance: {
      title: isPastor ? 'Members' : 'My Flock Members',
      subtitle: 'Attendance & Red List'
    },
    'first-timers': {
      title: 'First Timers & Visitors',
      subtitle: 'Guest registry & follow-up'
    },
    care: {
      title: 'Care & Follow-Ups',
      subtitle: isPastor ? 'Member care tasks & visits' : 'Care tasks & follow-up calls'
    },
    'cell-meetings': {
      title: isPastor ? 'Shepherd Meetings' : 'My Shepherd Meetings',
      subtitle: isPastor ? 'Shepherd fellowship & offerings' : 'Weekly shepherd report & offerings'
    },
    reports: {
      title: isPastor ? 'Weekly Reports' : 'Submit Report',
      subtitle: isPastor ? 'Compiled weekly reports' : 'Weekly shepherd report'
    },
    login: {
      title: 'Sign In',
      subtitle: 'Authentication'
    },
    messages: {
      title: 'Messages',
      subtitle: 'Direct ministerial messages'
    },
    announcements: {
      title: 'Announcements',
      subtitle: 'Official church notices'
    },
    events: {
      title: 'Church Events',
      subtitle: 'Church calendar & activities'
    },
    ppit: {
      title: 'PPIT Membership',
      subtitle: 'Roster, attendance & Red List'
    }
  };

  const currentMeta = screenTitles[activeScreen] || screenTitles.dashboard;

  return (
    <div className="flex h-[100dvh] min-h-0 w-full bg-[#0F172A] text-[#FFFFFF]/78 overflow-hidden font-sans">
      <Sidebar
        activeScreen={activeScreen}
        onNavigate={setActiveScreen}
        onLogout={handleLogout}
        mobileOpen={isMobileNavOpen}
        onMobileClose={() => setIsMobileNavOpen(false)}
      />

      <div className="flex flex-col flex-1 min-w-0 h-full overflow-hidden">
        <Navbar
          title={currentMeta.title}
          subtitle={currentMeta.subtitle}
          onOpenAddPerson={() => setIsAddPersonOpen(true)}
          showAddPerson={activeScreen === 'first-timers'}
          onToggleMobileMenu={() => setIsMobileNavOpen((prev) => !prev)}
          onStartTour={handleStartTour}
        />

        <main className={`flex-1 min-h-0 min-w-0 bg-[#0F172A] ${
          activeScreen === 'messages'
            ? 'min-h-0 overflow-hidden'
            : 'overflow-y-auto pb-12'
        }`}>
          {activeScreen === 'dashboard' && (isPastor ? <ExecutiveDashboard onNavigate={setActiveScreen} /> : <ShepherdDashboard onNavigate={setActiveScreen} />)}
          {activeScreen === 'members' && <MemberDirectory onRegistered={() => setActiveScreen('first-timers')} />}
          {activeScreen === 'shepherds' && <ShepherdAssignmentManagement />}
          {activeScreen === 'attendance' && <MemberDirectory initialTab="attendance" onRegistered={() => setActiveScreen('first-timers')} />}
          {activeScreen === 'first-timers' && <FirstTimersTracking />}
          {activeScreen === 'care' && <ShepherdWorkspace />}
          {activeScreen === 'cell-meetings' && <CellMeetingsView />}
          {activeScreen === 'reports' && <ShepherdReports />}
          {activeScreen === 'messages' && <MessagingCenter />}
          {activeScreen === 'announcements' && <AnnouncementsBoard />}
          {activeScreen === 'events' && <ChurchEventsBoard />}
          {activeScreen === 'ppit' && (isPastor || currentUser.role === 'shepherd') && <PPITManagement />}
        </main>
      </div>

      {/* Global Add Person Modal */}
      <AddPersonModal
        isOpen={isAddPersonOpen}
        onClose={() => setIsAddPersonOpen(false)}
        onRegistered={() => {
          if (activeScreen === 'members') setActiveScreen('first-timers');
        }}
        defaultMode={activeScreen === 'first-timers' ? 'guest' : 'member'}
      />

      {showTourPrompt && !activeTourStep && (
        <aside className="fixed bottom-4 right-4 z-40 w-[calc(100vw-2rem)] max-w-sm rounded-2xl border border-white/25 bg-[#14223D] p-4 shadow-2xl" aria-live="polite">
          <button
            type="button"
            onClick={handleDismissPrompt}
            aria-label="Dismiss tour prompt"
            className="absolute right-3 top-3 rounded-md p-1 text-[#FFFFFF]/78 hover:bg-white/10 hover:text-[#FFFFFF]"
          >
            <X className="h-4 w-4" />
          </button>
          <div className="flex items-start gap-3 pr-7">
            <HelpCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#3B82F6]" />
            <div>
              <p className="text-sm font-bold text-[#FFFFFF]">Welcome! Ready for a guided tour?</p>
              <p className="mt-1 text-xs text-[#FFFFFF]/80 leading-relaxed">
                Explore key features, reports, and tools across your workspace in a quick interactive walkthrough.
              </p>
              <div className="mt-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleStartTour}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] px-3 py-2 text-xs font-bold text-[#FFFFFF] cursor-pointer"
                >
                  Start Guided Tour <ArrowRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleDismissPrompt}
                  className="rounded-lg border border-white/20 bg-[#17212D] hover:bg-white/10 px-3 py-2 text-xs font-semibold text-[#FFFFFF]/85 cursor-pointer"
                >
                  Maybe later
                </button>
              </div>
            </div>
          </div>
        </aside>
      )}

      <GuidedTour
        isOpen={tourStepIndex !== null}
        steps={tourSteps}
        stepIndex={tourStepIndex ?? 0}
        activeScreen={activeScreen}
        onNavigate={setActiveScreen}
        onStepChange={goToTourStep}
        onFinish={handleEndTour}
        onSkip={handleEndTour}
      />
    </div>
  );
};

const WelcomeScreen: React.FC<{ onSignIn: () => void }> = ({ onSignIn }) => (
  <div className="relative flex min-h-screen min-h-[100svh] flex-col overflow-x-hidden bg-[#0F172A] px-3 pt-[calc(env(safe-area-inset-top)+0.75rem)] pb-[calc(env(safe-area-inset-bottom)+0.75rem)] text-[#FFFFFF] sm:px-8 sm:py-7 lg:px-12">
    <div aria-hidden="true" className="welcome-glow welcome-glow-top pointer-events-none absolute -right-32 -top-40 h-[28rem] w-[28rem] rounded-full bg-[#2563EB]/10 blur-3xl" />
    <div aria-hidden="true" className="welcome-glow welcome-glow-bottom pointer-events-none absolute -bottom-48 -left-32 h-[28rem] w-[28rem] rounded-full bg-[#2563EB]/10 blur-3xl" />
    <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center gap-2 sm:gap-4">
      <img src={cpiLogo} alt="Cross Passion International logo" className="welcome-logo h-9 w-9 shrink-0 object-contain sm:h-12 sm:w-12" />
      <div className="welcome-brand mr-auto min-w-0">
        <p className="text-sm font-bold leading-5 tracking-wide sm:text-lg">CPI</p>
        <p className="whitespace-nowrap text-[9px] font-medium uppercase leading-4 tracking-[0.1em] text-white sm:text-xs sm:tracking-[0.14em]">Church Management Portal</p>
      </div>
      <button type="button" onClick={onSignIn} className="welcome-button inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#2563EB] px-3 py-2 text-xs font-semibold text-white shadow-lg shadow-[#2563EB]/20 transition-colors hover:bg-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#60A5FA] focus:ring-offset-2 focus:ring-offset-[#0F172A] sm:gap-2 sm:px-4 sm:text-sm">Sign In <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" /></button>
    </header>
    <main className="relative z-10 mx-auto flex w-full min-w-0 max-w-6xl flex-1 items-center py-7 sm:py-12 lg:py-16">
      <div className="grid w-full min-w-0 grid-cols-1 items-center gap-7 sm:gap-12 lg:grid-cols-[1.1fr_0.9fr] lg:gap-20">
        <section className="welcome-hero mx-auto w-full min-w-0 max-w-2xl text-center lg:mx-0 lg:text-left">
          <h1 className="mx-auto w-full min-w-0 max-w-[16ch] text-[clamp(2rem,8vw,2.75rem)] font-bold leading-[1.08] tracking-[-0.035em] text-white sm:mx-0 sm:max-w-none sm:text-5xl sm:leading-tight sm:tracking-tight lg:text-6xl">Welcome to Cross Passion International</h1>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-6 text-white/80 sm:mt-5 sm:text-lg sm:leading-8 lg:mx-0">A dedicated space for pastors and shepherds to care for members, coordinate ministry, and keep church records in one place.</p>
          <div className="mt-5 flex flex-col items-center gap-3 sm:mt-8 sm:flex-row sm:justify-center sm:gap-4 lg:justify-start">
            <button type="button" onClick={onSignIn} className="welcome-button inline-flex min-h-12 w-full max-w-sm items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-6 py-3 text-sm font-bold text-white shadow-lg shadow-[#2563EB]/25 transition-colors hover:bg-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#60A5FA] focus:ring-offset-2 focus:ring-offset-[#0F172A] sm:w-auto">Sign in to your account <ArrowRight className="h-4 w-4 shrink-0" /></button>
            <span className="text-xs text-white/60">For authorized pastors and shepherds</span>
          </div>
        </section>
        <section aria-label="Portal features" className="welcome-features mx-auto grid w-full min-w-0 max-w-md gap-2.5 sm:gap-3">
          <FeatureCard icon={<HeartHandshake className="h-4 w-4 sm:h-5 sm:w-5" />} title="Member care" description="Keep pastoral follow-up and member care organized." />
          <FeatureCard icon={<UsersRound className="h-4 w-4 sm:h-5 sm:w-5" />} title="Ministry coordination" description="Keep shepherds and ministry activity connected." />
          <FeatureCard icon={<ShieldCheck className="h-4 w-4 sm:h-5 sm:w-5" />} title="Secure team workspace" description="Access church records through your authorized account." />
        </section>
      </div>
    </main>
    <footer className="relative z-10 mx-auto w-full max-w-6xl border-t border-white/10 pt-3 text-center text-[11px] leading-5 text-white/65 sm:flex sm:items-center sm:justify-between sm:pt-4 sm:text-left sm:text-xs"><span>{'©'} 2026 Cross Passion International</span><span className="block">Extending God&apos;s Kingdom to the ends of the earth.</span></footer>
  </div>
);

const FeatureCard: React.FC<{ icon: React.ReactNode; title: string; description: string }> = ({ icon, title, description }) => (
  <div className="welcome-feature-card flex min-h-[4.5rem] items-center gap-3 rounded-xl border border-white/10 bg-[#111D35]/85 p-3.5 shadow-lg shadow-black/10 sm:min-h-[5.25rem] sm:gap-4 sm:rounded-2xl sm:p-5">
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#2563EB]/15 text-[#60A5FA] sm:h-10 sm:w-10 sm:rounded-xl">{icon}</div>
    <div className="min-w-0"><h2 className="text-[13px] font-semibold leading-5 text-white sm:text-sm">{title}</h2><p className="mt-0.5 text-xs leading-[1.35rem] text-white/65 sm:mt-1 sm:text-sm sm:leading-6">{description}</p></div>
  </div>
);

const welcomeMotionStyles = `
  @keyframes welcome-rise-in {
    from { opacity: 0; transform: translateY(18px); }
    to { opacity: 1; transform: translateY(0); }
  }
  @keyframes welcome-drift {
    0%, 100% { transform: translate3d(0, 0, 0) scale(1); }
    50% { transform: translate3d(12px, 10px, 0) scale(1.05); }
  }
  @keyframes install-notice-in {
    from { opacity: 0; transform: translateY(-10px) scale(.98); }
    to { opacity: 1; transform: translateY(0) scale(1); }
  }
  .install-notice { animation: install-notice-in 240ms ease-out both; }
  .welcome-brand, .welcome-hero, .welcome-features { animation: welcome-rise-in 650ms cubic-bezier(.2,.75,.25,1) both; }
  .welcome-brand { animation-delay: 80ms; }
  .welcome-hero { animation-delay: 140ms; }
  .welcome-features { animation-delay: 260ms; }
  .welcome-glow { animation: welcome-drift 9s ease-in-out infinite; }
  .welcome-glow-bottom { animation-delay: -4s; }
  .welcome-feature-card { transition: transform 220ms ease, border-color 220ms ease, background-color 220ms ease; }
  .welcome-feature-card:hover { transform: translateY(-4px); border-color: rgb(59 130 246 / .38); background-color: rgb(17 29 53 / .98); }
  .welcome-button { transition: transform 180ms ease, background-color 180ms ease, box-shadow 180ms ease; }
  .welcome-button:hover { transform: translateY(-2px); box-shadow: 0 14px 30px rgb(37 99 235 / .28); }
  @media (prefers-reduced-motion: reduce) {
    .welcome-brand, .welcome-hero, .welcome-features, .welcome-glow, .install-notice { animation: none; }
    .welcome-feature-card, .welcome-button { transition: none; }
  }
`;

export const App: React.FC = () => {
  return (
    <ErrorBoundary>
      <CMSProvider>
        <style>{welcomeMotionStyles}</style>
        <CMSApp />
      </CMSProvider>
    </ErrorBoundary>
  );
};

export default App;
