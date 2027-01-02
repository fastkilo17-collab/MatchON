import React from 'react';
import { CourtArt } from './CourtDesign';

export const panel = 'min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm print:shadow-none';
export const bar = 'flex min-h-11 items-center justify-between gap-2 bg-[#061d39] px-3 py-2 text-sm font-bold text-white print:bg-white print:text-black';
export const searchBox = 'min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm focus:border-blue-600';
export const tabStyle = (on: boolean) => 'min-h-10 min-w-0 flex-1 rounded-xl px-1 text-xs font-semibold transition-colors ' +
  (on ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 hover:bg-blue-50');

export function SectionLayout({ title, subtitle, children, trophy, stats, action }: {
  title: string; subtitle?: string; children: React.ReactNode; trophy?: boolean;
  stats?: [string, React.ReactNode][]; action?: React.ReactNode;
}) {
  return (
    <div className="space-y-3 text-[#061d39] md:space-y-4">
      <header className="-mx-4 -mt-4 overflow-hidden bg-[#061d39] text-white sm:-mx-6 sm:-mt-6 md:mx-0 md:mt-0 md:rounded-2xl print:bg-white print:text-black">
        <div className="relative flex min-h-[96px] items-center justify-between gap-2 px-4 py-3 md:min-h-32 md:px-6">
          {trophy ? <img src={import.meta.env.BASE_URL + 'img/championship.webp'} alt="" className="absolute inset-y-0 right-0 h-full w-auto object-contain object-right [mask-image:linear-gradient(to_right,transparent,black_60%)] print:hidden" />
            : !action && <div className="absolute inset-0 print:hidden"><CourtArt /></div>}
          <div className="relative min-w-0 max-w-[73%]">
            <h2 className="font-display text-xl font-bold md:text-2xl">{title}</h2>
            {subtitle && <p className="mt-1 line-clamp-2 break-words text-xs font-medium text-[#f4cd75] print:text-black">{subtitle}</p>}
          </div>
          {action}
        </div>
        {!!stats?.length && <div className="flex divide-x divide-white/25 px-2 pb-3 text-center">
          {stats.map(([label, value], i) => <div key={label} className="min-w-0 flex-1">
            <div className={`font-display text-lg font-bold tabular-nums md:text-xl ${i === 1 ? 'text-[#f4cd75] print:text-black' : ''}`}>{value}</div>
            <div className="text-[11px] md:text-xs">{label}</div>
          </div>)}
        </div>}
      </header>
      {children}
    </div>
  );
}
