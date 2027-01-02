import { SectionLayout, bar, panel, searchBox, tabStyle } from '../components/SectionLayout';
import React, { useState } from 'react';
import {
  Award, CheckCircle2, Palette, Save, ShieldCheck, UserRound,
  Download,
  Pencil,
  Plus,
  Printer,
  Trash2,
  Trophy,
} from 'lucide-react';
import { AccountBox, LineLoginCard } from '../components/AuthDialog';
import { rpcUpdateProfile, type StaffRow } from '../lib/db';
import { BackupPanel } from '../components/BackupPanel';
import { sb } from '../lib/supabase';
import { ProfilePhoto } from '../components/ProfilePhoto';
import { useMatchON } from '../context/MatchONContext';
import { MatchNo, ResponsiveSheet } from '../components/UiKit';
import { UserPicker } from '../components/UserPicker';
import {
  baht,
  computeStandings,
  standingPtsFor,
  downloadCsv,
  FORMAT_TH,
  PAY_TH,
  peopleCount, playersNick,
  REG_STATUS_TH,
  ruleText,
  scoreText,
  teamName,
  catTotal,
  shuttleText,
} from '../utils/bracket';

/** ช่องกรอกในตาราง: ความกว้างคอลัมน์เท่าข้อความที่ยาวที่สุดในคอลัมน์ (ใช้ตัวช่วยวัดความกว้างที่มองไม่เห็น) */
function FitInput({ value, onCommit, className = '', type = 'text', placeholder }: { value: string; onCommit: (v: string) => unknown; className?: string; type?: string; placeholder?: string }) {
  const [v, setV] = useState(value);
  React.useEffect(() => setV(value), [value]);
  return (
    <span className="inline-grid">
      <span aria-hidden="true" className={`invisible whitespace-pre col-start-1 row-start-1 px-2 text-sm ${className}`}>{(v || placeholder || ' ') + ' '}</span>
      <input
        type={type}
        size={1}
        value={v}
        placeholder={placeholder}
        onChange={(e) => setV(e.target.value)}
        onBlur={() => onCommit(v)}
        className={`col-start-1 row-start-1 w-full min-w-0 min-h-[34px] px-2 rounded-md border border-transparent hover:border-slate-200 focus:border-blue-400 focus:bg-white bg-transparent text-sm ${className}`}
      />
    </span>
  );
}

/** เหรียญรางวัล emoji ขนาดใหญ่: ทอง/เงิน/ทองแดง */
function Medal({ tier }: { tier: 1 | 2 | 3 }) {
  return (
    <span role="img" aria-label={tier === 1 ? 'เหรียญทอง' : tier === 2 ? 'เหรียญเงิน' : 'เหรียญทองแดง'} className="text-4xl leading-none shrink-0 select-none">
      {tier === 1 ? '🥇' : tier === 2 ? '🥈' : '🥉'}
    </span>
  );
}

/** ถ้วยรางวัล ทอง/เงิน/ทองแดง (ใช้กับสายบน) */
function TrophyCup({ tier }: { tier: 1 | 2 | 3 }) {
  const [main, dark] = tier === 1 ? ['#f5b301', '#b77900'] : tier === 2 ? ['#b8c0cc', '#77808e'] : ['#cd7f32', '#8a4f17'];
  return (
    <svg role="img" aria-label={tier === 1 ? 'ถ้วยทอง' : tier === 2 ? 'ถ้วยเงิน' : 'ถ้วยทองแดง'} viewBox="0 0 48 48" className="w-10 h-10 shrink-0">
      <path d="M13 9H6v3c0 6 4 10 10 10M35 9h7v3c0 6-4 10-10 10" fill="none" stroke={dark} strokeWidth="3.5" strokeLinecap="round" />
      <path d="M12 5h24v12c0 8-5 13-12 13s-12-5-12-13Z" fill={main} stroke={dark} strokeWidth="2" strokeLinejoin="round" />
      <path d="M21 29h6v8h-6z" fill={main} stroke={dark} strokeWidth="2" />
      <path d="M14 37h20v6H14z" fill={dark} />
      <path d="M17 9v8c0 4 1.5 6.5 3.5 8" fill="none" stroke="#fff" strokeOpacity=".6" strokeWidth="2.5" strokeLinecap="round" />
      <text x="25" y="20" textAnchor="middle" fontSize="12" fontWeight="800" fill="#fff">{tier}</text>
    </svg>
  );
}

function WinnersPodium({ first, second, third }: { first: string; second: string | null; third: string[] }) {
  const { regMap } = useMatchON();
  const steps = [
    { rank: 2, ids: second ? [second] : [], label: 'รองชนะเลิศ', lift: 'pt-7', color: 'from-[#f7faff] via-[#d6deeb] to-[#9eacc3] text-[#192b42] border-white' },
    { rank: 1, ids: [first], label: 'ชนะเลิศ', lift: 'pt-0', color: 'from-amber-100 via-[#ffda76] to-[#eab243] text-amber-950 border-yellow-100' },
    { rank: 3, ids: third, label: third.length > 1 ? 'อันดับ 3 ร่วม' : 'อันดับ 3', lift: 'pt-12', color: 'from-orange-100 via-[#f2b482] to-[#d68851] text-orange-950 border-orange-100' },
  ] as const;
  return (
    <div className="grid grid-cols-3 gap-1 rounded-xl bg-[radial-gradient(ellipse_at_top,#295482,#061d39_76%)] px-1.5 pt-3 text-center print:break-inside-avoid [print-color-adjust:exact]">
      {steps.map(({ rank, ids, label, lift, color }) => (
        <div key={rank} className={`flex min-w-0 flex-col items-center ${lift}`}>
          {!!ids.length && <>
            <TrophyCup tier={rank} />
            <div className={`mt-1 w-full flex-1 rounded-t-lg border-t-4 bg-gradient-to-br px-1 pb-3 pt-1 shadow-md ${color}`}>
              <h4 className="text-[11px] font-bold">{label}</h4>
              {ids.map(id => (
                <div key={id} className="mt-1 border-t border-black/15 pt-1 [overflow-wrap:anywhere]">
                  <div className="text-xs font-extrabold leading-snug">{playersNick(regMap[id]) || 'รอข้อมูลทีม'}</div>
                  {regMap[id]?.club && <div className="mt-0.5 text-[11px] leading-snug">{regMap[id].club}</div>}
                </div>
              ))}
            </div>
          </>}
        </div>
      ))}
    </div>
  );
}

