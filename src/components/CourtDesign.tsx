import React, { useState } from 'react';
import { ChevronRight, Printer, Users, Video } from 'lucide-react';
import { useMatchON } from '../context/MatchONContext';
import type { Match } from '../types/matchon';
import { fmtTime, playersNick } from '../utils/bracket';
import { LiveButton, NextMatch, ResponsiveSheet } from './UiKit';

export function CourtArt() {
  return (
    <svg aria-hidden="true" viewBox="0 0 350 116" className="pointer-events-none absolute bottom-0 right-0 h-full max-h-40 w-full" preserveAspectRatio="xMaxYMax meet">
      <defs>
        <linearGradient id="court-lines"><stop stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#c8dbfa" stopOpacity=".8" /></linearGradient>
        <linearGradient id="court-feather"><stop stopColor="#8191aa" /><stop offset=".32" stopColor="white" /><stop offset="1" stopColor="#8794af" /></linearGradient>
        <linearGradient id="court-band"><stop stopColor="#422a12" /><stop offset=".28" stopColor="#fce4a1" /><stop offset=".56" stopColor="#936327" /><stop offset="1" stopColor="#241709" /></linearGradient>
        <radialGradient id="court-cork" cx=".26" cy=".25" r=".84"><stop stopColor="#fff" /><stop offset=".5" stopColor="#ccd5e4" /><stop offset="1" stopColor="#394966" /></radialGradient>
        <radialGradient id="court-glint"><stop stopColor="#fff6d5" /><stop offset=".25" stopColor="#f7c773" stopOpacity=".55" /><stop offset="1" stopColor="#ffc77c" stopOpacity="0" /></radialGradient>
        <radialGradient id="court-glow"><stop stopColor="#4675ac" stopOpacity=".53" /><stop offset="1" stopColor="#113359" stopOpacity="0" /></radialGradient>
      </defs>
      <ellipse cx="289" cy="82" rx="165" ry="94" fill="url(#court-glow)" />
      <path d="M45 110 268 82 370 84M270 82 215 116M331 83 315 116M145 98 355 107M228 87 350 90" stroke="url(#court-lines)" fill="none" strokeWidth="1.3" />
      <ellipse cx="266" cy="93" rx="14" ry="27" fill="url(#court-glint)" opacity=".48" />
      <g fill="url(#court-glint)">
        <ellipse cx="326" cy="71" rx="59" ry="1.5" transform="rotate(-10 326 71)" />
        <ellipse cx="326" cy="71" rx="34" ry="8" transform="rotate(-10 326 71)" opacity=".55" />
        <ellipse cx="214" cy="31" rx="53" ry="1.3" transform="rotate(-35 214 31)" />
        <ellipse cx="214" cy="31" rx="37" ry="7" transform="rotate(-35 214 31)" opacity=".45" />
      </g>
      <g transform="translate(266 66) rotate(47) scale(.96)">
        {[-1, 1, -.75, .75, -.5, .5, -.25, .25, 0].map((v) => (
          <g key={v} transform={`translate(${v * 10} 0) rotate(${v * 15})`}>
            <path d="M0 -7V-57" stroke="#e6e6db" strokeWidth="1.6" />
            <path d="M0 -28 Q-6 -39 -5 -60 Q-2 -68 5 -62 Q6 -36 0 -28Z" fill="url(#court-feather)" stroke="#e7edf5" strokeWidth=".45" />
            <path d="M0 -28V-62" stroke="#fff" strokeWidth=".55" />
          </g>
        ))}
        <path d="M-16 -24Q0 -19 16 -24M-14 -17Q0 -13 14 -17" stroke="#dedcd3" strokeWidth="1.8" fill="none" />
        <path d="M-13 -7Q0 -12 13 -7V1A13 13 0 0 1 -13 1Z" fill="url(#court-cork)" />
        <path d="M-13 -11Q0 -15 13 -11V-5Q0 -9 -13 -5Z" fill="url(#court-band)" />
      </g>
    </svg>
  );
}

