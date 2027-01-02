import { HomeSection } from '../components/HomeSection';
import React from 'react';
import { Activity, ArrowRight, CalendarDays, MapPin, Radio, Trophy, Smartphone, Network, Search } from 'lucide-react';
import { useMatchON } from '../context/MatchONContext';
import { isByeMatch, tourStage, byNearestDate, fmtRange } from '../utils/bracket';
import type { Tournament } from '../types/matchon';
import { QrCodeSvg } from '../components/UiKit';
import { ADMIN_CONTACT_URL, startLineLogin } from '../lib/line';

const FACEBOOK_URL = 'https://www.facebook.com/share/1HAS4WNLEA/';
import { PosterStrip } from './PostersPage';
import { CatLine, PosterHeader, RegMeter, TourButtons } from '../components/TourCard';

/** การ์ดรายการแนะนำ: เลื่อนอัตโนมัติทุก 5 วินาที, ปัด/กดจุดเพื่อเปลี่ยน */
function Slideshow({ items, onOpen }: { items: Tournament[]; onOpen: (t: Tournament) => void }) {
  const { state, navigate } = useMatchON();
  const [i, setI] = React.useState(0);
  const [hold, setHold] = React.useState(false);
  const n = items.length;
  React.useEffect(() => {
    if (n < 2 || hold) return;
    const id = window.setInterval(() => setI((x) => (x + 1) % n), 5000);
    return () => window.clearInterval(id);
  }, [n, hold]);
  const cur = Math.min(i, n - 1);
  const touch = React.useRef(0);
  return (
    <section
      className="relative overflow-hidden rounded-3xl bg-[#061a42] shadow-lg"
      aria-label="รายการแนะนำ"
      onMouseEnter={() => setHold(true)}
      onMouseLeave={() => setHold(false)}
      onTouchStart={(e) => { touch.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => { const dx = e.changedTouches[0].clientX - touch.current; if (Math.abs(dx) > 40 && n > 1) setI((x) => (x + (dx < 0 ? 1 : n - 1)) % n); }}
    >
      <div className="flex transition-transform duration-500 ease-out" style={{ transform: `translateX(-${cur * 100}%)` }}>
        {items.map((t, k) => {
          const open = tourStage(t, state.matches) === 'open';
          const img = t.posters?.[0] || t.poster;
          const date = fmtRange(t.start_date, t.end_date).replace(/(\d{2})$/, '25$1');
          // "#3" ท้ายชื่อ แสดงเป็นตัวเอียงสีฟ้า
          const parts = t.name.split(/(#\d+)/);
          return (
            <div key={t.id} className="relative shrink-0 w-full sm:min-h-[260px] flex" aria-hidden={k !== cur}>
              {img && <img src={img} alt="" className="absolute inset-0 w-full h-full object-cover" />}
              <div className="absolute inset-0 bg-gradient-to-r from-[#061a42]/95 via-[#061a42]/70 via-55% to-[#061a42]/10" />
              <button type="button" tabIndex={k === cur ? 0 : -1} onClick={() => onOpen(t)} aria-label={`เปิดรายการ ${t.name}`} className="absolute inset-0 w-full" />
              <div className="relative pointer-events-none flex flex-col justify-center gap-1.5 px-3 min-[360px]:px-5 pt-3 pb-6 sm:p-6 w-full text-white">
                <div className="flex items-center gap-2 text-xs sm:text-sm font-medium"><Trophy className="w-4 h-4 text-amber-300" /> รายการแนะนำ</div>
                <div className="flex flex-col justify-end">
                <h3 className="max-w-[82%] font-display text-[1.375rem] sm:text-[2rem] font-extrabold leading-tight line-clamp-3 drop-shadow">
                  {parts.map((p, x) => (/^#\d+$/.test(p) ? <em key={x} className="text-sky-300">{p}</em> : p))}
                </h3>
                </div>
                <div className="max-w-[82%] flex items-start gap-2 text-xs sm:text-sm text-white/90"><MapPin className="w-4 h-4 shrink-0" /><span className="line-clamp-2">{t.venue || 'ไม่ระบุสนาม'}</span></div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm text-white/90"><CalendarDays className="w-4 h-4 shrink-0" /> <span>{date || 'ยังไม่กำหนดวัน'}</span></div>
                  <button type="button" tabIndex={k === cur ? 0 : -1} onClick={() => (open ? navigate('register', { regTid: t.id }) : onOpen(t))} className="pointer-events-auto shrink-0 min-h-[32px] px-3 sm:px-5 rounded-xl bg-white text-blue-800 text-sm font-bold shadow-md inline-flex items-center gap-1 sm:gap-2 whitespace-nowrap">
                    {open ? 'สมัครแข่งขัน' : 'ดูรายการ'} <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      {n > 1 && (
        <div className="absolute bottom-2.5 inset-x-0 mx-auto w-fit flex gap-1.5">
          {items.map((t, k) => (
            <button key={t.id} type="button" aria-label={`สไลด์ ${k + 1}`} onClick={() => setI(k)} className={`h-2 rounded-full transition-all ${k === cur ? 'w-5 bg-white' : 'w-2 bg-white/50'}`} />
          ))}
        </div>
      )}
    </section>
  );
}

/** การ์ดรายการกำลังแข่ง (หลายรายการ = ปัดเลื่อนสไลด์) */
function LiveCards({ open, scrollOnOpen, items, onGo, onAll }: { onAll: () => void; open: boolean; scrollOnOpen: boolean; items: Tournament[]; onGo: (t: Tournament, route: 'schedule' | 'live') => void }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const wasOpen = React.useRef(open);
  React.useEffect(() => {
    const expanded = open && !wasOpen.current;
    wasOpen.current = open;
    if (!expanded || !scrollOnOpen) return;
    // เลื่อนจอเฉพาะเมื่อผู้ใช้กดกางเอง
    const id = window.setTimeout(() => ref.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 520);
    return () => window.clearTimeout(id);
  }, [open, scrollOnOpen]);
  const many = items.length > 1;
  return (
    <div ref={ref} inert={!open} className={`scroll-mb-24 grid transition-[grid-template-rows,opacity,margin] duration-500 ease-in-out motion-reduce:transition-none ${open ? 'mt-3 grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0 mt-0'}`}>
    <div className="min-h-0 overflow-hidden rounded-2xl shadow-sm ring-1 ring-[#e2e8f0]">
    <HomeSection kind="live" count={items.length} onAll={onAll}>
      {items.length ? (
        <div className="flex gap-3 overflow-x-auto snap-x snap-mandatory pb-1 [scrollbar-width:none]">
          {items.map((t) => {
            const img = t.posters?.[0] || t.poster;
            return (
              <article key={t.id} className={`shrink-0 snap-start ${many ? 'w-[88%] sm:w-[360px]' : 'w-full sm:w-[420px]'} flex flex-col`}>
                <div className="relative min-h-[10rem] mb-2 overflow-hidden rounded-xl flex flex-col justify-end bg-gradient-to-br from-blue-600 to-blue-800">
                  {img && <img src={img} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover" />}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/70 via-50% to-transparent" />
                  <div className="relative px-3 py-2.5 space-y-1 text-white">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1 text-xs font-bold text-slate-900 shadow-md tabular-nums">
                        <CalendarDays className="w-3.5 h-3.5 text-blue-600" /> {fmtRange(t.start_date, t.end_date) || 'ยังไม่กำหนดวัน'}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-lg bg-red-500 px-2.5 py-1 text-xs font-extrabold text-white shadow-md">
                        <Radio className="w-3.5 h-3.5" /> LIVE
                      </span>
                    </div>
                    <h4 className="font-display text-lg font-bold leading-snug line-clamp-2 break-words drop-shadow">{t.name}</h4>
                    <div className="flex items-center gap-1.5 text-xs text-white/90 min-w-0"><MapPin className="w-3.5 h-3.5 shrink-0" /><span className="truncate">{t.venue || 'ไม่ระบุสนาม'} · <span className="tabular-nums">{t.courts} สนาม</span></span></div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => onGo(t, 'schedule')} className="min-h-[32px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap">
                    <CalendarDays className="w-4 h-4" /> ตารางแข่ง
                  </button>
                  <button type="button" onClick={() => onGo(t, 'live')} className="min-h-[32px] rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap">
                    <Activity className="w-4 h-4" /> ดูคะแนนสด
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="rounded-2xl bg-white border border-slate-200 p-6 text-center text-sm text-slate-500">วันนี้ไม่มีรายการแข่ง</div>
      )}
    </HomeSection>
    </div>
    </div>
  );
}

const FEATURES: Array<{ icon: React.ComponentType<{ className?: string }>; title: string; desc: string }> = [
  { icon: Network, title: 'จัดสายอัตโนมัติ', desc: 'แบ่งกลุ่ม น็อคเอาท์ สายบน-สายล่าง พร้อมตัวเลือกจับสายแบบเลี่ยงทีมเดียวกัน' },
  { icon: CalendarDays, title: 'ตารางแข่งและเรียกสนาม', desc: 'จัดเวลา พักผู้เล่น และเรียกทีมลงสนามตามคิวแบบเรียลไทม์' },
  { icon: Radio, title: 'คะแนนสดบนทุกหน้าจอ', desc: 'กรรมการนับคะแนนผ่าน QR แล้วบอร์ดและมือถือผู้ชมอัปเดตทันที' },
  { icon: Smartphone, title: 'ดูผ่านมือถือลื่นไหล', desc: 'ออกแบบ Mobile-First โหลดไว ประหยัดแบต ตัวเลขคะแนนอ่านง่ายด้วยฟอนต์ Monospace แบบไม่กระตุก' },
];

export function SiteHomePage() {
  const { state, navigate, setActiveTid, can, canCreate, toast } = useMatchON();
  const [loggingIn, setLoggingIn] = React.useState(false);
  React.useEffect(() => {
    if (!canCreate) return;
    const until = Number(sessionStorage.getItem('matchon.createAfterLine'));
    sessionStorage.removeItem('matchon.createAfterLine');
    if (until > Date.now()) navigate('tournaments', { filter: 'create' });
  }, [canCreate, navigate]);

  const startCreate = async () => {
    if (canCreate) return navigate('tournaments', { filter: 'create' });
    setLoggingIn(true);
    try {
      sessionStorage.setItem('matchon.createAfterLine', String(Date.now() + 600000));
      await startLineLogin();
    } catch (e: any) {
      sessionStorage.removeItem('matchon.createAfterLine');
      toast(e?.message || 'เข้าสู่ระบบ LINE ไม่สำเร็จ', 'err');
    } finally {
      setLoggingIn(false);
    }
  };
  const ts = state.tournaments;
  const regs = state.registrations.filter((r) => r.status !== 'cancelled' && r.status !== 'rejected');
  const matches = state.matches.filter((m) => !isByeMatch(m));
  const summarized = ts.length > 0 && ts.every((t) => t.summary);
  const liveNow = summarized ? ts.reduce((n, t) => n + t.summary!.live, 0) : matches.filter((m) => m.status === 'live').length;
  const stage = (t: Tournament) => tourStage(t, state.matches);
  const sorted = ts.filter((t) => !t.archived_at && t.status !== 'draft').sort(byNearestDate);
  const groups = [
    { filter: 'open' as const, items: sorted.filter(t => stage(t) === 'open') },
    { filter: 'soon' as const, items: sorted.filter(t => stage(t) === 'soon') },
    { filter: 'closed' as const, items: sorted.filter(t => ['closed','announced'].includes(stage(t))) },
    { filter: 'finished' as const, items: ts.filter(t => t.status !== 'draft' && (t.archived_at || stage(t) === 'finished')).sort((a,b) => (b.start_date || '').localeCompare(a.start_date || '')) },
  ];
  // รายการแนะนำ: เฉพาะรายการที่ผู้ดูแลเว็บติดดาวไว้
  const todayTh = new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
  // ดาวแนะนำหมดอายุอัตโนมัติเมื่อเลยวันแข่ง (ฐานข้อมูลเอาดาวออกจริงทุก 30 นาที รวมกรณีแข่งจบครบทุกแมตช์)
  const recommended = sorted.filter((t) => t.featured && (t.end_date || t.start_date || '9999') >= todayTh).slice(0, 8);
  // รายการที่กำลังแข่งสด (มีแมตช์ live หรืออยู่ในช่วงวันแข่ง)
  const liveTours = sorted.filter((t) => stage(t) === 'live' || t.summary?.live || state.matches.some((m) => m.tournament_id === t.id && m.status === 'live'));
  const [liveOpen, setLiveOpen] = React.useState(false);
  const [liveManual, setLiveManual] = React.useState(false);
  React.useEffect(() => {
    if (liveManual || !liveTours.length) return;
    // App แสดงหน้านี้เมื่อโหลดข้อมูลเสร็จ ให้เห็นสถานะพับก่อนเริ่มแอนิเมชัน
    const id = window.setTimeout(() => setLiveOpen(true), 200);
    return () => window.clearTimeout(id);
  }, [liveManual, liveTours.length]);

  const openT = (t: Tournament) => {
    setActiveTid(t.id);
    navigate('home');
  };

  const stats: Array<[string, number, string]> = [
    ['รายการ', ts.length, 'text-white'],
    ['ทีมสมัคร', summarized ? ts.reduce((n, t) => n + t.summary!.teams, 0) : regs.length, 'text-white'],
    ['แมตช์', summarized ? ts.reduce((n, t) => n + t.summary!.total, 0) : matches.length, 'text-white'],
  ];

  return (
    <div className="-mt-1.5 space-y-3 sm:-mt-3 -mx-1.5 sm:mx-0">
      <div>
        {/* Recommended */}
        {recommended.length > 0 && <Slideshow items={recommended} onOpen={openT} />}

        {/* ปุ่มลัด */}
        <div className={`grid grid-cols-3 gap-2 ${recommended.length ? 'mt-2.5' : ''}`}>
          <button type="button" onClick={() => navigate('tournaments')} className="w-full h-full flex flex-col items-center justify-center gap-1 min-h-[60px] px-1.5 rounded-2xl font-bold text-xs text-center shadow-md transition-colors bg-blue-600 text-white hover:bg-blue-700">
            <Search className="w-5 h-5" /> ดูรายการแข่งขัน
          </button>
          <button type="button" onClick={() => navigate('ranking')} className="w-full h-full flex flex-col items-center justify-center gap-1 min-h-[60px] px-1.5 rounded-2xl font-bold text-xs text-center shadow-md transition-colors bg-white border border-slate-200 text-slate-800 hover:border-blue-300">
            <Trophy className="w-5 h-5 text-amber-500" /> อันดับนักกีฬา
          </button>
          <div className="relative">
            <button type="button" onClick={() => { setLiveManual(true); setLiveOpen((v) => !v); }} aria-expanded={liveOpen} className="relative w-full h-full flex flex-col items-center justify-center gap-1 min-h-[60px] px-1.5 rounded-2xl font-bold text-xs text-center shadow-md transition-colors bg-white border border-slate-200 text-slate-800 hover:border-blue-300">
              <Radio className="w-5 h-5 text-red-500" /> กำลังแข่ง
              {liveTours.length > 0 && (
                <span aria-label={`${liveTours.length} รายการกำลังแข่ง`} className="absolute -top-2 -right-1 min-w-[22px] h-[22px] px-1.5 rounded-full bg-red-500 text-white text-[11px] font-extrabold grid place-items-center ring-2 ring-white tabular-nums shadow">{liveTours.length}</span>
              )}
            </button>
          </div>
        </div>

        <section aria-label="สถิติการแข่งขัน" className="mt-3 grid grid-cols-4 divide-x divide-white/25 rounded-2xl bg-[#071e39] py-2 text-white">
          {stats.map(([l, v, c]) => (
            <div key={l} className="flex flex-col items-center justify-center">
              <span className={`font-display text-xl sm:text-2xl font-extrabold tabular-nums ${c}`}>{v}</span>
              <span className="text-xs sm:text-sm text-[#e2e8f0]">{l}</span>
            </div>
          ))}
          <button type="button" disabled={!liveNow} onClick={() => {
            const playing = liveTours.filter(t => t.summary?.live || matches.some(m => m.tournament_id === t.id && m.status === 'live'));
            if (playing.length === 1) navigate('live', { regTid: playing[0].id });
            else navigate('tournaments', { filter: 'live' });
          }} className="flex flex-col items-center justify-center enabled:hover:bg-white/10">
            <span className="flex items-center gap-1.5 text-red-400 font-display text-xl sm:text-2xl font-extrabold tabular-nums">
              {liveNow > 0 && <span className="size-2 rounded-full bg-current motion-safe:animate-pulse" />}{liveNow}
            </span>
            <span className="text-xs sm:text-sm text-[#e2e8f0]">แมตช์สด</span>
          </button>
        </section>
        <LiveCards open={liveOpen} scrollOnOpen={liveManual} items={liveTours}
          onAll={() => navigate('tournaments', { filter: 'live' })}
          onGo={(t, route) => navigate(route, { regTid: t.id })} />
      </div>

      <PosterStrip />

      {groups.filter(g => g.items.length).map(({ filter, items }) => (
        <HomeSection key={filter} kind={filter} count={items.length} onAll={() => navigate('tournaments', { filter })}>
          <div className="flex gap-3 overflow-x-auto snap-x snap-mandatory pb-1 [scrollbar-width:none]">
            {items.slice(0, 6).map((t) => {
              if (filter === 'finished' || filter === 'open') {
                const registration = filter === 'open';
                const poster = t.posters?.[0] || t.poster;
                return (
                  <article key={t.id} className="flex shrink-0 snap-start w-full sm:w-[340px] lg:w-[calc((100%-1.5rem)/3)] items-center gap-2 rounded-2xl border border-slate-200 bg-white p-2">
                    <button type="button" onClick={() => openT(t)} className="flex min-w-0 flex-1 items-center gap-2 text-left">
                      <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-[#071e39] text-amber-300 lg:size-14">
                        {poster ? <img src={poster} alt="" loading="lazy" className="size-full object-cover" /> : <Trophy size={22} />}
                      </span>
                      <span className="min-w-0">
                        <span className="line-clamp-2 break-words text-sm font-bold leading-5 text-slate-900" title={t.name}>{t.name}</span>
                        <span className="mt-0.5 block text-xs leading-4 text-slate-600">{fmtRange(t.start_date, t.end_date)}</span>
                      </span>
                    </button>
                    {registration ? (
                      <button type="button" aria-label={`สมัครแข่งขัน ${t.name}`} onClick={() => navigate('register', { regTid: t.id })}
                        className="min-h-11 shrink-0 rounded-xl bg-green-700 px-4 text-sm font-bold text-white hover:bg-green-800">สมัคร</button>
                    ) : <button type="button" aria-label={`ดูผลการแข่งขัน ${t.name}`} onClick={() => navigate('results', { regTid: t.id })}
                      className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-xl bg-[#071e39] px-3 text-xs font-bold text-white hover:bg-blue-800">
                      <Trophy size={14} className="text-amber-300" /> ดูผล
                    </button>}
                  </article>
                );
              }
              return (
                <article key={t.id} role="link" tabIndex={0} onClick={() => openT(t)} onKeyDown={(e) => { if (e.key === 'Enter') openT(t); }} className="shrink-0 snap-start w-[86%] sm:w-[340px] md:w-[calc((100%-1.5rem)/3)] cursor-pointer text-left rounded-2xl bg-white border border-slate-200/80 overflow-hidden hover:border-blue-300 transition-colors flex flex-col">
                  <PosterHeader t={t} statusOnTop />
                  <div className="px-4 pt-2 pb-1.5 space-y-1.5 flex-1">
                    <CatLine t={t} onManage={state.role === 'organizer' && can('cat_manage', t.id) ? () => { setActiveTid(t.id); navigate('cats'); } : undefined} />
                    <RegMeter t={t} />
                  </div>
                  <div className="px-4 pb-2.5"><TourButtons t={t} /></div>
                </article>
              );
            })}
          </div>
        </HomeSection>
      ))}

      <div className="-mx-2.5 px-4 py-3 space-y-3 bg-zinc-800 sm:mx-0 sm:rounded-3xl">
      {/* Hero */}
      <section className="relative isolate overflow-hidden rounded-3xl border-2 border-blue-300 bg-gradient-to-br from-blue-600 via-blue-700 to-blue-950 text-white shadow-lg px-4 py-4 text-center sm:px-10 sm:py-7">
        <div aria-hidden="true" className="absolute inset-0 -z-10 opacity-5" style={{
          backgroundImage: 'linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)',
          backgroundSize: '44px 44px',
        }} />
        <h2 className="font-display text-[clamp(22px,7.4vw,48px)] font-extrabold leading-[1.35] tracking-tight text-white">
          จัดการและติดตามการ<br />แข่งขันแบดมินตัน<br />
          <span className="text-blue-100">แบบเรียลไทม์</span>
        </h2>
        <p className="mx-auto mt-2 max-w-xl text-balance text-[13px] leading-relaxed text-white/90 sm:text-lg">
          รวมทุกรายการแข่งขัน ตารางลงคอร์ต สายการแข่งขัน และสกอร์บอร์ดสดไว้ในที่เดียว ใช้งานง่ายสบายตาทั้งบนมือถือผู้เล่นและจอทีวีหน้าสนาม
        </p>
      </section>

      {/* Features */}
      <section className="space-y-3">
        <div className="space-y-1 text-center">
          <p className="font-display text-xs font-bold tracking-widest text-blue-200 sm:text-sm">WHY MATCHON</p>
          <h3 className="font-display text-[clamp(17px,5.4vw,32px)] font-extrabold tracking-tight text-white">ออกแบบเพื่อสนามแบดมินตันจริง</h3>
          <p className="mx-auto max-w-xl text-balance text-[13px] leading-relaxed text-zinc-200 sm:text-base">ลดความวุ่นวายหน้าเคาน์เตอร์ เพิ่มความสนุกและชัดเจนให้ผู้เล่นทุกคน</p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {FEATURES.map((f) => (
            <div key={f.title} className="rounded-2xl bg-white border border-slate-200 p-3 sm:p-4 space-y-1.5 [overflow-wrap:anywhere]">
              <span className="w-10 h-10 grid place-items-center rounded-xl bg-slate-100 text-slate-700"><f.icon className="w-5 h-5" /></span>
              <div className="font-bold text-slate-900 text-sm">{f.title}</div>
              <p className="text-xs text-slate-500 leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA / footer */}
      <section className="rounded-3xl border border-slate-200 bg-white p-4 sm:p-6">
        <h3 className="font-display text-lg font-bold leading-relaxed text-slate-900 sm:text-2xl">พร้อมจัดทัวร์นาเมนต์ครั้งต่อไปของคุณแล้วหรือยัง?</h3>
        <p className="mt-2 text-sm leading-relaxed text-slate-500 sm:text-base">เริ่มต้นสร้างรายการแข่ง เปิดรับสมัคร และใช้ระบบสกอร์สดได้ในไม่กี่นาที</p>
        <button type="button" disabled={loggingIn} onClick={startCreate}
          className="mt-3 flex min-h-12 w-full items-center justify-center gap-3 rounded-xl bg-[#155dfc] px-3 py-3 font-display font-bold text-white transition-colors hover:bg-[#1447e6]"
        >
          {loggingIn ? 'กำลังเข้าสู่ระบบ LINE…' : 'สร้างทัวร์นาเมนต์ฟรี'} <ArrowRight className="h-5 w-5" />
        </button>
        {!canCreate && <p className="mt-2 text-center text-xs text-slate-600">เข้าสู่ระบบด้วย LINE ก่อนสร้างรายการ</p>}
      </section>

      <section className="py-1">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="hidden sm:block bg-white p-2 rounded-xl shrink-0"><QrCodeSvg value={ADMIN_CONTACT_URL} size={104} /></div>
          <div className="text-xs text-zinc-200">ติดต่อ admin<span className="hidden sm:inline"> · สแกน QR หรือกดไอคอนด้านล่าง</span></div>
          <div className="flex items-center gap-3">
            <a href={ADMIN_CONTACT_URL} target="_blank" rel="noopener noreferrer" aria-label="เพิ่มเพื่อนไลน์ admin" title="LINE" className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#06C755] shadow active:scale-95 transition">
              <svg viewBox="0 0 24 24" width="28" height="28" fill="#fff" aria-hidden="true"><path d="M12 3C6.48 3 2 6.58 2 11c0 3.96 3.55 7.28 8.35 7.92.33.07.77.22.88.5.1.25.07.65.03.9l-.14.85c-.04.25-.2.99.87.54 1.07-.45 5.78-3.4 7.89-5.82C21.3 14.3 22 12.75 22 11c0-4.42-4.48-8-10-8Zm-3.6 10.2H6.3a.5.5 0 0 1-.5-.5V9.1a.5.5 0 0 1 1 0v3.1h1.6a.5.5 0 0 1 0 1Zm2.2-.5a.5.5 0 0 1-1 0V9.1a.5.5 0 0 1 1 0v3.6Zm5.1 0a.5.5 0 0 1-.9.3l-1.9-2.6v2.3a.5.5 0 0 1-1 0V9.1a.5.5 0 0 1 .9-.3l1.9 2.6V9.1a.5.5 0 0 1 1 0v3.6Zm3.2-2.1a.5.5 0 0 1 0 1h-1.1v.6h1.1a.5.5 0 0 1 0 1h-1.6a.5.5 0 0 1-.5-.5V9.1a.5.5 0 0 1 .5-.5h1.6a.5.5 0 0 1 0 1h-1.1v1Z"/></svg>
            </a>
            <a href={FACEBOOK_URL} target="_blank" rel="noopener noreferrer" aria-label="Facebook MatchON" title="Facebook" className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#1877F2] shadow active:scale-95 transition">
              <svg viewBox="0 0 24 24" width="26" height="26" fill="#fff" aria-hidden="true"><path d="M14 8.5V6.9c0-.7.2-1.1 1.2-1.1H17V3h-2.6C11.8 3 10.7 4.5 10.7 6.7v1.8H8.5V11.5h2.2V21H14v-9.5h2.6l.4-3H14Z"/></svg>
            </a>
          </div>
        </div>
      </section>
      </div>
      <footer className="text-center text-[11px] leading-relaxed text-slate-600">
        <div>© {new Date().getFullYear()} MatchON · Badminton Tournament Platform</div>
        <div>สงวนลิขสิทธิ์ · All rights reserved</div>
      </footer>
    </div>
  );
}