export function ResultsPage() {
  const { activeTournament, tCategories, tMatches, tBrackets, tRules, regMap, catMap } = useMatchON();
  const [catFilter, setCatFilter] = useState('');
  const [query, setQuery] = useState('');
  const [scores, setScores] = useState(false);

  if (!activeTournament) {
    return <SectionLayout title="ผลการแข่งขัน" trophy>
      <p className={panel + ' p-8 text-center text-sm'}>ยังไม่มีรายการแข่งขัน</p>
    </SectionLayout>;
  }

  const finished = tMatches
    .filter(
      (m) =>
        m.status === 'finished' &&
        m.reg_a &&
        m.reg_b &&
        (!catFilter || m.category_id === catFilter),
    )
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at));

  const podiums = tCategories.map((cat) => {
    const ms = tMatches.filter((m) => m.category_id === cat.id);
    const b = tBrackets.find((x) => x.category_id === cat.id);
    const fmt = b?.format || cat.format;
    const ko = ms.filter((m) => m.stage === 'knockout' || (m.stage === 'main' && fmt === 'knockout'));
    const lowList = ms.filter((m) => m.stage === 'lower');
    const finalOf = (list: typeof ms) => {
      if (!list.length) return { first: null as string | null, second: null as string | null, third: [] as string[] };
      const top = Math.max(...list.map((m) => m.round));
      const fm = list.find((m) => m.round === top && m.status === 'finished');
      if (!fm || !fm.winner) return { first: null as string | null, second: null as string | null, third: [] as string[] };
      // อันดับ 3 (ร่วม) = ผู้แพ้รอบรองชนะเลิศที่แข่งจริง (ไม่นับบาย) — สายนี้ไม่มีแมตช์ชิงที่ 3
      const third = top >= 2
        ? list.filter((m) => m.round === top - 1 && m.status === 'finished' && m.winner && m.reg_a && m.reg_b).map((m) => (m.winner === m.reg_a ? m.reg_b : m.reg_a) as string)
        : [];
      return { first: fm.winner as string | null, second: (fm.winner === fm.reg_a ? fm.reg_b : fm.reg_a) as string | null, third };
    };
    if (ko.length) {
      const up = finalOf(ko);
      const lo = finalOf(lowList);
      return { cat, first: up.first, second: up.second, third: up.third, fourth: null as string | null, lFirst: lo.first, lSecond: lo.second, lThird: lo.third, hasLower: lowList.length > 0 };
    }
    if (ms.length && ms.every((m) => m.status === 'finished') && (fmt === 'round_robin' || fmt === 'league')) {
      const ids = [...new Set(ms.flatMap((m) => [m.reg_a, m.reg_b]).filter(Boolean) as string[])];
      const st = computeStandings(ids, ms, standingPtsFor(cat.id, tCategories, tRules));
      return { cat, first: st[0]?.id || null, second: st[1]?.id || null, third: st[2] ? [st[2].id] : [], fourth: st[3]?.id || null, lFirst: null, lSecond: null, lThird: [] as string[], hasLower: false };
    }
    if (fmt === 'swiss') {
      const sw = ms.filter((m) => m.stage === 'swiss');
      const n = new Set(sw.flatMap((m) => [m.reg_a, m.reg_b]).filter(Boolean)).size;
      const total = Math.max(2, Math.ceil(Math.log2(Math.max(2, n))));
      if (sw.length && sw.every((m) => m.status === 'finished') && Math.max(...sw.map((m) => m.round)) >= total) {
        const st = computeStandings([...new Set(sw.flatMap((m) => [m.reg_a, m.reg_b]).filter(Boolean) as string[])], sw, standingPtsFor(cat.id, tCategories, tRules));
        return { cat, first: st[0]?.id || null, second: st[1]?.id || null, third: st[2] ? [st[2].id] : [], fourth: st[3]?.id || null, lFirst: null, lSecond: null, lThird: [] as string[], hasLower: false };
      }
    }
    return { cat, first: null, second: null, third: [] as string[], fourth: null as string | null, lFirst: null, lSecond: null, lThird: [] as string[], hasLower: false };
  });

  const visible = finished.filter(m => [m.match_no, m.round_label, teamName(regMap[m.reg_a!]), teamName(regMap[m.reg_b!])].join(' ').toLowerCase().includes(query.trim().replace(/^#/, '').toLowerCase()));
  const filtered = podiums.filter(p => !catFilter || p.cat.id === catFilter);
  return (
    <SectionLayout title="ผลการแข่งขัน" trophy
      stats={[['รุ่น', filtered.length], ['ได้แชมป์แล้ว', filtered.filter(p => p.first).length], ['แมตช์จบแล้ว', finished.length]]}>
      <div className="flex gap-1 rounded-2xl bg-white p-1 shadow-sm noprint">
        <button aria-pressed={!scores} onClick={() => setScores(false)} className={tabStyle(!scores)}>ทำเนียบแชมป์</button>
        <button aria-pressed={scores} onClick={() => setScores(true)} className={tabStyle(scores)}>ผลรายคู่</button>
      </div>
      <div className="flex gap-2 noprint">
        <select aria-label="กรองตามรุ่น" value={catFilter} onChange={e => setCatFilter(e.target.value)} className={searchBox + (scores ? ' max-w-[38%]' : '')}>
          <option value="">ทุกรุ่น</option>
          {tCategories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        {scores && <input type="search" aria-label="ค้นหาผลการแข่งขัน" placeholder="ชื่อทีม / รอบ / #แมตช์" className={searchBox + ' min-w-0'} value={query} onChange={e => setQuery(e.target.value)} />}
      </div>
      {/* Podium Cards */}
      <section className={`${scores ? 'hidden print:grid' : 'grid'} grid-cols-1 gap-3 lg:grid-cols-2`}>
        {!filtered.length && <p className="p-6 text-center text-sm">ยังไม่มีรุ่นแข่งขัน</p>}
        {filtered.map(({ cat, first, second, third, fourth, lFirst, lSecond, lThird, hasLower }) => (
          <div key={cat.id} className={panel + ' p-3 pt-0'}>
            <div className={bar + ' -mx-3 mb-3'}>
              <h3 className="break-words">{cat.name}</h3>
              <Award className={`w-4 h-4 ${first ? 'text-amber-500' : 'text-slate-300'}`} />
            </div>
            {first ? (
              <div className="space-y-2 text-sm">
                {hasLower && <h4 className="text-center text-xs font-bold text-slate-600">สายบน</h4>}
                <WinnersPodium first={first} second={second} third={third} />
                {fourth && (
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/70 flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-600">อันดับ 4</span>
                    <span className="font-semibold text-slate-800 min-w-0 break-words text-right">{teamName(regMap[fourth])}</span>
                  </div>
                )}
                {hasLower && lFirst && (
                  <div className="p-3 rounded-xl bg-sky-50 border border-sky-200/70 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex shrink-0 items-center gap-2 text-xs font-bold text-sky-800"><Medal tier={1} />ชนะเลิศ สายล่าง</span>
                      <span className="font-bold text-slate-900 min-w-0 break-words text-right">{teamName(regMap[lFirst])}</span>
                    </div>
                    {lSecond && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex shrink-0 items-center gap-2 text-xs font-semibold text-slate-600"><Medal tier={2} />รองฯ สายล่าง</span>
                        <span className="font-semibold text-slate-800 min-w-0 break-words text-right">{teamName(regMap[lSecond])}</span>
                      </div>
                    )}
                    {lThird.map((id, i) => (
                      <div key={id} className="flex items-center justify-between gap-2">
                        <span className="flex shrink-0 items-center gap-2 text-xs font-semibold text-slate-600"><Medal tier={3} />{i === 0 ? `อันดับ 3${lThird.length > 1 ? ' ร่วม' : ''} สายล่าง` : ''}</span>
                        <span className="font-semibold text-slate-800 min-w-0 break-words text-right">{teamName(regMap[id])}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="py-2 text-center text-xs text-slate-500">รอผลสรุปอันดับ</div>
            )}
          </div>
        ))}
      </section>

      <section className={panel + (scores ? '' : ' hidden print:block')}>
        <h3 className={bar}>ผลรายคู่ <span className="text-[#f4cd75]">{visible.length} แมตช์</span></h3>
        {visible.map(m => (
          <article key={m.id} className="space-y-1 border-b border-slate-200 px-3 py-2 last:border-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <MatchNo n={m.match_no} />{catMap[m.category_id]?.name} · {m.round_label}
            </div>
            {[m.reg_a, m.reg_b].map((id,i) => (
              <div key={i} className={`flex items-center gap-2 text-sm ${m.winner === id ? 'font-bold text-blue-700' : 'text-slate-600'}`}>
                <span className="mr-auto min-w-0 break-words">{teamName(regMap[id!])}</span>
                {m.winner === id && <Trophy aria-label="ชนะ" size={15} className="shrink-0 text-amber-600" />}
                {m.sets?.map((set,j) => <b key={j} className="w-6 shrink-0 text-right tabular-nums">{set[i]}</b>)}
              </div>
            ))}
          </article>
        ))}
        {!visible.length && <p className="p-6 text-center text-sm text-slate-500">{query ? 'ไม่พบผลการแข่งขัน' : 'ยังไม่มีแมตช์ที่จบแล้ว'}</p>}
      </section>
    </SectionLayout>
  );
}

export function RulesStaffPage() {
  const {
    state,
    activeTournament,
    tRules,
    tCategories,
    tBrackets,
    addRulePreset,
    deleteRulePreset,
    updateRulePreset,
    assignCategoryRule,
    addStandardRules,
  } = useMatchON();

  const [ruleName, setRuleName] = useState('');
  const [mode, setMode] = useState<'one' | 'bo3' | 'bo5' | 'two'>('bo3');
  const [points, setPoints] = useState(21);
  const [cap, setCap] = useState(30);
  const [deuce, setDeuce] = useState(true);
  const [winPts, setWinPts] = useState(2);
  const [drawPts, setDrawPts] = useState(1);
  const [lossPts, setLossPts] = useState(0);
  const [ptsMap, setPtsMap] = useState<Record<string, number>>({});

  const [mapping, setMapping] = useState(false);
  const [ruleOpen, setRuleOpen] = useState(false);
  const [editRuleId, setEditRuleId] = useState<string | null>(null);
  const [delRuleId, setDelRuleId] = useState<string | null>(null);

  if (!activeTournament) {
    return <SectionLayout title="จัดการกติกา">
      <p className={panel + ' p-8 text-center text-sm'}>ยังไม่มีรายการแข่งขัน</p>
    </SectionLayout>;
  }

  const isOrganizer = state.role === 'organizer';

  // ผลเซตที่เป็นไปได้ของแต่ละรูปแบบ (เซตที่เราชนะ-เซตที่คู่แข่งชนะ)
  const outcomeKeys = (md: string) => (md === 'one' ? ['1-0', '0-1'] : md === 'two' ? ['2-0', '1-1', '0-2'] : md === 'bo5' ? ['3-0', '3-1', '3-2', '2-3', '1-3', '0-3'] : ['2-0', '2-1', '1-2', '0-2']);
  const defaultPts = (k: string) => { const [x, y] = k.split('-').map(Number); return x > y ? 2 : x === y ? 1 : 0; };

  const openNewRule = () => {
    setPtsMap({}); setEditRuleId(null); setRuleName(''); setMode('bo3'); setPoints(21); setCap(30); setDeuce(true); setWinPts(2); setDrawPts(1); setLossPts(0);
    setRuleOpen(true);
  };
  const openEditRule = (r: (typeof tRules)[number]) => {
    setPtsMap(r.set_pts || {}); setEditRuleId(r.id); setRuleName(r.name);
    setMode(r.play_two ? 'two' : r.best_of === 1 ? 'one' : r.best_of === 5 ? 'bo5' : 'bo3');
    setPoints(r.points); setCap(r.cap); setDeuce(r.deuce);
    setWinPts(r.win_pts ?? 2); setDrawPts(r.draw_pts ?? 1); setLossPts(r.loss_pts ?? 0);
    setRuleOpen(true);
  };
  const handleAddRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ruleName.trim()) return;
    const setPtsOut: Record<string, number> = {};
    outcomeKeys(mode).forEach((k) => { setPtsOut[k] = ptsMap[k] ?? defaultPts(k); });
    const body = {
      name: ruleName.trim(),
      best_of: mode === 'one' ? 1 : mode === 'bo5' ? 5 : 3,
      play_two: mode === 'two',
      points,
      cap,
      deuce,
      win_pts: Object.keys(setPtsOut)[0] ? setPtsOut[Object.keys(setPtsOut)[0]] : winPts,
      draw_pts: setPtsOut['1-1'] ?? drawPts,
      loss_pts: setPtsOut[Object.keys(setPtsOut).slice(-1)[0]] ?? lossPts,
      set_pts: setPtsOut,
    };
    if (editRuleId) updateRulePreset(editRuleId, body);
    else addRulePreset({ tournament_id: activeTournament.id, ...body });
    setRuleOpen(false);
  };

  const showMapping = mapping && isOrganizer && tCategories.length > 0;
  return (
    <SectionLayout title="จัดการกติกา"
      stats={[['ชุดกติกา', tRules.length], ['รุ่นแข่งขัน', tCategories.length], ['ใช้ค่าเริ่มต้นทั้งรุ่น', tCategories.filter(c => !c.rule_group && !c.rule_ko).length]]}>
      {isOrganizer && tCategories.length > 0 && <div className="flex gap-1 rounded-2xl bg-white p-1 shadow-sm">
        <button className={tabStyle(!showMapping)} aria-pressed={!showMapping} onClick={() => setMapping(false)}>ชุดกติกา</button>
        <button className={tabStyle(showMapping)} aria-pressed={showMapping} onClick={() => setMapping(true)}>กำหนดรายรุ่น</button>
      </div>}
      {!showMapping && isOrganizer && <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
        <button onClick={openNewRule} className="flex min-h-11 items-center justify-center gap-1 rounded-xl bg-blue-600 text-white"><Plus size={16} />เพิ่มกติกา</button>
        <button onClick={addStandardRules} title="1 เซต / 2 ใน 3 เซต / 3 ใน 5 เซต / 2 เซต" className="rounded-xl border border-blue-200 bg-white text-blue-700">+ เพิ่มชุดมาตรฐาน</button>
      </div>}
      {!showMapping && <section className="grid gap-3 lg:grid-cols-2">
          {!tRules.length && <p className="p-6 text-center text-sm">ยังไม่มีชุดกติกา</p>}
          {tRules.map((r) => (
            <div key={r.id} className={panel}>
              <h3 className={bar}><span className="min-w-0 break-words">{r.name}</span>
                <span className="shrink-0 text-xs text-[#f4cd75]">{tCategories.filter(c => c.rule_group === r.id || c.rule_ko === r.id).length} รุ่น</span>
              </h3>
              <div className="flex flex-wrap items-center gap-2 p-3">
                <b className="rounded-xl bg-blue-50 p-2 text-sm text-blue-700">{r.points} แต้ม</b>
                <p className="min-w-[110px] flex-1 text-xs leading-relaxed text-slate-600">{ruleText(r)}</p>
              {isOrganizer && (
                <div className="flex items-center gap-1 shrink-0">
                  <button type="button" aria-label="แก้ไขกติกา" onClick={() => openEditRule(r)} className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-blue-50 text-blue-600">
                    <Pencil className="w-4 h-4" />
                  </button>
                  {delRuleId === r.id ? (
                    <>
                      <button type="button" onClick={() => { deleteRulePreset(r.id); setDelRuleId(null); }} className="min-h-[40px] px-3 rounded-xl bg-red-600 text-white text-xs font-semibold">ยืนยันลบ</button>
                      <button type="button" onClick={() => setDelRuleId(null)} className="min-h-[40px] px-3 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold">ไม่</button>
                    </>
                  ) : (
                    <button type="button" aria-label="ลบกติกา" onClick={() => setDelRuleId(r.id)} className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-red-50 text-red-600">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              )}
              </div>
            </div>
          ))}
      </section>}
      {showMapping && (
        <section className="grid gap-3 lg:grid-cols-2">
            {tCategories.map((c) => {
              const b = tBrackets.find((x) => x.category_id === c.id);
              const fmt = b?.format || c.format;
              return (
                <div
                  key={c.id}
                  className={panel}>
                  <h3 className={bar}><span className="min-w-0 break-words">{c.name}</span><span className="text-xs text-[#f4cd75]">{FORMAT_TH[fmt]}</span></h3>
                  <div className="grid grid-cols-2 gap-2 p-3 text-xs font-semibold">
                    <label className="grid min-w-0 gap-1">รอบกลุ่ม<select
                      disabled={fmt === 'knockout'}
                      value={c.rule_group || ''}
                      onChange={(e) => assignCategoryRule(c.id, 'group', e.target.value || null)}
                      className="min-w-0 w-full min-h-[40px] px-2 rounded-xl border border-slate-200 bg-white disabled:bg-slate-100 disabled:text-slate-400 text-xs"
                    >
                      <option value="">ค่าเริ่มต้น</option>
                      {tRules.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                    </select></label>
                    <label className="grid min-w-0 gap-1">น็อกเอาท์<select
                      disabled={fmt === 'group_stage' || fmt === 'round_robin' || fmt === 'league' || fmt === 'swiss'}
                      value={c.rule_ko || ''}
                      onChange={(e) => assignCategoryRule(c.id, 'ko', e.target.value || null)}
                      className="min-w-0 w-full min-h-[40px] px-2 rounded-xl border border-slate-200 bg-white disabled:bg-slate-100 disabled:text-slate-400 text-xs"
                    >
                      <option value="">ค่าเริ่มต้น</option>
                      {tRules.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                    </select></label>
                  </div>
                </div>
              );
            })}
        </section>
      )}


      {/* Rule popup */}
      <ResponsiveSheet open={ruleOpen} onClose={() => setRuleOpen(false)} title={editRuleId ? 'แก้ไขชุดกติกา' : 'เพิ่มชุดกติกา'}>
        <form onSubmit={handleAddRule} className="space-y-3">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700">ชื่อชุดกติกา</span>
            <input required value={ruleName} onChange={(e) => setRuleName(e.target.value)} placeholder="เช่น 1 เกม 30 แต้ม" className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm" />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700">จำนวนเซต</span>
            <select value={mode} onChange={(e) => setMode(e.target.value as typeof mode)} className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 bg-white text-sm">
              <option value="one">1 เซต</option>
              <option value="two">2 เซต</option>
              <option value="bo3">2 ใน 3 เซต</option>
              <option value="bo5">3 ใน 5 เซต</option>
            </select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700">แต้มต่อเซต</span>
              <input type="number" min={5} max={50} value={points} onChange={(e) => setPoints(Number(e.target.value))} className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm tabular-nums" />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700">แต้มสูงสุด (ปิดเซต)</span>
              <input type="number" min={5} max={99} value={cap} disabled={!deuce} onChange={(e) => setCap(Number(e.target.value))} className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm tabular-nums disabled:bg-slate-100" />
            </label>
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={deuce} onChange={(e) => setDeuce(e.target.checked)} className="w-4 h-4" /> ดิว (ต้องชนะห่าง 2 แต้ม)
          </label>
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2">
            <div className="text-xs font-semibold text-slate-700">คะแนนที่ได้หลังจบแมตช์ (แยกตามผลเซต)</div>
            <div className="text-[11px] text-slate-500">ผลเซตนับจากมุมมองของทีมที่ได้คะแนน เช่น 2-1 = ชนะ 2 เซต แพ้ 1 เซต</div>
            <div className="grid grid-cols-3 sm:grid-cols-3 gap-2">
              {outcomeKeys(mode).map((k) => (
                <label key={k} className="block space-y-1">
                  <span className="text-xs text-slate-600 tabular-nums">ผล {k}</span>
                  <input type="number" min={0} max={20} value={ptsMap[k] ?? defaultPts(k)} onChange={(e) => setPtsMap({ ...ptsMap, [k]: Math.max(0, Math.min(20, Number(e.target.value) || 0)) })} className="w-full min-h-[44px] px-2 rounded-xl border border-slate-200 text-sm tabular-nums bg-white" />
                </label>
              ))}
            </div>
          </div>
          <button type="submit" className="w-full min-h-[48px] rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold">
            {editRuleId ? 'บันทึกการแก้ไข' : 'เพิ่มกติกา'}
          </button>
        </form>
      </ResponsiveSheet>

    </SectionLayout>
  );
}

export function ReportsPage() {
  const { activeTournament, tCategories, tRegistrations, tMatches, catMap, regMap } = useMatchON();

  if (!activeTournament) {
    return <SectionLayout title="รายงานและสถิติ">
      <p className={panel + ' p-8 text-center text-sm'}>ยังไม่มีรายการแข่งขัน</p>
    </SectionLayout>;
  }

  const activeRegs = tRegistrations.filter((r) => r.status !== 'cancelled' && r.status !== 'rejected');
  const paidRegs = activeRegs.filter((r) => r.pay_status === 'paid');
  const owedRegs = activeRegs.filter((r) => r.pay_status !== 'paid');
  const feeOf = (cid: string) => catTotal(catMap[cid]);
  const revenue = paidRegs.reduce((s, r) => s + feeOf(r.category_id), 0);
  const owedTotal = owedRegs.reduce((s, r) => s + feeOf(r.category_id), 0);
  const finished = tMatches.filter((m) => m.status === 'finished' && m.reg_a && m.reg_b);

  const exportRegistrations = () => {
    downloadCsv(`ผู้สมัคร-${activeTournament.slug}.csv`, [
      ['รุ่น', 'ผู้เล่น 1', 'เบอร์ 1', 'ผู้เล่น 2', 'สถานะ', 'การชำระ', 'ค่าสมัคร'],
      ...tRegistrations.map((r) => [
        catMap[r.category_id]?.name || '',
        r.p1_name,
        r.p1_phone,
        r.p2_name || '',
        REG_STATUS_TH[r.status],
        PAY_TH[r.pay_status],
        feeOf(r.category_id),
      ]),
    ]);
  };

  const exportFinance = () => {
    downloadCsv(`การเงิน-${activeTournament.slug}.csv`, [
      ['ทีม', 'รุ่น', 'ค่าสมัคร', 'สถานะการชำระ'],
      ...activeRegs.map((r) => [
        teamName(r),
        catMap[r.category_id]?.name || '',
        feeOf(r.category_id),
        PAY_TH[r.pay_status],
      ]),
    ]);
  };

  const exportResults = () => {
    downloadCsv(`ผลแข่ง-${activeTournament.slug}.csv`, [
      ['#', 'รุ่น', 'รอบ', 'ผู้ชนะ', 'ผู้แพ้', 'คะแนน'],
      ...finished.map((m) => [
        m.match_no ?? '',
        catMap[m.category_id]?.name || '',
        m.round_label,
        teamName(m.winner ? regMap[m.winner] : null),
        teamName((m.winner === m.reg_a ? m.reg_b : m.reg_a) ? regMap[(m.winner === m.reg_a ? m.reg_b : m.reg_a)!] : null),
        scoreText(m),
      ]),
    ]);
  };

  const collected = revenue + owedTotal > 0 ? Math.round(100 * revenue / (revenue + owedTotal)) : 0;
  const actions = [
    ['ผู้สมัคร CSV', exportRegistrations], ['การเงิน CSV', exportFinance],
    ['ผลแข่ง CSV', exportResults], ['พิมพ์ / PDF', () => window.print()],
  ] as const;
  return (
    <SectionLayout title="รายงานและสถิติ"
      stats={[['ทีมสมัคร', activeRegs.length], ['นักกีฬา', activeRegs.reduce((s,r) => s + peopleCount(r),0)], ['แข่งจบ', finished.length + '/' + tMatches.filter(m => m.reg_a && m.reg_b).length]]}>
      <section className={panel}>
        <h3 className={bar}>ค่าสมัคร <span className="text-[#f4cd75]">รับแล้ว {collected}%</span></h3>
        <div className="p-3 sm:p-4">
          <div className="grid grid-cols-2 divide-x divide-slate-200 text-xs">
            <div className="pr-2">ชำระแล้ว · {paidRegs.length} ทีม
              <b className="mt-1 block break-words text-base tabular-nums text-emerald-700 sm:text-xl">{baht(revenue)}</b>
            </div>
            <div className="pl-2 text-right">รอตรวจ / ค้างชำระ · {owedRegs.length} ทีม
              <b className="mt-1 block break-words text-base tabular-nums text-amber-700 sm:text-xl">{baht(owedTotal)}</b>
            </div>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-amber-100"><div className="h-full bg-emerald-600" style={{width: collected + '%'}} /></div>
        </div>
      </section>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 noprint">
        {actions.map(([label, run], i) => <button key={label} onClick={run} className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-blue-100 bg-white text-xs font-bold text-blue-700 shadow-sm hover:bg-blue-50">
          {i === 3 ? <Printer size={16} /> : <Download size={16} />}{label}
        </button>)}
      </div>
      <section className={panel}>
        <h3 className={bar}>ยอดสมัครแยกตามรุ่น <span className="text-xs text-[#f4cd75]">{tCategories.length} รุ่น</span></h3>
        {!tCategories.length && <p className="p-6 text-center text-sm">ยังไม่มีรุ่นแข่งขัน</p>}
        <div className="grid md:grid-cols-2">
          {tCategories.map(c => {
            const count = activeRegs.filter(r => r.category_id === c.id).length;
            const paid = paidRegs.filter(r => r.category_id === c.id).length;
            const pct = Math.min(100, Math.round(count * 100 / Math.max(1,c.max_teams)));
            return <article key={c.id} className="min-w-0 space-y-2 border-b border-slate-100 p-3 md:border-r">
              <div className="flex items-center justify-between gap-2 text-sm font-bold">
                <span className="min-w-0 break-words">{c.name}</span><span className="shrink-0 text-blue-700">{count}/{c.max_teams} ทีม</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-blue-600" style={{width: pct + '%'}} /></div>
              <div className="flex flex-wrap justify-between gap-1 text-xs text-slate-600">
                <span>ชำระแล้ว {paid} ทีม · ค้าง {count - paid} ทีม</span><b className="text-emerald-700">{baht(paid * catTotal(c))}</b>
              </div>
            </article>;
          })}
        </div>
      </section>
    </SectionLayout>
  );
}

type Theme = 'green' | 'purple' | 'rose' | 'classic';
const THEMES: ReadonlyArray<readonly [Theme, string, string[]]> = [
  ['green', 'เขียวป่า', ['#051F20', '#163832', '#235347', '#8EB69B', '#DAF1DE']],
  ['purple', 'ม่วง', ['#0B0720', '#25134D', '#6A2FC8', '#9D71E8', '#F2E9FF']],
  ['rose', 'กุหลาบ', ['#800021', '#881144', '#C21E5A', '#FF69B4', '#FFE4D8']],
  ['classic', 'น้ำเงิน (เดิม)', ['#0f172a', '#1d4ed8', '#2563eb', '#93c5fd', '#dbeafe']],
];

export function SettingsPage() {
  const { state, profile, toast, reload, isManagerOf } = useMatchON();
  const [name, setName] = useState(profile?.display_name || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [busy, setBusy] = useState(false);
  const [themeNow, setThemeNow] = useState<Theme>(() => (document.documentElement.getAttribute('data-theme') as Theme) || 'green');
  React.useEffect(() => {
    setName(profile?.display_name || '');
    setPhone(profile?.phone || '');
  }, [profile?.id, profile?.display_name, profile?.phone]);
  const roleTh = profile?.role === 'super_admin' ? 'ผู้ดูแลระบบ' : state.role === 'organizer' ? 'ผู้จัดการแข่งขัน' : 'นักกีฬา / ผู้ชม';
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await rpcUpdateProfile(name, phone);
      toast('บันทึกโปรไฟล์แล้ว');
      await reload();
    } catch (err: any) {
      toast(err?.message || 'บันทึกไม่สำเร็จ', 'err');
    } finally {
      setBusy(false);
    }
  };
  if (!profile) return <SectionLayout title="โปรไฟล์ &amp; บัญชี"><LineLoginCard why="เข้าสู่ระบบเพื่อดูและแก้ไขโปรไฟล์ของคุณ" /></SectionLayout>;
  const inp = 'w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm';
  const setTheme = (t: Theme) => {
    if (t !== 'green') document.documentElement.setAttribute('data-theme', t);
    else document.documentElement.removeAttribute('data-theme');
    try { localStorage.setItem('matchon.theme', t); } catch { /* ignore */ }
    setThemeNow(t);
  };
  const backup = profile.role === 'super_admin' || state.tournaments.some(t => isManagerOf(t.id));
  return (
    <div className="mx-auto max-w-3xl space-y-3 text-[#061d39]">
      <section className="-mx-4 -mt-4 bg-[#061d39] px-4 pb-5 pt-2 text-white sm:-mx-6 sm:-mt-6 sm:px-6 md:mx-0 md:mt-0 md:rounded-2xl md:pt-4">
        <h2 className="mb-3 font-display text-xl font-bold">โปรไฟล์ &amp; บัญชี</h2>
        <div className="flex items-center gap-4">
          <ProfilePhoto key={profile.id} large />
          <div className="min-w-0 space-y-1 [overflow-wrap:anywhere]">
            <h3 className="text-lg font-bold">{profile.display_name || 'ผู้ใช้'}</h3>
            <p className="text-xs text-slate-200">{profile.email || 'เข้าสู่ระบบด้วย LINE'}</p>
            <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-1 text-[11px] font-semibold text-[#f4cd75]"><ShieldCheck size={14} />{roleTh}</span>
          </div>
        </div>
      </section>
      <form onSubmit={save} className={panel + ' space-y-3 p-4'}>
        <h3 className="flex items-center gap-2 text-sm font-bold"><UserRound size={17} className="text-blue-600" />ข้อมูลส่วนตัว</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-xs font-semibold text-slate-600">ชื่อที่แสดง
            <input autoComplete="nickname" value={name} onChange={e => setName(e.target.value)} className={inp + ' mt-1 bg-slate-50 text-slate-900'} />
          </label>
          <label className="text-xs font-semibold text-slate-600">เบอร์โทร
            <input type="tel" autoComplete="tel" placeholder="ระบุเบอร์โทร" value={phone} onChange={e => setPhone(e.target.value)} className={inp + ' mt-1 bg-slate-50 text-slate-900'} />
          </label>
        </div>
        <button disabled={busy} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 text-sm font-bold text-white disabled:opacity-60">
          <Save size={16} />{busy ? 'กำลังบันทึก…' : 'บันทึกโปรไฟล์'}
        </button>
      </form>

      <section className={panel + ' p-4'}>
        <h3 className="mb-3 flex items-center gap-2 text-sm font-bold"><Palette size={17} className="text-blue-600" />ธีมสี</h3>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {THEMES.map(([k, l, sw]) => (
            <button key={k} type="button" aria-pressed={themeNow === k} onClick={() => setTheme(k)}
              className={`rounded-xl border p-2 text-left ${themeNow === k ? 'border-blue-600 bg-blue-50 ring-1 ring-blue-600' : 'border-slate-200'}`}>
              <span className="flex h-6 overflow-hidden rounded-lg">{sw.map(c => <span key={c} className="flex-1" style={{ background: c }} />)}</span>
              <span className="mt-2 flex items-center justify-between gap-1 text-xs font-semibold">{l}{themeNow === k && <CheckCircle2 size={15} className="text-blue-600" />}</span>
            </button>
          ))}
        </div>
      </section>
      {backup && <details className={panel}>
        <summary className="cursor-pointer p-4 text-sm font-bold">สำรองและกู้คืนรายการ</summary>
        <BackupPanel key={profile.id} />
      </details>}
      <div className="[&_button]:min-h-11 [&_button]:bg-rose-50 [&_button]:text-rose-700"><AccountBox hideRequest /></div>
    </div>
  );
}

/** รายชื่อกรรมการ (อยู่ในหน้าจัดการ Staff) */
function RefereeSection() {
  const { state, activeTournament, tReferees, addReferee, updateReferee, deleteReferee } = useMatchON();
  const [refName, setRefName] = useState('');
  const [refPhone, setRefPhone] = useState('');
  const [refOpen, setRefOpen] = useState(false);
  if (!activeTournament) return null;
  const isOrganizer = state.role === 'organizer';

  const handleAddRef = (e: React.FormEvent) => {
    e.preventDefault();
    if (!refName.trim()) return;
    addReferee({
      tournament_id: activeTournament.id,
      name: refName.trim(),
      phone: refPhone.trim(),
      court_no: null,
    });
    setRefName('');
    setRefPhone('');
    setRefOpen(false);
  };

  return (
    <>
      <section className="bg-white border border-slate-200/80 rounded-2xl p-5 space-y-4">
        <h3 className="font-display text-base font-bold text-slate-900">รายชื่อกรรมการ ({tReferees.length})</h3>
        <p className="text-xs text-slate-500">
          เพิ่มสนามแล้วระบบสร้างกรรมการให้ตามจำนวนสนามอัตโนมัติ แก้ชื่อ/เบอร์โทรได้ภายหลัง · กรรมการถูกเลือกประจำสนามเมื่อกด QR กรรมการในหน้า Live Score
        </p>
        <div className="overflow-x-auto rounded-xl border border-slate-200 w-fit max-w-full">
          <table className="w-max min-w-0 text-sm border-collapse">
            <thead>
              <tr className="bg-slate-50 text-xs text-slate-500 text-left whitespace-nowrap">
                <th className="px-3 py-2 font-semibold border-b border-slate-200">#</th>
                <th className="px-3 py-2 font-semibold border-b border-l border-slate-200">ชื่อกรรมการ</th>
                <th className="px-3 py-2 font-semibold border-b border-l border-slate-200">เบอร์โทร</th>
                <th className="px-3 py-2 font-semibold border-b border-l border-slate-200">สนาม</th>
                {isOrganizer && <th className="px-3 py-2 font-semibold border-b border-l border-slate-200 text-right">จัดการ</th>}
              </tr>
            </thead>
            <tbody>
              {tReferees.map((rf, i) => (
                <tr key={rf.id} className="align-middle border-b border-slate-100 last:border-b-0 whitespace-nowrap">
                  <td className="px-3 py-1.5 text-xs font-bold text-slate-500 tabular-nums">{i + 1}</td>
                  <td className="px-2 py-1.5 border-l border-slate-100">
                    {isOrganizer ? (
                      <FitInput
                        value={rf.name}
                        onCommit={(v) => v.trim() && v !== rf.name && updateReferee(rf.id, { name: v.trim() })}
                        className="font-semibold"
                      />
                    ) : (
                      <span className="px-1 font-bold text-slate-900">{rf.name}</span>
                    )}
                  </td>
                  <td className="px-2 py-1.5 border-l border-slate-100">
                    {isOrganizer ? (
                      <FitInput
                        type="tel"
                        value={rf.phone || ''}
                        placeholder="เบอร์โทร"
                        onCommit={(v) => v !== (rf.phone || '') && updateReferee(rf.id, { phone: v.trim() })}
                        className="tabular-nums"
                      />
                    ) : (
                      <span className="px-1 tabular-nums text-slate-600">{rf.phone || '-'}</span>
                    )}
                  </td>
                  <td className="px-3 py-1.5 border-l border-slate-100">
                    {rf.court_no ? (
                      <span className="text-xs font-semibold text-blue-700 bg-blue-50 rounded-lg px-2.5 py-1">สนาม {rf.court_no}</span>
                    ) : (
                      <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 rounded-lg px-2.5 py-1">ว่าง</span>
                    )}
                  </td>
                  {isOrganizer && (
                    <td className="px-2 py-1.5 border-l border-slate-100 text-right">
                      {rf.court_no ? (
                        <button type="button" onClick={() => updateReferee(rf.id, { court_no: null })} className="min-h-[34px] px-3 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-600 mr-1">
                          ปล่อยว่าง
                        </button>
                      ) : null}
                      <button type="button" onClick={() => { if (window.confirm(`ลบกรรมการ "${rf.name}" ?`)) deleteReferee(rf.id); }} aria-label="ลบกรรมการ" className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-lg hover:bg-red-50 text-red-600">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {isOrganizer && (
          <button type="button" onClick={() => setRefOpen(true)} className="inline-flex items-center justify-center gap-1 min-h-[44px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold">
            <Plus className="w-4 h-4" />
            เพิ่มกรรมการ
          </button>
        )}
      </section>

      <ResponsiveSheet open={refOpen} onClose={() => setRefOpen(false)} title="เพิ่มกรรมการ">
        <form onSubmit={handleAddRef} className="space-y-3">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700">ชื่อกรรมการ</span>
            <input required value={refName} onChange={(e) => setRefName(e.target.value)} placeholder="ชื่อกรรมการ" className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm" />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700">เบอร์โทร</span>
            <input type="tel" value={refPhone} onChange={(e) => setRefPhone(e.target.value)} placeholder="เบอร์โทร" className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm" />
          </label>
          <button type="submit" className="w-full min-h-[48px] rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold">เพิ่มกรรมการ</button>
        </form>
      </ResponsiveSheet>
    </>
  );
}

export function StaffPage() {
  const { activeTournament, isManagerOf, state, toast, can, isAdmin, reload } = useMatchON();
  const [rows, setRows] = useState<StaffRow[]>([]);
  const [newOrg, setNewOrg] = useState('');
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const tid = activeTournament?.id || '';
  const load = React.useCallback(async () => {
    if (!tid) return;
    const { data, error } = await sb.rpc('list_staff', { p_tournament: tid });
    if (!error) setRows((data || []) as StaffRow[]);
  }, [tid]);
  React.useEffect(() => {
    void load();
  }, [load]);
  if (!activeTournament) {
    return <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">ยังไม่มีรายการแข่งขัน</div>;
  }
  // เพิ่ม staff ได้: ผู้จัด/staff ของรายการนี้  ลบ staff ได้: ผู้จัดเจ้าของรายการ หรือผู้ดูแลระบบ เท่านั้น
  const canAdd = isManagerOf(tid) && can('staff_add');
  const canRemove = can('staff_remove');
  const changeOrganizer = async () => {
    if (!newOrg.trim()) return;
    const { error } = await sb.rpc('set_organizer', { p_tournament: tid, p_q: newOrg.trim() });
    if (error) return toast(error.message, 'err');
    toast('เปลี่ยนผู้จัดแล้ว');
    setNewOrg('');
    await load();
    await reload(); // ให้ข้อมูลรายการในเว็บเป็นผู้จัดใหม่ทันที (ไม่ค้างผู้จัดเดิม)
  };
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!q.trim()) return;
    setBusy(true);
    const { error } = await sb.rpc('add_staff', { p_tournament: tid, p_email: q.trim() });
    setBusy(false);
    if (error) return toast(error.message, 'err');
    toast('เพิ่ม staff แล้ว');
    setQ('');
    await load();
  };
  const remove = async (id: string) => {
    const { error } = await sb.rpc('remove_staff', { p_staff: id });
    if (error) return toast(error.message, 'err');
    toast('ลบ staff แล้ว');
    await load();
  };
  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h2 className="hidden print:block font-display text-xl font-bold text-slate-900">จัดการ Staff · {activeTournament.name}</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          ผู้จัดและ staff จัดการได้เฉพาะรายการนี้ · เพิ่ม staff ได้ทั้งผู้จัดและ staff แต่ลบ staff ได้เฉพาะผู้จัดหรือผู้ดูแลระบบ
        </p>
      </div>
      <section className="bg-white border border-slate-200/80 rounded-2xl p-5 space-y-4">
        <h3 className="font-display text-base font-bold text-slate-900">ทีมงาน ({rows.length})</h3>
        <div className="divide-y divide-slate-100">
          {rows.map((r) => (
            <div key={r.id || `o-${r.user_id}`} className="py-3 flex items-center gap-3">
              {r.avatar_url ? (
                <img src={r.avatar_url} alt="" referrerPolicy="no-referrer" className="w-10 h-10 rounded-full object-cover bg-slate-100" />
              ) : (
                <div className="w-10 h-10 rounded-full bg-slate-100 grid place-items-center text-slate-400">👤</div>
              )}
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold text-slate-900 truncate">{r.display_name || r.email || 'ผู้ใช้'} <span className={r.is_owner ? 'text-orange-600 font-semibold' : 'text-slate-500 font-normal'}>({r.is_owner ? 'ผู้จัด' : 'staff'})</span></div>
                <div className="text-xs text-slate-500 truncate">{r.email || 'บัญชี LINE'}</div>
              </div>
              {canRemove && !r.is_owner && r.id && (
                <button type="button" onClick={() => { if (window.confirm(`ลบ ${r.display_name || r.email || 'ผู้ใช้'} ออกจาก Staff?`)) void remove(r.id as string); }} className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-red-50 text-red-600">
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          ))}
        </div>
        {isAdmin && (
          <div className="flex flex-col sm:flex-row gap-2 pt-3 border-t border-slate-100">
            <UserPicker value={newOrg} onChange={setNewOrg} tournamentId={tid} placeholder="เปลี่ยนผู้จัด: พิมพ์ชื่อหรืออีเมลแล้วเลือก" className="flex-1" />
            <button type="button" onClick={() => void changeOrganizer()} className="min-h-[44px] px-5 rounded-xl bg-orange-600 text-white text-xs font-semibold">เปลี่ยนผู้จัด</button>
          </div>
        )}
        {canAdd && (
          <form onSubmit={add} className="flex flex-col sm:flex-row gap-2 pt-3 border-t border-slate-100">
            <UserPicker value={q} onChange={setQ} tournamentId={tid} placeholder="เพิ่ม staff: พิมพ์ชื่อหรืออีเมลแล้วเลือก" className="flex-1" />
            <button disabled={busy} className="min-h-[44px] px-5 rounded-xl bg-blue-600 text-white text-xs font-semibold">
              + เพิ่ม Staff
            </button>
          </form>
        )}
        <p className="text-[11px] text-slate-400">พิมพ์อย่างน้อย 2 ตัวอักษรแล้วเลือกจากรายการ ค้นเจอเฉพาะคนที่ล็อกอินเข้าเว็บ (LINE หรืออีเมล) มาแล้วอย่างน้อยหนึ่งครั้ง</p>
      </section>
      <RefereeSection />
    </div>
  );
}
