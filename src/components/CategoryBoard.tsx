import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { Category, Registration } from '../types/matchon';
import { CategoryInfo } from './CategoryInfo';
import { ResponsiveSheet } from './UiKit';

const pctOf = (n: number, max: number) => (max ? Math.min(100, Math.round((n / max) * 100)) : 0);
const PANEL = 'relative overflow-hidden rounded-3xl border border-white/10 text-white shadow-[0_18px_40px_-18px_rgba(8,25,54,0.75)]';
const GLOW = { background: 'radial-gradient(ellipse at 100% 0%, rgba(56,128,255,0.45) 0%, transparent 60%), linear-gradient(150deg, #0d2450 0%, #081936 55%, #050f24 100%)' };

/** สรุปใบสมัครทั้งรายการ: แถบสัดส่วน ผ่าน / รอประเมิน / สำรอง / ไม่ผ่าน */
export function EntrySummary({ regs }: { regs: Registration[] }) {
  const by = (s: string) => regs.filter((r) => r.status === s).length;
  const parts = [
    { label: 'ผ่าน', n: by('confirmed'), color: '#34d399' },
    { label: 'รอประเมิน', n: by('pending'), color: '#fbbf24' },
    { label: 'สำรอง', n: by('waitlist'), color: '#60a5fa' },
    { label: 'ไม่ผ่าน / ยกเลิก', n: by('rejected') + by('cancelled'), color: '#fb7185' },
  ];
  return (
    <details className={`group ${PANEL}`} style={GLOW}>
      <summary className="block cursor-pointer list-none px-4 py-3 [&::-webkit-details-marker]:hidden">
        <div className="flex items-end justify-between gap-3">
          <div>
            <div className="text-[11px] font-semibold text-sky-200/80">ใบสมัครทั้งหมด</div>
            <div className="font-display text-3xl font-extrabold leading-none tabular-nums">{regs.length}</div>
          </div>
          <div className="flex gap-4 text-right">
            {parts.slice(0, 2).map((p) => (
              <div key={p.label}>
                <div className="font-display text-xl font-extrabold leading-none tabular-nums" style={{ color: p.color }}>{p.n}</div>
                <div className="mt-1 text-[11px] text-sky-100/70">{p.label}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="mt-2.5 flex h-2 gap-0.5 overflow-hidden rounded-full bg-white/10">
          {parts.map((p) => (p.n ? <div key={p.label} style={{ flexGrow: p.n, background: p.color }} /> : null))}
        </div>
        <ChevronDown className="mx-auto mt-1 h-4 w-4 text-sky-200/70 transition-transform group-open:rotate-180" />
      </summary>
      <div className="grid grid-cols-2 gap-2 px-4 pb-4 text-xs">
        {parts.map((p) => (
          <div key={p.label} className="flex items-center gap-2 rounded-xl bg-white/[0.07] px-3 py-2">
            <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: p.color }} />
            <span className="min-w-0 flex-1 text-sky-100/80">{p.label}</span>
            <b className="tabular-nums">{p.n}</b>
          </div>
        ))}
      </div>
    </details>
  );
}

/** การ์ดรุ่น: วงแหวน = สิทธิ์ที่เต็มแล้ว (ผ่าน+ชำระ) ตรงกลาง = สิทธิ์เหลือ */
export function CategoryCard({ c, regs }: { c: Category; regs: Registration[] }) {
  const mine = regs.filter((r) => r.category_id === c.id && r.status !== 'cancelled');
  const n = mine.filter((r) => r.status !== 'rejected').length;
  const pass = mine.filter((r) => r.status === 'confirmed').length;
  const paid = mine.filter((r) => r.pay_status === 'paid').length;
  const secured = mine.filter((r) => r.status === 'confirmed' && r.pay_status === 'paid').length; // ที่นั่งที่ถือว่าเต็ม = ผ่าน และ ชำระแล้ว
  const max = c.max_teams || 0;
  const pct = pctOf(secured, max); // สิทธิ์ (ผ่าน+ชำระ)
  const free = max ? Math.max(0, max - secured) : null; // ว่าง = จำนวนสูงสุด − ทีมที่ผ่านและชำระแล้ว
  const full = free === 0;
  const tone = full ? ['#fb7185', '#e11d48'] : ['#fde68a', '#f59e0b'];
  const [info, setInfo] = useState(false);
  const gid = `ring-${c.id}`;
  const R = 42;
  const LEN = 2 * Math.PI * R;
  const stats = [
    { label: 'สมัคร', v: n, color: '#7dd3fc' },
    { label: 'ผ่าน', v: pass, color: '#6ee7b7' },
    { label: 'ชำระ', v: paid, color: '#a5b4fc' },
  ];
  return (
    <>
    <div className={`${PANEL} px-4 py-3`} style={GLOW}>
      <button type="button" onClick={() => setInfo(true)} aria-label={`ค่าสมัคร กติกา และรางวัล รุ่น ${c.name}`} className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full border border-amber-200/40 bg-amber-300/15 text-sm font-extrabold text-amber-200 hover:bg-amber-300/25">$</button>
      <div className="flex items-center gap-3.5">
        <div className="relative h-20 w-20 shrink-0">
          <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden="true">
            <defs><linearGradient id={gid}><stop offset="0%" stopColor={tone[0]} /><stop offset="100%" stopColor={tone[1]} /></linearGradient></defs>
            <circle cx="50" cy="50" r={R} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="9" />
            {pct > 0 && <circle cx="50" cy="50" r={R} fill="none" stroke={`url(#${gid})`} strokeWidth="9" strokeLinecap="round" strokeDasharray={`${(LEN * pct) / 100} ${LEN}`} />}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="font-display text-2xl font-extrabold leading-none tabular-nums" style={{ color: tone[0] }}>{free ?? '-'}</span>
            <span className="mt-0.5 text-[10px] font-semibold text-sky-100/70">สิทธิ์เหลือ</span>
          </div>
        </div>
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="font-display pr-9 text-lg font-extrabold leading-tight break-words">{c.name}</div>
          <div className="flex flex-wrap gap-1.5 text-[11px] font-bold">
            {max > 0 && <span className="rounded-full bg-white/10 px-2.5 py-1 tabular-nums">รับ {max} ทีม</span>}
            {full ? <span className="rounded-full bg-rose-600 px-2.5 py-1">เต็มแล้ว</span> : max > 0 && <span className="rounded-full bg-amber-300/15 px-2.5 py-1 text-amber-200 tabular-nums">ผ่านและชำระ {pct}%</span>}
          </div>
          {max > 0 && (
            <div>
              <div className="mb-1 flex justify-between text-[11px] text-sky-100/70"><span>สมัคร</span><span className="tabular-nums">{pctOf(n, max)}%</span></div>
              <div className="h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-sky-400 to-blue-500" style={{ width: pctOf(n, max) + '%' }} /></div>
            </div>
          )}
        </div>
      </div>
      <div className="mt-2.5 grid grid-cols-3 gap-2 text-center tabular-nums">
        {stats.map((s) => (
          <div key={s.label} className="rounded-2xl border border-white/10 bg-white/[0.06] py-1.5">
            <div className="font-display text-xl font-extrabold leading-none" style={{ color: s.color }}>{s.v}</div>
            <div className="mt-0.5 text-[11px] text-sky-100/70">{s.label}</div>
          </div>
        ))}
      </div>
    </div>
    <ResponsiveSheet open={info} onClose={() => setInfo(false)} title="ข้อมูลรุ่น">
      <div className="rounded-2xl border border-slate-200 bg-white p-3.5"><CategoryInfo c={c} /></div>
    </ResponsiveSheet>
    </>
  );
}
