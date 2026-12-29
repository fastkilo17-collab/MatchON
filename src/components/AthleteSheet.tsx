import React, { useEffect, useState } from 'react';
import { Camera, ExternalLink, Film, Lock, MessageSquare, Pencil, Phone, ReceiptText, Trash2, Trophy, Users } from 'lucide-react';
import { useMatchON } from '../context/MatchONContext';
import { ResponsiveSheet, PhotoThumb, PhotoLightbox, TeamAvatars, ClipModal, QrCodeSvg } from './UiKit';
import PlayerProfile from './PlayerProfile';
import { slipFingerprint } from '../lib/slipCheck';
import { rpcSubmitSlip, rpcUpdateRegistration, rpcCancelMyRegistration, rpcDeleteMyRegistration, slipSignedUrl } from '../lib/db';
import { promptPayPayload } from '../utils/promptpay';
import { sb, uploadPhoto } from '../lib/supabase';
import { MATCH_TH, PAY_TH, REG_STATUS_TH, baht, catTotal, fmtDate, fmtTime, regNo, scoreText, shuttleText, teamName } from '../utils/bracket';
import type { Category, PayStatus, Registration, RegStatus } from '../types/matchon';

/** สถานะชำระเงินที่ถูกต้อง: รุ่นฟรีไม่ต้องชำระ */
export function payInfo(r: Registration, cat?: Category | null): { label: string; tone: string } {
  if (r.pay_status === 'paid') return { label: PAY_TH.paid, tone: 'bg-emerald-700 text-white' };
  if (r.pay_status === 'slip_sent') return { label: PAY_TH.slip_sent, tone: 'bg-violet-100 text-violet-900' };
  if (r.pay_status === 'rejected') return { label: PAY_TH.rejected, tone: 'bg-red-50 text-red-600' };
  if (cat && catTotal(cat) === 0) return { label: 'ไม่มีค่าสมัคร', tone: 'bg-slate-100 text-slate-500' };
  return { label: PAY_TH.unpaid, tone: 'bg-orange-100 text-orange-900' };
}

export const REG_TONE: Record<string, string> = {
  pending: 'bg-amber-50 text-amber-700',
  confirmed: 'bg-sky-700 text-white',
  waitlist: 'bg-indigo-100 text-indigo-900',
  rejected: 'bg-red-50 text-red-600',
  cancelled: 'bg-slate-100 text-slate-500',
};

/** ชื่อนักกีฬาแยกบรรทัดละคน (เดี่ยว: ชื่อจริง / ชื่อเล่น) */
export function PlayerLines({ r, className = '' }: { r: Registration; className?: string }) {
  const one = (n?: string, k?: string) => (n ? (k && k !== n ? `${n} (${k})` : n) : '');
  const lines = r.p2_name ? [one(r.p1_name, r.p1_nick), one(r.p2_name, r.p2_nick)] : [r.p1_name, r.p1_nick && r.p1_nick !== r.p1_name ? `ชื่อเล่น ${r.p1_nick}` : ''];
  return (
    <div className={className}>
      {lines.filter(Boolean).map((l, i) => (
        <div key={i} className={i === 0 ? 'text-sm font-bold text-slate-900 truncate' : 'text-sm text-slate-700 truncate'}>{l}</div>
      ))}
    </div>
  );
}

function ppValue(id: string, amount: number): string {
  try { return promptPayPayload(id, amount); } catch { return id; }
}

/** รูปย่อสลิป กดดูขนาดใหญ่ */
function SlipThumb({ path, onOpen }: { path: string; onOpen: (src: string) => void }) {
  const [src, setSrc] = useState('');
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    setSrc(''); setFailed(false);
    slipSignedUrl(path).then((u) => alive && setSrc(u)).catch(() => alive && setFailed(true));
    return () => { alive = false; };
  }, [path]);
  return (
    <button type="button" disabled={!src} onClick={() => onOpen(src)} aria-label="ดูรูปสลิป" className="mx-auto w-24 h-32 rounded-xl border border-slate-200 bg-slate-100 shadow-sm overflow-hidden grid place-items-center text-[11px] text-slate-400">
      {src ? <img src={src} alt="สลิปโอนเงิน" className="w-full h-full object-cover" /> : failed ? 'เปิดรูปไม่ได้' : 'กำลังโหลด…'}
    </button>
  );
}

const inp = 'w-full min-h-[44px] px-3 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:border-blue-500';

function Section({ icon: Icon, title, children, aside }: { icon: React.ComponentType<{ className?: string }>; title: string; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white overflow-hidden">
      <header className="px-4 py-2.5 bg-slate-50 border-b border-slate-100 flex items-center justify-between gap-2">
        <h4 className="flex items-center gap-2 text-xs font-bold text-slate-700 tracking-wide"><Icon className="w-4 h-4 text-blue-600" />{title}</h4>
        {aside}
      </header>
      <div className="p-4 space-y-3">{children}</div>
    </section>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 text-sm">
      <span className="text-xs text-slate-500 shrink-0 pt-0.5">{label}</span>
      <span className="text-right font-semibold text-slate-900 min-w-0 break-words">{children}</span>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-xs font-semibold text-slate-600">{label}</span>
      {children}
    </label>
  );
}

