import React, { useEffect, useState } from 'react';
import { ArrowLeft, Bell, Check, ChevronDown, ChevronRight, Search, SlidersHorizontal, Ticket } from 'lucide-react';
import { useMatchON } from '../context/MatchONContext';
import { AthleteSheet } from '../components/AthleteSheet';
import { PhotoLightbox, QrCodeSvg } from '../components/UiKit';
import { uploadPhoto } from '../lib/supabase';
import { slipFingerprint } from '../lib/slipCheck';
import { rpcSubmitSlip, rpcCancelMyRegistration, rpcDeleteMyRegistration, slipSignedUrl } from '../lib/db';
import { MATCH_TH, REG_STATUS_TH, baht, catTotal, fmtDate, fmtTime, scoreText, teamName } from '../utils/bracket';
import type { Category, Registration } from '../types/matchon';
import { ppValue } from './RegisterPage';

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

const codeOf = (r: Registration) => '#' + r.id.replace(/[^a-z0-9]/gi, '').slice(-4).toUpperCase();
const playersOf = (r: Registration) => [r.p1_nick || r.p1_name, r.p2_name ? r.p2_nick || r.p2_name : ''].filter(Boolean).join(' / ');
const teamOf = (r: Registration) => r.club || playersOf(r);
const levelOf = (cat?: Category) => cat?.level || cat?.name || '';

const CARD = 'bg-white rounded-[17px]';
const BTN = 'w-full min-h-[50px] rounded-[14px] text-[15px] font-semibold flex items-center justify-center text-center px-4 cursor-pointer disabled:opacity-60';
const BTN_MAIN = `${BTN} bg-[#185add] text-white`;
const BTN_SOFT = `${BTN} bg-[#eaf1ff] text-[#185add]`;

function Chip({ tone, children }: { tone: string; children: React.ReactNode }) {
  return <span className={`inline-flex min-h-[28px] min-w-[91px] items-center justify-center rounded-full px-3 text-[13px] font-semibold whitespace-nowrap ${tone}`}>{children}</span>;
}

function TopBar({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <div className="flex items-center gap-2">
      <button type="button" onClick={onBack} aria-label="ย้อนกลับ" className="w-11 h-11 -ml-2 grid place-items-center rounded-full text-[#162944]">
        <ArrowLeft className="w-6 h-6" />
      </button>
      <h2 className="font-sans text-lg font-bold text-[#162944]">{title}</h2>
    </div>
  );
}

