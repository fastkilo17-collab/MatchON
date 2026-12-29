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
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-blue-100 text-blue-800 text-xs font-bold px-3 py-1">ระดับมือ {data.level || '-'}</span>
                  {data.level && data.points && (
                    <button type="button" aria-expanded={showLevels} onClick={() => setShowLevels(true)} className="min-h-[36px] rounded-full bg-slate-100 text-slate-700 text-xs font-bold px-3">
                      สะสม {total} คะแนน ⓘ
                    </button>
                  )}
                </div>
              </div>
            </div>
            {profile && !profile.photo_link && (
              <button type="button" onClick={requestLink} className="min-h-[40px] rounded-xl bg-blue-50 text-blue-700 text-xs font-bold px-3">นี่คือฉัน · ขอผูกรูปโปรไฟล์</button>
            )}
            {profile?.photo_link === 'pending' && <p className="text-xs text-amber-700">บัญชีนี้มีคำขอผูกรูปรอผู้ดูแลตรวจสอบ</p>}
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
