import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ScrollLock } from '../lib/scrollLock';
import { photoUrl, sb } from '../lib/supabase';
import { useMatchON } from '../context/MatchONContext';

export type ProfileRef = { reg: string; slot: 1 | 2 };

type Match = { label: string | null; opp: string; sets: [number, number][]; result: 'win' | 'lose' | 'draw'; delta: number | null };
type Entry = { tournament: string; date: string | null; category: string; test: boolean; partner: string | null; matches: Match[] };
type Data = { name: string; nick: string | null; photo: string | null; level: string | null; points: Record<'singles' | 'doubles', { points: number; games: number }> | null; entries: Entry[]; rank?: { level: string; kind: 'singles' | 'doubles'; points: number; pos: number; total: number }[] };
const LEVELS = ['BG', 'N', 'S', 'P', 'C'];

const RESULT = {
  win: ['ชนะ', 'bg-emerald-100 text-emerald-700'],
  lose: ['แพ้', 'bg-rose-100 text-rose-700'],
  draw: ['เสมอ', 'bg-slate-200 text-slate-600'],
} as const;

const thDate = (d: string | null) => (d ? new Date(`${d}T00:00:00`).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' }) : '');

export default function PlayerProfile({ target, onClose }: { target: ProfileRef; onClose: () => void }) {
  const { isAdmin, toast } = useMatchON();
  const [data, setData] = useState<Data | null>(null);
  const [state, setState] = useState<'load' | 'ok' | 'err'>('load');
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let alive = true;
    void sb.rpc('player_profile', { p_reg: target.reg, p_slot: target.slot }).then(({ data: d, error }) => {
      if (!alive) return;
      setData((d as Data) || null);
      setState(error || !d ? 'err' : 'ok');
    });
    return () => { alive = false; };
  }, [target.reg, target.slot, tick]);

  const saveLevel = async (v: string) => {
    const { error } = await sb.rpc('set_player_level', { p_reg: target.reg, p_slot: target.slot, p_level: v });
    if (error) { toast(error.message, 'err'); return; }
    toast('บันทึกระดับมือแล้ว', 'ok');
    setTick((n) => n + 1);
  };

  const all = data?.entries.flatMap((e) => e.matches) || [];
  const count = (r: Match['result']) => all.filter((m) => m.result === r).length;

  return createPortal(
    <div role="dialog" aria-label="โปรไฟล์นักกีฬา" onClick={(e) => { e.stopPropagation(); onClose(); }} className="fixed inset-0 z-[210] bg-black/70 flex items-end sm:items-center justify-center sm:p-4">
      <ScrollLock />
      <div onClick={(e) => e.stopPropagation()} className="w-full sm:max-w-md max-h-[90vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-white p-4 space-y-3 text-left text-slate-800">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-500">โปรไฟล์นักกีฬา</h2>
          <button type="button" aria-label="ปิด" onClick={onClose} className="w-11 h-11 rounded-full bg-slate-100 text-lg">✕</button>
        </div>
        {state === 'load' && <div className="py-8 text-center text-sm text-slate-400">กำลังโหลด…</div>}
        {state === 'err' && <div className="py-8 text-center text-sm text-slate-500">โหลดข้อมูลไม่สำเร็จ</div>}
        {state === 'ok' && data && (
          <>
            <div className="flex items-center gap-3">
              {data.photo ? (
                <img src={photoUrl(data.photo)} alt={data.name} className="w-20 h-20 rounded-full object-cover bg-slate-100 shrink-0" />
              ) : (
                <span className="w-20 h-20 rounded-full bg-slate-200 text-slate-500 grid place-items-center text-2xl font-bold shrink-0">{[...data.name][0]}</span>
              )}
              <div className="min-w-0">
                <div className="text-lg font-bold break-words">{data.name}</div>
                {data.nick && <div className="text-sm text-slate-500">ชื่อเล่น {data.nick}</div>}
                <div className="mt-1 inline-block rounded-full bg-blue-100 text-blue-800 text-xs font-bold px-3 py-1">ระดับมือ {data.level || '-'}</div>
              </div>
            </div>
            {isAdmin && (
              <label className="flex items-center gap-2 text-xs text-slate-500">
                แก้ระดับมือ (ผู้ดูแล)
                <select value="" onChange={(e) => e.target.value && void saveLevel(e.target.value === 'auto' ? '' : e.target.value)} className="min-h-[40px] rounded-xl border border-slate-200 px-2 text-sm">
                  <option value="">เลือก…</option>
                  <option value="auto">อัตโนมัติ (จากรายการแรก)</option>
                  {LEVELS.map((v) => <option key={v} value={v}>{v}</option>)}
                </select>
              </label>
            )}
            <h3 className="text-sm font-bold">MatchON Ranking</h3>
            {!data.rank?.length && <div className="text-sm text-slate-400">ยังไม่มีอันดับ</div>}
            {!!data.rank?.length && (
              <div className="space-y-2">
                {data.rank.map((r) => (
                  <div key={r.level + r.kind} className="flex items-center justify-between gap-3 rounded-xl bg-amber-50 border border-amber-200 px-3 py-2">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold">{r.kind === 'singles' ? 'เดี่ยว' : 'คู่'} · มือ {r.level}</div>
                      <div className="text-[11px] text-slate-500">{r.points} คะแนนผลงาน (12 เดือน)</div>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="text-xl font-bold text-amber-700">#{r.pos}</div>
                      <div className="text-[11px] text-slate-500">จาก {r.total} คน</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
            {data.points && data.level && (
              <div className="grid grid-cols-2 gap-2">
                {([['singles', 'คะแนนเดี่ยว'], ['doubles', 'คะแนนคู่']] as const).map(([k, title]) => {
                  const p = data.points![k];
                  const i = LEVELS.indexOf(data.level!);
                  const base = (i + 1) * 100;
                  const up = i < 4 && p.points >= base + 100;
                  const down = i > 0 && p.points < base - 20;
                  return (
                    <div key={k} className="rounded-xl bg-blue-50 p-2 text-center">
                      <div className="text-xl font-bold text-blue-800">{p.points}</div>
                      <div className="text-[11px] text-slate-500">{title} · {p.games} แมตช์</div>
                      {(up || down) && <div className={`text-[11px] font-bold ${up ? 'text-emerald-700' : 'text-rose-700'}`}>ถึงเกณฑ์{up ? `เลื่อนเป็น ${LEVELS[i + 1]}` : `ลดเป็น ${LEVELS[i - 1]}`} (รอผู้ดูแลยืนยัน)</div>}
                    </div>
                  );
                })}
              </div>
            )}
            <div className="grid grid-cols-4 gap-2 text-center">
              {[['แข่ง', all.length], ['ชนะ', count('win')], ['แพ้', count('lose')], ['อัตราชนะ(%)', all.length ? Math.round((count('win') * 100) / all.length) : '-']].map(([k, v]) => (
                <div key={k} className="rounded-xl bg-slate-50 py-2">
                  <div className="text-lg font-bold">{v}</div>
                  <div className="text-[11px] text-slate-500">{k}</div>
                </div>
              ))}
            </div>
            <h3 className="text-sm font-bold">ประวัติการแข่ง</h3>
            {!data.entries.length && <div className="text-sm text-slate-400">ยังไม่มีรายการที่ได้สิทธิ์แข่ง</div>}
            {data.entries.map((e, i) => (
              <div key={i} className="rounded-xl border border-slate-200 p-3 space-y-2">
                <div>
                  <div className="text-sm font-semibold">{e.tournament}{e.test && <span className="ml-1 text-[11px] font-normal text-amber-600">(ทดสอบ ไม่นับคะแนน)</span>}</div>
                  <div className="text-xs text-slate-500">{[thDate(e.date), e.category, e.partner && `คู่กับ ${e.partner}`].filter(Boolean).join(' · ')}</div>
                </div>
                {!e.matches.length && <div className="text-xs text-slate-400">ยังไม่มีผลการแข่ง</div>}
                {e.matches.map((m, j) => (
                  <div key={j} className="flex items-start gap-2 text-xs">
                    <span className={`shrink-0 rounded-md px-1.5 py-0.5 font-bold ${RESULT[m.result][1]}`}>{RESULT[m.result][0]}</span>
                    <div className="min-w-0 flex-1">
                      <div className="break-words">พบ {m.opp}</div>
                      {m.label && <div className="text-slate-400">{m.label}</div>}
                    </div>
                    <div className="shrink-0 text-right tabular-nums">
                      <div className="font-semibold">{m.sets.map((s) => `${s[0]}-${s[1]}`).join(', ')}</div>
                      {m.delta != null && <div className="text-slate-400">{m.delta > 0 ? `+${m.delta}` : m.delta} คะแนน</div>}
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