type Draft = {
  category_id: string; club: string; status: RegStatus; pay_status: PayStatus; note: string; seed: string; video_url: string;
  p1_name: string; p1_nick: string; p1_phone: string; p1_year: string; p1_photo: string; p1_history: string; p1_video: string;
  p2_name: string; p2_nick: string; p2_phone: string; p2_year: string; p2_photo: string; p2_history: string; p2_video: string;
};

const toDraft = (r: Registration): Draft => ({
  category_id: r.category_id, club: r.club || '', status: r.status, pay_status: r.pay_status, note: r.note || '', seed: r.seed != null ? String(r.seed) : '', video_url: r.video_url || '',
  p1_name: r.p1_name, p1_nick: r.p1_nick || '', p1_phone: r.p1_phone || '', p1_year: r.p1_year ? String(r.p1_year) : '', p1_photo: r.p1_photo || '', p1_history: r.p1_history || '', p1_video: r.p1_video || '',
  p2_name: r.p2_name || '', p2_nick: r.p2_nick || '', p2_phone: r.p2_phone || '', p2_year: r.p2_year ? String(r.p2_year) : '', p2_photo: r.p2_photo || '', p2_history: r.p2_history || '', p2_video: r.p2_video || '',
});

/**
 * Popup ข้อมูลนักกีฬา — ผู้จัดแก้ได้ทุกช่อง, เจ้าของใบสมัครแก้ข้อมูลส่วนตัว/คลิปได้ (ตอนเปิดรับสมัคร),
 * คนอื่นดูได้อย่างเดียว (ไม่เห็นเบอร์โทร/สลิป)
 */
/** อายุจากปีเกิด (พ.ศ. หรือ ค.ศ. ก็ได้) */
const ageOf = (yr: number | string): number | null => {
  const y = Number(yr);
  if (!y || y < 1000) return null;
  const be = new Date().getFullYear() + 543;
  const born = y > 2400 ? y : y + 543;
  const a = be - born;
  return a >= 0 && a < 120 ? a : null;
};

