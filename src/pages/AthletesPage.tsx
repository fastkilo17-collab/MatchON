import { catTotal as catTotalOf, eligibleForBracket } from '../utils/bracket';
import { RosterPage } from './RosterPage';
import { AthleteCard, AthleteSheet } from '../components/AthleteSheet';
import React, { useEffect, useState } from 'react';
import { Camera,
  CheckCircle2,
  Download,
  Plus,
  Sparkles,
  Users,
  Wallet,
  XCircle,
} from 'lucide-react';
import { MatchFilters } from '../components/MatchFilters';
import { useMatchON } from '../context/MatchONContext';
import { photoUrl, uploadPhoto, sb } from '../lib/supabase';
import type { PayStatus, RegStatus, Registration } from '../types/matchon';
import {
  baht,
  downloadCsv,
  PAY_TH,
  REG_STATUS_TH,
  teamFullName,
  teamName,
  catTotal,
  shuttleText,
  regSeqMap,
  byRegTime,
  teamRealWithNick,
  playersNick,
} from '../utils/bracket';
import { slipSignedUrl } from '../lib/db';
import { PhotoThumb, PhotoLightbox, ResponsiveSheet } from '../components/UiKit';

function ManageAthletes() {
  const {
    activeTournament,
    tCategories,
    tRegistrations,
    catMap,
    routeParam,
    addRegistration,
    simulateRegistrations,
    toast,
    updateRegistration,
    deleteRegistration,
  } = useMatchON();

  const [query, setQuery] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [quickFilter, setQuickFilter] = useState<'all' | 'slip_sent' | 'unpaid' | 'paid' | 'pending' | 'confirmed' | 'waitlist'>('all');
  const [selectedReg, setSelectedReg] = useState<Registration | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [slipSrc, setSlipSrc] = useState<string | null>(null);
  const openSlip = async (path: string) => {
    try { setSlipSrc(await slipSignedUrl(path)); } catch (e: any) { toast(e?.message || 'เปิดสลิปไม่ได้', 'err'); }
  };

  const [f1, setF1] = useState<File | null>(null);
  const [f2, setF2] = useState<File | null>(null);
  const [newReg, setNewReg] = useState({
    category_id: '',
    club: '',
    p1_name: '',
    p1_nick: '',
    p1_phone: '',
    p1_age: '',
    p2_name: '',
    p2_nick: '',
    p2_age: '',
  });

  useEffect(() => {
    if (routeParam === 'slip_sent' || routeParam === 'pending') {
      setQuickFilter(routeParam);
    }
  }, [routeParam]);

  if (!activeTournament) {
    return <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">ยังไม่มีรายการแข่งขัน</div>;
  }

  const seq = regSeqMap(tRegistrations);
  const filtered = [...tRegistrations].sort(byRegTime).filter((r) => {
    if (catFilter && r.category_id !== catFilter) return false;
    if (quickFilter === 'slip_sent' && r.pay_status !== 'slip_sent') return false;
    if (quickFilter === 'unpaid' && !(r.pay_status === 'unpaid' && catMap[r.category_id] && catTotalOf(catMap[r.category_id]) > 0)) return false;
    if (quickFilter === 'paid' && r.pay_status !== 'paid') return false;
    if (quickFilter === 'pending' && r.status !== 'pending') return false;
    if (quickFilter === 'confirmed' && r.status !== 'confirmed') return false;
    if (quickFilter === 'waitlist' && r.status !== 'waitlist') return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return [r.p1_name, r.p1_nick, r.p1_phone, r.p2_name, r.p2_nick, r.club].some((v) =>
      (v || '').toLowerCase().includes(q),
    );
  });

  const sumCats = tCategories.filter((c) => !catFilter || c.id === catFilter);
  const sumRegs = tRegistrations.filter((r) => !catFilter || r.category_id === catFilter);
  const sumApplied = sumRegs.length;
  const sumConfirmed = sumRegs.filter((r) => r.status === 'confirmed').length;
  const sumPaid = sumRegs.filter((r) => r.pay_status === 'paid').length;
  const sumLeft = Math.max(0, sumCats.reduce((a, c) => a + c.max_teams, 0) - sumRegs.filter((r) => eligibleForBracket(r, catMap[r.category_id])).length);
  const sumMax = sumCats.reduce((a, c) => a + c.max_teams, 0);
  const sumItems: Array<[string, number, string]> = [
    ['สมัคร', sumApplied, 'text-white'],
    ['ผ่าน', sumConfirmed, 'text-[#f4cd75]'],
    ['ชำระ', sumPaid, 'text-white'],
    ['สิทธิ์เหลือ', sumLeft, 'text-white'],
  ];

  const paidTotal = filtered
    .filter((r) => r.pay_status === 'paid')
    .reduce((sum, r) => sum + catTotal(catMap[r.category_id]), 0);

  const handleExportCsv = () => {
    downloadCsv(`นักกีฬา-${activeTournament.slug}.csv`, [
      ['รุ่น', 'ทีม/ก๊วน', 'ผู้เล่น 1', 'ชื่อเล่น 1', 'เบอร์โทร', 'ผู้เล่น 2', 'สถานะ', 'การชำระเงิน', 'มือวาง'],
      ...filtered.map((r) => [
        catMap[r.category_id]?.name || '',
        r.club,
        r.p1_name,
        r.p1_nick,
        r.p1_phone,
        r.p2_name || '',
        REG_STATUS_TH[r.status],
        PAY_TH[r.pay_status],
        r.seed ?? '',
      ]),
    ]);
  };

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cid = newReg.category_id || tCategories[0]?.id;
    if (!cid || !newReg.p1_name.trim()) return;
    const isDoubles = catMap[cid]?.kind === 'doubles';
    if (isDoubles && !newReg.p2_name.trim()) { toast('กรุณากรอกชื่อผู้เล่น 2', 'err'); return; }
    const hasP2 = isDoubles;
    if (!f1 || (hasP2 && !f2)) {
      toast('กรุณาแนบรูปนักกีฬาให้ครบ (บังคับ)', 'err');
      return;
    }
    const warn = await sb.rpc('level_warnings', { p_category: cid, p_players: [{ name: newReg.p1_name.trim() }, ...(hasP2 ? [{ name: newReg.p2_name.trim() }] : [])] });
    const low = (warn.data as { name: string; level: string }[] | null) || [];
    if (low.length && !window.confirm(`รุ่นนี้ต่ำกว่าระดับมือของ\n${low.map((w) => `${w.name} (มือ ${w.level})`).join('\n')}\n(เทียบจากชื่อที่ตรงกัน) ยืนยันเพิ่ม?`)) return;
    try {
      const tid = activeTournament.id;
      const ph1 = await uploadPhoto('photos', tid, f1);
      const ph2 = hasP2 && f2 ? await uploadPhoto('photos', tid, f2) : null;
      await addRegistration(
        {
          tournament_id: tid,
          category_id: cid,
          club: newReg.club.trim(),
          p1_name: newReg.p1_name.trim(),
          p1_nick: newReg.p1_nick.trim() || newReg.p1_name.trim().split(' ')[0],
          p1_phone: newReg.p1_phone.trim(),
          p1_year: yearFromAge(newReg.p1_age),
          p1_photo: ph1,
          p2_name: hasP2 ? newReg.p2_name.trim() : undefined,
          p2_nick: hasP2 ? newReg.p2_nick.trim() || newReg.p2_name.trim().split(' ')[0] : undefined,
          p2_year: yearFromAge(newReg.p2_age),
          p2_photo: ph2,
        },
        { autoConfirm: false, payStatus: 'unpaid' },
      );
    } catch (err: any) {
      toast(err?.message || 'อัปโหลดรูปไม่สำเร็จ', 'err');
      return;
    }
    setAddOpen(false);
    setF1(null);
    setF2(null);
    setNewReg({ category_id: '', club: '', p1_name: '', p1_nick: '', p1_phone: '', p1_age: '', p2_name: '', p2_nick: '', p2_age: '' });
  };

  const selectedCatObj = catMap[newReg.category_id || tCategories[0]?.id || ''];

  return (
    <div className="space-y-3">
      <div className="-mx-4 grid grid-cols-4 divide-x divide-white/40 bg-[#061d39] px-2.5 pb-4 pt-2 text-center text-white sm:-mx-6 md:mx-0 md:rounded-b-2xl print:bg-white print:text-black"
        aria-label={`สรุปจำนวน ${catFilter ? catMap[catFilter]?.name || '' : 'ทุกรุ่น'}`}>
        {sumItems.map(([l, v, c]) => (
          <div key={l} className="min-w-0">
            <div className={`font-display text-[21px] max-[360px]:text-lg font-bold leading-tight tabular-nums print:text-black ${c}`}>
              {v}{l === 'สมัคร' && <span className="text-xs max-[360px]:text-[10px] font-semibold text-white/80 print:text-black">/{sumMax}</span>}
            </div>
            <div className="text-[11px] font-medium">{l}</div>
          </div>
        ))}
      </div>

      {/* Header Actions */}
      <div className="space-y-2.5">
        <h2 className="hidden print:block font-display text-xl font-bold text-slate-900">จัดการนักกีฬาและใบสมัคร</h2>
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs text-slate-600 tabular-nums">
          <div className="flex items-center gap-1.5">
            <Users className="h-4 w-4 text-[#084de4]" />
            {filtered.length === tRegistrations.length ? 'ทั้งหมด' : 'แสดง'}
            <strong className="text-sm text-[#061d39]">
              {filtered.length}{filtered.length !== tRegistrations.length && <span className="text-xs font-medium text-slate-500">/{tRegistrations.length}</span>}
            </strong>
            ทีม
          </div>
          <div className="flex items-center gap-1.5" title="ยอดชำระแล้วในรายการที่กรอง">
            <Wallet className="h-4 w-4 text-emerald-700" />
            ชำระแล้ว
            <strong className="text-sm text-emerald-700">{baht(paidTotal)}</strong>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs font-semibold max-[359px]:gap-1.5 max-[359px]:text-[11px] noprint">
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#084de4] px-1 text-white hover:bg-[#003bc2]"
          >
            <Plus className="h-4 w-4" />
            เพิ่มนักกีฬา
          </button>
          {tCategories[0] && (
            <button
              type="button"
              onClick={() => simulateRegistrations(catFilter || tCategories[0].id, 4)}
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#c7dcff] bg-[#edf4ff] px-1 text-[#1244a4] hover:bg-[#dbeafe]"
            >
              <Sparkles className="h-4 w-4" />
              จำลอง +4 ทีม
            </button>
          )}
          <button
            type="button"
            onClick={handleExportCsv}
            aria-label="ส่งออก CSV"
            className="inline-flex min-h-11 flex-[0.65] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-1 text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-4 w-4" />
            CSV
          </button>
        </div>
      </div>

      <MatchFilters query={query} setQuery={setQuery}
        placeholder="ค้นหาชื่อนักกีฬา ชื่อเล่น เบอร์โทร หรือก๊วน..."
        active={!!catFilter || quickFilter !== 'all'}>
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar p-1 bg-slate-200/70 rounded-2xl" aria-label="กรองตามรุ่น">
          {[{ id: '', name: `ทุกรุ่น (${tCategories.length})` }, ...tCategories].map((c) => (
            <button
              key={c.id || 'all'}
              type="button"
              aria-pressed={catFilter === c.id}
              onClick={() => setCatFilter(c.id)}
              className={`min-h-[40px] px-4 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                catFilter === c.id ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar p-1 bg-slate-100 rounded-xl" aria-label="กรองตามสถานะ">
          {(
            [
              ['all', `ทั้งหมด (${tRegistrations.length})`],
              ['slip_sent', `รอตรวจสลิป (${tRegistrations.filter((r) => r.pay_status === 'slip_sent').length})`],
              ['unpaid', `รอชำระ (${tRegistrations.filter((r) => r.pay_status === 'unpaid' && catMap[r.category_id] && catTotalOf(catMap[r.category_id]) > 0).length})`],
              ['paid', `ชำระแล้ว (${tRegistrations.filter((r) => r.pay_status === 'paid').length})`],
              ['pending', `รอประเมิน (${tRegistrations.filter((r) => r.status === 'pending').length})`],
              ['confirmed', `ผ่าน (${tRegistrations.filter((r) => r.status === 'confirmed').length})`],
              ['waitlist', `สำรอง (${tRegistrations.filter((r) => r.status === 'waitlist').length})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={quickFilter === key}
              onClick={() => setQuickFilter(key)}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                quickFilter === key ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </MatchFilters>

      {/* Athlete List (Mobile Tap Cards + Desktop Clean Rows) */}
      <div className="bg-white border border-slate-200/80 rounded-2xl divide-y divide-slate-100 overflow-hidden">
        {filtered.length ? (
          filtered.map((r) => (
            <AthleteCard
              key={r.id}
              r={r}
              cat={catMap[r.category_id]}
              seq={seq[r.id]}
              onOpen={() => setSelectedReg(r)}
              extra={r.slip_path ? (
                <button type="button" onClick={(e) => { e.stopPropagation(); void openSlip(r.slip_path!); }} className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-violet-50 text-violet-700">ดูสลิป</button>
              ) : null}
            />
          ))
        ) : (
          <div className="p-10 text-center text-sm text-slate-500">ไม่พบข้อมูลนักกีฬาตามเงื่อนไขที่เลือก</div>
        )}
      </div>

      <AthleteSheet reg={selectedReg} onClose={() => setSelectedReg(null)} seq={selectedReg ? seq[selectedReg.id] : undefined} />
      <PhotoLightbox src={slipSrc} caption="สลิปโอนเงิน" onClose={() => setSlipSrc(null)} />

      {/* Add Athlete Sheet */}
      <ResponsiveSheet
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="เพิ่มนักกีฬา / ทีมเข้าแข่งขัน"
        subtitle="เพิ่มโดยผู้จัด สถานะเริ่มต้น: รอประเมิน · ยังไม่ชำระ"
      >
        <form onSubmit={handleAddSubmit} className="space-y-3.5">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700">รุ่นการแข่งขัน</span>
            <select
              value={newReg.category_id || tCategories[0]?.id || ''}
              onChange={(e) => setNewReg({ ...newReg, category_id: e.target.value })}
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 bg-white text-sm"
            >
              {tCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700">ทีม / ก๊วน</span>
            <input
              value={newReg.club}
              onChange={(e) => setNewReg({ ...newReg, club: e.target.value })}
              placeholder="เช่น Smash Club"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm"
            />
          </label>
          <PlayerRow n={1} required name={newReg.p1_name} nick={newReg.p1_nick} age={newReg.p1_age} file={f1} onFile={setF1}
            onChange={(k, v) => setNewReg({ ...newReg, [`p1_${k}`]: v })} />
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700">เบอร์โทร</span>
            <input
              type="tel"
              value={newReg.p1_phone}
              onChange={(e) => setNewReg({ ...newReg, p1_phone: e.target.value })}
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm"
            />
          </label>
          {selectedCatObj?.kind === 'doubles' && (
            <PlayerRow n={2} required name={newReg.p2_name} nick={newReg.p2_nick} age={newReg.p2_age} file={f2} onFile={setF2}
              onChange={(k, v) => setNewReg({ ...newReg, [`p2_${k}`]: v })} />
          )}

          <button
            type="submit"
            className="w-full min-h-[46px] rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
          >
            บันทึกผู้สมัคร
          </button>
        </form>
      </ResponsiveSheet>
    </div>
  );
}

/** อายุ -> ปีเกิด พ.ศ. (ระบบเก็บเป็นปีเกิด) */
const yearFromAge = (v: string): number | null => {
  const a = Number(v);
  return a >= 3 && a <= 99 ? new Date().getFullYear() + 543 - a : null;
};

/** บรรทัดเดียว: ชื่อ · ชื่อเล่น · อายุ · ปุ่มเลือกรูป */
function PlayerRow({ n, required, name, nick, age, file, onFile, onChange }: {
  n: 1 | 2; required?: boolean; name: string; nick: string; age: string; file: File | null;
  onFile: (f: File | null) => void; onChange: (k: 'name' | 'nick' | 'age', v: string) => void;
}) {
  const preview = React.useMemo(() => (file ? URL.createObjectURL(file) : ''), [file]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  const inp = 'w-full min-h-[44px] px-2.5 rounded-xl border border-slate-200 text-sm';
  const lbl = 'text-xs font-semibold text-slate-700 whitespace-nowrap';
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,0.6fr)_48px_44px] gap-2 items-end">
      <label className="block space-y-1 min-w-0">
        <span className={lbl}>ชื่อผู้เล่น {n}{required ? ' *' : ''}</span>
        <input required={required} value={name} onChange={(e) => onChange('name', e.target.value)} className={inp} />
      </label>
      <label className="block space-y-1 min-w-0">
        <span className={lbl}>ชื่อเล่น</span>
        <input value={nick} onChange={(e) => onChange('nick', e.target.value)} className={inp} />
      </label>
      <label className="block space-y-1">
        <span className={lbl}>อายุ</span>
        <input inputMode="numeric" maxLength={2} value={age} onChange={(e) => onChange('age', e.target.value.replace(/\D/g, ''))} className={`${inp} px-1! text-center`} />
      </label>
      <label className="block space-y-1 cursor-pointer">
        <span className={`${lbl} block text-center`}>รูป *</span>
        <span className="w-11 h-11 grid place-items-center overflow-hidden rounded-xl border border-dashed border-slate-300 bg-slate-50 text-slate-500">
          {preview ? <img src={preview} alt={`รูปผู้เล่น ${n}`} className="w-full h-full object-cover" /> : <Camera className="w-5 h-5" />}
        </span>
        <input type="file" accept="image/*" className="hidden" onChange={(e) => onFile(e.target.files?.[0] || null)} />
      </label>
    </div>
  );
}

/** หน้าเดียว: ผู้จัดเห็นหน้าจัดการ, คนอื่นเห็นรายชื่ออ่านอย่างเดียว */
export function AthletesPage() {
  const { activeTournament, isManagerOf } = useMatchON();
  return activeTournament && isManagerOf(activeTournament.id) ? <ManageAthletes /> : <RosterPage />;
}
