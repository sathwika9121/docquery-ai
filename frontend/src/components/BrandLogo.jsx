import React from 'react';
import { FileSearch, Sparkles } from 'lucide-react';

export default function BrandLogo({ compact = false }) {
  return (
    <div className="flex items-center gap-3 select-none">
      <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-900 via-blue-600 to-violet-600 text-white shadow-lg shadow-blue-600/25">
        <FileSearch className="h-5 w-5" />
        <Sparkles className="h-3 w-3 absolute -top-1 -right-1 text-amber-300" />
      </div>
      {!compact && (
        <div>
          <div className="flex items-center gap-1.5">
            <span className="text-lg font-extrabold tracking-tight bg-gradient-to-r from-blue-900 via-blue-600 to-violet-600 dark:from-blue-300 dark:via-indigo-300 dark:to-violet-300 bg-clip-text text-transparent">
              DOCQUERY AI
            </span>
          </div>
          <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-400 dark:text-slate-500">
            Company Knowledge SaaS
          </p>
        </div>
      )}
    </div>
  );
}
