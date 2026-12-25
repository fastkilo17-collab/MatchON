import React from 'react';
import { createPortal } from 'react-dom';
import { useMatchON } from '../context/MatchONContext';
import { sb } from '../lib/supabase';
import { ScrollLock } from '../lib/scrollLock';
import { byNearestDate, fmtRange } from '../utils/bracket';
import { StageBadge } from './TourCard';
import type { Tournament } from '../types/matchon';

/** ชื่อเดียวกัน (ไม่สนตัวพิมพ์เล็กใหญ่/ช่องว่างซ้ำ) = ผู้จัดเดียวกัน */
export const orgKey = (name?: string) => (name || '').trim().replace(/\s+/g, ' ').toLowerCase();

let cache: Record<string, number> = {};
let loading: Promise<void> | null = null;
const subs = new Set<() => void>();
function loadStars() {
  if (!loading) {
    loading = (async () => {
      const { data, error } = await sb.rpc('organizer_stars');
      if (!error && data) {
        cache = Object.fromEntries((data as { name_key: string; stars: number }[]).map((o) => [o.name_key, o.stars]));
        subs.forEach((f) => f());
      }
      loading = null;
    })();
  }
  return loading;
}

function useStars() {
  const [, setTick] = React.useState(0);
  React.useEffect(() => {
    const f = () => setTick((n) => n + 1);
    subs.add(f);
    void loadStars();
    return () => { subs.delete(f); };
  }, []);
  return cache;
}

const Stars = ({ n }: { n: number }) => <span className="text-amber-500" aria-label={`${n} จาก 5 ดาว`}>{'★'.repeat(n)}<span className="text-slate-300">{'★'.repeat(5 - n)}</span></span>;

/** ปุ่มชื่อผู้จัด: กดดูดาวและประวัติรายการที่จัด */
export function OrganizerLink({ t, label = true }: { t: Tournament; label?: boolean }) {
  const all = useStars();
  const [open, setOpen] = React.useState(false);
  const name = (t.organizer_name || '').trim();
  if (!name) return null;
  const stars = all[orgKey(name)] || 0;
  return (
    <span className="inline-flex" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
      <button type="button" onClick={() => { setOpen(true); void loadStars(); }} className="min-h-[32px] inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 text-xs font-semibold text-slate-800 text-left">
        {label && <span className="text-slate-500">ผู้จัด</span>}
        <span className="break-all">{name}</span>
        {!!stars && <span className="text-amber-500 whitespace-nowrap">★ {stars}</span>}
      </button>
      {open && <OrganizerPopup name={name} stars={stars} onClose={() => setOpen(false)} />}
    </span>
  );
}

function OrganizerPopup({ name, stars, onClose }: { name: string; stars: number; onClose: () => void }) {
  const { state, isAdmin, setActiveTid, navigate, toast } = useMatchON();
  const [busy, setBusy] = React.useState(false);
  const list = state.tournaments.filter((t) => orgKey(t.organizer_name) === orgKey(name) && t.status !== 'draft').sort(byNearestDate);
  const rate = async (n: number) => {
    setBusy(true);
    const { error } = await sb.rpc('set_organizer_name_rating', { p_name: name, p_stars: n });
    if (error) toast(error.message, 'err');
    else { await loadStars(); toast('บันทึกดาวแล้ว', 'ok'); }
    setBusy(false);
  };
  return createPortal(
    <div role="dialog" aria-label="ข้อมูลผู้จัด" onClick={(e) => { e.stopPropagation(); onClose(); }} className="fixed inset-0 z-[205] bg-black/70 flex items-end sm:items-center justify-center sm:p-4 overscroll-contain">
      <ScrollLock />
      <div onClick={(e) => e.stopPropagation()} className="w-full sm:max-w-md max-h-[90vh] overflow-y-auto overscroll-contain rounded-t-2xl sm:rounded-2xl bg-white p-4 space-y-3 text-left text-slate-800">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-500">ผู้จัด</div>
            <div className="text-lg font-bold break-words">{name}</div>
            <div className="text-sm">{stars ? <Stars n={stars} /> : <span className="text-slate-400 text-xs">ยังไม่มีดาว</span>}</div>
          </div>
          <button type="button" aria-label="ปิด" onClick={onClose} className="shrink-0 w-11 h-11 rounded-full bg-slate-100 text-lg">✕</button>
        </div>
        {isAdmin && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-2">
            <div className="text-xs text-slate-600">ติดดาวความน่าเชื่อถือ (ผู้ดูแลระบบ)</div>
            <div className="flex items-center">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" disabled={busy} aria-label={`${n} ดาว`} onClick={() => void rate(n)} className={`w-11 h-11 text-2xl ${n <= stars ? 'text-amber-500' : 'text-slate-300'}`}>★</button>
              ))}
              {!!stars && <button type="button" disabled={busy} onClick={() => void rate(0)} className="ml-auto min-h-[40px] px-3 rounded-xl bg-white border border-slate-200 text-xs font-semibold">ล้าง</button>}
            </div>
          </div>
        )}
        <h3 className="text-sm font-bold">ประวัติรายการที่จัด ({list.length})</h3>
        {list.map((t) => (
          <button key={t.id} type="button" onClick={() => { onClose(); setActiveTid(t.id); navigate('home'); }} className="w-full rounded-xl border border-slate-200 p-3 text-left space-y-1">
            <div className="text-sm font-semibold break-words">{t.name}{t.is_test && <span className="ml-1 text-[11px] font-normal text-amber-600">(ทดสอบ)</span>}</div>
            <div className="text-xs text-slate-500">{[fmtRange(t.start_date, t.end_date), t.venue].filter(Boolean).join(' · ')}</div>
            <StageBadge t={t} />
          </button>
        ))}
      </div>
    </div>,
    document.body,
  );
}