export function AthleteSheet({ reg, onClose, seq, startEdit }: { reg: Registration | null; onClose: () => void; seq?: number; startEdit?: boolean }) {
  const { state, isManagerOf, updateRegistration, deleteRegistration, toast, reload, can } = useMatchON();
  const [edit, setEdit] = useState(false);
  const [d, setD] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [slipErr, setSlipErr] = useState('');
  const [payOpen, setPayOpen] = useState(false);
  const [slipSrc, setSlipSrc] = useState<string | null>(null);
  const [profSlot, setProfSlot] = useState<0 | 1 | 2>(0);
  const [lowWarn, setLowWarn] = useState<{ name: string; level: string }[]>([]);
  const warnKey = reg ? `${reg.id}|${reg.category_id}` : '';
  useEffect(() => {
    setLowWarn([]);
    if (!warnKey) return;
    let alive = true;
    void sb.rpc('reg_level_warnings', { p_reg: warnKey.split('|')[0] }).then(({ data }) => { if (alive) setLowWarn((data as { name: string; level: string }[]) || []); });
    return () => { alive = false; };
  }, [warnKey]);
  const [clip, setClip] = useState<{ url: string; title: string } | null>(null);
  const [noteEdit, setNoteEdit] = useState(false);
  const [noteDraft, setNoteDraft] = useState('');

  useEffect(() => {
    setEdit(!!startEdit);
    setNoteEdit(false);
    setSlipErr('');
    setPayOpen(false);
    setD(reg ? toDraft(reg) : null);
  }, [reg?.id]);

  if (!reg) return <ResponsiveSheet open={false} onClose={onClose} title="">{null}</ResponsiveSheet>;
  const live = state.registrations.find((x) => x.id === reg.id) || reg;
  const cat = state.categories.find((c) => c.id === live.category_id);
  const isMgr = isManagerOf(live.tournament_id);
  // ประเมินผ่านแล้ว (confirmed) เจ้าของแก้ไข/ลบ/ยกเลิกเองไม่ได้ ทำได้เฉพาะผู้จัด
  const isOwner = !isMgr && !!live.is_mine && !!live.edit_token && live.reg_open !== false && live.status !== 'confirmed';
  const canSlip = !isMgr && !!live.is_mine && !!live.edit_token && live.pay_status !== 'paid' && live.status !== 'waitlist' && live.status !== 'cancelled' && catTotal(cat) > 0;
  const canSee = isMgr || !!live.is_mine; // เบอร์โทร/การเงินเห็นเฉพาะผู้จัดและเจ้าของ
  const canReg = isMgr && can('reg_manage', live.tournament_id);
  const canRegDel = isMgr && can('reg_delete', live.tournament_id);
  const canEdit = canReg || canRegDel || isOwner;
  const doubles = !!live.p2_name || cat?.kind === 'doubles';
  const pay = payInfo(live, cat);
  const tournament = state.tournaments.find((t) => t.id === live.tournament_id);

  const set = (patch: Partial<Draft>) => setD((p) => (p ? { ...p, ...patch } : p));
  const pickPhoto = async (who: 1 | 2, file?: File) => {
    if (!file) return;
    setBusy(true);
    try {
      const path = await uploadPhoto('photos', live.tournament_id, file);
      set(who === 1 ? { p1_photo: path } : { p2_photo: path });
    } catch (e: any) {
      toast(e?.message || 'อัปโหลดรูปไม่สำเร็จ', 'err');
    } finally {
      setBusy(false);
    }
  };
  const sendSlip = async (file?: File) => {
    if (!file || !live.edit_token) return;
    setBusy(true);
    setSlipErr('');
    try {
      const fp = await slipFingerprint(file);
      const path = await uploadPhoto('slips', `${live.tournament_id}/${live.id}`, file);
      await rpcSubmitSlip(live.id, live.edit_token, path, fp);
      toast('ส่งสลิปแล้ว รอผู้จัดตรวจสอบ');
      await reload();
    } catch (e: any) {
      setSlipErr(e?.message || 'ส่งสลิปไม่สำเร็จ');
      toast(e?.message || 'ส่งสลิปไม่สำเร็จ', 'err');
    } finally {
      setBusy(false);
    }
  };
  // เจ้าของใบสมัครยกเลิก/ลบเองได้ จนกว่าจะประเมินผ่าน
  const canSelfRemove = !isMgr && !!live.is_mine && !!live.edit_token && live.status !== 'confirmed';
  const removeMine = async (kind: 'cancel' | 'delete') => {
    if (!live.edit_token) return;
    const gone = kind === 'delete';
    if (!window.confirm(gone ? 'ยืนยันลบใบสมัครนี้ถาวร? ไม่สามารถกู้คืนได้' : 'ยืนยันยกเลิกใบสมัครนี้? ผู้จัดจะเห็นสถานะ "ยกเลิก"')) return;
    setBusy(true);
    try {
      if (gone) await rpcDeleteMyRegistration(live.id, live.edit_token);
      else await rpcCancelMyRegistration(live.id, live.edit_token);
      toast(gone ? 'ลบใบสมัครแล้ว' : 'ยกเลิกใบสมัครแล้ว');
      if (gone) onClose();
      await reload();
    } catch (e: any) {
      toast(e?.message || (gone ? 'ลบไม่สำเร็จ (ถ้าชำระเงินแล้วหรืออยู่ในตารางแข่ง ให้ติดต่อผู้จัด)' : 'ยกเลิกไม่สำเร็จ'), 'err');
    } finally {
      setBusy(false);
    }
  };
  const myMatches = live.is_mine ? state.matches.filter((m) => m.reg_a === live.id || m.reg_b === live.id) : [];

  const save = async () => {
    if (!d) return;
    if (!d.p1_name.trim()) return toast('กรอกชื่อนักกีฬา', 'err');
    if ([d.p1_video, doubles ? d.p2_video : ''].some((v) => v.trim() && !/^https?:\/\//i.test(v.trim()))) return toast('ลิงก์คลิปต้องขึ้นต้นด้วย http:// หรือ https://', 'err');
    const yr = (s: string) => (s.trim() ? Number(s) : null);
    if (isMgr) {
      updateRegistration(live.id, {
        category_id: d.category_id, club: d.club.trim(), status: d.status, pay_status: d.pay_status, note: d.note.trim(),
        seed: d.seed === '' ? null : Number(d.seed), video_url: d.p1_video.trim() || (doubles ? d.p2_video.trim() : '') || d.video_url.trim(),
        p1_name: d.p1_name.trim(), p1_nick: d.p1_nick.trim(), p1_phone: d.p1_phone.trim(), p1_year: yr(d.p1_year), p1_photo: d.p1_photo || null, p1_history: d.p1_history.trim(), p1_video: d.p1_video.trim(),
        ...(doubles ? { p2_name: d.p2_name.trim(), p2_nick: d.p2_nick.trim(), p2_phone: d.p2_phone.trim(), p2_year: yr(d.p2_year), p2_photo: d.p2_photo || null, p2_history: d.p2_history.trim(), p2_video: d.p2_video.trim() } : {}),
      });
      setEdit(false);
      return;
    }
    setBusy(true);
    try {
      await rpcUpdateRegistration({
        id: live.id, token: live.edit_token!, club: d.club.trim(), video: d.p1_video.trim() || (doubles ? d.p2_video.trim() : '') || d.video_url.trim(),
        p1: { name: d.p1_name, nick: d.p1_nick, phone: d.p1_phone, year: yr(d.p1_year), photo: d.p1_photo || null, history: d.p1_history, video: d.p1_video },
        p2: doubles ? { name: d.p2_name, nick: d.p2_nick, phone: d.p2_phone, year: yr(d.p2_year), photo: d.p2_photo || null, history: d.p2_history, video: d.p2_video } : undefined,
      });
      toast('บันทึกข้อมูลแล้ว');
      setEdit(false);
      await reload();
    } catch (e: any) {
      toast(e?.message || 'บันทึกไม่สำเร็จ', 'err');
    } finally {
      setBusy(false);
    }
  };

  const del = async () => {
    if (!window.confirm(`ลบใบสมัคร "${teamName(live)}" ? ลบแล้วกู้คืนไม่ได้`)) return;
    if (await deleteRegistration(live.id)) onClose();
  };

  const playerCard = (n: 1 | 2) => {
    const nm = n === 1 ? live.p1_name : live.p2_name;
    const nk = n === 1 ? live.p1_nick : live.p2_nick;
    const ph = n === 1 ? live.p1_phone : live.p2_phone;
    const yr = n === 1 ? live.p1_year : live.p2_year;
    const photo = n === 1 ? live.p1_display_photo || live.p1_photo : live.p2_display_photo || live.p2_photo;
    const hist = n === 1 ? live.p1_history : live.p2_history;
    const vid = (n === 1 ? live.p1_video : live.p2_video) || '';
    const vidHref = /^https?:\/\//i.test(vid) ? vid : '';
    const dn = (k: 'name' | 'nick' | 'phone' | 'year' | 'photo' | 'history' | 'video') => (d as any)[`p${n}_${k}`] as string;
    const sk = (k: 'name' | 'nick' | 'phone' | 'year' | 'history' | 'video') => (v: string) => set({ [`p${n}_${k}`]: v } as Partial<Draft>);
    return (
      <Section icon={Users} title={doubles ? `นักกีฬาคนที่ ${n}` : 'นักกีฬา'} aside={edit ? undefined : (
        <button type="button" onClick={() => setProfSlot(n === 1 ? 1 : 2)} className="shrink-0 -my-1 min-h-[36px] px-2.5 rounded-lg bg-slate-200 text-slate-700 text-[11px] font-semibold">โปรไฟล์</button>
      )}>
        {edit && d ? (
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <PhotoThumb photo={dn('photo')} name={dn('name')} nick={dn('nick')} size={52} />
              <label className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl bg-blue-50 text-blue-700 text-xs font-semibold cursor-pointer">
                <Camera className="w-4 h-4" /> {busy ? 'กำลังอัปโหลด…' : 'เปลี่ยนรูป'}
                <input type="file" accept="image/*" className="hidden" disabled={busy} onChange={(e) => void pickPhoto(n, e.target.files?.[0])} />
              </label>
            </div>
            <Field label="ชื่อ-นามสกุล"><input className={inp} value={dn('name')} onChange={(e) => sk('name')(e.target.value)} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="ชื่อเล่น"><input className={inp} value={dn('nick')} onChange={(e) => sk('nick')(e.target.value)} /></Field>
              <Field label="ปีเกิด (พ.ศ.)"><input className={inp} inputMode="numeric" maxLength={4} value={dn('year')} onChange={(e) => sk('year')(e.target.value.replace(/\D/g, ''))} /></Field>
            </div>
            <Field label="เบอร์โทร"><input className={inp} inputMode="tel" value={dn('phone')} onChange={(e) => sk('phone')(e.target.value)} /></Field>
            <Field label="ประวัติการแข่ง">
              <textarea rows={2} maxLength={500} value={dn('history')} onChange={(e) => sk('history')(e.target.value)} placeholder="เช่น แชมป์ … ปี 2568 / รองแชมป์ …" className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm" />
            </Field>
            <Field label="คลิปการแข่ง (ลิงก์)"><input className={inp} inputMode="url" placeholder="https://" value={dn('video')} onChange={(e) => sk('video')(e.target.value)} /></Field>
          </div>
        ) : (
          <div className={doubles ? 'flex flex-col items-center gap-2 text-center' : 'flex items-center gap-3.5'}>
            <PhotoThumb photo={photo} name={nm} nick={n === 1 ? live.p1_nick : live.p2_nick} size={52} />
            <div className="min-w-0 space-y-0.5">
              <div className="text-base font-bold text-slate-900 break-words">{nm}</div>
              <div className="text-xs text-slate-500">ชื่อเล่น {nk && nk !== nm ? nk : nk || '-'}</div>
              {canSee ? (
                <div className={`flex items-center gap-1.5 text-xs text-slate-600 ${doubles ? 'justify-center' : ''}`}><Phone className="w-3.5 h-3.5" /> {ph || '-'}</div>
              ) : !canSee ? (
                <div className={`flex items-center gap-1.5 text-[11px] text-slate-400 ${doubles ? 'justify-center' : ''}`}><Lock className="w-3 h-3" /> เบอร์โทรเห็นเฉพาะผู้จัด</div>
              ) : null}
              <div className="text-xs text-slate-500">
                ปีเกิด {yr || '-'}
                {yr && ageOf(yr) != null ? <span className="font-semibold text-slate-700"> · อายุ {ageOf(yr)} ปี</span> : <span> · อายุ -</span>}
              </div>
            </div>
          </div>
        )}
        {!edit && (
          <div className="rounded-xl bg-slate-50 px-3 py-2">
            <div className="text-[11px] font-bold text-slate-500 mb-0.5">ประวัติการแข่ง</div>
            <div className="text-sm text-slate-800 whitespace-pre-wrap break-words">{hist || <span className="text-slate-400">-</span>}</div>
          </div>
        )}
        {!edit && vidHref && (
          <button type="button" onClick={() => setClip({ url: vidHref, title: nm || 'คลิปการแข่ง' })} className="w-full flex items-center justify-between gap-2 min-h-[40px] px-3 rounded-xl bg-blue-50 text-blue-700 text-xs font-semibold">
            <span className="inline-flex items-center gap-1.5 min-w-0"><Film className="w-3.5 h-3.5 shrink-0" /><span className="truncate">ดูคลิปการแข่ง</span></span>
            <Film className="w-3.5 h-3.5 shrink-0" />
          </button>
        )}
      </Section>
    );
  };

  const videoHref = live.video_url && /^https?:\/\//i.test(live.video_url) ? live.video_url : '';

  return (
    <>
      <ResponsiveSheet
        open
        onClose={onClose}
        title={teamName(live)}
        subtitle={[regNo(live) ? `ใบสมัคร ${regNo(live)}` : seq ? `#${seq}` : '', cat?.name].filter(Boolean).join(' · ')}
        footer={
          edit ? (
            <div className="grid grid-cols-2 gap-2.5">
              <button type="button" onClick={() => { setD(toDraft(live)); setEdit(false); }} className="min-h-[46px] rounded-xl bg-white border border-slate-200 text-sm font-semibold text-slate-700">ยกเลิก</button>
              <button type="button" disabled={busy} onClick={() => void save()} className="min-h-[46px] rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold disabled:opacity-60">บันทึก</button>
            </div>
          ) : canEdit ? (
            <div className="flex gap-2.5">
              {canRegDel && (
                <button type="button" onClick={() => void del()} className="min-h-[46px] px-4 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 text-sm font-semibold inline-flex items-center gap-1.5">
                  <Trash2 className="w-4 h-4" /> ลบ
                </button>
              )}
              {(canReg || isOwner) && <button type="button" onClick={() => { setD(toDraft(live)); setEdit(true); }} className="flex-1 min-h-[46px] rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5">
                <Pencil className="w-4 h-4" /> แก้ไขข้อมูล
              </button>}
            </div>
          ) : undefined
        }
      >
        {d && (
          <div className="space-y-3.5">
            {isMgr && lowWarn.length > 0 && (
              <div role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-800">
                <div className="font-bold">⚠️ สมัครรุ่นต่ำกว่าระดับมือ</div>
                {lowWarn.map((w) => <div key={w.name}>{w.name} · มือ {w.level}</div>)}
              </div>
            )}
            {/* สถานะ */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className={`text-sm font-bold px-3 py-1.5 rounded-lg ${REG_TONE[live.status]}`}>{REG_STATUS_TH[live.status]}</span>
              <span className={`text-sm font-bold px-3 py-1.5 rounded-lg ${pay.tone}`}>{pay.label}</span>
              {live.seed != null && <span className="text-sm font-bold px-3 py-1.5 rounded-lg bg-blue-50 text-blue-700">มือวาง {live.seed}</span>}
            </div>

            {canReg && !edit && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 space-y-2">
                <div className="text-[11px] font-bold text-slate-500">เปลี่ยนสถานะด่วน (ยืนยันก่อนเปลี่ยน)</div>
                <div className="text-[11px] text-slate-500">ประเมิน</div>
                <div className="grid grid-cols-5 gap-1">
                  {(Object.entries(REG_STATUS_TH) as [RegStatus, string][]).map(([k, l]) => (
                    <button key={k} type="button" disabled={live.status === k} onClick={() => { if (window.confirm(`เปลี่ยนสถานะประเมินเป็น "${l}" ?\n${teamName(live)}`)) updateRegistration(live.id, { status: k }); }} className={`min-h-[34px] px-0.5 rounded-lg text-[11px] font-semibold whitespace-nowrap ${live.status === k ? REG_TONE[k] : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'}`}>{l}</button>
                  ))}
                </div>
                <div className="text-[11px] text-slate-500">ชำระเงิน</div>
                <div className="grid grid-cols-4 gap-1">
                  {(Object.entries(PAY_TH) as [PayStatus, string][]).map(([k, l]) => (
                    <button key={k} type="button" disabled={live.pay_status === k} onClick={() => { if (window.confirm(`เปลี่ยนสถานะชำระเงินเป็น "${l}" ?\n${teamName(live)}`)) updateRegistration(live.id, { pay_status: k }); }} className={`min-h-[34px] px-0.5 rounded-lg text-[11px] font-semibold whitespace-nowrap ${live.pay_status === k ? 'bg-slate-800 text-white' : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'}`}>{l}</button>
                  ))}
                </div>
              </div>
            )}

            {canSee && <Section icon={Trophy} title="ทีม / ก๊วน">
              {edit && d ? (
                <input className={inp} value={d.club} onChange={(e) => set({ club: e.target.value })} placeholder="ชื่อทีม / ก๊วน" />
              ) : (
                <div className="text-base font-extrabold text-slate-900">{live.club || '-'}</div>
              )}
            </Section>}
            {doubles ? (
              <div className={edit ? 'space-y-3.5' : 'grid grid-cols-2 gap-2.5 items-start'}>
                {playerCard(1)}
                {playerCard(2)}
              </div>
            ) : playerCard(1)}

            {canSee && <Section icon={ReceiptText} title="ข้อมูลการสมัคร">
              {edit && isMgr ? (
                <div className="space-y-3">
                  <Field label="รุ่นที่สมัคร">
                    <select className={inp} value={d.category_id} onChange={(e) => set({ category_id: e.target.value })}>
                      {state.categories.filter((c) => c.tournament_id === live.tournament_id).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </Field>
                  {d.category_id !== live.category_id && <div className="text-[11px] text-amber-700">ย้ายรุ่น: ถ้าจัดสายไปแล้วควรล้าง/จัดสายใหม่ และค่าสมัครเปลี่ยนตามรุ่นใหม่</div>}
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="สถานะประเมิน">
                      <select className={inp} value={d.status} onChange={(e) => set({ status: e.target.value as RegStatus })}>
                        {Object.entries(REG_STATUS_TH).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                      </select>
                    </Field>
                    <Field label="มือวาง (Seed)"><input className={inp} type="number" min={1} value={d.seed} onChange={(e) => set({ seed: e.target.value })} placeholder="ไม่ใช่มือวาง" /></Field>
                  </div>
                </div>
              ) : edit && isOwner ? (
                <div className="text-xs text-slate-500">รุ่นและสถานะแก้โดยผู้จัดเท่านั้น</div>
              ) : (
                <div className="space-y-2">
                  <Row label="รุ่น">{cat?.name || '-'}</Row>
                  <Row label="สมัครเมื่อ">{fmtDate(live.created_at)}</Row>
                  {tournament && <Row label="รายการ">{tournament.name}</Row>}
                </div>
              )}
            </Section>}

            {canSee && (
              <Section icon={ReceiptText} title="การชำระเงิน">
                {edit && isMgr ? (
                  <Field label="สถานะการชำระเงิน">
                    <select className={inp} value={d.pay_status} onChange={(e) => set({ pay_status: e.target.value as PayStatus })}>
                      {Object.entries(PAY_TH).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                    </select>
                  </Field>
                ) : (
                  <div className="space-y-2">
                    <Row label="สถานะ"><span className={`text-sm font-bold px-2.5 py-1 rounded-lg ${pay.tone}`}>{pay.label}</span></Row>
                    <Row label="ค่าสมัคร">{catTotal(cat) ? `${baht(catTotal(cat))}${cat?.shuttle_fee ? ` (รวม ${shuttleText(cat)})` : ''}` : 'ฟรี'}</Row>
                  </div>
                )}
                {live.slip_path && (isMgr || live.is_mine) && <SlipThumb path={live.slip_path} onOpen={setSlipSrc} />}
                {canSlip && catTotal(cat) > 0 && (
                  <>
                    <button type="button" aria-expanded={payOpen} onClick={() => setPayOpen((v) => !v)} className="w-full min-h-[40px] rounded-xl bg-blue-50 text-blue-700 text-xs font-semibold shadow-sm">
                      {payOpen ? 'ซ่อน QR พร้อมเพย์' : 'สแกนจ่าย QR พร้อมเพย์'}
                    </button>
                    {payOpen && (tournament?.promptpay_id ? (
                      <div className="flex flex-col items-center gap-2">
                        <QrCodeSvg value={ppValue(tournament.promptpay_id, catTotal(cat))} size={170} />
                        <div className="font-mono text-sm font-bold text-slate-900 tabular-nums">{tournament.promptpay_id}</div>
                      </div>
                    ) : <div className="text-center text-xs text-slate-500">ผู้จัดยังไม่ได้ตั้งค่าพร้อมเพย์</div>)}
                    <label className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold shadow-md shadow-blue-600/20 cursor-pointer">
                      <Camera className="w-4 h-4" /> {busy ? 'กำลังส่ง…' : live.slip_path ? 'แนบสลิปใหม่' : 'แนบสลิปโอนเงิน'}
                      <input type="file" accept="image/*" className="hidden" disabled={busy} onChange={(e) => { void sendSlip(e.target.files?.[0]); e.target.value = ''; }} />
                    </label>
                  </>
                )}
                {slipErr && <div role="alert" className="rounded-lg bg-red-50 text-red-700 text-xs font-semibold p-2.5">{slipErr}</div>}
              </Section>
            )}

            {!edit && videoHref && videoHref !== live.p1_video && videoHref !== live.p2_video && (
              <Section icon={Film} title="คลิปการแข่ง">
                <button type="button" onClick={() => setClip({ url: videoHref, title: 'คลิปการแข่ง' })} className="w-full flex items-center justify-between gap-2 min-h-[44px] px-3.5 rounded-xl bg-blue-50 text-blue-700 text-sm font-semibold">
                  <span className="truncate">{live.video_url}</span>
                  <Film className="w-4 h-4 shrink-0" />
                </button>
              </Section>
            )}

            {!edit && myMatches.length > 0 && (
              <Section icon={Trophy} title={`แมตช์ของคุณ (${myMatches.length})`}>
                {myMatches.map((m) => (
                  <div key={m.id} className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 p-2.5 text-xs">
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 truncate">{m.round_label} · พบ {teamName(state.registrations.find((x) => x.id === (m.reg_a === live.id ? m.reg_b : m.reg_a)))}</div>
                      <div className="text-slate-500 mt-0.5">{m.court ? `สนาม ${m.court}` : 'รอจัดสนาม'}{m.scheduled_at ? ` · ${fmtDate(m.scheduled_at)} ${fmtTime(m.scheduled_at)}` : ''}</div>
                    </div>
                    <div className="shrink-0 font-bold text-blue-700">{m.status === 'finished' ? `${m.winner === live.id ? 'ชนะ' : 'แพ้'} ${scoreText(m)}` : MATCH_TH[m.status]}</div>
                  </div>
                ))}
              </Section>
            )}

            {!edit && canSelfRemove && (
              <div className="flex gap-2">
                {live.status !== 'cancelled' && <button type="button" disabled={busy} onClick={() => void removeMine('cancel')} className="flex-1 min-h-[42px] rounded-xl border border-amber-300 bg-white text-amber-700 text-xs font-semibold shadow-sm">ยกเลิกใบสมัคร</button>}
                <button type="button" disabled={busy} onClick={() => void removeMine('delete')} className="flex-1 min-h-[42px] rounded-xl border border-red-200 bg-white text-red-600 text-xs font-semibold shadow-sm">ลบใบสมัคร</button>
              </div>
            )}
            {!edit && !isMgr && live.is_mine && live.status === 'confirmed' && <div className="text-[11px] text-slate-500 text-center">ประเมินผ่านแล้ว — แก้ไข ลบ หรือยกเลิกได้เฉพาะผู้จัด</div>}

            <Section icon={MessageSquare} title="หมายเหตุ">
              {!edit && isMgr && noteEdit ? (
                <div className="space-y-2">
                  <textarea rows={3} maxLength={300} autoFocus value={noteDraft} onChange={(e) => setNoteDraft(e.target.value)} placeholder="เช่น เหตุผลที่ไม่ผ่าน / สิ่งที่ต้องแก้ไข (ทุกคนเห็น)" className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm" />
                  <div className="grid grid-cols-2 gap-2">
                    <button type="button" onClick={() => setNoteEdit(false)} className="min-h-[40px] rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700">ยกเลิก</button>
                    <button type="button" onClick={() => { updateRegistration(live.id, { note: noteDraft.trim() }); setD((p) => (p ? { ...p, note: noteDraft.trim() } : p)); setNoteEdit(false); }} className="min-h-[40px] rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold">บันทึกหมายเหตุ</button>
                  </div>
                </div>
              ) : edit && isMgr ? (
                <textarea rows={3} maxLength={300} value={d.note} onChange={(e) => set({ note: e.target.value })} placeholder="เช่น เหตุผลที่ไม่ผ่าน / สิ่งที่ต้องแก้ไข (ทุกคนเห็น)" className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm" />
              ) : live.note ? (
                <div className="text-sm font-medium text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 whitespace-pre-wrap break-words">{live.note}</div>
              ) : (
                <div className="text-sm text-slate-400">-</div>
              )}
              {isMgr && !edit && !noteEdit && (
                <button type="button" onClick={() => { setNoteDraft(live.note || ''); setNoteEdit(true); }} className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold">
                  <Pencil className="w-3.5 h-3.5" /> แก้ไขหมายเหตุ
                </button>
              )}
            </Section>
          </div>
        )}
      </ResponsiveSheet>
      <PhotoLightbox src={slipSrc} caption="สลิปโอนเงิน" onClose={() => setSlipSrc(null)} />
      {profSlot !== 0 && <PlayerProfile target={{ reg: live.id, slot: profSlot }} onClose={() => setProfSlot(0)} />}
      <ClipModal url={clip?.url || null} title={clip?.title} onClose={() => setClip(null)} />
    </>
  );
}

/** การ์ดนักกีฬาในรายการ (ใช้ร่วมกันทุกบทบาท)
 *  แถวบน: ลำดับ + ทีม | รุ่น ........ [ผ่าน][ชำระ] / วันที่สมัคร (ชิดขวา)
 *  แถวล่าง: รูป (ใต้รูป = ลิงก์คลิป) + ชื่อนักกีฬา (บาง/เล็ก) + หมายเหตุใต้คนที่ 2 */
export function AthleteCard({ r, cat, seq, onOpen, extra }: { r: Registration; cat?: Category | null; seq?: number; onOpen: () => void; extra?: React.ReactNode }) {
  const pay = payInfo(r, cat);
  const okUrl = (v?: string | null) => (v && /^https?:\/\//i.test(v.trim()) ? v.trim() : '');
  const clips = Array.from(new Set([okUrl(r.p1_video), r.p2_name ? okUrl(r.p2_video) : '', okUrl(r.video_url)].filter(Boolean)));
  const [clipOpen, setClipOpen] = useState<number | null>(null);
  const one = (n?: string, k?: string) => (n ? (k && k !== n ? `${n} (${k})` : n) : '');
  const names = r.p2_name ? [one(r.p1_name, r.p1_nick), one(r.p2_name, r.p2_nick)] : [r.p1_name, r.p1_nick && r.p1_nick !== r.p1_name ? r.p1_nick : ''];
  return (
    <div role="button" tabIndex={0} onClick={onOpen} onKeyDown={(e) => { if (e.key === 'Enter') onOpen(); }} className="px-3 py-2 hover:bg-slate-50/70 transition-colors cursor-pointer min-w-0 space-y-1">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex items-center gap-2.5">
          {seq != null && <span className="shrink-0 min-w-[24px] h-6 px-1 grid place-items-center rounded-md bg-blue-50 text-blue-700 text-xs font-extrabold tabular-nums">{seq}</span>}
          <div className="min-w-0 text-[13px] leading-tight font-extrabold text-slate-900 truncate">
            {r.club || 'ไม่ระบุทีม'}{cat ? <span className="font-bold text-slate-500"> | {cat.name}</span> : null}
          </div>
        </div>
        <div className="shrink-0 flex flex-col items-end gap-0.5">
          <div className="flex items-center gap-1.5">
            {extra}
            <span className={`text-[10px] leading-tight font-bold px-1.5 py-0.5 rounded ${REG_TONE[r.status]}`}>{REG_STATUS_TH[r.status]}</span>
            <span className={`text-[10px] leading-tight font-bold px-1.5 py-0.5 rounded ${pay.tone}`}>{pay.label}</span>
          </div>
          <span className="text-[9px] leading-none text-slate-400 tabular-nums">สมัคร {fmtDate(r.created_at)}</span>
        </div>
      </div>
      <div className="flex items-start gap-2 min-w-0">
        <div className="shrink-0 flex flex-col items-center gap-1">
          <TeamAvatars reg={r} size={30} flat />
          {clips.length > 0 && (
            <div className="flex items-center justify-center gap-1">
              {clips.map((u, i) => (
                <button key={i} type="button" onClick={(e) => { e.stopPropagation(); setClipOpen(i); }} className="inline-flex items-center gap-0.5 text-[10px] leading-tight font-bold px-1.5 py-0.5 rounded bg-red-50 text-red-600 whitespace-nowrap">
                  {clips.length === 1 && <Film className="w-2.5 h-2.5" />} คลิป{clips.length > 1 ? ` ${i + 1}` : ''}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="min-w-0 flex-1 space-y-0 pt-0">
          {names.filter(Boolean).map((l, i) => (
            <div key={i} className="text-[12px] leading-snug font-normal text-slate-600 truncate">{l}</div>
          ))}
          {r.note && <div className="text-[10px] leading-snug text-slate-600 bg-amber-50/70 rounded px-1.5 py-0.5 mt-0.5 break-words">📝 {r.note}</div>}
        </div>
      </div>
      <ClipModal url={clipOpen != null ? clips[clipOpen] || null : null} title={`${r.club || r.p1_name}${clips.length > 1 && clipOpen != null ? ` · คลิป ${clipOpen + 1}` : ''}`} onClose={() => setClipOpen(null)} />
    </div>
  );
}
