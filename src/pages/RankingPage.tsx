import { ChevronRight, Crown, Search } from 'lucide-react';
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
    void Promise.resolve(sb.rpc('leaderboard')).then(async ({ data, error }) => {
      const items = (data as Row[]) || [];
      const photos = await athletePhotos(items.map((r) => r.reg));
      if (!alive) return;
      setErr(!!error);
      setRows(items.map((r) => ({ ...r, photo: photos[r.reg + ':' + r.slot] || r.photo })));
    }).catch(() => {
      if (alive) { setErr(true); setRows([]); }
    });
    return () => { alive = false; };
  }, [tick]);

  const search = q.trim().toLowerCase();
  const division = (rows || []).filter(r => r.level === level && r.kind === kind).sort((a,b) => a.pos - b.pos);
  const list = division.filter(r => !search || `${r.name} ${r.nick || ''}`.toLowerCase().includes(search));
  const top = list.filter(r => r.pos <= 3);
  // Only use the podium for unique positions. Tied players retain the same rank in the list.
  const podium = !search && top.length > 0 && new Set(top.map(r => r.pos)).size === top.length;
  const remaining = podium ? list.filter(r => r.pos > 3) : list;
  const profile = (r: Row) => setOpen({ reg: r.reg, slot: r.slot });
  const avatar = (r: Row) => r.photo
    ? <img src={photoUrl(r.photo)} alt="" loading="lazy" className="size-full rounded-full object-cover" />
    : <span className="grid size-full place-items-center rounded-full bg-gradient-to-br from-[#f0f7ff] to-[#bdd8ff] font-bold text-[#164589]">{[...r.name][0]}</span>;

  return (
    <SectionLayout title="อันดับ MatchON" trophy subtitle="100 อันดับแรกต่อมือ · ผลงานย้อนหลัง 12 เดือน">
      <div className="mx-auto max-w-3xl space-y-2.5">
        <div className="flex gap-1 rounded-2xl bg-white p-1 shadow-sm" role="group" aria-label="ระดับมือ">
          {LEVELS.map(l => <button key={l} aria-pressed={level === l} onClick={() => setLevel(l)} className={tabStyle(level === l)}>มือ {l}</button>)}
        </div>
        <div className="grid grid-cols-[minmax(104px,1fr)_1.6fr] gap-2">
          <div className="flex rounded-xl bg-white p-0.5 shadow-sm" role="group" aria-label="ประเภทการแข่งขัน">
            {(['singles','doubles'] as const).map(k => <button key={k} aria-pressed={kind === k} onClick={() => setKind(k)} className={tabStyle(kind === k)}>{k === 'singles' ? 'เดี่ยว' : 'คู่'}</button>)}
          </div>
          <label className="relative min-w-0">
            <Search size={16} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" />
            <input type="search" aria-label="ค้นหานักกีฬา" className={searchBox + ' pl-8! text-xs!'} value={q} onChange={e => setQ(e.target.value)} placeholder="ชื่อ / ชื่อเล่น" />
          </label>
        </div>
        {rows === null ? <p role="status" className="py-8 text-center text-sm">กำลังโหลดอันดับ…</p> : err ?
          <button className="w-full rounded-xl bg-white p-4 text-sm text-red-700" onClick={() => { setRows(null); setTick(n => n + 1); }}>โหลดไม่สำเร็จ · ลองอีกครั้ง</button> :
          <section className={panel}>
            <h3 className={bar}>
              <span>มือ {level} · ประเภท{kind === 'singles' ? 'เดี่ยว' : 'คู่'}</span>
              <span aria-live="polite" className="text-xs text-[#f4cd75]">{search ? 'พบ ' : ''}{list.length} คน</span>
            </h3>
            {podium && <div className="grid grid-cols-3 items-end gap-1 bg-[radial-gradient(ellipse_at_center,#244e83,#061d39_76%)] px-2 pt-1 text-white sm:px-6">
              {([2,1,3] as const).map(pos => {
                const r = top.find(item => item.pos === pos);
                if (!r) return <div key={pos} />;
                const metal = pos === 1 ? 'from-[#ffefb5] via-[#ffda70] to-[#e5ab37]' : pos === 2 ? 'from-[#f6faff] via-[#d5deec] to-[#9eacc3]' : 'from-[#ffe0bf] via-[#efb281] to-[#d38a56]';
                return (
                  <button key={pos} onClick={() => profile(r)} aria-label={`อันดับ ${pos} ${r.name} ${r.points} คะแนน`}
                    className="flex min-w-0 flex-col items-center rounded-t-xl hover:bg-white/10 focus-visible:outline-amber-300">
                    {pos === 1 && <Crown className="mb-1 fill-amber-300 text-amber-200" size={22} />}
                    <span className={`rounded-full bg-gradient-to-br p-[3px] shadow-lg ${metal} ${pos === 1 ? 'size-16 text-xl' : 'size-12'}`}>{avatar(r)}</span>
                    <b className="mt-1.5 w-full truncate text-[13px]">{r.nick || r.name}</b>
                    <span className="w-full truncate text-[10px] text-slate-200">{r.nick && r.nick !== r.name ? r.name : 'อันดับ ' + pos}</span>
                    <span className={`mt-2 flex w-full flex-col items-center justify-center rounded-t-xl border-t-2 border-white/60 bg-gradient-to-br text-[#102038] ${metal} ${pos === 1 ? 'h-[72px]' : pos === 2 ? 'h-[58px]' : 'h-[46px]'}`}>
                      <b className="font-display text-xl leading-tight">{pos}</b>
                      <span className="text-[11px] font-bold tabular-nums">{r.points.toLocaleString()} แต้ม</span>
                    </span>
                  </button>
                );
              })}
            </div>}
            {!list.length && <div className="p-6 text-center text-sm text-slate-500">
              <p>{search ? 'ไม่พบชื่อนี้ในอันดับที่เลือก' : 'ยังไม่มีอันดับในรุ่นนี้'}</p>
              {search && <button className="min-h-10 font-bold text-blue-700" onClick={() => setQ('')}>ล้างคำค้น</button>}
            </div>}
            {!!remaining.length && <div className="flex items-center gap-2 bg-slate-100 px-2 py-2 text-[11px] font-semibold text-slate-600">
              <span className="w-9 text-center">อันดับ</span>นักกีฬา<span className="ml-auto pr-6">คะแนน</span>
            </div>}
            {remaining.map(r => <button key={r.reg + ':' + r.slot} onClick={() => profile(r)} className="flex w-full items-center gap-2 border-b border-slate-100 p-2 text-left last:border-0 hover:bg-blue-50">
              <b className={`w-9 shrink-0 text-center text-sm tabular-nums ${r.pos <= 3 ? 'text-amber-700' : 'text-slate-600'}`}>{r.pos}</b>
              <span className="size-9 shrink-0">{avatar(r)}</span>
              <span className="min-w-0 flex-1"><b className="block truncate text-[13px]">{r.name}</b>{r.nick && r.nick !== r.name && <span className="block truncate text-[11px] text-slate-500">{r.nick}</span>}</span>
              <b className="text-sm tabular-nums text-blue-700">{r.points.toLocaleString()}</b><ChevronRight size={15} className="shrink-0 text-slate-400" />
            </button>)}
          </section>}
        {isAdmin && <MergePlayers onChanged={() => setTick(n => n + 1)} />}
        {open && <PlayerProfile target={open} onClose={() => setOpen(null)} />}
      </div>
    </SectionLayout>
  );
}
