import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Download, FileSpreadsheet } from 'lucide-react';

interface ExportMenuProps {
  onExportExcel: () => void | Promise<void>;
  onExportPdf: () => void | Promise<void>;
  disabled?: boolean;
}

export const ExportMenu: React.FC<ExportMenuProps> = ({
  onExportExcel,
  onExportPdf,
  disabled = false
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/20 bg-[#17212D] hover:bg-white/10 px-3.5 py-2 text-xs font-semibold text-[#FFFFFF] transition-colors cursor-pointer disabled:opacity-50"
      >
        <Download className="w-3.5 h-3.5 text-[#3B82F6]" />
        <span>Export</span>
        <ChevronDown className={`w-3.5 h-3.5 text-[#FFFFFF]/70 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute right-0 top-11 z-50 w-48 rounded-xl border border-white/25 bg-[#14223D] p-1.5 shadow-2xl space-y-1">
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
