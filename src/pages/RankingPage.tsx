import { useEffect, useState } from 'react';
import { useCatalogState, useCatalogView } from '../lib/catalogView';
import { useMatchON } from '../context/MatchONContext';
import { athletePhotos } from '../lib/athletePhotos';
import { photoUrl, sb } from '../lib/supabase';
import PlayerProfile, { type ProfileRef } from '../components/PlayerProfile';
import MergePlayers from '../components/MergePlayers';

type Row = { level: string; kind: 'singles' | 'doubles'; pos: number; points: number; name: string; nick: string | null; photo: string | null; reg: string; slot: 1 | 2 };
const LEVELS = ['BG', 'N', 'S', 'P', 'C'];
const chip = (on: boolean) => `min-h-[40px] px-3.5 rounded-xl text-sm font-semibold ${on ? 'bg-blue-600 text-white' : 'bg-white border border-slate-200 text-slate-700'}`;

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

  return (
    <div className="max-w-xl mx-auto space-y-3">
      <div>
        <h2 className="font-display text-xl font-bold text-slate-900">อันดับบน MatchON</h2>
        <p className="text-xs text-slate-500">คะแนนจากผลงานรายการ ย้อนหลัง 12 เดือน · แสดง 100 อันดับแรกต่อมือ</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {LEVELS.map((l) => <button key={l} type="button" onClick={() => setLevel(l)} className={chip(level === l)}>มือ {l}</button>)}
      </div>
      <div className="flex gap-2">
        <button type="button" onClick={() => setKind('singles')} className={chip(kind === 'singles')}>เดี่ยว</button>
        <button type="button" onClick={() => setKind('doubles')} className={chip(kind === 'doubles')}>คู่</button>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ค้นหาชื่อ" className="min-w-0 flex-1 min-h-[40px] px-3 rounded-xl border border-slate-200 text-sm" />
      </div>
      {rows === null && <div className="py-8 text-center text-sm text-slate-400">กำลังโหลด…</div>}
      {err && <div className="py-4 text-center text-sm text-rose-600">โหลดอันดับไม่สำเร็จ</div>}
      {rows !== null && !err && !list.length && <div className="py-8 text-center text-sm text-slate-400">ยังไม่มีอันดับ</div>}
      <div className="space-y-2">
        {list.map((r) => (
          <button key={`${r.reg}-${r.slot}`} type="button" onClick={() => setOpen({ reg: r.reg, slot: r.slot })} className="w-full flex items-center gap-3 text-left rounded-2xl bg-white border border-slate-200 px-3 py-2">
            <span className={`w-9 shrink-0 text-center text-lg font-extrabold ${r.pos <= 3 ? 'text-amber-600' : 'text-slate-400'}`}>{r.pos}</span>
            {r.photo ? <img src={photoUrl(r.photo)} alt="" loading="lazy" className="w-10 h-10 rounded-full object-cover bg-slate-100 shrink-0" />
              : <span className="w-10 h-10 rounded-full bg-slate-200 text-slate-500 grid place-items-center text-sm font-bold shrink-0">{[...r.name][0]}</span>}
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold truncate">{r.name}</span>
              {r.nick && r.nick !== r.name && <span className="block text-[11px] text-slate-500 truncate">{r.nick}</span>}
            </span>
            <span className="shrink-0 text-sm font-bold tabular-nums">{r.points}</span>
          </button>
        ))}
      </div>
      {isAdmin && <MergePlayers onChanged={() => setTick((n) => n + 1)} />}
      {open && <PlayerProfile target={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
