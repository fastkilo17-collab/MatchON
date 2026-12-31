import React, { useId, useState } from 'react';
import { ChevronDown, Search, SlidersHorizontal } from 'lucide-react';

export function MatchFilters({ query, setQuery, placeholder, active, children }: {
  query: string;
  setQuery: (value: string) => void;
  placeholder: string;
  active: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-2.5">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={placeholder}
          aria-label={placeholder}
          className="min-h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-14 text-sm focus:border-blue-500 focus:bg-white focus:outline-none"
        />
        <button type="button" aria-expanded={open} aria-controls={id}
          aria-label={`ตัวกรองรุ่นและสถานะ${active ? ' (กำลังกรอง)' : ''}`}
          onClick={() => setOpen((v) => !v)}
          className={`absolute inset-y-0 right-0 flex w-13 items-center justify-center gap-1 rounded-xl ${active ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>
          <SlidersHorizontal className="h-4 w-4" />
          <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>
      </div>
      <div id={id} hidden={!open} className="mt-3 space-y-3">{children}</div>
    </div>
  );
}
