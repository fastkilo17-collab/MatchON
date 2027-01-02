import { ChevronDown, Info, Link2, Trophy, UserRound, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ScrollLock } from '../lib/scrollLock';
import { athletePhotos } from '../lib/athletePhotos';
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
  const { isAdmin, toast, profile, reload } = useMatchON();
  const [data, setData] = useState<Data | null>(null);
  const [state, setState] = useState<'load' | 'ok' | 'err'>('load');
  const [tick, setTick] = useState(0);
  const [showLevels, setShowLevels] = useState(false);

  useEffect(() => {
    let alive = true;
    void Promise.all([
      sb.rpc('player_profile', { p_reg: target.reg, p_slot: target.slot }),
      athletePhotos([target.reg]),
    ]).then(([{ data: d, error }, photos]) => {
      if (!alive) return;
      setData(d ? { ...d, photo: photos[target.reg + ':' + target.slot] || d.photo } : null);
      setState(error || !d ? 'err' : 'ok');
    });
    return () => { alive = false; };
  }, [target.reg, target.slot, tick]);

  const requestLink = async () => {
    if (!data || !window.confirm('ยืนยันว่าคุณคือ ' + data.name + ' และต้องการผูกบัญชีนี้กับรูปนักกีฬา?')) return;
    const { error } = await sb.rpc('request_photo_link', { p_reg: target.reg, p_slot: target.slot });
    if (error) { toast(error.message, 'err'); return; }
    await reload();
    toast('ส่งคำขอให้ผู้ดูแลตรวจสอบแล้ว');
  };

  const saveLevel = async (v: string) => {
    const { error } = await sb.rpc('set_player_level', { p_reg: target.reg, p_slot: target.slot, p_level: v });
    if (error) { toast(error.message, 'err'); return; }
    toast('บันทึกระดับมือแล้ว', 'ok');
    setTick((n) => n + 1);
  };

  const all = data?.entries.flatMap((e) => e.matches) || [];
  const count = (r: Match['result']) => all.filter((m) => m.result === r).length;

  const total = data?.points ? Math.max(data.points.singles.points, data.points.doubles.points) : 0;
  const li = LEVELS.indexOf(data?.level || '');

  return createPortal(
    <div role="dialog" aria-label="โปรไฟล์นักกีฬา" onClick={(e) => { e.stopPropagation(); onClose(); }} className="fixed inset-0 z-[210] bg-black/70 flex items-end sm:items-center justify-center sm:p-4">
      <ScrollLock />
      <div onClick={e => e.stopPropagation()} className="court-view max-h-[92dvh] w-full overflow-y-auto overscroll-contain rounded-t-3xl bg-[#edf2fa] pb-[max(16px,env(safe-area-inset-bottom))] text-left text-[#061d39] sm:max-w-lg sm:rounded-3xl">
        <div className="sticky top-0 z-10 flex items-center justify-between bg-[#061d39] px-4 pt-2 text-white">
          <h2 className="flex items-center gap-2 text-sm font-bold"><UserRound size={17} className="text-[#f4cd75]" />โปรไฟล์นักกีฬา</h2>
          <button type="button" aria-label="ปิด" onClick={onClose} className="grid size-10 place-items-center rounded-full bg-white/10"><X size={19} /></button>
        </div>
        {state === 'load' && <p role="status" className="py-8 text-center text-sm">กำลังโหลด…</p>}
        {state === 'err' && <button onClick={() => { setState('load'); setTick(n=>n+1); }} className="w-full py-8 text-center text-sm text-blue-700">โหลดข้อมูลไม่สำเร็จ · ลองอีกครั้ง</button>}
        {state === 'ok' && data && (
          <>
            <div className="bg-[#061d39] px-4 pb-4 pt-3 text-white">
              <div className="flex items-center gap-4">
                <div className="grid size-[72px] shrink-0 place-items-center overflow-hidden rounded-full bg-gradient-to-br from-blue-100 to-blue-300 text-2xl font-bold text-[#061d39] ring-2 ring-[#f4cd75]">
                  {data.photo ? <img src={photoUrl(data.photo)} alt={data.name} className="size-full object-cover" /> : [...data.name][0]}
                </div>
                <div className="min-w-0 [overflow-wrap:anywhere]">
                  <h3 className="font-display text-xl font-bold">{data.name}</h3>
                  {data.nick && data.nick !== data.name && <p className="text-xs text-slate-200">ชื่อเล่น {data.nick}</p>}
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs font-bold">
                    <span className="rounded-lg bg-[#f4cd75] px-2 py-1 text-[#061d39]">มือ {data.level || '–'}</span>
                    {data.level && data.points && <button type="button" aria-expanded={showLevels} disabled={li < 0} onClick={() => setShowLevels(true)} className="flex min-h-9 items-center gap-1">
                      สะสม {total} คะแนน {li >= 0 && <Info size={14} />}
                    </button>}
                  </div>
                </div>
              </div>
              <div className="mt-4 grid grid-cols-4 divide-x divide-white/20 text-center">
                {[['แข่ง',all.length],['ชนะ',count('win')],['แพ้',count('lose')],['อัตราชนะ',all.length ? Math.round(count('win') * 100 / all.length) + '%' : '–']].map(([k,v]) => (
                  <div key={k}><b className={`block font-display text-lg tabular-nums ${k === 'อัตราชนะ' ? 'text-[#f4cd75]' : ''}`}>{v}</b><span className="text-[11px] text-slate-200">{k}</span></div>
                ))}
              </div>
              {!!count('draw') && <div className="mt-2 text-center text-xs">เสมอ {count('draw')} แมตช์</div>}
            </div>
            <div className="space-y-3 px-3 pt-3">
              <section className="overflow-hidden rounded-2xl border border-amber-200 bg-gradient-to-r from-amber-50 to-white">
                <h3 className="flex items-center gap-2 px-3 pt-3 text-sm font-bold"><Trophy size={16} className="text-amber-600" />MatchON Ranking</h3>
                {!data.rank?.length && <p className="p-3 text-xs text-slate-500">ยังไม่มีอันดับ</p>}
                {data.rank?.map(r => (
                  <div key={r.level+r.kind} className="mx-3 flex items-center justify-between gap-3 border-b border-amber-100 py-2 last:border-0">
                    <div><b className="text-sm">{r.kind === 'singles' ? 'เดี่ยว' : 'คู่'} · มือ {r.level}</b>
                      <p className="text-[11px] text-slate-600">{r.points} คะแนนผลงานใน 12 เดือน</p></div>
                    <div className="shrink-0 text-right"><b className="font-display text-xl text-amber-700">#{r.pos}</b><p className="text-[11px] text-slate-500">จาก {r.total} คน</p></div>
                  </div>
                ))}
              </section>
              {profile && !profile.photo_link && <button type="button" onClick={requestLink} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 text-xs font-bold text-white"><Link2 size={16} />นี่คือฉัน · ขอผูกรูปโปรไฟล์</button>}
              {profile?.photo_link === 'pending' && <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-800">บัญชีนี้มีคำขอผูกรูปรอผู้ดูแลตรวจสอบ</p>}
              {isAdmin && <label className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-1.5 text-xs font-semibold">
                แก้ระดับมือ (ผู้ดูแล)
                <select value="" onChange={e => e.target.value && void saveLevel(e.target.value === 'auto' ? '' : e.target.value)}
                  className="min-h-10 min-w-0 max-w-[55%] rounded-lg border border-slate-200 bg-slate-50 px-2 text-xs">
                  <option value="">เลือก…</option>
                  <option value="auto">อัตโนมัติ (จากรายการแรก)</option>
                  {LEVELS.map(v => <option key={v} value={v}>{v}</option>)}
                </select>
              </label>}
              <h3 className="flex items-center justify-between text-sm font-bold">ประวัติการแข่งขัน <span className="text-xs font-medium text-slate-500">{all.length} แมตช์</span></h3>
              {!data.entries.length && <p className="p-4 text-center text-xs text-slate-500">ยังไม่มีรายการที่ได้สิทธิ์แข่ง</p>}
              {data.entries.map((e,i) => (
                <details key={i} open={i === 0} className="group overflow-hidden rounded-2xl bg-white shadow-sm">
                  <summary className="flex min-h-12 cursor-pointer items-center justify-between gap-2 bg-[#061d39] px-3 py-2 text-white">
                    <span className="min-w-0 [overflow-wrap:anywhere]">
                      <b className="block text-sm">{e.tournament}</b>
                      {e.test && <span className="block text-[11px] text-amber-200">รายการทดสอบ · ไม่นับคะแนน</span>}
                      <span className="text-[11px] text-slate-200">{[thDate(e.date),e.category,e.partner && 'คู่กับ ' + e.partner].filter(Boolean).join(' · ')}</span>
                    </span>
                    <ChevronDown size={16} className="shrink-0 text-[#f4cd75] transition-transform group-open:rotate-180" />
                  </summary>
                  {!e.matches.length && <p className="p-3 text-xs text-slate-500">ยังไม่มีผลการแข่ง</p>}
                  {e.matches.map((m,j) => (
                    <div key={j} className="flex items-center gap-2 border-b border-slate-100 px-3 py-2 text-xs last:border-0">
                      <span className={`shrink-0 rounded-md px-1.5 py-1 text-[11px] font-bold ${RESULT[m.result][1]}`}>{RESULT[m.result][0]}</span>
                      <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                        <div className="font-semibold">พบ {m.opp}</div>
                        {m.label && <div className="text-[11px] text-slate-500">{m.label}</div>}
                      </div>
                      <div className="max-w-[47%] text-right tabular-nums">
                        <div className="flex flex-wrap justify-end gap-1">{m.sets.map(([a,b],k) => <b key={k} className="whitespace-nowrap rounded bg-slate-100 px-1 py-0.5 text-[11px]">{a}-{b}</b>)}</div>
                        {m.delta != null && <div className={`mt-1 text-[11px] ${m.delta > 0 ? 'text-emerald-700' : m.delta < 0 ? 'text-rose-700' : 'text-slate-500'}`}>{m.delta > 0 ? '+' : ''}{m.delta} คะแนน</div>}
                      </div>
                    </div>
                  ))}
                </details>
              ))}
            </div>
          </>
        )}
      </div>
      {showLevels && li >= 0 && (
        <div role="dialog" aria-label="ตารางคะแนนเลื่อนระดับ" onClick={(e) => { e.stopPropagation(); setShowLevels(false); }} className="fixed inset-0 z-[220] bg-black/60 grid place-items-center p-4">
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-xs rounded-2xl bg-white p-4 space-y-3 text-slate-800">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">ตารางคะแนนเลื่อนระดับ</h3>
              <button type="button" aria-label="ปิด" onClick={() => setShowLevels(false)} className="w-11 h-11 rounded-full bg-slate-100">✕</button>
            </div>
            <table className="w-full text-sm">
              <thead><tr className="text-xs text-slate-500"><th className="text-left py-1">ระดับมือ</th><th className="text-right py-1">สะสมครบ (คะแนน)</th></tr></thead>
              <tbody>
                {LEVELS.map((v, i) => (
                  <tr key={v} className={i === li ? 'bg-blue-100 font-bold' : 'border-t border-slate-100'}>
                    <td className="py-2 pl-2">{v}{i === li && ' (ปัจจุบัน)'}</td>
                    <td className="py-2 pr-2 text-right tabular-nums">{i === 0 ? 'เริ่มต้น 100' : (i + 1) * 100}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="text-sm font-semibold">{li < 4 ? `สะสม ${total} คะแนน · อีก ${Math.max(0, (li + 2) * 100 - total)} คะแนน เลื่อนเป็น ${LEVELS[li + 1]}` : `สะสม ${total} คะแนน · ระดับสูงสุดแล้ว`}</div>
            <p className="text-xs text-slate-500">ใช้คะแนนที่สูงกว่าระหว่างเดี่ยวและคู่ ชนะ +10 แพ้ −10 (±5 ตามมือคู่แข่ง) เลื่อนแล้วไม่ลดอัตโนมัติ ไม่นับรายการทดสอบ</p>
          </div>
        </div>
      )}
    </div>,
    document.body,
  );
}
