import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronDown, Download, FileSpreadsheet } from 'lucide-react';

interface ExportMenuProps {
  onExportExcel: () => void | Promise<void>;
  onExportPdf: () => void | Promise<void>;
  disabled?: boolean;
}

const MENU_WIDTH = 192;
const VIEWPORT_PADDING = 8;

export const ExportMenu: React.FC<ExportMenuProps> = ({
  onExportExcel,
  onExportPdf,
  disabled = false
}) => {
  const [open, setOpen] = useState(false);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const containerRef = useRef<HTMLDivElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);

  const updatePosition = useCallback(() => {
    const btn = buttonRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const maxLeft = Math.max(VIEWPORT_PADDING, window.innerWidth - MENU_WIDTH - VIEWPORT_PADDING);
    const left = Math.min(Math.max(VIEWPORT_PADDING, rect.right - MENU_WIDTH), maxLeft);
    const estimatedHeight = 96;
    const openUpward = rect.bottom + 6 + estimatedHeight > window.innerHeight && rect.top > estimatedHeight + 12;
    const top = openUpward
      ? Math.max(VIEWPORT_PADDING, rect.top - estimatedHeight - 6)
      : Math.min(window.innerHeight - estimatedHeight - VIEWPORT_PADDING, rect.bottom + 6);
    setMenuPos({ top, left });
  }, []);

  useEffect(() => {
    if (!open) return;
    updatePosition();
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleReposition = () => updatePosition();
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [open, updatePosition]);

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        ref={buttonRef}
        type="button"
        disabled={disabled}
        onClick={() => {
          if (!open) updatePosition();
          setOpen((prev) => !prev);
        }}
        className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/20 bg-[#17212D] hover:bg-white/10 px-3.5 py-2 text-xs font-semibold text-[#FFFFFF] transition-colors cursor-pointer disabled:opacity-50"
      >
        <Download className="w-3.5 h-3.5 text-[#3B82F6]" />
        <span>Export</span>
        <ChevronDown className={`w-3.5 h-3.5 text-[#FFFFFF]/70 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div
          style={{ top: menuPos.top, left: menuPos.left, width: MENU_WIDTH }}
          className="fixed z-[100] rounded-xl border border-white/25 bg-[#14223D] p-1.5 shadow-2xl space-y-1"
        >
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              void onExportExcel();
            }}
            className="w-full flex items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold text-[#FFFFFF] hover:bg-white/10 transition-colors cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-[#3B82F6]" />
            <span>Export as Excel</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              void onExportPdf();
            }}
            className="w-full flex items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold text-[#FFFFFF] hover:bg-white/10 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#3B82F6]" />
            <span>Export as PDF</span>
          </button>
        </div>
      )}
    </div>
  );
};
