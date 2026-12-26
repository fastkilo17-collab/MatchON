import React, { useEffect, useState } from 'react';
import { ArrowLeft, Bell, Check, ChevronDown, ChevronRight, Search, SlidersHorizontal, Ticket } from 'lucide-react';
import { useMatchON } from '../context/MatchONContext';
import { AthleteSheet } from '../components/AthleteSheet';
import { REG_STATUS_TH, catTotal, fmtDate, fmtTime, regNo } from '../utils/bracket';
import type { Category, Registration } from '../types/matchon';

const PAGE_SIZE = 5;

type Group = 'all' | 'todo' | 'review' | 'done';
const GROUPS: { id: Group; label: string; long: string }[] = [
  { id: 'all', label: 'ทั้งหมด', long: 'ทั้งหมด' },
  { id: 'todo', label: 'ต้องทำ', long: 'ต้องดำเนินการ' },
  { id: 'review', label: 'รอตรวจ', long: 'รอตรวจ' },
  { id: 'done', label: 'ยืนยัน', long: 'ยืนยันแล้ว' },
];

const TONE = {
  violet: 'bg-[#f1ebff] text-[#6741b5]',
  orange: 'bg-[#fff1e1] text-[#a34706]',
  blue: 'bg-[#eaf1ff] text-[#185add]',
  green: 'bg-[#dff6ec] text-[#087553]',
  red: 'bg-red-50 text-red-700',
  gray: 'bg-slate-100 text-slate-600',
};

/** สถานะรวมของใบสมัคร (การประเมิน + การชำระเงิน) ใช้ทั้งป้ายและตัวกรอง */
function statusOf(r: Registration, fee: number): { label: string; tone: string; group: Group } {
  if (r.status === 'cancelled') return { label: REG_STATUS_TH.cancelled, tone: TONE.gray, group: 'all' };
  if (r.status === 'rejected') return { label: REG_STATUS_TH.rejected, tone: TONE.red, group: 'all' };
  if (r.status === 'waitlist') return { label: REG_STATUS_TH.waitlist, tone: TONE.gray, group: 'all' };
  if (fee > 0 && r.pay_status === 'rejected') return { label: 'สลิปไม่ผ่าน', tone: TONE.red, group: 'todo' };
  if (fee > 0 && r.pay_status === 'slip_sent') return { label: 'รอตรวจสลิป', tone: TONE.violet, group: 'review' };
  if (r.status === 'pending') return { label: 'รอประเมิน', tone: TONE.blue, group: 'review' };
  if (fee > 0 && r.pay_status !== 'paid') return { label: 'รอชำระเงิน', tone: TONE.orange, group: 'todo' };
  return { label: 'ยืนยันแล้ว', tone: TONE.green, group: 'done' };
}

const codeOf = (r: Registration) => regNo(r);
const playersOf = (r: Registration) => [r.p1_nick || r.p1_name, r.p2_name ? r.p2_nick || r.p2_name : ''].filter(Boolean).join(' / ');
const teamOf = (r: Registration) => r.club || playersOf(r);
const levelOf = (cat?: Category) => cat?.level || cat?.name || '';

const SHADOW = 'shadow-[0_2px_10px_rgba(22,41,68,0.12)]';
const CARD = `bg-white rounded-2xl border border-[#e2e8f1] ${SHADOW}`;
const BTN = 'w-full min-h-[44px] rounded-xl shadow-[0_2px_8px_rgba(22,41,68,0.16)] text-[13px] font-semibold flex items-center justify-center text-center px-4 cursor-pointer disabled:opacity-60';
const BTN_MAIN = `${BTN} bg-[#185add] text-white`;
const BTN_SOFT = `${BTN} bg-[#eaf1ff] text-[#185add]`;

function Chip({ tone, children }: { tone: string; children: React.ReactNode }) {
  return <span className={`inline-flex min-h-[24px] min-w-[80px] items-center justify-center rounded-full px-2.5 text-[11px] font-semibold whitespace-nowrap ${tone}`}>{children}</span>;
}

