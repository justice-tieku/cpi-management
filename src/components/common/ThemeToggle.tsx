import React, { useState } from 'react';
import { Moon, Sun } from 'lucide-react';

export const ThemeToggle: React.FC<{ className?: string }> = ({ className = '' }) => {
  const [isLight, setIsLight] = useState(() => document.documentElement.dataset.theme === 'light');

  const toggleTheme = () => {
    const nextTheme = isLight ? 'dark' : 'light';
    document.documentElement.dataset.theme = nextTheme;
    localStorage.setItem('cpi-theme', nextTheme);
    setIsLight(nextTheme === 'light');
  };

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={`Switch to ${isLight ? 'dark' : 'light'} mode`}
      title={`Switch to ${isLight ? 'dark' : 'light'} mode`}
      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#0F172A] text-[#FFFFFF]/75 transition-colors hover:text-white ${className}`}
    >
      {isLight ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
    </button>
  );
};
