import { ModelButton } from '../components/TourCard';
import React, { useState } from 'react';
import type { Registration } from '../types/matchon';
import { useMatchON } from '../context/MatchONContext';
import { Download } from 'lucide-react';
import { AthleteCard, AthleteSheet, payInfo } from '../components/AthleteSheet';
import { AthleteFilters, AthleteSummary, useFilteredRegistrations, type AthleteFilter } from '../components/AthleteFilters';
import { CourtTitle } from '../components/CourtDesign';
import { REG_STATUS_TH, downloadCsv, regSeqMap } from '../utils/bracket';

function csvText(value?: string | null) {
  const text = value || '';
  return /^\s*[=+@-]/.test(text) ? "'" + text : text;
}

export function RosterPage() {
  const { activeTournament: t, tCategories, tRegistrations } = useMatchON();
  const [cat, setCat] = useState('');
  const [st, setSt] = useState<AthleteFilter>('all');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<Registration | null>(null);
  const regs = useFilteredRegistrations(q, cat, st, true);
  if (!t) return <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">ยังไม่มีรายการแข่งขัน</div>;

  const cats = tCategories.filter((c) => !cat || c.id === cat);
  const groups = cats.map((c) => ({ c, rows: regs.filter((r) => r.category_id === c.id) }));
  const exportRoster = () => downloadCsv(`รายชื่อนักกีฬา-${t.slug || t.id}.csv`, [
    ['รุ่น', 'ทีม/ก๊วน', 'ผู้เล่น 1', 'ชื่อเล่น 1', 'ผู้เล่น 2', 'ชื่อเล่น 2', 'สถานะ', 'การชำระเงิน'],
    ...groups.flatMap(({ c, rows }) => rows.map((r) => [
      c.name, r.club, r.p1_name, r.p1_nick, r.p2_name, r.p2_nick, REG_STATUS_TH[r.status], payInfo(r, c).label,
    ].map(csvText))),
  ]);

  return (
    <div className="space-y-3">
      <div>
        <div className="-mx-4 -mt-4 overflow-hidden px-2.5 sm:-mx-6 sm:-mt-6 md:mx-0 md:mt-0 md:rounded-t-2xl noprint">
          <CourtTitle title="รายชื่อนักกีฬาที่สมัคร" action={
            <div className="flex shrink-0 items-center gap-1 [&>button]:min-h-[30px] [&>button]:px-1.5 [&>button>svg]:size-3">
              <ModelButton t={t} small />
              <button type="button" aria-label="ดาวน์โหลด CSV" disabled={!regs.length} onClick={exportRoster}
                className="inline-flex items-center gap-1 rounded-lg border border-white/60 bg-[#061d39]/90 text-[11px] font-semibold text-white disabled:opacity-50">
                <Download size={12} /> CSV
              </button>
            </div>
          } />
        </div>
        <h2 className="hidden print:block">รายชื่อนักกีฬาที่สมัคร</h2>
        <AthleteSummary catFilter={cat} />
      </div>
      <AthleteFilters viewer query={q} setQuery={setQ} catFilter={cat} setCatFilter={setCat}
        quickFilter={st} setQuickFilter={setSt} />

      {!regs.length && <p className="py-6 text-center text-sm text-slate-500">ไม่พบรายชื่อที่ตรงกับตัวกรอง</p>}
      {groups.map(({ c, rows }) => {
        if (!rows.length && (!regs.length || cat || st !== 'all' || q)) return null;
        return (
          <section key={c.id} className="bg-white border border-slate-200/80 rounded-2xl overflow-hidden">
            <header className="px-3 min-h-11 py-2 bg-[#061d39] text-white print:bg-white print:text-black flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold break-words min-w-0">{c.name}</h3>
              <span className="shrink-0 rounded-md bg-white/10 px-1.5 py-0.5 text-xs font-bold text-[#f4cd75] print:text-black tabular-nums">{rows.length} ทีม / รับ {c.max_teams}</span>
            </header>
            {rows.length ? (
              <ul className="divide-y divide-slate-100">
                {rows.map((r, i) => (
                  <li key={r.id}><AthleteCard r={r} cat={c} seq={i + 1} onOpen={() => setOpen(r)} /></li>
                ))}
              </ul>
            ) : (
              <div className="p-4 text-xs text-slate-400 text-center">ยังไม่มีผู้สมัคร</div>
            )}
          </section>
        );
      })}
      <AthleteSheet reg={open} onClose={() => setOpen(null)} seq={open ? regSeqMap(tRegistrations)[open.id] : undefined} />
    </div>
  );
}
