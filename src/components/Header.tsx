import React from 'react';

interface HeaderProps {
  onTriggerImport: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onTriggerImport }) => {
  return (
    <header className="flex items-center justify-between gap-8 border-b border-slate-200 bg-white px-4 sm:px-6 h-14 shrink-0">
      {/* Zone 1: Brand wordmark */}
      <span className="font-display text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
        Jonas Svensson
      </span>

      {/* Zone 2: Quiet identity metadata */}
      <div className="hidden md:flex items-center gap-4 text-sm text-slate-500 whitespace-nowrap">
        <span>Orienteringskarta</span>
        <span aria-hidden="true">·</span>
        <span className="font-mono text-xs text-slate-600 tabular-nums">SI 9050409</span>
      </div>

      {/* Zone 3: Single primary action */}
      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={onTriggerImport}
          className="inline-flex items-center gap-2 rounded-lg bg-orange-600 px-3.5 py-2 text-xs sm:text-sm font-medium text-white hover:bg-orange-700 active:bg-orange-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
        >
          <span>📂 Importera lopp</span>
        </button>
      </div>
    </header>
  );
};
