import React, { useState } from 'react';
import { CalendarDays, ChevronDown, History, MapPin, Settings, Ticket } from 'lucide-react';
import { ProfilePhoto } from '../components/ProfilePhoto';
import { useMatchON } from '../context/MatchONContext';
import { AthleteCard, AthleteSheet } from '../components/AthleteSheet';
import { LineLoginCard } from '../components/AuthDialog';
import { fmtDate, fmtTime, teamName } from '../utils/bracket';
import type { Registration } from '../types/matchon';

/** ข้อมูลของฉัน: โปรไฟล์ + ใบสมัครของฉัน + แมตช์ที่กำลังจะแข่ง */
export function MePage() {
  const { state, profile, navigate } = useMatchON();
  const [open, setOpen] = useState<Registration | null>(null);
  const [fold, setFold] = useState<Record<string, boolean>>({});
  const mine = state.registrations.filter((r) => r.is_mine && r.status !== 'cancelled');
  if (!profile && !mine.length) return <LineLoginCard why="เข้าสู่ระบบเพื่อดูข้อมูลของคุณ ใบสมัคร และแมตช์ที่จะแข่ง" />;
  const catMap = Object.fromEntries(state.categories.map((c) => [c.id, c]));
  const tName = (id: string) => state.tournaments.find((t) => t.id === id)?.name || '';
  const regMap = Object.fromEntries(state.registrations.map((r) => [r.id, r]));
  const myIds = new Set(mine.map((r) => r.id));
  const next = state.matches
    .filter((m) => m.status !== 'finished' && ((m.reg_a && myIds.has(m.reg_a)) || (m.reg_b && myIds.has(m.reg_b))))
    .sort((a, b) => (a.scheduled_at || '9').localeCompare(b.scheduled_at || '9'));
  // ประวัติการแข่ง: แมตช์ที่จบแล้วของทุกใบสมัครของฉัน (ไม่นับบาย/แมตช์ที่ไม่มีคู่แข่ง)
  const done = state.matches
    .filter((m) => m.status === 'finished' && m.reg_a && m.reg_b && (myIds.has(m.reg_a) || myIds.has(m.reg_b)))
    .sort((a, b) => (b.updated_at || '').localeCompare(a.updated_at || ''));
  const results = done.map((m) => {
    const meIsA = !!m.reg_a && myIds.has(m.reg_a);
    const myId = (meIsA ? m.reg_a : m.reg_b) as string;
    const oppId = (meIsA ? m.reg_b : m.reg_a) as string;
    const won = m.winner === myId;
    const sets = m.sets.map(([a, b]) => (meIsA ? `${a}-${b}` : `${b}-${a}`)).join(' , ');
    return { m, won, lost: !!m.winner && !won, opp: regMap[oppId], sets };
  });
  const nW = results.filter((x) => x.won).length;
  const nL = results.filter((x) => x.lost).length;
  const rate = nW + nL ? Math.round((nW * 100) / (nW + nL)) : 0;
  const byTour = Object.entries(
    results.reduce<Record<string, typeof results>>((acc, x) => {
      (acc[x.m.tournament_id] ||= []).push(x);
      return acc;
    }, {}),
  );
  const role = profile?.role === 'super_admin' ? 'ผู้ดูแลระบบ' : state.role === 'organizer' ? 'ผู้จัดการแข่งขัน' : 'นักกีฬา / ผู้ชม';
  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <section className="bg-white border border-slate-200/80 rounded-2xl p-5 flex items-center gap-4">
        <ProfilePhoto key={profile?.id} />
        <div className="min-w-0 flex-1">
          <div className="text-lg font-extrabold text-slate-900 truncate">{profile?.display_name || 'ผู้ใช้'}</div>
          <div className="text-xs text-slate-500">{role}{profile?.phone ? ` · ${profile.phone}` : ''}</div>
        </div>
        <button type="button" onClick={() => navigate('settings')} className="shrink-0 inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl bg-slate-100 hover:bg-blue-50 text-slate-700 text-xs font-semibold">
          <Settings className="w-4 h-4" /> โปรไฟล์
        </button>
      </section>

      {profile && <p className="text-xs text-slate-600 px-1">{profile.photo_link === 'approved' ? 'ผูกรูปกับทะเบียนนักกีฬาแล้ว' : profile.photo_link === 'pending' ? 'รอผู้ดูแลยืนยันการผูกรูปนักกีฬา' : 'เปิดใบสมัครที่ยืนยันแล้ว เลือกโปรไฟล์ข้างชื่อตัวเอง แล้วกด “นี่คือฉัน” เพื่อผูกรูปกับทะเบียนนักกีฬา'}</p>}

      <section className="space-y-2">
        <h3 className="font-display text-base font-bold text-slate-900 px-1">แมตช์ที่กำลังจะแข่ง</h3>
        {next.length ? (
          <div className="bg-white border border-slate-200/80 rounded-2xl divide-y divide-slate-100">
            {next.slice(0, 8).map((m) => (
              <div key={m.id} className="px-4 py-3 space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span className="truncate">{tName(m.tournament_id)} · {catMap[m.category_id]?.name} · {m.round_label}</span>
                  <span className="shrink-0 font-semibold text-slate-700 tabular-nums">{m.scheduled_at ? `${fmtDate(m.scheduled_at)} ${fmtTime(m.scheduled_at)}` : 'รอจัดเวลา'}</span>
                </div>
                <div className="text-sm font-bold text-slate-900 truncate">{teamName(m.reg_a ? regMap[m.reg_a] : null)} <span className="text-slate-400 font-normal">vs</span> {teamName(m.reg_b ? regMap[m.reg_b] : null)}</div>
                {m.court && <div className="flex items-center gap-1 text-xs text-slate-500"><MapPin className="w-3.5 h-3.5" /> สนาม {m.court}</div>}
              </div>
            ))}
          </div>
        ) : (
          <div className="bg-white border border-slate-200/80 rounded-2xl p-6 text-center text-xs text-slate-400 flex flex-col items-center gap-1"><CalendarDays className="w-5 h-5" />ยังไม่มีแมตช์ที่รอแข่ง</div>
        )}
      </section>

      <section className="space-y-2">
        <h3 className="font-display text-base font-bold text-slate-900 px-1 flex items-center gap-1.5"><History className="w-4 h-4 text-slate-500" /> ประวัติการแข่ง</h3>
        <div className="grid grid-cols-4 gap-1.5">
          {([
            ['แข่ง', nW + nL, 'bg-slate-100 text-slate-800'],
            ['ชนะ', nW, 'bg-emerald-100 text-emerald-800'],
            ['แพ้', nL, 'bg-red-100 text-red-700'],
            ['ชนะ %', `${rate}%`, 'bg-sky-100 text-sky-800'],
          ] as const).map(([l, v, c]) => (
            <div key={l} className={`rounded-xl px-2 py-1.5 text-center ${c}`}>
              <div className="text-base font-extrabold tabular-nums leading-tight">{v}</div>
              <div className="text-[10px] font-semibold opacity-80">{l}</div>
            </div>
          ))}
        </div>
        {nW + nL > 0 && (
          <div className="h-1.5 rounded-full bg-red-200 overflow-hidden" aria-hidden="true"><div className="h-full bg-emerald-500" style={{ width: `${rate}%` }} /></div>
        )}
        {byTour.length ? (
          <div className="space-y-1.5">
            {byTour.map(([tid, list]) => {
              const w = list.filter((x) => x.won).length;
              const l = list.filter((x) => x.lost).length;
              const closed = !!fold[tid];
              return (
                <div key={tid} className="bg-white border border-slate-200/80 rounded-xl overflow-hidden">
                  <button type="button" onClick={() => setFold((f) => ({ ...f, [tid]: !f[tid] }))} className="w-full min-h-[40px] px-3 flex items-center gap-2 text-left bg-slate-50">
                    <span className="flex-1 min-w-0 truncate text-xs font-bold text-slate-900">{tName(tid) || 'รายการแข่งขัน'}</span>
                    <span className="shrink-0 text-[11px] font-bold px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800 tabular-nums">ชนะ {w}</span>
                    <span className="shrink-0 text-[11px] font-bold px-1.5 py-0.5 rounded-md bg-red-100 text-red-700 tabular-nums">แพ้ {l}</span>
                    <ChevronDown className={`w-4 h-4 shrink-0 text-slate-400 transition-transform ${closed ? '' : 'rotate-180'}`} />
                  </button>
                  {!closed && (
                    <div className="divide-y divide-slate-100">
                      {list.map(({ m, won, lost, opp, sets }) => (
                        <div key={m.id} className={`px-3 py-2 flex items-center gap-2 border-l-4 ${won ? 'border-emerald-500' : lost ? 'border-red-400' : 'border-slate-300'}`}>
                          <div className="min-w-0 flex-1">
                            <div className="text-[11px] text-slate-500 truncate">{catMap[m.category_id]?.name} · {m.round_label}{m.match_no ? ` · #${m.match_no}` : ''}</div>
                            <div className="text-xs font-semibold text-slate-900 truncate">พบ {teamName(opp)}</div>
                            {sets && <div className="text-[11px] text-slate-500 tabular-nums">{sets}</div>}
                          </div>
                          <span className={`shrink-0 text-[11px] font-extrabold px-2 py-0.5 rounded-md ${won ? 'bg-emerald-600 text-white' : lost ? 'bg-red-500 text-white' : 'bg-slate-200 text-slate-600'}`}>{won ? 'ชนะ' : lost ? 'แพ้' : 'จบ'}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="bg-white border border-slate-200/80 rounded-xl p-4 text-center text-xs text-slate-400">ยังไม่มีแมตช์ที่แข่งจบ</div>
        )}
      </section>

      <section className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <h3 className="font-display text-base font-bold text-slate-900">ใบสมัครของฉัน ({mine.length})</h3>
          <button type="button" onClick={() => navigate('my')} className="inline-flex items-center gap-1 text-xs font-bold text-blue-700 min-h-[36px]"><Ticket className="w-4 h-4" /> ชำระเงิน/สถานะ</button>
        </div>
        {mine.length ? (
          <div className="bg-white border border-slate-200/80 rounded-2xl divide-y divide-slate-100 overflow-hidden">
            {mine.map((r) => (
              <AthleteCard key={r.id} r={r} cat={catMap[r.category_id]} onOpen={() => setOpen(r)} />
            ))}
          </div>
        ) : (
          <div className="bg-white border border-slate-200/80 rounded-2xl p-6 text-center text-xs text-slate-400">ยังไม่มีใบสมัคร</div>
        )}
      </section>
      <AthleteSheet reg={open} onClose={() => setOpen(null)} />
    </div>
  );
}
