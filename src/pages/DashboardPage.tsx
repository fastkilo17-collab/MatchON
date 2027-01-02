import React, { useState } from 'react';
import {
  Activity, CalendarDays, CheckCircle2, ChevronRight, ClipboardList, GitBranch,
  MapPin, PencilLine, ReceiptText, Trophy, UserCheck, Users, Clock3,
} from 'lucide-react';
import { useMatchON } from '../context/MatchONContext';
import type { Match } from '../types/matchon';
import { fmtRange, fmtTime, isByeMatch, peopleCount, STATUS_TH, teamName } from '../utils/bracket';
import { matchQueue } from '../utils/matchQueue';
import { CourtArt } from '../components/CourtDesign';
import { MatchScoreSheet } from '../components/MatchScoreSheet';

const panel = 'overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm';
const shortcuts = [
  ['tournaments', 'จัดการรายการ', PencilLine, 'bg-blue-600 text-white'],
  ['athletes', 'ใบสมัคร', Users, 'bg-sky-50 text-sky-700'],
  ['brackets', 'จัดสาย', GitBranch, 'bg-violet-50 text-violet-700'],
  ['schedule', 'ตารางแข่ง', CalendarDays, 'bg-amber-50 text-amber-700'],
  ['courts', 'เรียกคู่ลงสนาม', MapPin, 'bg-teal-50 text-teal-700'],
  ['live', 'Live Score', Activity, 'bg-red-50 text-red-600'],
] as const;