/** รูปสลิปที่แนบแล้ว กดดูขนาดใหญ่ */
function SlipImage({ path, large }: { path: string; large?: boolean }) {
  const [src, setSrc] = useState('');
  const [failed, setFailed] = useState(false);
  const [zoom, setZoom] = useState(false);
  useEffect(() => {
    let alive = true;
    setSrc(''); setFailed(false);
    slipSignedUrl(path).then((u) => alive && setSrc(u)).catch(() => alive && setFailed(true));
    return () => { alive = false; };
  }, [path]);
  return (
    <>
      <button type="button" disabled={!src} onClick={() => setZoom(true)} aria-label="ดูรูปสลิป" className={`${large ? 'w-44 h-60' : 'w-20 h-28'} shrink-0 rounded-xl border border-[#e2e8f1] bg-[#f4f7fb] overflow-hidden grid place-items-center text-[11px] text-[#576b83]`}>
        {src ? <img src={src} alt="สลิปโอนเงิน" className="w-full h-full object-cover" /> : failed ? 'เปิดรูปไม่ได้' : 'กำลังโหลด…'}
      </button>
      <PhotoLightbox src={zoom ? src : null} caption="สลิปโอนเงิน" onClose={() => setZoom(false)} />
    </>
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
                <div className="text-sm font-semibold text-slate-900">{n.title}</div>
                <div className="text-xs text-slate-600 mt-0.5">{n.body}</div>
              </div>
              <span className="text-[11px] text-slate-400 tabular-nums shrink-0 text-right">{fmtDate(n.created_at)}<br />{fmtTime(n.created_at)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

type Screen = 'detail' | 'pay' | 'slip' | 'confirm' | 'filter';
type View = { screen: Screen; id?: string; from?: Screen } | null;

export function MyRegistrationsPage() {
  const { state, navigate, toast, reload } = useMatchON();
  const [view, setView] = useState<View>(null);
  const [group, setGroup] = useState<Group>('all');
  const [tourId, setTourId] = useState('');
  const [query, setQuery] = useState('');
  const [oldFirst, setOldFirst] = useState(false);
  const [page, setPage] = useState(0);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const [busy, setBusy] = useState(false);
  const [slipErr, setSlipErr] = useState('');
  const [sheet, setSheet] = useState<{ reg: Registration; edit: boolean } | null>(null);

  // ปุ่มย้อนกลับของมือถือ/เบราว์เซอร์ -> ถอยกลับทีละหน้าย่อย
  useEffect(() => {
    const onPop = (e: PopStateEvent) => setView((e.state && e.state.myView) || null);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  const open = (v: NonNullable<View>) => {
    window.history.pushState({ myView: v }, '');
    setSlipErr('');
    setView(v);
    window.scrollTo({ top: 0 });
  };
  const back = () => {
    if (window.history.state?.myView) window.history.back();
    else setView(null);
  };

  useEffect(() => {
    if (!file) { setPreview(''); return; }
    const u = URL.createObjectURL(file);
    setPreview(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);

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

  const r = view?.id ? myRegs.find((x) => x.id === view.id) : undefined;
  const cat = r ? catOf(r) : undefined;
  const tour = r ? tourOf(r) : undefined;
  const fee = catTotal(cat);
  const st = r ? statusOf(r, fee) : null;
  const token = r?.edit_token;
  const paid = r?.pay_status === 'paid';
  const canSlip = !!r && !!token && !paid && r.status !== 'waitlist' && r.status !== 'cancelled' && fee > 0;
  const locked = r?.status === 'confirmed'; // ประเมินผ่านแล้ว: แก้ไข/ยกเลิก/ลบได้เฉพาะผู้จัด

  const pick = (f: File | undefined) => {
    if (!f || !r) return;
    setFile(f);
    setSlipErr('');
    if (view?.screen !== 'confirm') open({ screen: 'confirm', id: r.id, from: view?.screen });
  };
  const sendSlip = async () => {
    if (!file || !r || !token) return;
    setBusy(true);
    setSlipErr('');
    try {
      const fp = await slipFingerprint(file);
      const path = await uploadPhoto('slips', `${r.tournament_id}/${r.id}`, file);
      await rpcSubmitSlip(r.id, token, path, fp);
      toast('ส่งสลิปแล้ว รอผู้จัดตรวจสอบ');
      await reload();
      setFile(null);
      // มาจากหน้าวิธีชำระเงิน -> กลับไปหน้ารายละเอียดเลย ไม่ต้องผ่านหน้า QR อีกรอบ
      if (view?.from === 'pay') window.history.go(-2);
      else back();
    } catch (e: any) {
      setSlipErr(e?.message || 'ส่งสลิปไม่สำเร็จ');
      toast(e?.message || 'ส่งสลิปไม่สำเร็จ', 'err');
    } finally {
      setBusy(false);
    }
  };
  const remove = async (kind: 'cancel' | 'delete') => {
    if (!r || !token) return;
    const del = kind === 'delete';
    if (!window.confirm(del ? 'ยืนยันลบใบสมัครนี้ถาวร? ไม่สามารถกู้คืนได้' : 'ยืนยันยกเลิกใบสมัครนี้? ผู้จัดจะเห็นสถานะ "ยกเลิก"')) return;
    setBusy(true);
    try {
      if (del) await rpcDeleteMyRegistration(r.id, token);
      else await rpcCancelMyRegistration(r.id, token);
      toast(del ? 'ลบใบสมัครแล้ว' : 'ยกเลิกใบสมัครแล้ว');
      if (del) back();
      await reload();
    } catch (e: any) {
      toast(e?.message || (del ? 'ลบไม่สำเร็จ (ถ้าชำระเงินแล้วหรืออยู่ในตารางแข่ง ให้ติดต่อผู้จัด)' : 'ยกเลิกไม่สำเร็จ'), 'err');
    } finally {
      setBusy(false);
    }
  };

  const fileInput = <input type="file" accept="image/*" className="hidden" disabled={busy} onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />;
  const errBox = slipErr && <div role="alert" className="rounded-xl bg-red-50 text-red-700 text-[13px] font-semibold p-3">{slipErr}</div>;

  let body: React.ReactNode;

  if (view?.screen === 'filter') {
    const row = 'w-full min-h-[56px] rounded-[13px] px-4 flex items-center justify-between gap-3 text-left text-[14px] font-semibold';
    body = (
      <>
        <TopBar title="กรองใบสมัคร" onBack={back} />
        <h3 className="font-sans text-base font-bold text-[#162944]">รายการแข่งขัน</h3>
        <div className="space-y-1.5">
          {[{ id: '', name: 'ทุกรายการแข่งขัน' }, ...myTours].map((t) => (
            <button key={t.id} type="button" aria-pressed={tourId === t.id} onClick={() => { setTourId(t.id); setPage(0); back(); }} className={`${row} ${tourId === t.id ? 'bg-[#eaf1ff] text-[#185add]' : 'bg-white text-[#162944]'}`}>
              <span className="min-w-0">{t.name}</span>
              {tourId === t.id ? <Check className="w-5 h-5 shrink-0" /> : <ChevronRight className="w-5 h-5 shrink-0 text-[#185add]" />}
            </button>
          ))}
        </div>
        <h3 className="font-sans text-base font-bold text-[#162944]">สถานะใบสมัคร</h3>
        <div className="space-y-2">
          {GROUPS.map((g) => (
            <button key={g.id} type="button" aria-pressed={group === g.id} onClick={() => { setGroup(g.id); setPage(0); back(); }} className={group === g.id ? BTN_MAIN : BTN_SOFT}>{g.long}</button>
          ))}
        </div>
        <button type="button" onClick={() => { setTourId(''); setGroup('all'); setQuery(''); setPage(0); back(); }} className={`${BTN_SOFT} mt-6`}>ล้างตัวกรอง</button>
      </>
    );
  } else if (view && r && st && view.screen === 'pay') {
    const ppid = tour?.promptpay_id || '';
    body = (
      <>
        <TopBar title="วิธีชำระเงิน" onBack={back} />
        <div>
          <div className="text-2xl font-bold text-[#162944]">ยอดชำระ&nbsp; {baht(fee)}</div>
          <p className="text-[14px] text-[#576b83] mt-2">สแกน QR พร้อมเพย์ของผู้จัด แล้วแนบสลิป</p>
        </div>
        {ppid ? (
          <div className={`${CARD} p-4 flex flex-col items-center gap-2`}>
            <QrCodeSvg value={ppValue(ppid, fee)} size={200} />
            <div className="font-mono text-base font-bold text-[#162944] tabular-nums">{ppid}</div>
          </div>
        ) : (
          <div className={`${CARD} p-4 text-[14px] text-[#576b83]`}>ผู้จัดยังไม่ได้ตั้งค่าพร้อมเพย์ กรุณาติดต่อผู้จัด</div>
        )}
        {canSlip && <label className={BTN_MAIN}>{r.slip_path ? 'เลือกสลิปใหม่' : 'แนบสลิปโอนเงิน'}{fileInput}</label>}
        <button type="button" onClick={back} className={BTN_SOFT}>กลับไปที่ใบสมัคร</button>
      </>
    );
  } else if (view && r && st && view.screen === 'slip') {
    body = (
      <>
        <TopBar title="หลักฐานการชำระเงิน" onBack={back} />
        <div className={`${CARD} p-4`}>
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#e2e8f1]">
            <div className="min-w-0 font-bold text-[#162944] truncate">{teamOf(r)} · {codeOf(r)}</div>
            <Chip tone={st.tone}>{st.label}</Chip>
          </div>
          <div className="pt-4 flex flex-col items-center gap-3 text-center">
            <div className="text-[13px] text-[#576b83]">ยอดที่ต้องชำระ</div>
            <div className="text-3xl font-extrabold text-[#162944] tabular-nums">{baht(fee)}</div>
            {r.slip_path && <SlipImage path={r.slip_path} large />}
            {r.slip_path && <div className="text-[12px] text-[#576b83]">กดที่รูปเพื่อดูขนาดใหญ่</div>}
          </div>
        </div>
        {canSlip && <label className={BTN_MAIN}>เปลี่ยนสลิป{fileInput}</label>}
        <button type="button" onClick={back} className={BTN_SOFT}>กลับไปดูใบสมัคร</button>
      </>
    );
  } else if (view && r && st && view.screen === 'confirm' && file) {
    body = (
      <>
        <TopBar title="ตรวจสอบก่อนส่ง" onBack={back} />
        <div>
          <div className="text-lg font-bold text-[#162944]">เลือกสลิปแล้ว</div>
          <div className="text-[14px] text-[#576b83] mt-2">{teamOf(r)} · {codeOf(r)} · {baht(fee)}</div>
        </div>
        {preview && <img src={preview} alt="สลิปที่เลือก" className="max-h-80 mx-auto rounded-xl border border-[#e2e8f1]" />}
        {errBox}
        <button type="button" disabled={busy || !canSlip} onClick={() => void sendSlip()} className={BTN_MAIN}>{busy ? 'กำลังส่ง…' : 'ยืนยันส่งสลิป'}</button>
        <label className={BTN_SOFT}>เปลี่ยนไฟล์{fileInput}</label>
      </>
    );
  } else if (view && r && st) {
    const myMatches = state.matches.filter((m) => m.reg_a === r.id || m.reg_b === r.id);
    const evalInfo =
      r.status === 'confirmed' ? { label: 'ผ่านแล้ว', tone: TONE.green, note: 'หลังผ่านการประเมิน ให้ติดต่อผู้จัดหากต้องแก้ไข' }
        : r.status === 'pending' ? { label: 'รอประเมิน', tone: TONE.blue, note: 'ผู้จัดกำลังตรวจสอบระดับมือ' }
          : { label: REG_STATUS_TH[r.status], tone: r.status === 'rejected' ? TONE.red : TONE.gray, note: 'สอบถามรายละเอียดได้ที่ผู้จัด' };
    const payText =
      fee === 0 ? { text: 'รุ่นนี้ไม่มีค่าสมัคร', cls: 'text-[#576b83]' }
        : paid ? { text: 'ผู้จัดยืนยันการชำระเงินแล้ว', cls: 'text-[#087553]' }
          : r.pay_status === 'slip_sent' ? { text: 'ส่งสลิปแล้ว รอผู้จัดตรวจสอบ', cls: 'text-[#6741b5]' }
            : r.pay_status === 'rejected' ? { text: 'สลิปไม่ผ่าน กรุณาแนบใหม่', cls: 'text-red-700' }
              : !canSlip ? { text: 'ยังไม่เปิดให้ชำระเงิน', cls: 'text-[#576b83]' }
                : r.status === 'pending' ? { text: 'รอผู้จัดประเมินระดับมือ (ชำระล่วงหน้าได้)', cls: 'text-[#185add]' }
                  : { text: 'กรุณาชำระเงินเพื่อยืนยันสิทธิ์', cls: 'text-[#a34706]' };
    const needPay = canSlip && r.pay_status !== 'slip_sent';
    body = (
      <>
        <TopBar title="รายละเอียดใบสมัคร" onBack={back} />

        <section className={`${CARD} p-4`}>
          <div className="text-[14px] text-[#576b83]">{tour?.name}</div>
          <div className="mt-1 flex items-start justify-between gap-3">
            <div className="min-w-0 text-[21px] font-bold text-[#162944] break-words">{teamOf(r)} · {levelOf(cat)}</div>
            <Chip tone={st.tone}>{st.label}</Chip>
          </div>
          <div className="mt-1 text-[14px] font-medium text-[#162944]">{playersOf(r)}</div>
          <div className="mt-3 flex items-center justify-between gap-3">
            <div className="text-[13px] text-[#576b83]">{codeOf(r)} · สมัคร {fmtDate(r.created_at)}</div>
            <button type="button" onClick={() => setSheet({ reg: r, edit: false })} className="min-h-[36px] text-[13px] font-semibold text-[#185add] whitespace-nowrap">ข้อมูลนักกีฬา</button>
          </div>
        </section>

        <section className={`${CARD} p-4`}>
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-sans text-[15px] font-bold text-[#162944]">การประเมินมือ</h3>
            <Chip tone={evalInfo.tone}>{evalInfo.label}</Chip>
          </div>
          <p className="mt-2 text-[13px] text-[#576b83]">{evalInfo.note}</p>
        </section>

        <section className={`${CARD} p-4`}>
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#e2e8f1]">
            <h3 className="font-sans text-[15px] font-bold text-[#162944]">การชำระเงิน</h3>
            <span className="text-[22px] font-extrabold text-[#162944] tabular-nums">{baht(fee)}</span>
          </div>
          <div className="pt-4 space-y-3">
            <p className={`text-[14px] font-semibold ${payText.cls}`}>{payText.text}</p>
            {r.slip_path && (
              <>
                <SlipImage path={r.slip_path} />
                <button type="button" onClick={() => open({ screen: 'slip', id: r.id })} className={needPay ? BTN_SOFT : BTN_MAIN}>ดูสลิปที่ส่ง</button>
              </>
            )}
            {needPay && <button type="button" onClick={() => open({ screen: 'pay', id: r.id })} className={BTN_SOFT}>ดูวิธีชำระเงิน</button>}
            {r.slip_path && canSlip && <p className="text-[12px] text-[#576b83]">หากแนบผิด สามารถเปลี่ยนสลิปได้ในหน้าถัดไป</p>}
          </div>
        </section>

        {myMatches.length > 0 && (
          <section className={`${CARD} p-4 space-y-2`}>
            <h3 className="font-sans text-[15px] font-bold text-[#162944]">แมตช์ของคุณ ({myMatches.length})</h3>
            {myMatches.map((m) => {
              const opp = state.registrations.find((x) => x.id === (m.reg_a === r.id ? m.reg_b : m.reg_a));
              return (
                <div key={m.id} className="p-3 rounded-xl bg-[#f4f7fb] flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="font-semibold text-[#162944] truncate">{m.round_label} · พบ {teamName(opp)}</div>
                    <div className="text-[#576b83] mt-0.5 tabular-nums">
                      {m.court ? `สนาม ${m.court}` : 'รอจัดสนาม'}
                      {m.scheduled_at ? ` · ${fmtDate(m.scheduled_at)} ${fmtTime(m.scheduled_at)}` : ''}
                    </div>
                  </div>
                  <div className="text-right shrink-0 font-mono font-bold tabular-nums">
                    {m.status === 'finished' ? (
                      <span className={m.winner === r.id ? 'text-[#087553]' : 'text-[#576b83]'}>{m.winner === r.id ? 'ชนะ' : 'แพ้'} {scoreText(m)}</span>
                    ) : (
                      <span className={m.status === 'live' ? 'text-red-600' : 'text-[#185add]'}>{MATCH_TH[m.status]}</span>
                    )}
                  </div>
                </div>
              );
            })}
          </section>
        )}

        <section className={`${CARD} py-2`}>
          <Notes regId={r.id} />
          {token && !locked && (
            <div className="px-4 flex flex-wrap items-center gap-2">
              {r.reg_open !== false && (
                <button type="button" onClick={() => setSheet({ reg: r, edit: true })} className="min-h-[40px] px-3 rounded-lg border border-[#e2e8f1] text-[#162944] text-xs font-semibold">แก้ไขข้อมูล</button>
              )}
              {r.status !== 'cancelled' && (
                <button type="button" disabled={busy} onClick={() => void remove('cancel')} className="min-h-[40px] px-3 rounded-lg border border-amber-300 text-amber-700 text-xs font-semibold">ยกเลิกใบสมัคร</button>
              )}
              <button type="button" disabled={busy} onClick={() => void remove('delete')} className="min-h-[40px] px-3 rounded-lg text-red-600 text-xs font-semibold ml-auto">ลบ</button>
            </div>
          )}
          {token && locked && <div className="px-4 py-1 text-[12px] text-[#576b83]">ประเมินผ่านแล้ว — แก้ไข ลบ หรือยกเลิกได้เฉพาะผู้จัด</div>}
        </section>

        <button type="button" onClick={back} className={BTN_SOFT}>กลับไปที่ใบสมัครทั้งหมด</button>
      </>
    );
  } else {
    body = (
      <>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <h2 className="font-sans text-[24px] leading-tight font-bold text-[#162944] whitespace-nowrap">ใบสมัครของฉัน</h2>
            <span className="rounded-full bg-[#eaf1ff] text-[#185add] text-[13px] font-semibold px-3 py-1 whitespace-nowrap tabular-nums">{myRegs.length} ใบ</span>
          </div>
          <button type="button" onClick={() => navigate('register')} aria-label="สมัครรุ่นเพิ่ม" className="min-h-[38px] px-3 rounded-full bg-[#185add] text-white text-[13px] font-semibold whitespace-nowrap">+ สมัคร</button>
        </div>

        {myRegs.length ? (
          <>
            <div className="flex gap-2.5">
              <label className="flex-1 min-w-0 h-12 rounded-[13px] bg-white flex items-center gap-2.5 px-3.5">
                <Search className="w-5 h-5 shrink-0 text-[#576b83]" />
                <input value={query} onChange={(e) => { setQuery(e.target.value); setPage(0); }} type="search" placeholder="ค้นหาทีม นักกีฬา หรือเลขใบสมัคร" aria-label="ค้นหาใบสมัคร" className="w-full min-w-0 bg-transparent text-[14px] text-[#162944] placeholder:text-[#576b83] focus:outline-none" />
              </label>
              <button type="button" onClick={() => open({ screen: 'filter' })} aria-label="กรองรายการ" className="w-[46px] h-12 shrink-0 rounded-[13px] bg-white grid place-items-center text-[#185add]">
                <SlidersHorizontal className="w-5 h-5" />
              </button>
            </div>

            <div className="flex gap-1.5 overflow-x-auto">
              {GROUPS.map((g) => (
                <button key={g.id} type="button" aria-pressed={group === g.id} onClick={() => { setGroup(g.id); setPage(0); }} className={`min-h-[38px] flex-auto px-3.5 rounded-full text-[13px] font-semibold whitespace-nowrap ${group === g.id ? 'bg-[#162944] text-white' : 'bg-white text-[#576b83]'}`}>
                  {g.label}{g.id !== 'all' && <span className="ml-1.5 tabular-nums">{countOf(g.id)}</span>}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between gap-3">
              <button type="button" onClick={() => open({ screen: 'filter' })} className="min-w-0 min-h-[40px] flex items-center gap-2 text-[15px] font-semibold text-[#162944]">
                <span className="truncate">{myTours.find((t) => t.id === tourId)?.name || 'ทุกรายการแข่งขัน'}</span>
                <ChevronDown className="w-4 h-4 shrink-0" />
              </button>
              <button type="button" onClick={() => { setOldFirst((v) => !v); setPage(0); }} className="min-h-[40px] text-[13px] font-medium text-[#576b83] whitespace-nowrap">{oldFirst ? 'เก่าสุดก่อน' : 'ล่าสุดก่อน'}</button>
            </div>

            {grouped.map((g) => (
              <section key={g.tid} className={`${CARD} overflow-hidden`}>
                <h3 className="font-sans px-4 py-2.5 text-[14px] font-semibold text-[#576b83] border-b border-[#e2e8f1] truncate">{state.tournaments.find((t) => t.id === g.tid)?.name}</h3>
                {g.regs.map((x, i) => {
                  const c = catOf(x);
                  const s = statusOf(x, catTotal(c));
                  return (
                    <div key={x.id}>
                      {i > 0 && <div className="h-px bg-[#e2e8f1] mx-[18px]" />}
                      <button type="button" onClick={() => open({ screen: 'detail', id: x.id })} className="w-full px-4 py-2.5 flex items-center gap-2 text-left">
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-2 min-w-0">
                            <span className="text-[16px] font-bold text-[#162944] truncate">{teamOf(x)}</span>
                            <span className="shrink-0 max-w-[40%] truncate rounded-full bg-[#f4f7fb] px-2.5 py-0.5 text-[13px] font-semibold text-[#576b83]">{levelOf(c)}</span>
                          </span>
                          <span className="block mt-1 text-[13px] text-[#576b83] truncate">{playersOf(x)} · {codeOf(x)}</span>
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
                <span className="text-[14px] font-medium text-[#576b83] tabular-nums">{cur * PAGE_SIZE + 1}–{cur * PAGE_SIZE + shown.length} จาก {list.length} ใบ</span>
                {pages > 1 && (
                  <div className="flex gap-2">
                    <button type="button" disabled={cur === 0} onClick={() => setPage(cur - 1)} className="min-h-[42px] px-4 rounded-full bg-white text-[13px] font-semibold text-[#576b83] disabled:opacity-40">ก่อนหน้า</button>
                    <button type="button" disabled={cur >= pages - 1} onClick={() => setPage(cur + 1)} className="min-h-[42px] px-4 rounded-full bg-[#eaf1ff] text-[13px] font-semibold text-[#185add] disabled:opacity-40">ถัดไป →</button>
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
      {sheet && <AthleteSheet key={`${sheet.reg.id}-${sheet.edit}`} reg={sheet.reg} startEdit={sheet.edit} onClose={() => setSheet(null)} />}
    </div>
  );
}
