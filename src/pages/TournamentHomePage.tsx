import React from 'react';
import {
  Activity, ArrowRight, ChevronDown, Clock3, Maximize2, CalendarDays, ClipboardCheck, Edit3, GitBranch, ListChecks, MapPin, Trophy, Users,
} from 'lucide-react';
import { useMatchON } from '../context/MatchONContext';
import { PosterSlider, PosterZoom, ShareButton, Linkify, LiveButton } from '../components/UiKit';
import type { NavRoute } from '../types/matchon';
import { isByeMatch, fmtRange, tourStage } from '../utils/bracket';
import { OrganizerLink } from '../components/Organizer';
import { StageBadge, ModelButton } from '../components/TourCard';

function Kpi({ label, value, tone = 'slate' }: { label: string; value: number; tone?: 'slate' | 'blue' }) {
  const c = { slate: 'text-slate-900', blue: 'text-blue-600' }[tone];
  return (
    <div>
      <div className={`font-display text-2xl font-bold leading-none tabular-nums ${c}`}>{value}</div>
      <div className="mt-1 text-xs font-medium text-slate-500">{label}</div>
    </div>
  );
}

export function TournamentHomePage() {
  const { activeTournament: t, tCategories, tRegistrations, tMatches, tCourts, navigate, state, toast } = useMatchON();
  const [zoom, setZoom] = React.useState(0);
  if (!t) {
    return <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">ยังไม่มีรายการแข่งขัน</div>;
  }
  const live = tRegistrations.filter((r) => r.status !== 'cancelled' && r.status !== 'rejected');
  const by = (s: string) => tRegistrations.filter((r) => r.status === s).length;
  const done = tMatches.filter((m) => m.status === 'finished' && !isByeMatch(m)).length;
  const total = tMatches.filter((m) => !isByeMatch(m)).length;
  const liveNow = tMatches.filter((m) => m.status === 'live').length;
  const isMgr = state.role === 'organizer';

  const menu: Array<{ id: NavRoute; label: string; icon: React.ComponentType<{ className?: string }>; show?: boolean }> = [
    { id: 'register', label: 'สมัครแข่งขัน', icon: ClipboardCheck, show: t.status === 'open' },
    { id: 'athletes', label: 'นักกีฬา', icon: Users },
    { id: 'brackets', label: 'สายแข่งขัน', icon: GitBranch },
    { id: 'schedule', label: 'ตารางแข่ง', icon: CalendarDays },
    { id: 'live', label: 'Live Score', icon: Activity },
    { id: 'results', label: 'ผลการแข่งขัน', icon: Trophy },
    { id: 'info', label: 'ข้อมูลรายการ', icon: Edit3, show: isMgr },
    { id: 'cats', label: 'จัดการรุ่นการแข่งขัน', icon: ListChecks, show: isMgr },
    { id: 'mine', label: 'รายการของฉัน', icon: Trophy, show: isMgr },
    { id: 'courts', label: 'จัดการสนาม', icon: MapPin, show: isMgr },
  ];

  const posters = t.posters && t.posters.length ? t.posters : t.poster ? [t.poster] : [];

  const stage = tourStage(t, state.matches);
  const primary = stage === 'live' ? 'live' : stage === 'finished' ? 'results' : stage === 'open' ? 'register' : stage === 'draft' && isMgr ? 'info' : 'schedule';
  const action = menu.find((m) => m.id === primary)!;
  const ActionIcon = action.icon;
  const management = menu.filter((m) => ['info', 'cats', 'mine', 'courts'].includes(m.id) && m.id !== primary);
  const shortcuts = menu.filter((m) => m.show !== false && m.id !== primary && !management.includes(m));
  const progress = total ? Math.round((done / total) * 100) : 0;

  return (
    <div className="space-y-6 [overflow-wrap:anywhere]">
      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className={`relative isolate grid ${posters.length ? 'grid-cols-[minmax(0,1fr)_auto]' : 'grid-cols-1'} items-center gap-x-4 gap-y-3 overflow-hidden bg-[#081936] p-4 text-white sm:p-6 lg:gap-x-8 lg:p-8`} style={{ backgroundImage: 'radial-gradient(ellipse at 105% 10%, #237cff 0%, #1346b2 30%, transparent 74%)' }}>
          <svg aria-hidden="true" viewBox="0 0 340 440" className="pointer-events-none absolute -right-32 -z-10 lg:-right-12 h-[165%] -rotate-[28deg] text-white/15" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M20 0v440M45 0v440M295 0v440M320 0v440M20 70h300M20 220h300M20 370h300M170 0v70m0 300v70" />
            <path d="M4 50v130m328 40v170" stroke="#7dd3fc" opacity=".45" strokeWidth="5" />
          </svg>
          <div className="col-span-full flex flex-wrap items-center gap-2 lg:col-span-1">
            <StageBadge t={t} className="min-h-7" />
            <LiveButton url={t.live_url} title={t.name} />
            <div className="ml-auto"><ShareButton tid={t.id} name={t.name} short={t.short_link} iconOnly onDone={(m) => toast(m)} /></div>
          </div>
          <div className="col-start-1 row-start-2 min-w-0 space-y-3">
            <h2 className="font-display text-[clamp(1.25rem,5.6vw,2rem)] font-extrabold leading-[1.18] text-balance lg:text-4xl">{t.name}</h2>
            <div className="space-y-1.5 text-xs leading-relaxed sm:text-sm">
              <div className="flex items-start gap-2 font-bold"><CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-[#85d9ff]" />{fmtRange(t.start_date, t.end_date) || 'ยังไม่กำหนดวัน'}</div>
              <div className="flex items-start gap-2 text-pretty text-[#dbeafe]"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#85d9ff]" />{t.venue || 'ไม่ระบุสนาม'}</div>
            </div>
          </div>
          {posters.length > 0 && (
            <div className="relative col-start-2 row-start-2 w-[26vw] max-w-36 min-w-0 justify-self-end overflow-hidden rounded-xl border border-white/40 shadow-xl lg:row-start-1 lg:row-span-3 lg:w-48 lg:max-w-none [&>div]:bg-black/25 [&_button]:aspect-[3/4] [&_img]:h-full">
              <PosterSlider images={posters} onZoom={(i) => setZoom(i + 1)} />
              <Maximize2 className="pointer-events-none absolute right-1 top-1 h-6 w-6 rounded-md bg-black/60 p-1.5" />
            </div>
          )}
          <div className="col-span-full row-start-3 space-y-2 pt-1 lg:col-span-1">
            {t.reg_deadline && <div className="flex items-center gap-2 text-xs text-[#dbeafe]"><Clock3 className="h-4 w-4 shrink-0" />ปิดรับสมัคร {fmtRange(t.reg_deadline.slice(0, 10), t.reg_deadline.slice(0, 10))}{t.reg_deadline.length > 10 ? ` ${t.reg_deadline.slice(11, 16)} น.` : ''}</div>}
            <button type="button" onClick={() => navigate(action.id)} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-white px-5 font-bold text-blue-700 shadow-sm transition hover:bg-blue-50 lg:w-fit">
              <ActionIcon className="h-5 w-5" />{primary === 'live' ? 'ดูคะแนนสด' : action.label}<ArrowRight className="ml-1 h-4 w-4" />
            </button>
          </div>
        </div>
        <div className="grid grid-cols-4 divide-x divide-slate-200 py-4 text-center" aria-label="ภาพรวม">
          <Kpi label="รุ่นแข่งขัน" value={tCategories.length} tone="blue" />
          <Kpi label="ทีมที่สมัคร" value={live.length} />
          <Kpi label="สนาม" value={tCourts.length || t.courts} />
          <Kpi label="แมตช์" value={total} />
        </div>
        {total > 0 && (
          <div className="mx-4 border-t border-slate-100 py-3 sm:mx-6">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-1 text-xs font-semibold text-slate-600">
              <span>แข่งแล้ว {done} / {total} แมตช์ · {progress}%</span>
              <span className={liveNow ? 'text-red-600' : ''}>กำลังแข่ง {liveNow} แมตช์</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-blue-600" style={{ width: progress + '%' }} /></div>
          </div>
        )}
      </section>

      <nav aria-label="เมนูด่วน" className={`grid gap-2 sm:gap-3 ${shortcuts.length === 4 ? 'grid-cols-4' : 'grid-cols-5'}`}>
        {shortcuts.map((m) => {
          const Icon = m.icon;
          return (
            <button key={m.id} type="button" onClick={() => navigate(m.id)} className="flex flex-col items-center gap-2 rounded-2xl border border-slate-200 bg-white py-3 text-[11px] font-semibold text-slate-800 transition hover:border-blue-300 hover:bg-blue-50 sm:text-sm lg:flex-row lg:justify-center">
              <span className={`rounded-xl p-2 ${m.id === 'live' ? 'bg-red-50 text-red-600' : m.id === 'results' ? 'bg-amber-50 text-amber-600' : m.id === 'register' ? 'bg-emerald-50 text-emerald-700' : 'bg-blue-50 text-blue-600'}`}><Icon className="h-5 w-5" /></span>
              {m.id === 'live' ? 'คะแนนสด' : m.id === 'results' ? 'ผลแข่ง' : m.id === 'brackets' ? 'สายแข่ง' : m.label}
            </button>
          );
        })}
      </nav>

      {isMgr && (
        <section className="rounded-2xl border border-slate-200 bg-slate-100 p-3">
          <h3 className="mb-2 font-display font-bold text-slate-900">สำหรับผู้จัด</h3>
          <div className="grid grid-cols-2 gap-2 xl:grid-cols-4">
            {management.map((m) => (
              <button key={m.id} type="button" onClick={() => navigate(m.id)} className="flex min-h-12 items-center gap-2 rounded-xl bg-white px-3 text-left text-xs font-semibold text-slate-800 hover:text-blue-700 sm:text-sm"><m.icon className="h-4 w-4 shrink-0 text-blue-600" />{m.label}</button>
            ))}
          </div>
        </section>
      )}

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 font-display text-lg font-bold text-slate-900"><span className="h-5 w-1 rounded-full bg-blue-600" />รุ่นการแข่งขัน</h3>
          <ModelButton t={t} small />
        </div>
        <details className="rounded-xl border border-slate-200 bg-white text-xs text-slate-600">
          <summary className="cursor-pointer px-4 py-3 font-semibold">ทั้งหมด {tRegistrations.length} ใบสมัคร · ผ่าน {by('confirmed')} · รอประเมิน {by('pending')}</summary>
          <div className="px-4 pb-3">สำรอง {by('waitlist')} · ไม่ผ่าน / ยกเลิก {by('rejected') + by('cancelled')}</div>
        </details>
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {tCategories.map((c) => {
            const mine = tRegistrations.filter((r) => r.category_id === c.id && r.status !== 'cancelled');
            const n = mine.filter((r) => r.status !== 'rejected').length;
            const pass = mine.filter((r) => r.status === 'confirmed').length;
            const paid = mine.filter((r) => r.pay_status === 'paid').length;
            const secured = mine.filter((r) => r.status === 'confirmed' && r.pay_status === 'paid').length; // ที่นั่งที่ถือว่าเต็ม = ผ่าน และ ชำระแล้ว
            const pctApply = c.max_teams ? Math.min(100, Math.round((n / c.max_teams) * 100)) : 0; // แถบสมัคร
            const pct = c.max_teams ? Math.min(100, Math.round((secured / c.max_teams) * 100)) : 0; // แถบสิทธิ์ (ผ่าน+ชำระ)
            const free = c.max_teams ? Math.max(0, c.max_teams - secured) : null; // ว่าง = จำนวนสูงสุด − ทีมที่ผ่านและชำระแล้ว
            return (
              <div key={c.id} className="bg-white border border-slate-200/80 rounded-2xl p-4 space-y-3">
                <div className="text-sm font-bold text-slate-900 min-w-0">{c.name}{c.max_teams ? <span className="font-semibold text-slate-500"> ({c.max_teams})</span> : null}</div>
                <div className="grid grid-cols-4 gap-1 text-center tabular-nums">
                  <div><div className="text-2xl font-extrabold text-slate-900 leading-none">{n}</div><div className="text-[11px] leading-tight text-slate-500">สมัคร</div></div>
                  <div><div className="text-2xl font-extrabold text-emerald-700 leading-none">{pass}</div><div className="text-[11px] leading-tight text-emerald-700">ผ่าน</div></div>
                  <div><div className="text-2xl font-extrabold text-blue-700 leading-none">{paid}</div><div className="text-[11px] leading-tight text-blue-700">ชำระ</div></div>
                  <div><div className={`text-2xl font-extrabold leading-none ${free === 0 ? 'text-red-600' : 'text-amber-600'}`}>{free ?? '-'}</div><div className={`text-[11px] leading-tight ${free === 0 ? 'text-red-600' : 'text-amber-600'}`}>สิทธิ์เหลือ</div></div>
                </div>
                {c.max_teams ? <div className="space-y-1.5 text-[11px] text-slate-500">
                  <div className="flex justify-between"><span>สมัคร {pctApply}%</span><span>ผ่านและชำระ {pct}%</span></div>
                  <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden"><div className="h-full bg-blue-600" style={{ width: pctApply + '%' }} /></div>
                  <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden"><div className={`h-full ${pct >= 100 ? 'bg-red-500' : 'bg-amber-500'}`} style={{ width: pct + '%' }} /></div>
                </div> : null}
              </div>
            );
          })}
          {!tCategories.length && <div className="text-sm text-slate-500">ยังไม่มีรุ่นการแข่งขัน</div>}
        </div>
      </section>

      {(t.organizer_name || t.contact || t.shuttle || t.description || t.notice || t.format_text || t.rules_text) && (
        <section className="space-y-3">
          <h3 className="flex items-center gap-2 font-display text-lg font-bold text-slate-900"><span className="h-5 w-1 rounded-full bg-blue-600" />ข้อมูลการแข่งขัน</h3>
          <div className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white text-sm text-slate-600">
            <div className="space-y-3 p-4 empty:hidden">
              {t.organizer_name && <OrganizerLink t={t} />}
              {t.contact && <div className="flex items-start gap-2"><Users className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" /><span className="whitespace-pre-line">ติดต่อสอบถาม <Linkify text={t.contact} /></span></div>}
              {t.shuttle && <div className="flex items-center gap-2"><Trophy className="h-4 w-4 shrink-0 text-blue-600" />ลูกที่ใช้แข่ง {t.shuttle}</div>}
              {t.description && <p className="whitespace-pre-line leading-relaxed"><Linkify text={t.description} /></p>}
            </div>
            {[['เงื่อนไขที่นักกีฬาต้องทราบ', t.notice], ['รูปแบบการแข่งขัน', t.format_text], ['รายละเอียดกติกา', t.rules_text]].map(([h, v]) =>
              v ? (
                <details key={h} open={h === 'เงื่อนไขที่นักกีฬาต้องทราบ'} className="group">
                  <summary className="flex cursor-pointer list-none items-center justify-between bg-slate-50 px-4 py-3 font-bold text-slate-900"><span>{h}</span><ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" /></summary>
                  <p className="whitespace-pre-line p-4 leading-relaxed"><Linkify text={String(v)} /></p>
                </details>
              ) : null,
            )}
          </div>
        </section>
      )}
      <PosterZoom images={posters} start={zoom ? zoom - 1 : null} caption={t.name} onClose={() => setZoom(0)} />
    </div>
  );
}