export function DashboardPage() {
  const { state, activeTournament, setActiveTid, navigate } = useMatchON();
  return (
    <div className="space-y-3 text-[#061d39] md:space-y-4">
      {activeTournament ? <TournamentOverview key={activeTournament.id} /> : (
        <section className="-mx-2.5 bg-[#061d39] p-6 text-white md:mx-0 md:rounded-2xl">
          <h2 className="font-display text-xl font-bold">ภาพรวมระบบ</h2>
          <p className="my-3 text-sm">{state.tournaments.length ? 'เลือกรายการด้านล่างเพื่อดูภาพรวม' : 'สร้างรายการแรกเพื่อเริ่มจัดการแข่งขัน'}</p>
          <button onClick={() => navigate('tournaments')} className="rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold">สร้าง / จัดการรายการ</button>
        </section>
      )}
      <section className={panel}>
        <div className="flex items-center justify-between bg-[#061d39] px-4 text-white">
          <h3 className="text-sm font-bold">รายการทั้งหมด <span className="ml-1 text-[#f4cd75]">{state.tournaments.length}</span></h3>
          <button className="min-h-11 text-xs font-semibold text-[#f4cd75]" onClick={() => navigate('tournaments')}>สร้าง / แก้ไข ›</button>
        </div>
        <div className="max-h-96 divide-y divide-slate-100 overflow-y-auto">
          {state.tournaments.map((t) => {
            const selected = t.id === activeTournament?.id;
            return (
              <div key={t.id} className={`flex items-center gap-2 px-3 ${selected ? 'bg-blue-50' : ''}`}>
                <button aria-pressed={selected} onClick={() => { setActiveTid(t.id); window.scrollTo(0, 0); }}
                  className="flex min-w-0 flex-1 items-center gap-2 py-3 text-left">
                  <Trophy size={16} className={selected ? 'shrink-0 text-blue-600' : 'shrink-0 text-slate-400'} />
                  <span className="min-w-0">
                    <span className="block break-words text-sm font-bold">{t.name}</span>
                    <span className="block text-[11px] text-slate-600">{fmtRange(t.start_date, t.end_date)} · {t.courts} สนาม</span>
                    {t.venue && <span className="block truncate text-[11px] text-slate-500">{t.venue}</span>}
                  </span>
                </button>
                <span className="text-[11px] font-semibold">{STATUS_TH[t.status]}</span>
                <button aria-label={`เปิดจัดการ ${t.name}`} onClick={() => { setActiveTid(t.id); navigate('tournaments'); }}
                  className="grid size-10 shrink-0 place-items-center rounded-xl border border-blue-100 bg-white text-blue-700"><PencilLine size={16} /></button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function TournamentOverview() {
  const { activeTournament: t, tRegistrations, tMatches, tCourts, regMap, catMap, navigate } = useMatchON();
  const [editingMatch, setEditingMatch] = useState<Match | null>(null);
  const [tab, setTab] = useState<Match['status'] | null>(null);
  if (!t) return null;

  const activeRegs = tRegistrations.filter(r => r.status !== 'cancelled' && r.status !== 'rejected');
  const athletesCount = activeRegs.reduce((sum, r) => sum + peopleCount(r), 0);
  const matches = tMatches.filter(m => !isByeMatch(m));
  const { liveMatches, readyQueue, nextMatch } = matchQueue(matches);
  const finished = matches.filter(m => m.status === 'finished').sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  const progress = matches.length ? Math.round(finished.length * 100 / matches.length) : 0;
  const actionTasks = [
    { label: 'ตรวจสลิปโอนเงิน', icon: ReceiptText, count: tRegistrations.filter(r => r.pay_status === 'slip_sent').length,
      onClick: () => navigate('athletes', { filter: 'slip_sent' }) },
    { label: 'อนุมัติใบสมัคร', icon: UserCheck, count: tRegistrations.filter(r => r.status === 'pending').length,
      onClick: () => navigate('athletes', { filter: 'pending' }) },
    { label: 'กำหนดสนามหรือเวลา', icon: Clock3, count: readyQueue.filter(m => !m.court || !m.scheduled_at).length,
      onClick: () => navigate('schedule') },
  ].filter(task => task.count);
  const groups = { live: liveMatches, scheduled: readyQueue, finished };
  const selected = tab ?? (liveMatches.length ? 'live' : readyQueue.length ? 'scheduled' : finished.length ? 'finished' : 'live');
  const tabs = [['live', 'กำลังแข่ง'], ['scheduled', 'รอแข่ง'], ['finished', 'จบแล้ว']] as const;
  const rows = groups[selected];
  const destination = { live: 'courts', scheduled: 'schedule', finished: 'results' } as const;

  return (
    <>
      <section className="-mx-2.5 overflow-hidden bg-[#061d39] px-4 pb-4 text-white md:mx-0 md:rounded-2xl md:px-6">
        <div className="relative -mx-4 px-4 py-3 md:-mx-6 md:px-6">
          <CourtArt />
          <div className="relative w-[76%]">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-[#f4cd75]">
              ภาพรวมผู้ดูแลระบบ <span className="rounded-full bg-white/10 px-2 py-0.5 text-white">{STATUS_TH[t.status]}</span>
            </div>
            <h2 className="my-1 break-words font-display text-xl font-bold leading-snug md:text-2xl">{t.name}</h2>
            <p className="flex items-center gap-1.5 text-xs text-slate-200"><CalendarDays size={13} />{fmtRange(t.start_date,t.end_date)}</p>
          </div>
        </div>
        <div className="grid grid-cols-4 divide-x divide-white/25 text-center">
          {([
            ['ทีมสมัคร', activeRegs.length, 'athletes'],
            ['กำลังแข่ง', liveMatches.length, 'live'],
            ['สนามเปิดใช้', `${tCourts.filter(c => c.status === 'available').length}/${tCourts.length}`, 'courts'],
            ['รอแข่ง', readyQueue.length, 'schedule'],
          ] as const).map(([label, value, route], i) => (
            <button key={label} className="hover:bg-white/10" onClick={() => navigate(route)}>
              <span className={`block font-display text-xl font-bold tabular-nums ${i === 1 ? 'text-[#f4cd75]' : ''}`}>{value}</span>
              <span className="text-[11px]">{label}</span>
            </button>
          ))}
        </div>
        <div className="mt-4 flex justify-between text-[11px] text-slate-200">
          <span>นักกีฬา {athletesCount} คน</span>
          <span>จบแล้ว {finished.length}/{matches.length} แมตช์ <b className="ml-1 text-[#f4cd75]">{progress}%</b></span>
        </div>
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/15"><div className="h-full rounded-full bg-[#f4cd75]" style={{width: progress + '%'}} /></div>
      </section>

      <nav aria-label="ทางลัดผู้ดูแลระบบ" className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        {shortcuts.map(([route, label, Icon, color]) => (
          <button key={route} onClick={() => navigate(route)}
            className={`${panel} flex flex-col items-center justify-center gap-1 py-2 text-[11px] font-semibold hover:border-blue-400 xl:flex-row xl:gap-2 xl:text-xs`}>
            <span className={`grid size-8 place-items-center rounded-xl ${color}`}><Icon size={17} /></span>{label}
          </button>
        ))}
      </nav>

      <div className="grid items-start gap-3 lg:grid-cols-[2fr_3fr]">
        <section className={panel}>
          <h3 className="flex items-center gap-2 bg-[#061d39] px-3 py-2.5 text-sm font-bold text-white">
            <ClipboardList size={16} className="text-[#f4cd75]" />งานที่ต้องทำ
            <span className="ml-auto rounded-md bg-white/10 px-2 py-0.5 text-xs text-[#f4cd75]">{actionTasks.reduce((n, item) => n + item.count, 0)} งาน</span>
          </h3>
          {actionTasks.length ? actionTasks.map(({label, count, icon: Icon, onClick}) => (
            <button key={label} onClick={onClick} className="flex min-h-11 w-full items-center gap-2 border-b border-slate-100 px-3 text-[13px] font-medium last:border-0 hover:bg-blue-50">
              <Icon size={16} className="text-blue-600" />{label}
              <b className="ml-auto rounded-lg bg-amber-50 px-2 py-0.5 text-amber-800">{count}</b><ChevronRight size={15} className="text-slate-400" />
            </button>
          )) : <p className="flex items-center gap-2 p-3 text-xs text-emerald-700"><CheckCircle2 size={16} />ไม่มีงานค้างตรวจสอบ</p>}
        </section>

        <section className={panel}>
          {nextMatch && <button onClick={() => navigate('courts')} className="flex min-h-11 w-full items-center gap-2 bg-gradient-to-r from-amber-100 to-[#f4d68a] px-3 text-xs font-semibold">
            <Users size={16} />แมตช์ถัดไป <b className="max-w-[35%] truncate text-base">{nextMatch.match_no ? '#' + nextMatch.match_no : catMap[nextMatch.category_id]?.name}</b>
            <span className="ml-auto">จัดการสนาม ›</span>
          </button>}
          <div className="flex border-b border-slate-200">
            {tabs.map(([key,label]) => (
              <button key={key} aria-pressed={selected === key} onClick={() => setTab(key)}
                className={`min-h-11 flex-1 border-b-2 text-xs font-semibold ${selected === key ? 'border-blue-600 text-blue-700' : 'border-transparent text-slate-500'}`}>
                {key === 'live' && liveMatches.length > 0 && <span className="mr-1 inline-block size-2 rounded-full bg-red-500" />}
                {label} ({groups[key].length})
              </button>
            ))}
          </div>
          {rows.slice(0, selected === 'live' ? rows.length : 6).map(m => (
            <button key={m.id} onClick={() => setEditingMatch(m)} className="block w-full border-b border-slate-100 px-3 py-2.5 text-left hover:bg-blue-50">
              <div className="mb-1 flex items-center gap-2 text-[11px] text-slate-500">
                <b className="shrink-0 text-blue-700">{m.match_no ? '#' + m.match_no : 'แมตช์'}</b>
                <span className="truncate">{catMap[m.category_id]?.name} · {m.round_label}</span>
                <span className="ml-auto max-w-[50%] shrink-0 truncate">{tCourts.find(c => c.no === m.court)?.name || (m.court ? 'สนาม ' + m.court : 'ยังไม่ระบุสนาม')} {m.scheduled_at && fmtTime(m.scheduled_at)}</span>
              </div>
              {[m.reg_a, m.reg_b].map((id,i) => (
                <div key={i} className="flex items-center gap-2 text-[13px] font-semibold">
                  {id && m.winner === id && <Trophy aria-label="ชนะ" size={13} className="shrink-0 text-amber-600" />}
                  <span className="mr-auto truncate">{teamName(id ? regMap[id] : null)}</span>
                  {m.sets?.map((set,j) => <span key={j} className="w-5 text-right tabular-nums text-slate-600">{set[i]}</span>)}
                  {m.status === 'live' && <b className="w-6 text-right text-base tabular-nums text-blue-700">{i ? m.cur_b : m.cur_a}</b>}
                </div>
              ))}
            </button>
          ))}
          {!rows.length && <p className="pt-4 text-center text-xs text-slate-500">{!matches.length ? 'ยังไม่มีแมตช์ในตาราง' : 'ไม่มีแมตช์ในสถานะนี้'}</p>}
          <button className="min-h-11 w-full text-xs font-semibold text-blue-700" onClick={() => navigate(matches.length ? destination[selected] : 'brackets')}>
            {!matches.length ? 'จัดสายแข่งขัน' : selected === 'live' ? 'จัดการสนาม' : selected === 'scheduled' ? 'ดูตารางทั้งหมด' : 'ดูผลทั้งหมด'} ›
          </button>
        </section>
      </div>
      <MatchScoreSheet match={editingMatch} onClose={() => setEditingMatch(null)} />
    </>
  );
}