export function ShuttleIcon({ className }: { className: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 32 32" className={className} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
      <g transform="rotate(40 16 16)">
        <path d="M12 22 7 4Q7 1 10 2L13 4Q16 0 19 4Q25 0 25 4L20 22Z" strokeLinejoin="round" />
        <path d="M13 4 15 22M19 4 17 22M11 17H21M12 20H20M12 24H20V26A4 4 0 0 1 12 26Z" />
      </g>
    </svg>
  );
}

function TitleActions({ children, compact = false }: { children: React.ReactNode; compact?: boolean }) {
  return <div className={`relative flex shrink-0 items-center gap-1 [&>button]:h-[30px] [&>button]:min-h-[30px] ${compact ? '[&>button]:px-1.5 [&>button>svg]:size-3' : ''}`}>{children}</div>;
}

export function BracketBanner({ manager }: { manager: boolean }) {
  return (
    <div className="relative -mx-2.5 flex min-h-16 items-center justify-between gap-2 overflow-hidden bg-[#061d39] px-3 text-white sm:px-5 md:min-h-20">
      <svg aria-hidden="true" viewBox="0 0 340 64" className="pointer-events-none absolute inset-0 h-full w-full" preserveAspectRatio="none">
        <path d="M90 64 234 43 340 47M166 64 242 43M210 64 252 44M154 55 340 62M200 48 340 53" fill="none" stroke="#abcdf9" strokeWidth=".6" opacity=".4" />
      </svg>
      <h2 className="relative flex items-center gap-2 font-display text-[clamp(16px,5vw,21px)] font-bold md:text-2xl">
        <ShuttleIcon className="h-6 w-6 shrink-0 sm:h-8 sm:w-8" />
        <span className="h-5 w-1 -skew-x-12 rounded-full bg-[#f4cd75]" />
        {manager ? 'จัดการสายแข่งขัน' : 'สายการแข่งขัน'}
      </h2>
      <TitleActions>
        <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1 rounded-lg border border-white/90 bg-[#061d39]/80 px-2 text-[11px] font-semibold hover:bg-white/15">
          <Printer size={14} /> พิมพ์สาย
        </button>
      </TitleActions>
    </div>
  );
}

export function CourtTitle({ title, live = false, action, subtitle }: { subtitle?: React.ReactNode; action?: React.ReactNode; title: string; live?: boolean }) {
  return (
    <div className="relative -mx-2.5 flex min-h-[68px] flex-col justify-center overflow-hidden bg-[#061d39] pl-5 text-white md:min-h-24">
      {action && !live ? <div className="hidden md:block"><CourtArt /></div> : <CourtArt />}
      <div className={action && !live ? 'relative -ml-2 py-2 pr-3' : 'relative w-[70%] py-2 md:w-[62%]'}>
        <div className={action && !live ? 'flex items-center gap-2 md:gap-4' : 'flex items-center gap-2'}>
          <h2 className={`font-display font-bold leading-tight md:text-3xl ${live ? 'text-[26px]' : action ? 'text-[clamp(15px,4.6vw,22px)]' : 'text-[clamp(18px,5.6vw,24px)]'}`}>{title}</h2>
          {action && <TitleActions compact={!live}>{action}</TitleActions>}
        </div>
        {live && (subtitle ?? <p className="text-xs font-semibold">คะแนนสดรายสนาม</p>)}
      </div>
    </div>
  );
}

export function CourtHero({ title, nextMatch, readyQueue, stats, action, subtitle }: {
  subtitle?: React.ReactNode;
  action?: React.ReactNode;
  title: string; nextMatch?: Match; readyQueue: Match[]; stats?: number[];
}) {
  const { regMap, catMap } = useMatchON();
  const [open, setOpen] = useState(false);
  return (
    <div className="mb-4">
      <div className="-mx-2.5 bg-[#061d39] px-2.5 pb-9 text-white md:mx-0 md:rounded-3xl md:px-6">
        <CourtTitle title={title} live={!stats} action={action} subtitle={subtitle} />
        {stats && (
          <div className="grid grid-cols-4 divide-x divide-white/40 py-2 text-center">
            {['สนามทั้งหมด', 'กำลังแข่ง', 'สนามว่าง', 'คู่รอเรียก'].map((label, i) => (
              <div key={label}>
                <div className={`font-display text-[21px] font-bold leading-tight tabular-nums ${i === 1 ? 'text-[#f4cd75]' : ''}`}>{stats[i]}</div>
                <div className="text-[11px] font-medium">{label}</div>
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="relative -mt-6 flex min-h-12 items-center gap-2 rounded-xl bg-linear-to-br from-[#ffefbd] via-[#f9e6b3] to-[#efd08b] pl-3 text-[#071f3e] shadow-md md:mx-5">
        <Users className="h-5 w-5 shrink-0 max-[350px]:hidden" />
        <NextMatch match={nextMatch} />
        <button type="button" onClick={() => setOpen(true)} className="ml-auto flex min-h-12 shrink-0 items-center pr-2 text-xs font-bold">
          <span className="border-l border-[#806530]/35 pl-3">ดูคิวทั้งหมด</span><ChevronRight className="h-4 w-4" />
        </button>
      </div>
      <ResponsiveSheet open={open} onClose={() => setOpen(false)} title="คิวแมตช์ทั้งหมด" subtitle={`รอเรียก ${readyQueue.length} คู่ · เรียงตามเวลาแข่งขัน`}>
        <div className="divide-y divide-slate-100 text-xs">
          {readyQueue.map((m) => (
            <div key={m.id} className="space-y-1 py-3">
              <div className="flex flex-wrap items-center gap-2">
                <strong className="text-blue-700">แมตช์ {m.match_no ? `#${m.match_no}` : 'ยังไม่กำหนดเลข'}</strong>
                {nextMatch?.id === m.id && <span className="rounded-md bg-amber-100 px-2 text-amber-900">ถัดไป</span>}
                <span className="ml-auto">{fmtTime(m.scheduled_at)}</span>
              </div>
              <div className="text-slate-500">{catMap[m.category_id]?.name} {m.round_label}</div>
              <div className="font-semibold">{[m.reg_a, m.reg_b].map((id) => id && regMap[id] ? playersNick(regMap[id]) : 'รอข้อมูลทีม').join(' vs ')}</div>
            </div>
          ))}
          {!readyQueue.length && <div className="py-6 text-center text-slate-500">ไม่มีแมตช์รอเรียก</div>}
        </div>
      </ResponsiveSheet>
    </div>
  );
}

export function CourtHeader({ no, name, live, status, url, children }: {
  no: number; name: string; live: boolean; status: string; url?: string | null; children?: React.ReactNode;
}) {
  return (
    <div className="flex min-h-9 items-center gap-1.5 text-[#071f3e]">
      <h3 className="min-w-0 rounded-lg bg-[#061d39] px-2.5 py-1 font-display text-sm font-bold leading-6 text-[#f6d27f] [overflow-wrap:anywhere]">
        {name?.trim() || `สนาม ${no}`}
      </h3>
      {live ? <span className="flex shrink-0 items-center gap-1 rounded-md bg-[#d70925] px-2 py-0.5 text-[10px] font-bold text-white"><span className="h-1.5 w-1.5 rounded-full bg-white" />LIVE</span>
        : <span className="shrink-0 text-[11px] font-semibold text-slate-500">{status}</span>}
      <div className="ml-auto flex shrink-0 items-center gap-1">
        <LiveButton url={url} title={`ไลฟ์ ${name}`} icon={Video} className="rounded-none! bg-transparent! px-1! text-[#071f3e]! before:mr-1 before:h-5 before:border-l before:border-slate-200" />
        {children}
      </div>
    </div>
  );
}