function TopBar({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <div className="flex items-center gap-2">
      <button type="button" onClick={onBack} aria-label="ย้อนกลับ" className="w-11 h-11 -ml-2 grid place-items-center rounded-full text-[#162944]">
        <ArrowLeft className="w-6 h-6" />
      </button>
      <h2 className="font-sans text-base font-bold text-[#162944]">{title}</h2>
    </div>
  );
}

function Notes({ regId }: { regId: string }) {
  const { state } = useMatchON();
  const [open, setOpen] = useState(false);
  const notes = state.notifications.filter((n) => n.registration_id === regId);
  if (!notes.length) return null;
  return (
    <div className="px-4 pb-1">
      <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)} className="w-full flex items-center gap-2 text-xs font-semibold text-slate-700 min-h-[36px]">
        <Bell className="w-4 h-4 text-blue-600" />
        แจ้งเตือน
        <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-red-500 text-white text-[11px] grid place-items-center tabular-nums">{notes.length}</span>
        <ChevronDown className={`w-4 h-4 ml-auto text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="divide-y divide-slate-100">
          {notes.slice(0, 10).map((n) => (
            <div key={n.id} className="py-2 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-900">{n.title}</div>
                <div className="text-[11px] text-slate-600 mt-0.5">{n.body}</div>
              </div>
              <span className="text-[11px] text-slate-400 tabular-nums shrink-0 text-right">{fmtDate(n.created_at)}<br />{fmtTime(n.created_at)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

type View = { screen: 'filter' } | null;

export function MyRegistrationsPage() {
  const { state, navigate } = useMatchON();
  const [view, setView] = useState<View>(null);
  const [group, setGroup] = useState<Group>('all');
  const [tourId, setTourId] = useState('');
  const [query, setQuery] = useState('');
  const [oldFirst, setOldFirst] = useState(false);
  const [page, setPage] = useState(0);
  const [openId, setOpenId] = useState('');

  // ปุ่มย้อนกลับของมือถือ/เบราว์เซอร์ -> ถอยกลับทีละหน้าย่อย
  useEffect(() => {
    const onPop = (e: PopStateEvent) => setView((e.state && e.state.myView) || null);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  const open = (v: NonNullable<View>) => {
    window.history.pushState({ myView: v }, '');
    setView(v);
    window.scrollTo({ top: 0 });
  };
  const back = () => {
    if (window.history.state?.myView) window.history.back();
    else setView(null);
  };

  const catOf = (r: Registration) => state.categories.find((c) => c.id === r.category_id);
  const tourOf = (r: Registration) => state.tournaments.find((t) => t.id === r.tournament_id);
  const myRegs = state.registrations.filter((r) => r.is_mine);
  const myTours = state.tournaments.filter((t) => myRegs.some((r) => r.tournament_id === t.id));

  const scoped = myRegs.filter((r) => !tourId || r.tournament_id === tourId);
  const countOf = (g: Group) => (g === 'all' ? scoped.length : scoped.filter((r) => statusOf(r, catTotal(catOf(r))).group === g).length);
  const q = query.trim().toLowerCase();
  const list = scoped
    .filter((r) => group === 'all' || statusOf(r, catTotal(catOf(r))).group === group)
    .filter((r) => !q || [r.club, r.p1_name, r.p1_nick, r.p2_name, r.p2_nick, codeOf(r), tourOf(r)?.name].join(' ').toLowerCase().includes(q.replace(/^#/, '')))
    .sort((a, b) => (oldFirst ? 1 : -1) * String(a.created_at).localeCompare(String(b.created_at)));
  const pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const cur = Math.min(page, pages - 1);
  const shown = list.slice(cur * PAGE_SIZE, (cur + 1) * PAGE_SIZE);
  const grouped: { tid: string; regs: Registration[] }[] = [];
  shown.forEach((r) => {
    const g = grouped.find((x) => x.tid === r.tournament_id);
    if (g) g.regs.push(r);
    else grouped.push({ tid: r.tournament_id, regs: [r] });
  });

  const openReg = myRegs.find((x) => x.id === openId);

  let body: React.ReactNode;

  if (view?.screen === 'filter') {
    const row = 'w-full min-h-[46px] rounded-xl shadow-[0_2px_8px_rgba(22,41,68,0.12)] px-4 flex items-center justify-between gap-3 text-left text-[13px] font-semibold';
    body = (
      <>
        <TopBar title="กรองใบสมัคร" onBack={back} />
        <h3 className="font-sans text-sm font-bold text-[#162944]">รายการแข่งขัน</h3>
        <div className="space-y-1.5">
          {[{ id: '', name: 'ทุกรายการแข่งขัน' }, ...myTours].map((t) => (
            <button key={t.id} type="button" aria-pressed={tourId === t.id} onClick={() => { setTourId(t.id); setPage(0); back(); }} className={`${row} ${tourId === t.id ? 'bg-[#eaf1ff] text-[#185add]' : 'bg-white text-[#162944]'}`}>
              <span className="min-w-0">{t.name}</span>
              {tourId === t.id ? <Check className="w-5 h-5 shrink-0" /> : <ChevronRight className="w-5 h-5 shrink-0 text-[#185add]" />}
            </button>
          ))}
        </div>
        <h3 className="font-sans text-sm font-bold text-[#162944]">สถานะใบสมัคร</h3>
        <div className="space-y-2">
          {GROUPS.map((g) => (
            <button key={g.id} type="button" aria-pressed={group === g.id} onClick={() => { setGroup(g.id); setPage(0); back(); }} className={group === g.id ? BTN_MAIN : BTN_SOFT}>{g.long}</button>
          ))}
        </div>
        <button type="button" onClick={() => { setTourId(''); setGroup('all'); setQuery(''); setPage(0); back(); }} className={`${BTN_SOFT} mt-6`}>ล้างตัวกรอง</button>
      </>
    );
  } else {
    body = (
      <>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <h2 className="font-sans text-[19px] leading-tight font-bold text-[#162944] whitespace-nowrap">ใบสมัครของฉัน</h2>
            <span className="rounded-full bg-[#eaf1ff] text-[#185add] text-xs font-semibold px-2.5 py-0.5 whitespace-nowrap tabular-nums">{myRegs.length} ใบ</span>
          </div>
          <button type="button" onClick={() => navigate('register')} aria-label="สมัครรุ่นเพิ่ม" className="min-h-[36px] px-3 rounded-full bg-[#185add] text-white shadow-md shadow-blue-600/30 text-xs font-semibold whitespace-nowrap">+ สมัคร</button>
        </div>

        {myRegs.length ? (
          <>
            <div className="flex gap-2.5">
              <label className={`flex-1 min-w-0 h-11 rounded-xl bg-white border border-[#e2e8f1] ${SHADOW} flex items-center gap-2.5 px-3.5`}>
                <Search className="w-5 h-5 shrink-0 text-[#576b83]" />
                <input value={query} onChange={(e) => { setQuery(e.target.value); setPage(0); }} type="search" placeholder="ค้นหาทีม นักกีฬา หรือเลขใบสมัคร" aria-label="ค้นหาใบสมัคร" className="w-full min-w-0 bg-transparent text-[13px] text-[#162944] placeholder:text-[#576b83] focus:outline-none" />
              </label>
              <button type="button" onClick={() => open({ screen: 'filter' })} aria-label="กรองรายการ" className={`w-11 h-11 shrink-0 rounded-xl bg-white border border-[#e2e8f1] ${SHADOW} grid place-items-center text-[#185add]`}>
                <SlidersHorizontal className="w-5 h-5" />
              </button>
            </div>

            <div className="flex gap-1.5 overflow-x-auto -mx-1 px-1 py-1">
              {GROUPS.map((g) => (
                <button key={g.id} type="button" aria-pressed={group === g.id} onClick={() => { setGroup(g.id); setPage(0); }} className={`min-h-[34px] flex-auto px-3 rounded-full shadow-[0_2px_6px_rgba(22,41,68,0.14)] text-xs font-semibold whitespace-nowrap ${group === g.id ? 'bg-[#162944] text-white' : 'bg-white border border-[#e2e8f1] text-[#576b83]'}`}>
                  {g.label}{g.id !== 'all' && <span className="ml-1.5 tabular-nums">{countOf(g.id)}</span>}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between gap-3">
              <button type="button" onClick={() => open({ screen: 'filter' })} className="min-w-0 min-h-[40px] flex items-center gap-2 text-[13px] font-semibold text-[#162944]">
                <span className="truncate">{myTours.find((t) => t.id === tourId)?.name || 'ทุกรายการแข่งขัน'}</span>
                <ChevronDown className="w-4 h-4 shrink-0" />
              </button>
              <button type="button" onClick={() => { setOldFirst((v) => !v); setPage(0); }} className="min-h-[40px] text-xs font-medium text-[#576b83] whitespace-nowrap">{oldFirst ? 'เก่าสุดก่อน' : 'ล่าสุดก่อน'}</button>
            </div>

            {grouped.map((g) => (
              <section key={g.tid} className={`${CARD} overflow-hidden`}>
                <h3 className="font-sans px-4 py-2 text-xs font-semibold text-[#576b83] border-b border-[#e2e8f1] truncate">{state.tournaments.find((t) => t.id === g.tid)?.name}</h3>
                {g.regs.map((x, i) => {
                  const c = catOf(x);
                  const s = statusOf(x, catTotal(c));
                  return (
                    <div key={x.id}>
                      {i > 0 && <div className="h-px bg-[#e2e8f1] mx-[18px]" />}
                      <button type="button" onClick={() => setOpenId(x.id)} className="w-full px-4 py-2.5 flex items-center gap-2 text-left">
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-2 min-w-0">
                            <span className="text-sm font-bold text-[#162944] truncate">{teamOf(x)}</span>
                            <span className="shrink-0 max-w-[40%] truncate rounded-full bg-[#f4f7fb] px-2 py-0.5 text-[11px] font-semibold text-[#576b83]">{levelOf(c)}</span>
                          </span>
                          <span className="block mt-0.5 text-xs text-[#576b83] truncate">{playersOf(x)} · {codeOf(x)}</span>
                        </span>
                        <Chip tone={s.tone}>{s.label}</Chip>
                        <ChevronRight className="w-4 h-4 shrink-0 text-[#576b83]" />
                      </button>
                      <Notes regId={x.id} />
                    </div>
                  );
                })}
              </section>
            ))}

            {list.length ? (
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#576b83] tabular-nums">{cur * PAGE_SIZE + 1}–{cur * PAGE_SIZE + shown.length} จาก {list.length} ใบ</span>
                {pages > 1 && (
                  <div className="flex gap-2">
                    <button type="button" disabled={cur === 0} onClick={() => setPage(cur - 1)} className="min-h-[36px] px-3.5 rounded-full shadow-md bg-white text-xs font-semibold text-[#576b83] disabled:opacity-40">ก่อนหน้า</button>
                    <button type="button" disabled={cur >= pages - 1} onClick={() => setPage(cur + 1)} className="min-h-[36px] px-3.5 rounded-full shadow-md bg-[#eaf1ff] text-xs font-semibold text-[#185add] disabled:opacity-40">ถัดไป →</button>
                  </div>
                )}
              </div>
            ) : (
              <div className={`${CARD} p-6 text-center text-[14px] text-[#576b83]`}>ไม่พบใบสมัครตามที่ค้นหา</div>
            )}
          </>
        ) : (
          <div className={`${CARD} p-8 text-center space-y-3`}>
            <Ticket className="w-10 h-10 text-slate-300 mx-auto" />
            <div className="text-sm font-semibold text-slate-700">คุณยังไม่มีใบสมัครในระบบ</div>
            <button type="button" onClick={() => navigate('register')} className="min-h-[44px] px-5 rounded-xl bg-[#185add] text-white text-sm font-semibold">สมัครแข่งขันเลย</button>
          </div>
        )}
      </>
    );
  }

  return (
    <div className="max-w-xl mx-auto space-y-3">
      {body}
      {openReg && <AthleteSheet reg={openReg} onClose={() => setOpenId('')} />}
    </div>
  );
}
