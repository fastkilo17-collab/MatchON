import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Users, Video } from 'lucide-react';
import { useMatchON } from '../context/MatchONContext';
import type { Match } from '../types/matchon';
import { fmtTime, playersNick } from '../utils/bracket';
import { LiveButton, NextMatch, ResponsiveSheet } from './UiKit';

function CourtArt() {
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

export function CourtHero({ title, name, nextMatch, readyQueue, stats }: {
  title: string; name: string; nextMatch?: Match; readyQueue: Match[]; stats?: number[];
}) {
  const { navigate, regMap, catMap } = useMatchON();
  const [open, setOpen] = useState(false);
  return (
    <div className="mb-4">
      <div className="-mx-2.5 bg-[#061d39] px-2.5 pb-9 text-white md:mx-0 md:rounded-3xl md:px-6">
        <div className="relative -mx-2.5 flex min-h-[112px] flex-col justify-center overflow-hidden pl-5 md:min-h-36">
          <CourtArt />
          <div className="relative w-[70%] md:w-[62%]">
            <button type="button" onClick={() => navigate('home')} className="flex min-h-9 max-w-full items-center gap-1 text-sm font-medium" title="ไปหน้าหลักรายการ">
              <span className="truncate">{name}</span><ChevronDown className="h-4 w-4 shrink-0" />
            </button>
            <h2 className={`font-display font-bold leading-tight md:text-3xl ${stats ? 'text-[clamp(18px,5.6vw,24px)]' : 'text-[26px]'}`}>{title}</h2>
            {!stats && <p className="text-xs font-semibold">คะแนนสดรายสนาม</p>}
          </div>
        </div>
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
      <span className="rounded-lg bg-[#061d39] px-2 py-1 font-display text-base font-bold leading-6 text-[#f6d27f] tabular-nums">{String(no).padStart(2, '0')}</span>
      <h3 className="min-w-0 truncate font-display text-base font-bold" title={name}>{name}</h3>
      {live ? <span className="flex shrink-0 items-center gap-1 rounded-md bg-[#d70925] px-2 py-0.5 text-[10px] font-bold text-white"><span className="h-1.5 w-1.5 rounded-full bg-white" />LIVE</span>
        : <span className="shrink-0 text-[11px] font-semibold text-slate-500">{status}</span>}
      <div className="ml-auto flex shrink-0 items-center gap-1">
        <LiveButton url={url} title={`ไลฟ์ ${name}`} icon={Video} className="rounded-none! bg-transparent! px-1! text-[#071f3e]! before:mr-1 before:h-5 before:border-l before:border-slate-200" />
        {children}
      </div>
    </div>
  );
}
