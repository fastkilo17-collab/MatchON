import { SectionLayout, bar, panel, searchBox, tabStyle } from '../components/SectionLayout';
import { useEffect, useState } from 'react';
import { useCatalogState, useCatalogView } from '../lib/catalogView';
import { useMatchON } from '../context/MatchONContext';
import { athletePhotos } from '../lib/athletePhotos';
import { photoUrl, sb } from '../lib/supabase';
import PlayerProfile, { type ProfileRef } from '../components/PlayerProfile';
import MergePlayers from '../components/MergePlayers';

type Row = { level: string; kind: 'singles' | 'doubles'; pos: number; points: number; name: string; nick: string | null; photo: string | null; reg: string; slot: 1 | 2 };
const LEVELS = ['BG', 'N', 'S', 'P', 'C'];

export function RankingPage() {
  const { isAdmin } = useMatchON();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [err, setErr] = useState(false);
  const { values } = useCatalogView('ranking', rows !== null);
  const [level, setLevel] = useCatalogState(values, 'level', 'BG');
  const [kind, setKind] = useCatalogState<'singles' | 'doubles'>(values, 'kind', 'doubles');
  const [q, setQ] = useCatalogState(values, 'q', '');
  const [open, setOpen] = useState<ProfileRef | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let alive = true;
    void sb.rpc('leaderboard').then(async ({ data, error }) => {
      const items = (data as Row[]) || [];
      const photos = await athletePhotos(items.map((r) => r.reg));
      if (!alive) return;
      setErr(!!error);
      setRows(items.map((r) => ({ ...r, photo: photos[r.reg + ':' + r.slot] || r.photo })));
    });
    return () => { alive = false; };
  }, [tick]);

  const list = (rows || []).filter((r) => r.level === level && r.kind === kind && (!q.trim() || `${r.name} ${r.nick || ''}`.toLowerCase().includes(q.trim().toLowerCase())));

  const division = (rows || []).filter(r => r.level === level && r.kind === kind);
  const leaders = division.filter(r => r.pos <= 3);
  const profile = (r: Row) => setOpen({ reg: r.reg, slot: r.slot });
  const avatar = (r: Row) => r.photo
    ? <img src={photoUrl(r.photo)} alt="" loading="lazy" className="size-10 shrink-0 rounded-full bg-slate-100 object-cover" />
    : <span className="grid size-10 shrink-0 place-items-center rounded-full bg-blue-50 font-bold text-blue-700">{[...r.name][0]}</span>;

  return (
    <SectionLayout title="อันดับ MatchON" trophy subtitle="ผลงานย้อนหลัง 12 เดือน · 100 อันดับแรกต่อมือ">
      <div className="mx-auto max-w-3xl space-y-3">
        <div aria-label="ระดับมือ" className="flex gap-1 rounded-2xl bg-white p-1 shadow-sm">
          {LEVELS.map(l => <button key={l} aria-pressed={level === l} onClick={() => setLevel(l)} className={tabStyle(level === l)}>มือ {l}</button>)}
        </div>
        <div className="grid grid-cols-[minmax(108px,1fr)_1.6fr] items-center gap-2">
          <div className="flex rounded-xl bg-white p-1">
            {(['singles','doubles'] as const).map(k => <button key={k} aria-pressed={kind === k} onClick={() => setKind(k)} className={tabStyle(kind === k)}>{k === 'singles' ? 'เดี่ยว' : 'คู่'}</button>)}
          </div>
          <input type="search" aria-label="ค้นหานักกีฬา" className={searchBox} value={q} onChange={e => setQ(e.target.value)} placeholder="ค้นหาชื่อ / ชื่อเล่น" />
        </div>
        {rows === null ? <p role="status" className="py-8 text-center text-sm">กำลังโหลดอันดับ…</p> : err ?
          <button className="w-full rounded-xl bg-white p-4 text-sm text-red-700" onClick={() => { setRows(null); setTick(n => n + 1); }}>โหลดไม่สำเร็จ · ลองอีกครั้ง</button> : <>
          {!q.trim() && !!leaders.length && <div className="grid grid-cols-3 gap-2">
            {leaders.map(r => <button key={r.reg + ':' + r.slot} onClick={() => profile(r)}
              className={`flex min-w-0 flex-col items-center gap-1 rounded-2xl border px-1 py-2 shadow-sm ${r.pos === 1 ? 'border-amber-300 bg-gradient-to-b from-amber-100 to-white' : r.pos === 2 ? 'border-slate-300 bg-gradient-to-b from-slate-200 to-white' : 'border-orange-200 bg-gradient-to-b from-orange-100 to-white'}`}>
              <b className="text-[11px]">อันดับ {r.pos}</b>{avatar(r)}
              <span className="max-w-full truncate text-xs font-semibold">{r.nick || r.name}</span>
              <b className="text-sm text-blue-700">{r.points.toLocaleString()} <small>แต้ม</small></b>
            </button>)}
          </div>}
          <section className={panel}>
            <h3 className={bar}>มือ {level} · {kind === 'singles' ? 'เดี่ยว' : 'คู่'} ({list.length})<span className="text-xs text-[#f4cd75]">คะแนน</span></h3>
            {!list.length && <p className="py-8 text-center text-sm text-slate-500">{q.trim() ? 'ไม่พบชื่อนี้ในอันดับที่เลือก' : 'ยังไม่มีอันดับในรุ่นนี้'}</p>}
            {list.map(r => <button key={r.reg + ':' + r.slot} onClick={() => profile(r)} className="flex w-full items-center gap-2 border-b border-slate-100 p-2 text-left last:border-0 hover:bg-blue-50">
              <b className="w-8 shrink-0 text-center text-sm text-slate-600">{r.pos}</b>{avatar(r)}
              <span className="min-w-0 flex-1"><b className="block truncate text-sm">{r.name}</b>{r.nick && r.nick !== r.name && <span className="block truncate text-xs text-slate-500">{r.nick}</span>}</span>
              <b className="pr-1 text-sm tabular-nums text-blue-700">{r.points.toLocaleString()}</b>
            </button>)}
          </section>
        </>}
        {isAdmin && <MergePlayers onChanged={() => setTick(n => n + 1)} />}
        {open && <PlayerProfile target={open} onClose={() => setOpen(null)} />}
      </div>
    </SectionLayout>
  );
}
