import React from 'react';
import { createPortal } from 'react-dom';
import { CalendarDays, ChevronDown, Flag, MapPin, Users } from 'lucide-react';
import { ResponsiveSheet } from './UiKit';
import { ModelsView, useCanEditModels } from './ModelsView';
import { useMatchON } from '../context/MatchONContext';
import { STATUS_TH, fmtRange, tourStage } from '../utils/bracket';
import type { Tournament, TournamentStatus } from '../types/matchon';

export const STAGE_TONE: Record<TournamentStatus, string> = {
  open: 'bg-emerald-50 text-emerald-700',
  live: 'bg-red-50 text-red-600',
  announced: 'bg-blue-50 text-blue-700',
  closed: 'bg-amber-50 text-amber-700',
  finished: 'bg-slate-100 text-slate-600',
  draft: 'bg-slate-100 text-slate-500',
};

/** ป้ายสถานะรายการ (คำนวณอัตโนมัติ) */
export function StageBadge({ t, className = '' }: { t: Tournament; className?: string }) {
  const { state } = useMatchON();
  const st = tourStage(t, state.matches);
  return <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-bold ${STAGE_TONE[st]} ${className}`}><Flag className="w-3 h-3" />{STATUS_TH[st]}</span>;
}

/** แถบวันที่แข่ง: พื้นหลังขาว */
export function DateChip({ t, className = '', small = false }: { t: Tournament; className?: string; small?: boolean }) {
  return (
    <span className={`inline-flex items-center rounded-lg bg-white border border-slate-200 ${small ? 'gap-1.5 px-2 py-1 text-[10px]' : 'gap-2 px-3 py-1.5 text-sm'} font-extrabold text-slate-900 shadow-md tabular-nums ${className}`}>
      <CalendarDays className={`${small ? 'w-3 h-3' : 'w-4 h-4'} text-blue-600`} />{fmtRange(t.start_date, t.end_date) || 'ยังไม่กำหนดวัน'}
    </span>
  );
}

/** meter bar สมัคร [ใบสมัคร / เปิดรับทั้งหมด] */
export function RegMeter({ t }: { t: Tournament }) {
  const { state } = useMatchON();
  const cats = state.categories.filter((c) => c.tournament_id === t.id);
  const cap = cats.reduce((a, c) => a + (c.max_teams || 0), 0);
  const n = state.registrations.filter((r) => r.tournament_id === t.id && r.status !== 'cancelled' && r.status !== 'rejected').length;
  const pct = cap ? Math.min(100, Math.round((n / cap) * 100)) : 0;
  return (
    <div className="space-y-1">
      <div className="flex items-baseline justify-between text-xs">
        <span className="font-semibold text-slate-600">สมัคร</span>
        <span className="tabular-nums font-bold text-slate-900">{n}<span className="font-normal text-slate-400"> / {cap || '-'}</span></span>
      </div>
      <div className="h-2 rounded-full bg-slate-100 overflow-hidden"><div className={`h-full rounded-full ${pct >= 100 ? 'bg-red-500' : 'bg-blue-500'}`} style={{ width: `${pct}%` }} /></div>
    </div>
  );
}

/** รายชื่อรุ่นของรายการ */
export function CatLine({ t, onManage, end }: { t: Tournament; onManage?: () => void; end?: React.ReactNode }) {
  const { state } = useMatchON();
  const cats = state.categories.filter((c) => c.tournament_id === t.id);
  return (
    <div className="flex flex-wrap items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
      <ModelButton t={t} small />
      {onManage ? (
        <button type="button" onClick={onManage} onKeyDown={(e) => e.stopPropagation()} aria-label={`จัดการรุ่น ${t.name}`} className="min-h-[30px] px-2.5 rounded-lg bg-blue-50 border border-blue-200 hover:bg-blue-100 text-[11px] font-bold text-blue-700 tabular-nums whitespace-nowrap">{cats.length} รุ่น</button>
      ) : <CatCountButton cats={cats} />}
      {end && <div className="ml-auto" onKeyDown={(e) => e.stopPropagation()}>{end}</div>}
    </div>
  );
}

/** ปุ่ม "N รุ่น": กดแล้วเด้งรายการรุ่นกับจำนวนรับสมัคร (ลอยนอกการ์ด ไม่โดนตัดขอบ) */
function CatCountButton({ cats }: { cats: Array<{ id: string; name: string; max_teams?: number }> }) {
  const [pos, setPos] = React.useState<React.CSSProperties | null>(null);
  const toggle = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (pos) { setPos(null); return; }
    const r = e.currentTarget.getBoundingClientRect();
    const width = Math.min(260, window.innerWidth - 24);
    const left = Math.max(12, Math.min(r.left, window.innerWidth - width - 12));
    const below = window.innerHeight - r.bottom;
    // ที่ด้านล่างไม่พอ -> เปิดขึ้นด้านบน
    setPos(below > 300 || below > r.top
      ? { left, width, top: r.bottom + 8, maxHeight: below - 20 }
      : { left, width, bottom: window.innerHeight - r.top + 8, maxHeight: r.top - 20 });
  };
  return (
    <>
      <button type="button" onClick={toggle} onKeyDown={(e) => e.stopPropagation()} aria-expanded={!!pos} disabled={!cats.length} className="min-h-[30px] px-2.5 mr-0.5 rounded-lg bg-blue-50 border border-blue-200 hover:bg-blue-100 text-[11px] font-bold text-blue-700 inline-flex items-center gap-1 tabular-nums whitespace-nowrap">
        {cats.length} รุ่น <ChevronDown className="w-3.5 h-3.5" />
      </button>
      {pos && createPortal(
        <>
          <button type="button" aria-label="ปิด" className="fixed inset-0 z-[60] cursor-default" onClick={() => setPos(null)} onTouchMove={() => setPos(null)} onWheel={() => setPos(null)} />
          <div style={pos} className="fixed z-[61] overflow-y-auto overscroll-contain rounded-2xl bg-white text-slate-900 shadow-xl border border-slate-200 p-2">
            <div className="px-3 py-1.5 text-[11px] font-bold text-slate-500">รุ่นที่เปิดรับสมัคร</div>
            {cats.map((c) => (
              <div key={c.id} className="min-h-[40px] flex items-center justify-between gap-3 px-3 rounded-xl odd:bg-slate-50">
                <span className="text-sm font-semibold truncate">{c.name}</span>
                <span className="shrink-0 rounded-full bg-blue-600 text-white px-2.5 py-0.5 text-[11px] font-bold tabular-nums">รับสมัคร {c.max_teams || '-'} ทีม</span>
              </div>
            ))}
          </div>
        </>,
        document.body,
      )}
    </>
  );
}

/** ปุ่มโมเดลนักกีฬา (ขนาดเล็ก): popup ตัวอย่างรูป-ชื่อนักกีฬาในแต่ละรุ่น */
export function ModelButton({ t, small = false }: { t: Tournament; small?: boolean }) {
  const [open, setOpen] = React.useState(false);
  const canEdit = useCanEditModels(t);
  return (
    <>
      <button type="button" onClick={(e) => { e.stopPropagation(); setOpen(true); }} className={`${small ? 'min-h-[30px] px-2.5 text-[11px]' : 'min-h-[40px] px-3.5 text-xs'} rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold inline-flex items-center gap-1 whitespace-nowrap`}>
        <Users className="w-3.5 h-3.5" /> โมเดล
      </button>
      {open && (
        <ResponsiveSheet open onClose={() => setOpen(false)} title="โมเดลนักกีฬา" subtitle={t.name}>
          <div onClick={(e) => e.stopPropagation()}><ModelsView tournament={t} editable={canEdit} /></div>
        </ResponsiveSheet>
      )}
    </>
  );
}

const BTN = 'w-full min-h-[44px] px-3.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap';

/** ปุ่มทางลัดตามสถานะ: เปิดรับ→สมัคร / ปิดรับ→สาย+ตาราง / ถึงวันแข่ง→คะแนนสด / จบ→ผลการแข่งขัน */
export function TourButtons({ t, extra }: { t: Tournament; extra?: React.ReactNode }) {
  const { state, navigate, setActiveTid } = useMatchON();
  const st = tourStage(t, state.matches);
  const go = (route: Parameters<typeof navigate>[0]) => () => { setActiveTid(t.id); navigate(route); };
  return (
    <div className="grid grid-flow-col auto-cols-fr gap-2" onClick={(e) => e.stopPropagation()}>
      {st === 'open' && (
        <button type="button" onClick={() => navigate('register', { regTid: t.id })} className={`${BTN} bg-blue-600 hover:bg-blue-700 text-white`}>สมัครแข่งขัน</button>
      )}
      {(st === 'closed' || st === 'announced') && <button type="button" onClick={go('brackets')} className={`${BTN} bg-slate-100 hover:bg-slate-200 text-slate-800`}>ดูสายแข่ง</button>}
      {(st === 'closed' || st === 'announced' || st === 'live') && <button type="button" onClick={go('schedule')} className={`${BTN} bg-slate-100 hover:bg-slate-200 text-slate-800`}>ตารางแข่ง</button>}
      {st === 'live' && <button type="button" onClick={go('live')} className={`${BTN} bg-red-600 hover:bg-red-700 text-white`}>คะแนนสด</button>}
      {st === 'finished' && <button type="button" onClick={go('results')} className={`${BTN} bg-slate-900 hover:bg-slate-800 text-white`}>ผลการแข่งขัน</button>}
      {extra}
    </div>
  );
}

export function VenueLine({ t }: { t: Tournament }) {
  return <div className="flex items-center gap-2 text-xs text-slate-600 min-w-0"><MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" /><span className="truncate">{t.venue || 'ไม่ระบุสนาม'} · <span className="tabular-nums">{t.courts} สนาม</span>{t.shuttle ? ` | ลูก ${t.shuttle}` : ''}</span></div>;
}

/** ชื่อ สถานะ สนาม ทับบนโปสเตอร์ของการ์ดรายการ (การ์ดสูงพอดีกับข้อความ) */
export function PosterHeader({ t, mark, afterDate }: { t: Tournament; mark?: React.ReactNode; afterDate?: React.ReactNode }) {
  const img = t.posters?.[0] || t.poster;
  return (
    <div className="relative flex flex-col justify-end bg-gradient-to-br from-blue-600 to-blue-800">
      {img && <img src={img} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover" />}
      <div className="absolute inset-0 bg-gradient-to-t from-[#061a42]/95 via-[#061a42]/70 via-45% to-[#061a42]/10" />
      <div className="absolute left-3 top-3 z-10 flex items-center gap-1.5"><DateChip t={t} small />{afterDate}</div>
      {mark}
      <div className="relative px-4 pt-20 pb-3 space-y-1 text-white">
        <h4 className="font-display text-lg font-bold leading-snug line-clamp-2 drop-shadow">{t.name}</h4>
        <div className="flex items-center gap-2"><StageBadge t={t} /></div>
        <div className="flex items-center gap-2 text-xs text-white/90 min-w-0"><MapPin className="w-3.5 h-3.5 shrink-0" /><span className="truncate">{t.venue || 'ไม่ระบุสนาม'} · <span className="tabular-nums">{t.courts} สนาม</span>{t.shuttle ? ` | ลูก ${t.shuttle}` : ''}</span></div>
      </div>
    </div>
  );
}
