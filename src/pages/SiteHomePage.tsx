import React from 'react';
import { ArrowRight, Bookmark, CalendarDays, MapPin, Radio, Trophy, QrCode, Network, Search } from 'lucide-react';
import { useMatchON } from '../context/MatchONContext';
import { isByeMatch, tourStage, byNearestDate, fmtRange } from '../utils/bracket';
import type { Tournament } from '../types/matchon';
import { QrCodeSvg } from '../components/UiKit';
import { ADMIN_CONTACT_URL } from '../lib/line';

const FACEBOOK_URL = 'https://www.facebook.com/share/1HAS4WNLEA/';
import { PosterStrip } from './PostersPage';
import { CatLine, DateChip, RegMeter, StageBadge, TourButtons, VenueLine } from '../components/TourCard';

const PLAYER_ART = `${import.meta.env.BASE_URL}img/featured-player.jpg`;
const SAVED_KEY = 'matchon.savedTours';
const readSaved = (): string[] => { try { const v = JSON.parse(localStorage.getItem(SAVED_KEY) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };

/** การ์ดรายการแนะนำ: เลื่อนอัตโนมัติทุก 5 วินาที, ปัด/กดจุดเพื่อเปลี่ยน */
function Slideshow({ items, onOpen }: { items: Tournament[]; onOpen: (t: Tournament) => void }) {
  const { state, navigate } = useMatchON();
  const [i, setI] = React.useState(0);
  const [hold, setHold] = React.useState(false);
  const [saved, setSaved] = React.useState<string[]>(readSaved);
  const n = items.length;
  React.useEffect(() => {
    if (n < 2 || hold) return;
    const id = window.setInterval(() => setI((x) => (x + 1) % n), 5000);
    return () => window.clearInterval(id);
  }, [n, hold]);
  const cur = Math.min(i, n - 1);
  const touch = React.useRef(0);
  const toggleSave = (id: string) => {
    const next = saved.includes(id) ? saved.filter((x) => x !== id) : [...saved, id];
    setSaved(next);
    try { localStorage.setItem(SAVED_KEY, JSON.stringify(next)); } catch { /* เก็บไม่ได้ก็ไม่เป็นไร */ }
  };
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
          const isSaved = saved.includes(t.id);
          const date = fmtRange(t.start_date, t.end_date).replace(/(\d{2})$/, '25$1');
          // "#3" ท้ายชื่อ แสดงเป็นตัวเอียงสีฟ้า
          const parts = t.name.split(/(#\d+)/);
          return (
            <div key={t.id} className="relative shrink-0 w-full min-h-[264px] sm:min-h-[340px] flex" aria-hidden={k !== cur}>
              <img src={PLAYER_ART} alt="" className="absolute inset-y-0 right-0 h-full w-[52%] sm:w-[45%] object-cover object-[55%_25%]" />
              <div className="absolute inset-0 bg-gradient-to-r from-[#061a42] from-50% via-[#061a42]/45 via-68% to-transparent" />
              <button type="button" tabIndex={k === cur ? 0 : -1} onClick={() => onOpen(t)} aria-label={`เปิดรายการ ${t.name}`} className="absolute inset-0 w-full" />
              <div className="relative pointer-events-none flex flex-col justify-center gap-2.5 p-5 pb-7 sm:p-8 w-[82%] text-white">
                <div className="flex items-center gap-2 text-xs sm:text-sm font-medium"><Trophy className="w-4 h-4 text-amber-300" /> รายการแนะนำ</div>
                <h3 className="font-display text-2xl sm:text-4xl font-extrabold leading-tight line-clamp-3 drop-shadow">
                  {parts.map((p, x) => (/^#\d+$/.test(p) ? <em key={x} className="text-sky-300">{p}</em> : p))}
                </h3>
                <div className="flex items-center gap-2 text-xs sm:text-sm text-white/90"><CalendarDays className="w-4 h-4 shrink-0" /> {date || 'ยังไม่กำหนดวัน'}</div>
                <div className="flex items-start gap-2 text-xs sm:text-sm text-white/90"><MapPin className="w-4 h-4 shrink-0" /><span className="line-clamp-2">{t.venue || 'ไม่ระบุสนาม'}</span></div>
                <div className="flex items-center gap-2.5 pt-1.5 pointer-events-auto">
                  <button type="button" tabIndex={k === cur ? 0 : -1} onClick={() => (open ? navigate('register', { regTid: t.id }) : onOpen(t))} className="min-h-[44px] px-5 rounded-xl bg-white text-blue-800 text-sm font-bold shadow-md inline-flex items-center gap-2 whitespace-nowrap">
                    {open ? 'สมัครแข่งขัน' : 'ดูรายการ'} <ArrowRight className="w-4 h-4" />
                  </button>
                  <button type="button" tabIndex={k === cur ? 0 : -1} onClick={() => toggleSave(t.id)} aria-pressed={isSaved} aria-label={isSaved ? 'เอาออกจากที่บันทึก' : 'บันทึกรายการ'} className="w-11 h-11 shrink-0 rounded-xl border border-white/40 bg-white/10 grid place-items-center">
                    <Bookmark className={`w-5 h-5 ${isSaved ? 'fill-white' : ''}`} />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      {n > 1 && (
        <div className="absolute bottom-2.5 right-4 flex gap-1.5">
          {items.map((t, k) => (
            <button key={t.id} type="button" aria-label={`สไลด์ ${k + 1}`} onClick={() => setI(k)} className={`h-2 rounded-full transition-all ${k === cur ? 'w-5 bg-white' : 'w-2 bg-white/50'}`} />
          ))}
        </div>
      )}
    </section>
  );
}

const FEATURES: Array<{ icon: React.ComponentType<{ className?: string }>; title: string; desc: string }> = [
  { icon: Network, title: 'จัดสายอัตโนมัติ', desc: 'แบ่งกลุ่ม น็อคเอาท์ สายบน-สายล่าง พร้อมตัวเลือกจับสายแบบเลี่ยงทีมเดียวกัน' },
  { icon: CalendarDays, title: 'ตารางแข่งและเรียกสนาม', desc: 'จัดเวลา พักผู้เล่น และเรียกทีมลงสนามตามคิวแบบเรียลไทม์' },
  { icon: Radio, title: 'คะแนนสดบนทุกหน้าจอ', desc: 'กรรมการนับคะแนนผ่าน QR แล้วบอร์ดและมือถือผู้ชมอัปเดตทันที' },
  { icon: QrCode, title: 'สมัครและชำระผ่านมือถือ', desc: 'สมัครรุ่น ชำระ PromptPay และตรวจสถานะการสมัครได้ในที่เดียว' },
];

const STEPS = [
  { n: 1, t: 'เลือกรายการ', d: 'ค้นหารายการแข่งขันที่เปิดรับสมัคร' },
  { n: 2, t: 'สมัครและชำระ', d: 'กรอกข้อมูลทีม ชำระเงิน รอยืนยัน' },
  { n: 3, t: 'ติดตามผลสด', d: 'ดูสาย ตารางแข่ง และคะแนนสดทุกสนาม' },
];

export function SiteHomePage() {
  const { state, navigate, setActiveTid } = useMatchON();
  const ts = state.tournaments;
  const regs = state.registrations.filter((r) => r.status !== 'cancelled' && r.status !== 'rejected');
  const matches = state.matches.filter((m) => !isByeMatch(m));
  const liveNow = matches.filter((m) => m.status === 'live').length;
  const stage = (t: Tournament) => tourStage(t, state.matches);
  const sorted = [...ts].filter((t) => t.status !== 'draft').sort(byNearestDate);
  const featured = sorted.slice(0, 6);
  // รายการแนะนำ: เฉพาะรายการที่ผู้ดูแลเว็บติดดาวไว้
  const todayTh = new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
  // ดาวแนะนำหมดอายุอัตโนมัติเมื่อเลยวันแข่ง (ฐานข้อมูลเอาดาวออกจริงทุก 30 นาที รวมกรณีแข่งจบครบทุกแมตช์)
  const recommended = sorted.filter((t) => t.featured && (t.end_date || t.start_date || '9999') >= todayTh).slice(0, 8);
  // รายการที่กำลังแข่งสด (มีแมตช์ live หรืออยู่ในช่วงวันแข่ง)
  const liveTours = sorted.filter((t) => stage(t) === 'live' || state.matches.some((m) => m.tournament_id === t.id && m.status === 'live'));
  const [livePop, setLivePop] = React.useState(false);

  const openT = (t: Tournament) => {
    setActiveTid(t.id);
    navigate('home');
  };

  const stats: Array<[string, number, string]> = [
    ['รายการ', ts.length, 'text-white'],
    ['ทีมสมัคร', regs.length, 'text-white'],
    ['แมตช์', matches.length, 'text-white'],
    ['กำลังแข่ง', liveNow, 'text-red-400'],
  ];

  return (
    <div className="space-y-10 pb-6">
      {/* Recommended */}
      {recommended.length > 0 && <Slideshow items={recommended} onOpen={openT} />}

      {/* Stats */}
      <section className="flex items-center justify-between gap-2 rounded-2xl bg-slate-900 text-white px-4 py-3 sm:px-8 overflow-hidden">
        {stats.map(([l, v, c]) => (
          <div key={l} className="flex items-baseline gap-1.5 whitespace-nowrap">
            <span className={`font-display text-lg sm:text-2xl font-extrabold tabular-nums ${c}`}>{v}</span>
            <span className="text-[11px] sm:text-sm text-slate-300">{l}</span>
          </div>
        ))}
      </section>

      <PosterStrip />

      {/* Tournaments */}
      <section className="space-y-4">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h3 className="font-display text-xl font-bold text-slate-900">รายการที่จัดแข่งขัน</h3>
            <p className="text-xs text-slate-500 mt-0.5">รายการที่กำลังแข่งและเปิดรับสมัคร</p>
          </div>
          <button type="button" onClick={() => navigate('tournaments')} className="inline-flex items-center gap-1 text-xs font-bold text-blue-700 min-h-[40px]">
            ดูทั้งหมด <ArrowRight className="w-4 h-4" />
          </button>
        </div>
        {featured.length ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {featured.map((t) => {
              const img = t.posters?.[0] || t.poster;
              return (
                <article key={t.id} role="link" tabIndex={0} onClick={() => openT(t)} onKeyDown={(e) => { if (e.key === 'Enter') openT(t); }} className="cursor-pointer text-left rounded-2xl bg-white border border-slate-200/80 overflow-hidden hover:border-blue-300 transition-colors flex flex-col">
                  <div className="relative h-36 bg-gradient-to-br from-blue-600 to-blue-800">
                    {img && <img src={img} alt={t.name} loading="lazy" className="absolute inset-0 w-full h-full object-cover" />}
                    <DateChip t={t} className="absolute left-3 top-3" />
                  </div>
                  <div className="p-4 space-y-2.5 flex-1">
                    <div className="font-display font-bold text-slate-900 leading-snug">{t.name}</div>
                    <div className="space-y-1.5"><div><StageBadge t={t} /></div><VenueLine t={t} /></div>
                    <CatLine t={t} />
                    <RegMeter t={t} />
                  </div>
                  <div className="px-4 pb-4"><TourButtons t={t} /></div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="rounded-2xl bg-white border border-slate-200/80 p-8 text-center text-sm text-slate-500">ยังไม่มีรายการแข่งขัน</div>
        )}
      </section>

      {/* Hero */}
      <section className="relative rounded-3xl bg-gradient-to-br from-blue-700 via-blue-800 to-slate-900 text-white px-6 py-10 sm:px-12 sm:py-16">
        <div className="absolute inset-0 overflow-hidden rounded-3xl pointer-events-none" aria-hidden="true">
          <div className="absolute -right-24 -top-24 w-80 h-80 rounded-full bg-white/10 blur-3xl" />
          <div className="absolute -left-16 -bottom-24 w-72 h-72 rounded-full bg-blue-400/20 blur-3xl" />
        </div>
        <div className="relative max-w-2xl space-y-5">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold tracking-wide">
            <Trophy className="w-3.5 h-3.5" /> แพลตฟอร์มแข่งขันแบดมินตัน
          </span>
          <h2 className="font-display text-3xl sm:text-5xl font-extrabold leading-tight tracking-tight">
            จัดแข่ง สมัคร และดูคะแนนสด<br className="hidden sm:block" />จบในที่เดียว
          </h2>
          <p className="text-xs sm:text-base text-white/80 truncate">
            เปิดรับสมัคร จัดสาย จัดตาราง นับคะแนนผ่านมือถือ
          </p>
          <div className="relative flex flex-wrap gap-2.5 pt-1">
            <button type="button" onClick={() => navigate('tournaments')} className="inline-flex items-center gap-2 min-h-[48px] px-5 rounded-xl bg-white text-blue-800 font-bold text-sm hover:bg-blue-50 transition-colors">
              <Search className="w-4 h-4" /> ดูรายการแข่งขัน
            </button>
            <button type="button" onClick={() => navigate('ranking')} className="inline-flex items-center gap-2 min-h-[48px] px-5 rounded-xl bg-white/15 text-white font-bold text-sm hover:bg-white/25 transition-colors">
              <Trophy className="w-4 h-4" /> อันดับนักกีฬา
            </button>
            <div>
              <button type="button" onClick={() => setLivePop((v) => !v)} aria-expanded={livePop} className="relative inline-flex items-center gap-2 min-h-[48px] px-5 rounded-xl bg-white/15 text-white font-bold text-sm hover:bg-white/25 transition-colors">
                <Radio className="w-4 h-4" /> ดูคะแนนสด
                {liveTours.length > 0 && (
                  <span aria-label={`${liveTours.length} รายการกำลังแข่ง`} className="absolute -top-2 -right-2 min-w-[22px] h-[22px] px-1.5 rounded-full bg-red-500 text-white text-[11px] font-extrabold grid place-items-center ring-2 ring-white tabular-nums shadow">{liveTours.length}</span>
                )}
              </button>
              {livePop && (
                <>
                  <button type="button" aria-label="ปิด" className="fixed inset-0 z-30 cursor-default" onClick={() => setLivePop(false)} />
                  <div className="absolute left-0 top-full mt-2 z-40 w-72 max-w-[85vw] rounded-2xl bg-white text-slate-900 shadow-xl border border-slate-200 p-2">
                    <div className="px-3 py-1.5 text-[11px] font-bold text-slate-500">รายการที่แข่งสดอยู่</div>
                    {liveTours.length ? liveTours.map((t) => (
                      <button key={t.id} type="button" onClick={() => { setLivePop(false); setActiveTid(t.id); navigate('live'); }} className="w-full min-h-[44px] flex items-center gap-2 text-left px-3 rounded-xl hover:bg-slate-50">
                        <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse shrink-0" />
                        <span className="text-sm font-semibold truncate">{t.name}</span>
                      </button>
                    )) : <div className="px-3 py-3 text-sm text-slate-400">ยังไม่มีรายการที่แข่งสดอยู่</div>}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="space-y-4">
        <h3 className="font-display text-xl font-bold text-slate-900">ทำอะไรได้บ้าง</h3>
        <div className="grid grid-cols-2 gap-3">
          {FEATURES.map((f) => (
            <div key={f.title} className="rounded-2xl bg-white border border-slate-200/80 p-5 space-y-2.5">
              <span className="w-10 h-10 grid place-items-center rounded-xl bg-blue-50 text-blue-700"><f.icon className="w-5 h-5" /></span>
              <div className="font-bold text-slate-900 text-sm">{f.title}</div>
              <p className="text-xs text-slate-500 leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Steps */}
      <section className="space-y-4">
        <h3 className="font-display text-xl font-bold text-slate-900">สำหรับนักกีฬา เริ่มใน 3 ขั้นตอน</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {STEPS.map((s) => (
            <div key={s.n} className="flex items-start gap-3 rounded-2xl bg-white border border-slate-200/80 p-4">
              <span className="w-9 h-9 shrink-0 grid place-items-center rounded-full bg-blue-600 text-white font-bold tabular-nums">{s.n}</span>
              <div>
                <div className="font-bold text-sm text-slate-900">{s.t}</div>
                <div className="text-xs text-slate-500 mt-0.5">{s.d}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* CTA / footer */}
      <section className="rounded-3xl bg-slate-900 text-white px-5 py-6 sm:px-8 sm:py-7 grid gap-5 sm:grid-cols-[1fr_auto] items-center">
        <div className="space-y-3 min-w-0">
          <div className="font-display text-xl font-bold">สำหรับผู้จัด</div>
          <div className="text-xs font-semibold text-orange-300">ทำอะไรได้บ้าง</div>
          <ul className="grid gap-1.5 text-sm text-white/85">
            {['สร้างรายการ ตั้งรุ่น กติกา และเปิดรับสมัครออนไลน์', 'รับสลิป ตรวจสอบ และยืนยันทีม', 'จัดสายแข่ง ตารางแข่ง และคิวสนามอัตโนมัติ', 'กรรมการนับคะแนนผ่านมือถือ พร้อมจอ Live ใหญ่', 'เพิ่มทีมงาน (staff) ช่วยดูแลรายการ'].map((x) => (
              <li key={x} className="flex items-start gap-2"><span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-orange-400 shrink-0" />{x}</li>
            ))}
          </ul>
        </div>
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="hidden sm:block bg-white p-2 rounded-xl shrink-0"><QrCodeSvg value={ADMIN_CONTACT_URL} size={104} /></div>
          <div className="text-xs text-white/80">ติดต่อ admin<span className="hidden sm:inline"> · สแกน QR หรือกดไอคอนด้านล่าง</span></div>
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
      <div className="text-center text-[11px] leading-relaxed text-slate-400">
        <div>© {new Date().getFullYear()} MatchON · Badminton Tournament Platform</div>
        <div>สงวนลิขสิทธิ์ · All rights reserved</div>
      </div>
    </div>
  );
}
