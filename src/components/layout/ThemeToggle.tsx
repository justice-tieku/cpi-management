import React, { useCallback, useEffect, useState } from 'react';
import { Moon, Sun, Monitor } from 'lucide-react';

type Theme = 'light' | 'dark' | 'system';

const STORAGE_KEY = 'cpi_theme';

const LABELS: Record<Theme, { label: string; icon: React.ElementType }> = {
  light: { label: 'Light mode', icon: Sun },
  dark: { label: 'Dark mode', icon: Moon },
  system: { label: 'System mode', icon: Monitor },
};

interface ThemeToggleProps {
  className?: string;
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({ className }) => {
  const [theme, setThemeState] = useState<Theme>('system');
  const [mounted, setMounted] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMounted(true);
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored === 'light' || stored === 'dark' || stored === 'system') {
        setThemeState(stored);
      }
    } catch {
      // localStorage blocked — keep system
    }
  }, []);

  const html = document.documentElement;
  const mq = window.matchMedia('(prefers-color-scheme: dark)');

  const resolveTheme = useCallback((pref: Theme): 'light' | 'dark' => {
    if (pref === 'light') return 'light';
    if (pref === 'dark') return 'dark';
    return mq.matches ? 'dark' : 'light';
  }, []);

  const applyTheme = useCallback((pref: Theme) => {
    setThemeState(pref);
    try {
      localStorage.setItem(STORAGE_KEY, pref);
    } catch {
      // localStorage blocked — preference not persisted, but still applied in-session
    }
    const resolved = resolveTheme(pref);
    html.classList.remove('light', 'dark');
    html.classList.add(resolved);
    const meta = document.getElementById('theme-color-meta') as HTMLMetaElement | null;
    if (meta) meta.content = resolved === 'dark' ? '#0F172A' : '#F8FAFC';
  }, [resolveTheme]);

  useEffect(() => {
    if (theme !== 'system') return;
    const handler = () => {
      const resolved = resolveTheme('system');
      html.classList.remove('light', 'dark');
      html.classList.add(resolved);
      const meta = document.getElementById('theme-color-meta') as HTMLMetaElement | null;
      if (meta) meta.content = resolved === 'dark' ? '#0F172A' : '#F8FAFC';
    };
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [theme, resolveTheme]);

  const isActive = (t: Theme) => t === theme;

  if (!mounted) return null;

  return (
    <div className={`relative inline-block ${className || ''}`}>
      <button
        type="button"
        aria-label="Theme settings"
        aria-haspopup="true"
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen(!menuOpen)}
        className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-colors"
      >
        {LABELS[theme].icon === Sun && <Sun className="w-4 h-4" />}
        {LABELS[theme].icon === Moon && <Moon className="w-4 h-4" />}
        {LABELS[theme].icon === Monitor && <Monitor className="w-4 h-4" />}
        <span className="hidden sm:inline">{theme.charAt(0).toUpperCase() + theme.slice(1)}</span>
        <span className="hidden sm:inline">▾</span>
      </button>

      {menuOpen && (
        <div
          className="absolute top-full left-0 mt-2 w-48 rounded-xl border border-[#00f0ff]/20 bg-[#111d44] p-1 shadow-2xl z-50"
          role="menu"
          aria-label="Theme options"
        >
          {Object.entries(LABELS).map(([key, item]) => {
            const t = key as Theme;
            const Icon = item.icon;
            return (
              <button
                key={t}
                type="button"
                role="menuitem"
                aria-checked={isActive(t)}
                onClick={() => {
                  applyTheme(t);
                  setMenuOpen(false);
                }}
                className={`flex items-center gap-3 w-full px-3 py-2.5 text-sm rounded-lg transition-colors ${
                  isActive(t)
                    ? 'bg-[#00f0ff] text-[#070c1e] font-bold'
                    : 'text-[#a6c4eb] hover:bg-[#16285a] hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
                {isActive(t) && (
                  <span className="ml-auto text-[10px] font-bold">✓</span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default ThemeToggle;
