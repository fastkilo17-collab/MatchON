import { ScrollLock } from '../lib/scrollLock';
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, GitBranch, Hand, Lock, CalendarPlus, Info, Network, Users, Shuffle, Sparkles, Trash2, Unlock, X } from 'lucide-react';
import { useMatchON } from '../context/MatchONContext';
import type { BracketFormat, Match, Registration } from '../types/matchon';
import { validKoOrder, koDefaultTokens, koLowerTokens, koPlanned, koPairs, koTokenLabel, seedOrder, bracketSize, eligibleForBracket, isByeMatch, computeStandings, standingPtsFor, fmtTime, FORMAT_TH, teamName, playersNick, groupPlan, clubKey } from '../utils/bracket';
import type { StandingRow, StandingPts } from '../utils/bracket';
import { MatchScoreSheet } from '../components/MatchScoreSheet';
import { ShuttleIcon } from '../components/CourtDesign';
import { MatchNo, ResponsiveSheet, TeamAvatars } from '../components/UiKit';

export function BracketsPage() {
  const {
    state,
    activeTournament,
    tCategories,
    tRules,
    tRegistrations,
    tMatches,
    tBrackets,
    regMap,
    generateBracket,
    toggleBracketLock,
    setKoPlan,
    clearBracket,
    clearKnockoutStage,
    generateGroupKnockoutStage,
    planKoMatches,
    generateNextSwissRound,
    setGroupTeams,
    toast,
    can,
  } = useMatchON();

  const [rrOpen, setRrOpen] = useState<Record<string, boolean>>({});
  const [catId, setCatId] = useState<string>('');
  const [format, setFormat] = useState<BracketFormat>('knockout');
  const [gMode, setGMode] = useState<'groups' | 'perGroup'>('perGroup');
  const [gVal, setGVal] = useState(4);
  const [advance, setAdvance] = useState(2);
  const [seeded, setSeeded] = useState(false);
  const [hasLower, setHasLower] = useState(false);
  const [fillNoBye, setFillNoBye] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [view, setView] = useState<'groups' | 'upper' | 'lower'>('groups');
  const [editGroup, setEditGroup] = useState<number | null>(null);
  const [editingMatch, setEditingMatch] = useState<Match | null>(null);
  const [foldedGroups, setFoldedGroups] = useState<Record<string, boolean>>({});
  const [openTeams, setOpenTeams] = useState<Set<string>>(new Set());
  const toggleTeam = (k: string) => setOpenTeams((o) => { const n = new Set(o); if (n.has(k)) n.delete(k); else n.add(k); return n; });

  useEffect(() => {
    setFillNoBye(!!tBrackets.find((b) => b.category_id === catId)?.ko_plan?.fill);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catId]);

  useEffect(() => {
    if (!tCategories.length) return;
    if (!catId || !tCategories.some((c) => c.id === catId)) {
      setCatId(tCategories[0].id);
      setFormat(tCategories[0].format);
    }
  }, [tCategories, catId]);

  const activeCat = tCategories.find((c) => c.id === catId) || tCategories[0];
  if (!activeTournament || !activeCat) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">
        ยังไม่มีรุ่นการแข่งขันในรายการนี้ กรุณาเพิ่มรุ่นในหน้ารายการแข่งขันก่อน
      </div>
    );
  }

  const confirmedAll = tRegistrations.filter((r) => r.category_id === activeCat.id && r.status === 'confirmed');
  const confirmedTeams = confirmedAll.filter((r) => eligibleForBracket(r, activeCat));
  const unpaidCount = confirmedAll.length - confirmedTeams.length;
  const catMatches = tMatches.filter((m) => m.category_id === activeCat.id);
  const meta = tBrackets.find((b) => b.category_id === activeCat.id);
  const locked = Boolean(meta?.locked);
  const isManager = state.role === 'organizer' && can('bracket');

  const groupMatches = catMatches.filter((m) => m.stage === 'group');
  const wc = groupMatches.length > 0 && meta?.format === 'group_knockout' ? wildcardMap(groupMatches, activeCat.id, tCategories, tRules, meta?.advance || 2) : { wild: {} as Record<string, number>, pos: {} as Record<string, string> };
  const wildMap = wc.wild;
  const swissMatches = catMatches.filter((m) => m.stage === 'swiss');
  const kPlanned = koPlanned(catMatches);
  const koPlannedCount = kPlanned ? catMatches.filter((m) => (m.stage === 'knockout' || m.stage === 'lower') && !isByeMatch(m)).length : 0;
  const koMatches = kPlanned ? catMatches.filter((m) => m.stage === 'main') : catMatches.filter((m) => m.stage === 'knockout' || m.stage === 'main');
  const lowMatches = kPlanned ? [] : catMatches.filter((m) => m.stage === 'lower');
  const lowerOn = Boolean(meta?.has_lower) || lowMatches.length > 0;
  const kp = meta?.ko_plan || null;
  const koPreviewAvail = meta?.format === 'group_knockout' && groupMatches.length > 0 && !catMatches.some((m) => m.stage === 'knockout' && !kPlanned);
  const koPreviewOn = koPreviewAvail && (isManager || !!kp?.show);
  const koFill = isManager ? fillNoBye : !!kp?.fill;
  const koSizes = [...new Set(groupMatches.map((m) => m.group_no ?? 0))].sort((a, b) => a - b).map((g) => new Set(groupMatches.filter((m) => (m.group_no ?? 0) === g).flatMap((m) => [m.reg_a, m.reg_b]).filter(Boolean)).size);
  const koDefault = koDefaultTokens(koSizes, meta?.advance || 2, koFill);
  const koCustom = validKoOrder(kp?.order, koDefault);
  const koTokens = koCustom ? (kp!.order as string[]) : koDefault;
  const lowDefault = lowerOn ? koLowerTokens(koSizes, meta?.advance || 2, koTokens) : [];
  const lowCustom = validKoOrder(kp?.lower_order, lowDefault);
  const lowTokens = lowCustom ? (kp!.lower_order as string[]) : lowDefault;
  const lowPreviewOn = koPreviewAvail && (isManager || !!kp?.lower_show);
  const allSections = ([
    { k: 'groups', label: 'แบ่งกลุ่ม', n: groupMatches.length, why: 'รุ่นนี้ไม่มีรอบแบ่งกลุ่ม' },
    ...(lowerOn
      ? [
          { k: 'upper', label: 'น็อคเอาท์สายบน', n: koMatches.length || (koPreviewOn ? 1 : 0), why: 'สายน็อคเอาท์สายบนยังไม่ถูกสร้าง (รอจบรอบแบ่งกลุ่ม)' },
          { k: 'lower', label: 'น็อคเอาท์สายล่าง', n: lowMatches.length || (lowPreviewOn && lowDefault.length >= 2 ? 1 : 0), why: koPreviewAvail && lowDefault.length < 2 ? 'ไม่มีทีมตกรอบพอสำหรับสายล่าง' : koPreviewAvail && !lowPreviewOn ? 'ผู้จัดยังไม่เปิดให้ดูสายล่าง' : 'สายน็อคเอาท์สายล่างยังไม่ถูกสร้าง (รอจบรอบแบ่งกลุ่ม)' },
        ]
      : [{ k: 'upper', label: 'น็อคเอาท์', n: koMatches.length || (koPreviewOn ? 1 : 0), why: 'สายน็อคเอาท์ยังไม่ถูกสร้าง' }]),
  ] as Array<{ k: 'groups' | 'upper' | 'lower'; label: string; n: number; why: string }>).map((x) => ({
    ...x,
    why: catMatches.length === 0 ? 'ยังไม่ได้จัดสายการแข่งขันของรุ่นนี้' : x.why,
  }));
  const sections = meta?.format === 'knockout' && groupMatches.length === 0 ? allSections.filter((x) => x.k !== 'groups') : allSections;
  const firstOn = sections.find((x) => x.n > 0)?.k;
  const effView = sections.some((x) => x.k === view && x.n > 0) ? view : firstOn;
  const swissTotal = Math.min(Math.max(1, confirmedTeams.length - 1), Math.max(2, Math.ceil(Math.log2(Math.max(2, confirmedTeams.length)))));
  const swissDone = swissMatches.length ? Math.max(...swissMatches.map((m) => m.round)) : 0;
  const isRoundRobinMain = meta?.format === 'round_robin' || meta?.format === 'league';
  const plan = groupPlan(confirmedTeams.length, gMode, gVal);
  const isGroupFmt = format === 'group_stage' || format === 'group_knockout';

  const renderMatchCard = (m: Match) => {
    const aWon = m.status === 'finished' && m.winner === m.reg_a;
    const bWon = m.status === 'finished' && m.winner === m.reg_b;
    const isKo = m.stage === 'knockout' || m.stage === 'main';
    const aOut = isKo && m.status === 'finished' && !!m.reg_a && !!m.winner && !aWon;
    const bOut = isKo && m.status === 'finished' && !!m.reg_b && !!m.winner && !bWon;
    const firstRound = isKo && koMatches.length > 0 && m.round === Math.min(...koMatches.map((x) => x.round));
    const gpos = (id?: string | null) => (firstRound && id ? wc.pos[id] : '');
    return (
      <button
        key={m.id}
        type="button"
        onClick={() => isManager && setEditingMatch(m)}
        className={`w-full text-left rounded-2xl border p-3.5 space-y-2 transition-colors ${
          m.status === 'live'
            ? 'border-red-300 bg-red-50/30'
            : 'border-slate-200 bg-white hover:border-blue-300'
        }`}
      >
        <div className="flex items-center justify-between text-[11px] text-slate-500">
          <span className="flex items-center gap-1.5 font-semibold tabular-nums">
            {m.match_no ? <MatchNo n={m.match_no} /> : 'แมตช์'}
            {m.scheduled_at ? <span className="text-slate-700">{fmtTime(m.scheduled_at)}</span> : null}
            {m.court ? <span>· สนาม {m.court}</span> : null}
          </span>
          <span
            className={
              m.status === 'live'
                ? 'font-bold text-red-600'
                : m.status === 'finished'
                  ? 'font-semibold text-emerald-700'
                  : 'text-slate-400'
            }
          >
            {m.status === 'live' ? 'กำลังแข่ง' : m.status === 'finished' ? 'จบแล้ว' : 'รอแข่ง'}
          </span>
        </div>

        <div className="space-y-1 text-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="min-w-0 leading-tight">
              {regMap[m.reg_a || '']?.club && <span className={`block truncate text-[10px] font-light text-slate-500 ${aOut ? 'opacity-40' : ''}`}>{regMap[m.reg_a || ''].club}</span>}
              <span className={`flex items-center gap-1.5 min-w-0 ${aOut ? 'opacity-40' : ''}`}>
                {gpos(m.reg_a) && <span className="shrink-0 text-sm font-normal text-blue-700">{gpos(m.reg_a)}</span>}
                {m.reg_a && <TeamAvatars reg={regMap[m.reg_a]} size={26} flat />}
                <span className={`truncate text-sm font-normal ${aWon ? 'text-emerald-700 font-semibold' : 'text-slate-900'}`}>{m.reg_a && regMap[m.reg_a] ? playersNick(regMap[m.reg_a]) : 'รอผลการแข่ง'}</span>
              </span>
            </span>
            <span className="font-mono text-xs tabular-nums text-slate-600 shrink-0 flex items-center gap-1">
              {m.sets.map((s, i) => (
                <span key={i} className={`inline-flex min-w-[24px] h-6 items-center justify-center rounded-full px-1 ${s[0] > s[1] ? 'bg-emerald-100 font-bold text-blue-700' : ''}`}>{s[0]}</span>
              ))}
              {m.status === 'live' ? <span className="px-1">{m.cur_a}</span> : null}
            </span>
          </div>
          <div className="h-px bg-slate-100" />
          <div className="flex items-center justify-between gap-2">
            <span className="min-w-0 leading-tight">
              {regMap[m.reg_b || '']?.club && <span className={`block truncate text-[10px] font-light text-slate-500 ${bOut ? 'opacity-40' : ''}`}>{regMap[m.reg_b || ''].club}</span>}
              <span className={`flex items-center gap-1.5 min-w-0 ${bOut ? 'opacity-40' : ''}`}>
                {gpos(m.reg_b) && <span className="shrink-0 text-sm font-normal text-blue-700">{gpos(m.reg_b)}</span>}
                {m.reg_b && <TeamAvatars reg={regMap[m.reg_b]} size={26} flat />}
                <span className={`truncate text-sm font-normal ${bWon ? 'text-emerald-700 font-semibold' : 'text-slate-900'}`}>{m.reg_b && regMap[m.reg_b] ? playersNick(regMap[m.reg_b]) : 'รอผลการแข่ง'}</span>
              </span>
            </span>
            <span className="font-mono text-xs tabular-nums text-slate-600 shrink-0 flex items-center gap-1">
              {m.sets.map((s, i) => (
                <span key={i} className={`inline-flex min-w-[24px] h-6 items-center justify-center rounded-full px-1 ${s[1] > s[0] ? 'bg-emerald-100 font-bold text-blue-700' : ''}`}>{s[1]}</span>
              ))}
              {m.status === 'live' ? <span className="px-1">{m.cur_b}</span> : null}
            </span>
          </div>
        </div>

        {m.status === 'finished' && (!m.reg_a || !m.reg_b) && (
          <div className="text-[11px] text-slate-500">ชนะบาย (Bye)</div>
        )}
      </button>
    );
  };

  const renderTree = (list: Match[], title: string) => <KnockoutTree list={list} title={title} renderCard={renderMatchCard} />;

  return (
    <div className="space-y-3">
      <h2 className="hidden print:block text-xl font-bold">สายการแข่งขัน · {activeCat.name}</h2>
      <div className="flex items-center overflow-x-auto no-scrollbar rounded-xl border border-slate-200 bg-white shadow-sm noprint">
        {tCategories.map((c) => {
          const active = c.id === activeCat.id;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                setCatId(c.id);
                setFormat(c.format);
              }}
              aria-pressed={active}
              className={`min-h-11 min-w-fit flex-1 whitespace-nowrap px-3 text-xs font-bold transition-colors ${
                active ? 'rounded-xl bg-[#084de4] text-white' : 'text-[#071f3e] hover:bg-slate-50'
              }`}
            >
              {c.name}
            </button>
          );
        })}
      </div>

      {!isManager && <p className="text-xs text-slate-600 noprint">{activeCat.name} · ทีมยืนยันแล้ว {confirmedTeams.length} ทีม</p>}
      {/* Generator / Controls Panel */}
      {isManager && (
        <div className="bg-white border border-slate-200/80 rounded-2xl p-3 sm:p-5 space-y-4 shadow-sm noprint">
          {catMatches.length === 0 ? (
            <>
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <GitBranch className="w-4 h-4 text-blue-600" />
                ตั้งค่ารูปแบบสายการแข่งขัน ({confirmedTeams.length} ทีมพร้อมจัดสาย)
              </div>
              {unpaidCount > 0 && (
                <div className="text-xs rounded-xl bg-amber-50 border border-amber-200 text-amber-900 px-3 py-2">
                  มี {unpaidCount} ทีมที่ผ่านแล้วแต่ยังไม่ชำระเงิน — ทีมเหล่านี้จะไม่เข้าสายจนกว่าจะชำระแล้ว
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-600">รูปแบบการแข่งขัน</span>
                  <select
                    value={format}
                    onChange={(e) => setFormat(e.target.value as BracketFormat)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 bg-white text-sm"
                  >
                    {Object.entries(FORMAT_TH).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-600">การจัดมือวาง</span>
                  <select
                    value={seeded ? 'seed' : 'random'}
                    onChange={(e) => setSeeded(e.target.value === 'seed')}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 bg-white text-sm"
                  >
                    <option value="random">สุ่มทั้งหมด</option>
                    <option value="seed">เรียงตามมือวาง (Seed)</option>
                  </select>
                </label>

                {isGroupFmt && (
                  <>
                    <label className="block space-y-1">
                      <span className="text-xs font-medium text-slate-600">กำหนดจาก</span>
                      <select
                        value={gMode}
                        onChange={(e) => { setGMode(e.target.value as 'groups' | 'perGroup'); setGVal(e.target.value === 'groups' ? plan.groups : plan.perGroup); }}
                        className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 bg-white text-sm"
                      >
                        <option value="groups">จำนวนกลุ่ม</option>
                        <option value="perGroup">จำนวนทีมต่อกลุ่ม</option>
                      </select>
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-medium text-slate-600">{gMode === 'groups' ? 'จำนวนกลุ่ม' : 'ทีมต่อกลุ่ม'}</span>
                      <input
                        type="number"
                        min={gMode === 'groups' ? 1 : 2}
                        max={gMode === 'groups' ? 16 : 32}
                        value={gVal}
                        onChange={(e) => setGVal(Number(e.target.value))}
                        className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm tabular-nums"
                      />
                      <span className="block text-[11px] text-emerald-700 font-semibold">= {plan.groups} กลุ่ม · กลุ่มละไม่เกิน {plan.perGroup} ทีม</span>
                    </label>
                    {format === 'group_knockout' && (
                      <>
                        <label className="block space-y-1">
                          <span className="text-xs font-medium text-slate-600">เข้ารอบกลุ่มละ (ทีม)</span>
                          <input
                            type="number"
                            min={1}
                            max={8}
                            value={advance}
                            onChange={(e) => setAdvance(Number(e.target.value))}
                            className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm tabular-nums"
                          />
                        </label>
                        <label className="flex items-center gap-2 min-h-[44px] px-3 rounded-xl border border-slate-200 bg-white text-sm cursor-pointer self-end">
                          <input type="checkbox" checked={hasLower} onChange={(e) => setHasLower(e.target.checked)} className="w-4 h-4" />
                          <span>
                            มีสายบน/สายล่าง
                            <span className="block text-[11px] text-slate-500">สายบน = ทีมเข้ารอบ · สายล่าง = ทีมที่ตกรอบ</span>
                          </span>
                        </label>
                      </>
                    )}
                  </>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => generateBracket(activeCat.id, { format, groups: plan.groups, advance, seeded, hasLower })}
                className="inline-flex items-center justify-center gap-2 min-h-[46px] px-5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors"
              >
                <Sparkles className="w-4 h-4" />
                สร้างสายการแข่งขันอัตโนมัติ
              </button>
              {isGroupFmt && (
                <button
                  type="button"
                  onClick={() => setManualOpen(true)}
                  className="inline-flex items-center justify-center gap-2 min-h-[46px] px-5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold"
                >
                  <Hand className="w-4 h-4" />
                  จัดสายเอง
                </button>
              )}
              </div>
            </>
          ) : (
            <div className="space-y-2 text-[#061d39]">
              <div className="flex items-center justify-between gap-2">
                <h3 className="flex items-center gap-1.5 text-sm font-bold sm:text-base">
                  <Network size={21} className="shrink-0" />
                  {FORMAT_TH[meta?.format || activeCat.format].replace('+', ' + ')}
                </h3>
                <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-[11px] font-bold ${locked ? 'bg-amber-100 text-amber-800' : 'bg-emerald-50 text-emerald-800'}`}>
                  {locked ? <Lock size={14} /> : <Unlock size={14} />}
                  {locked ? 'ล็อกสายแล้ว' : 'ยังไม่ล็อกสาย'}
                </span>
              </div>
              <div className="grid grid-cols-2 divide-x divide-slate-200 border-b border-slate-200 pb-3 pt-1 tabular-nums">
                <div className="flex items-center justify-center gap-2 text-[11px]">
                  <Users size={23} />
                  <div><strong className="block font-display text-xl leading-tight">{confirmedTeams.length}</strong>ทีมยืนยันแล้ว</div>
                </div>
                <div className="flex items-center justify-center gap-2 text-[11px]">
                  <ShuttleIcon className="h-7 w-7" />
                  <div><strong className="block font-display text-xl leading-tight">{catMatches.filter((m) => !isByeMatch(m)).length}</strong>แมตช์</div>
                </div>
              </div>
              {meta?.format === 'group_knockout' && !koMatches.length && !lowMatches.length && (
                <div className="space-y-2">
                  <div className="flex items-start gap-2">
                    <details className="min-w-0 flex-1">
                      <summary className="flex min-h-10 cursor-pointer items-center gap-2 text-xs font-semibold">
                        <Info className="shrink-0" size={17} /> เติมทีมอันดับ 3/4 ที่ดีที่สุด
                      </summary>
                      <p className="pb-1 text-xs leading-relaxed text-slate-600">
                        เติมทีมอันดับถัดไปให้ครบ 2/4/8/16… ทีมเพื่อไม่ให้มีบาย เรียงตามแต้ม ผลต่างคะแนน และผลต่างเซต โดยเลี่ยงทีมกลุ่มเดียวกันเจอกันรอบแรก
                      </p>
                    </details>
                    <button type="button" role="switch" aria-checked={fillNoBye} aria-label="เติมทีมอันดับ 3/4 ที่ดีที่สุด"
                      onClick={() => {
                        setFillNoBye(!fillNoBye);
                        setKoPlan(activeCat.id, { fill: !fillNoBye, order: null });
                      }} className="flex min-h-10 shrink-0 items-center">
                      <span className={`block w-11 rounded-full p-0.5 transition-colors ${fillNoBye ? 'bg-[#084de4]' : 'bg-slate-300'}`}>
                        <span className={`block h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${fillNoBye ? 'translate-x-5' : ''}`} />
                      </span>
                    </button>
                  </div>
                  <button type="button" onClick={() => generateGroupKnockoutStage(activeCat.id, { fill: fillNoBye })}
                    className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#084de4] px-2 text-sm font-bold text-white hover:bg-[#003bc2]">
                    <Network size={18} /> สร้างรอบน็อคเอาท์
                  </button>
                  {groupMatches.length > 0 && !kPlanned && (
                    <button type="button" onClick={() => planKoMatches(activeCat.id)}
                      className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#dbeafe] px-2 text-xs font-bold hover:bg-[#c7dfff]">
                      <CalendarPlus size={18} /> เพิ่มแมตช์น็อคเอาท์ลงตาราง
                    </button>
                  )}
                </div>
              )}
              {kPlanned && (
                <p className="rounded-xl bg-violet-50 px-3 py-2 text-xs font-semibold text-violet-800">มีแมตช์น็อคเอาท์ในตารางแล้ว {koPlannedCount} แมตช์ (รอทีมจริงหลังจบรอบกลุ่ม)</p>
              )}
              <div className="flex flex-wrap items-center justify-center gap-2">
                {meta?.format === 'swiss' && swissDone < swissTotal && (
                  <button
                    type="button"
                    onClick={() => generateNextSwissRound(activeCat.id)}
                    className="min-h-[40px] px-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                  >
                    + สร้างรอบ Swiss ถัดไป ({Math.min(swissDone + 1, swissTotal)}/{swissTotal})
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => toggleBracketLock(activeCat.id)}
                  className="inline-flex items-center gap-1.5 min-h-10 px-3.5 rounded-xl hover:bg-slate-100 text-xs font-bold"
                >
                  {locked ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                  {locked ? 'ปลดล็อกสาย' : 'ล็อกสาย'}
                </button>
                {!locked && meta?.format === 'group_knockout' && groupMatches.length > 0 && (koMatches.length > 0 || lowMatches.length > 0 || kPlanned) && (
                  <button
                    type="button"
                    onClick={() => { if (window.confirm(`ล้างสายน็อคเอาท์ของรุ่น ${activeCat.name}? ผลและแมตช์น็อคเอาท์ในตารางจะถูกลบ แต่รอบแบ่งกลุ่มยังอยู่ครบ`)) clearKnockoutStage(activeCat.id); }}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-semibold"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    ล้างสายน็อคเอาท์
                  </button>
                )}
                {!locked && (
                  <button
                    type="button"
                    onClick={() => { if (window.confirm(`ล้างสายรุ่น ${activeCat.name}? แมตช์และผลทั้งหมดของรุ่นนี้จะถูกลบ`)) clearBracket(activeCat.id); }}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    ล้างสาย
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {!isRoundRobinMain && swissMatches.length === 0 && (
        <div className="flex items-center border-b border-slate-200 overflow-x-auto no-scrollbar noprint">
          {sections.map((x) => {
            const on = x.n > 0;
            return (
              <button
                key={x.k}
                type="button"
                aria-disabled={!on}
                aria-pressed={effView === x.k}
                onClick={() => (on ? setView(x.k) : toast(x.why, 'info'))}
                className={`min-h-11 flex-1 min-w-fit px-1 text-[clamp(11px,3.2vw,14px)] font-bold whitespace-nowrap border-b-[3px] transition-colors ${
                  !on
                    ? 'border-transparent text-slate-500 cursor-not-allowed'
                    : effView === x.k
                      ? 'border-[#084de4] text-[#084de4]'
                      : 'border-transparent text-[#061d39] hover:bg-slate-100'
                }`}
              >
                {x.label}
              </button>
            );
          })}
        </div>
      )}

      {catMatches.length > 0 && !catMatches.some((m) => m.scheduled_at) && (
        <div className="text-xs font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 w-fit">รอประกาศตารางแข่ง</div>
      )}

      {/* Bracket Visualization */}
      {catMatches.length === 0 ? (
        <div className="bg-white border border-slate-200/80 rounded-2xl p-10 text-center text-sm text-slate-500">
          รุ่น {activeCat.name} ยังไม่ได้จัดสายการแข่งขัน
        </div>
      ) : (
        <div className="space-y-5">
          {/* Group Stage Tables */}
          {groupMatches.length > 0 && effView === 'groups' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 items-start gap-4">
              {[...new Set(groupMatches.map((m) => m.group_no ?? 0))]
                .sort((a, b) => a - b)
                .map((gNo) => {
                  const gm = groupMatches.filter((m) => (m.group_no ?? 0) === gNo);
                  const teamIds = [...new Set(gm.flatMap((m) => [m.reg_a, m.reg_b]).filter(Boolean) as string[])];
                  const rows = computeStandings(teamIds, gm, standingPtsFor(activeCat.id, tCategories, tRules));
                  const sp = standingPtsFor(activeCat.id, tCategories, tRules);
                  const letter = String.fromCharCode(65 + gNo);
                  const groupKey = `${activeTournament.id}:${activeCat.id}:${gNo}`;
                  const folded = !!foldedGroups[groupKey];
                  const toggleGroup = () => setFoldedGroups((prev) => ({ ...prev, [groupKey]: !prev[groupKey] }));
                  return (
                    <div key={groupKey} className="min-w-0 bg-white border border-slate-200/80 rounded-2xl overflow-hidden">
                      <div className="flex items-center gap-2 bg-[#061d39] px-3 sm:px-4 print:bg-white">
                        <h3 className="min-w-0 flex-1">
                          <button type="button" aria-expanded={!folded} onClick={toggleGroup}
                            className="flex min-h-11 w-full items-center gap-1.5 py-2 text-left font-display text-base font-bold text-white print:text-slate-900">
                            <ChevronDown className={`h-4 w-4 shrink-0 transition-transform noprint ${folded ? '' : 'rotate-180'}`} />
                            <span className="min-w-0 [overflow-wrap:anywhere]">กลุ่ม {letter} <span className="font-semibold text-white/80 print:text-slate-500">• {activeCat.name}</span></span>
                          </button>
                        </h3>
                        <button type="button" onClick={() => setEditGroup(gNo)}
                          className="min-h-11 shrink-0 text-[11px] font-semibold text-[#f4cd75] noprint">
                          {isManager ? 'ดูแมตช์/แก้ไขกลุ่ม ›' : 'ดูแมตช์ ›'}
                        </button>
                      </div>
                      <div className={folded ? 'divide-y divide-slate-100 px-2 sm:px-4 print:space-y-1.5 print:p-3' : 'space-y-1.5 p-3 sm:p-4'}>
                        {rows.map((r, idx) => (
                          <TeamStandCard
                            key={r.id}
                            row={r}
                            rank={idx + 1}
                            adv={meta?.advance || 2}
                            wild={wildMap[r.id]}
                            reg={regMap[r.id]}
                            pts={sp}
                            matches={gm.filter((m) => m.reg_a === r.id || m.reg_b === r.id)}
                            regMap={regMap}
                            folded={folded}
                            open={!folded && openTeams.has(`${groupKey}:${r.id}`)}
                            onToggle={() => {
                              const teamKey = `${groupKey}:${r.id}`;
                              if (folded) toggleGroup();
                              if (!folded || !openTeams.has(teamKey)) toggleTeam(teamKey);
                            }}
                          />
                        ))}
                      </div>
                    </div>
                  );
                })}
            </div>
          )}

          {/* Round Robin Main Standings */}
          {isRoundRobinMain && koMatches.length > 0 && (
            <div className="bg-white border border-slate-200/80 rounded-2xl p-5 space-y-4">
              <h3 className="font-display text-base font-bold text-slate-900">ตารางคะแนนพบกันหมด</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 text-left font-semibold">#</th>
                      <th className="py-2 text-left font-semibold">ทีม</th>
                      <th className="py-2 text-right font-semibold">แข่ง</th>
                      <th className="py-2 text-right font-semibold">ชนะ</th>
                      <th className="py-2 text-right font-semibold">แพ้</th>
                      <th className="py-2 text-right font-semibold">เกม+/-</th>
                      <th className="py-2 text-right font-semibold">แต้ม+/-</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 tabular-nums font-mono">
                    {computeStandings(
                      [...new Set(koMatches.flatMap((m) => [m.reg_a, m.reg_b]).filter(Boolean) as string[])],
                      koMatches,
                      standingPtsFor(activeCat.id, tCategories, tRules),
                    ).map((r, idx) => (
                      <tr key={r.id}>
                        <td className="py-2 text-slate-500">{idx + 1}</td>
                        <td className="py-2 font-sans font-semibold text-slate-900">
                          {teamName(regMap[r.id])}
                        </td>
                        <td className="py-2 text-right">{r.played}</td>
                        <td className="py-2 text-right font-bold text-blue-700">{r.won}</td>
                        <td className="py-2 text-right">{r.lost}</td>
                        <td className="py-2 text-right">{r.gf - r.ga}</td>
                        <td className="py-2 text-right">{r.pf - r.pa}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {/* การ์ดจับคู่: พับได้ตามนัด และเลื่อนเฉพาะส่วนนี้ (ตารางคะแนนด้านบนอยู่กับที่) */}
              <div className="max-h-[62vh] overflow-y-auto overscroll-contain -mx-1 px-1 space-y-2">
                {(() => {
                  const rounds = [...new Set(koMatches.map((m) => m.round))].sort((a, b) => a - b);
                  const firstOpen = rounds.find((r) => koMatches.some((m) => m.round === r && m.status !== 'finished'));
                  return rounds.map((r) => {
                    const ms = koMatches.filter((m) => m.round === r);
                    const done = ms.filter((m) => m.status === 'finished').length;
                    const k = `${activeCat.id}:${r}`;
                    const isOpen = rrOpen[k] ?? r === firstOpen;
                    return (
                      <div key={r} className="rounded-xl border border-slate-200 overflow-hidden">
                        <button type="button" onClick={() => setRrOpen({ ...rrOpen, [k]: !isOpen })} aria-expanded={isOpen} className="w-full min-h-[44px] px-3.5 flex items-center justify-between gap-3 bg-slate-50 hover:bg-slate-100 text-left">
                          <span className="font-semibold text-sm text-slate-900">{(ms[0].round_label || `นัดที่ ${r}`).replace(/^กลุ่ม .* · /, '')}</span>
                          <span className="flex items-center gap-2 text-[11px] font-semibold tabular-nums text-slate-500">
                            <span className={done === ms.length ? 'text-emerald-600' : ''}>{done}/{ms.length} แมตช์</span>
                            <ChevronDown className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                          </span>
                        </button>
                        {isOpen && <div className="p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">{ms.map(renderMatchCard)}</div>}
                      </div>
                    );
                  });
                })()}
              </div>
            </div>
          )}

          {/* Swiss Rounds */}
          {swissMatches.length > 0 && (
            <div className="space-y-4">
              <div className="bg-white border border-slate-200/80 rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-base font-bold text-slate-900">ตารางคะแนน Swiss</h3>
                  <span className="text-[11px] font-semibold text-slate-500 tabular-nums">แข่งแล้ว {swissDone}/{swissTotal} รอบ{swissDone >= swissTotal && swissMatches.every((m) => m.status === 'finished') ? ' · ครบแล้ว' : ''}</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead><tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 text-left font-semibold">#</th><th className="py-2 text-left font-semibold">ทีม</th>
                      <th className="py-2 text-right font-semibold">แข่ง</th><th className="py-2 text-right font-semibold">ชนะ</th><th className="py-2 text-right font-semibold">แพ้</th>
                      <th className="py-2 text-right font-semibold">เกม+/-</th><th className="py-2 text-right font-semibold">แต้ม+/-</th>
                    </tr></thead>
                    <tbody className="divide-y divide-slate-100 tabular-nums font-mono">
                      {computeStandings(
                        [...new Set(swissMatches.flatMap((m) => [m.reg_a, m.reg_b]).filter(Boolean) as string[])],
                        swissMatches,
                        standingPtsFor(activeCat.id, tCategories, tRules),
                      ).map((r, idx) => (
                        <tr key={r.id}>
                          <td className="py-2 text-slate-500">{idx + 1}</td>
                          <td className="py-2 font-sans font-semibold text-slate-900">{teamName(regMap[r.id])}</td>
                          <td className="py-2 text-right">{r.played}</td>
                          <td className="py-2 text-right font-bold text-blue-700">{r.won}</td>
                          <td className="py-2 text-right">{r.lost}</td>
                          <td className="py-2 text-right">{r.gf - r.ga}</td>
                          <td className="py-2 text-right">{r.pf - r.pa}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              {[...new Set(swissMatches.map((m) => m.round))]
                .sort((a, b) => a - b)
                .map((r) => (
                  <div key={r} className="bg-white border border-slate-200/80 rounded-2xl p-5 space-y-3">
                    <h3 className="font-display text-base font-bold text-slate-900">รอบที่ {r}</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {swissMatches.filter((m) => m.round === r).map(renderMatchCard)}
                    </div>
                  </div>
                ))}
            </div>
          )}

          {/* Horizontal Scrollable Knockout Tree */}
          {!isRoundRobinMain && koMatches.length === 0 && koPreviewOn && effView === 'upper' && (
            <KoPreview
              tokens={koTokens}
              custom={koCustom}
              fill={koFill}
              show={!!kp?.show}
              isManager={isManager}
              onShow={(v) => setKoPlan(activeCat.id, { show: v })}
              onOrder={(o) => setKoPlan(activeCat.id, { order: o, fill: koFill })}
            />
          )}
          {!isRoundRobinMain && lowMatches.length === 0 && lowPreviewOn && lowDefault.length >= 2 && effView === 'lower' && (
            <KoPreview lower tokens={lowTokens} custom={lowCustom} fill={koFill} show={!!kp?.lower_show} isManager={isManager} onShow={(v) => setKoPlan(activeCat.id, { lower_show: v })} onOrder={(o) => setKoPlan(activeCat.id, { lower_order: o })} />
          )}
          {!isRoundRobinMain && koMatches.length > 0 && effView === 'upper' && renderTree(koMatches, lowMatches.length ? 'สายบน (Knockout)' : 'สายการแข่งขัน (Knockout)')}
          {!isRoundRobinMain && lowMatches.length > 0 && effView === 'lower' && renderTree(lowMatches, 'สายล่าง (Knockout)')}
        </div>
      )}

      <MatchScoreSheet match={editingMatch} onClose={() => setEditingMatch(null)} />

      <ManualDraw
        open={manualOpen}
        onClose={() => setManualOpen(false)}
        teams={confirmedTeams}
        groupCount={plan.groups}
        perGroup={plan.perGroup}
        draftKey={`matchon.draw.${activeCat.id}`}
        catName={activeCat.name}
        tourName={activeTournament.name}
        onConfirm={(manualGroups) => {
          try { localStorage.removeItem(`matchon.draw.${activeCat.id}`); } catch { /* ignore */ }
          generateBracket(activeCat.id, { format, groups: manualGroups.length, advance, seeded: false, hasLower, manualGroups });
          setManualOpen(false);
        }}
      />

      <GroupEditSheet
        open={editGroup !== null}
        onClose={() => setEditGroup(null)}
        groupNo={editGroup ?? 0}
        catName={activeCat.name}
        showTeams={isManager}
        current={editGroup === null ? [] : [...new Set(groupMatches.filter((m) => (m.group_no ?? 0) === editGroup).flatMap((m) => [m.reg_a, m.reg_b]).filter(Boolean) as string[])]}
        assigned={new Set(groupMatches.flatMap((m) => [m.reg_a, m.reg_b]).filter(Boolean) as string[])}
        teams={confirmedTeams}
        regs={regMap}
        canEdit={isManager}
        matches={editGroup === null ? [] : groupMatches.filter((m) => (m.group_no ?? 0) === editGroup)}
        renderMatch={renderMatchCard}
        onSave={(ids) => { if (editGroup !== null && setGroupTeams(activeCat.id, editGroup, ids)) setEditGroup(null); }}
      />
    </div>
  );
}

/* ---------- สายน็อคเอาท์ + เส้นเชื่อมแต่ละแมตช์ไปรอบถัดไป ---------- */
function KnockoutTree({ list, title, renderCard }: { list: Match[]; title: string; renderCard: (m: Match) => React.ReactNode }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [paths, setPaths] = useState<Array<{ d: string; done: boolean }>>([]);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const sig = list.map((m) => `${m.id}${m.status}${m.reg_a}${m.reg_b}${m.sets.length}`).join('|');

  useLayoutEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const calc = () => {
      const box = el.getBoundingClientRect();
      const pos: Record<string, DOMRect> = {};
      el.querySelectorAll<HTMLElement>('[data-mid]').forEach((n) => { pos[n.dataset.mid as string] = n.getBoundingClientRect(); });
      const out: Array<{ d: string; done: boolean }> = [];
      for (const m of list) {
        if (!m.next_match || !pos[m.id] || !pos[m.next_match]) continue;
        const a = pos[m.id];
        const b = pos[m.next_match];
        const x1 = a.right - box.left;
        const y1 = a.top + a.height / 2 - box.top;
        const x2 = b.left - box.left;
        const y2 = b.top + b.height / 2 - box.top;
        const mx = x1 + (x2 - x1) / 2;
        out.push({ d: `M${x1} ${y1} H${mx} V${y2} H${x2}`, done: m.status === 'finished' });
      }
      setPaths((old) => (JSON.stringify(old) === JSON.stringify(out) ? old : out));
      setSize((o) => (o.w === box.width && o.h === box.height ? o : { w: box.width, h: box.height }));
    };
    calc();
    const ro = new ResizeObserver(calc);
    ro.observe(el);
    return () => ro.disconnect();
  }, [sig]);

  return (
    <div className="bg-white border border-slate-200/80 rounded-2xl p-5 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-display text-base font-bold text-slate-900">{title}</h3>
        <span className="text-xs text-slate-400 noprint">ปัดซ้าย-ขวาเพื่อดูรอบถัดไป</span>
      </div>
      <div className="overflow-x-auto pb-2">
        <div ref={wrap} className="relative flex items-stretch gap-10 w-max">
          <svg className="absolute inset-0 pointer-events-none" width={size.w} height={size.h} aria-hidden="true">
            {paths.map((p, i) => (
              <path key={i} d={p.d} fill="none" strokeWidth={p.done ? 1.5 : 1} className={p.done ? 'stroke-blue-500' : 'stroke-slate-300'} />
            ))}
          </svg>
          {[...new Set(list.map((m) => m.round))]
            .sort((a, b) => a - b)
            .map((roundNum) => {
              const roundMatches = list.filter((m) => m.round === roundNum).sort((a, b) => a.slot - b.slot);
              return (
                <div key={roundNum} className="w-[260px] shrink-0 flex flex-col gap-3">
                  <div className="text-xs font-bold text-slate-500 px-1">{roundMatches[0]?.round_label || `รอบที่ ${roundNum}`}</div>
                  <div className="flex-1 flex flex-col justify-around gap-3">
                    {roundMatches.map((m) => (
                      <div key={m.id} data-mid={m.id} className="relative">{renderCard(m)}</div>
                    ))}
                  </div>
                </div>
              );
            })}
        </div>
      </div>
    </div>
  );
}


/** ชื่อทีม (หนา) + ชื่อนักกีฬา (บาง/เล็ก) */
function SideName({ reg, won }: { reg?: Registration | null; won?: boolean }) {
  const one = (n?: string, k?: string) => (n ? (k && k !== n ? `${n} (${k})` : n) : '');
  const people = reg ? [one(reg.p1_name, reg.p1_nick), one(reg.p2_name, reg.p2_nick)].filter(Boolean) : [];
  const title = reg?.club || (reg ? people[0] : 'รอผลการแข่ง') || teamName(reg);
  const rest = reg?.club ? people : people.slice(1);
  return (
    <span className="min-w-0 leading-tight">
      <span className={`block truncate ${won ? 'font-bold text-emerald-700' : 'font-semibold text-slate-900'}`}>{title}</span>
      {rest.map((n, i) => <span key={i} className="block truncate text-[11px] font-normal text-slate-500">{n}</span>)}
    </span>
  );
}

/** ทีมอันดับถัดจากที่เข้ารอบตรง (เช่น ที่ 3 ที่ดีที่สุด) ที่ถูกเติมเข้าสายบนให้ครบ 2/4/8/16 → ลำดับ 1,2,… ในระดับอันดับเดียวกัน
 *  ไม่มีรายการ = อันดับ 1 2 ครบสายแล้ว หรือไม่ได้เข้าสายบน (ตรรกะเดียวกับการสร้างรอบน็อคเอาท์แบบเติมทีม) */
function wildcardMap(grp: Match[], catId: string, cats: import('../types/matchon').Category[], rules: import('../types/matchon').RulePreset[], adv: number): { wild: Record<string, number>; pos: Record<string, string> } {
  const pts = standingPtsFor(catId, cats, rules);
  const nos = [...new Set(grp.map((m) => m.group_no ?? 0))].sort((a, b) => a - b);
  const tops = nos.map((g) => {
    const gm = grp.filter((m) => (m.group_no ?? 0) === g);
    return computeStandings([...new Set(gm.flatMap((m) => [m.reg_a, m.reg_b]).filter(Boolean) as string[])], gm, pts);
  });
  const perf = (r: StandingRow) => { const p = Math.max(1, r.played); return [r.pts / p, (r.pf - r.pa) / p, (r.gf - r.ga) / p]; };
  const byPerf = (x: StandingRow, y: StandingRow) => { const a = perf(x), c = perf(y); for (let i = 0; i < 3; i++) if (c[i] !== a[i]) return c[i] - a[i]; return 0; };
  let count = 0;
  for (let k = 0; k < adv; k++) count += tops.filter((g) => g[k]).length;
  const size = bracketSize(count);
  const maxLen = Math.max(0, ...tops.map((g) => g.length));
  const out: Record<string, number> = {};
  const pos: Record<string, string> = {};
  tops.forEach((g, gi) => g.forEach((r, ri) => { pos[r.id] = `${String.fromCharCode(65 + gi)}${ri + 1}`; }));
  let lvl = adv;
  while (count < size && lvl < maxLen && count >= 2) {
    const cand = tops.map((g) => g[lvl]).filter(Boolean).sort(byPerf);
    const take = cand.slice(0, size - count);
    take.forEach((r, i) => { out[r.id] = i + 1; });
    count += take.length;
    if (take.length < cand.length) break;
    lvl++;
  }
  Object.keys(out).forEach((id) => { pos[id] = `${pos[id]}(${out[id]})`; });
  return { wild: out, pos };
}

/* ---------- การ์ดทีมในกลุ่ม (ย่อ/ขยาย) ---------- */
function TeamStandCard({
  row, rank, adv, wild, reg, pts, matches, regMap, folded, open, onToggle,
}: {
  row: StandingRow; rank: number; adv: number; wild?: number; reg?: Registration; pts: StandingPts;
  matches: Match[]; regMap: Record<string, Registration>; folded: boolean; open: boolean; onToggle: () => void;
}) {
  const one = (n?: string, k?: string) => (n ? (k && k !== n ? `${n} (${k})` : n) : '');
  const people = reg ? [one(reg.p1_name, reg.p1_nick), one(reg.p2_name, reg.p2_nick)].filter(Boolean) : [];
  const stat = (label: string, v: React.ReactNode, tone = 'text-slate-900') => (
    <div className="rounded-lg bg-white border border-slate-200 py-1.5 text-center">
      <div className={`text-base font-bold tabular-nums ${tone}`}>{v}</div>
      <div className="text-xs text-slate-500 leading-tight">{label}</div>
    </div>
  );
  const sec = (title: string) => <div className="text-xs font-bold text-slate-500 mb-1.5">{title}</div>;
  return (
    <div className={folded ? 'print:rounded-2xl print:border' : `rounded-2xl border ${open ? 'border-blue-300 bg-blue-50/30' : 'border-slate-200 bg-white'} overflow-hidden`}>
      <div className={`relative text-left ${folded ? 'py-1 print:py-2' : 'px-2.5 py-2 space-y-1.5'}`}>
        <button type="button" onClick={onToggle} aria-expanded={open} aria-label={`สถิติทีม ${reg?.club || teamName(reg)}`}
          className="absolute inset-0 w-full rounded-xl focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500" />
        <div className={`flex items-center ${folded ? 'min-h-10 gap-1.5' : 'gap-2.5'}`}>
          <span className="w-7 h-7 shrink-0 grid place-items-center text-xs font-bold text-blue-700 bg-blue-50 rounded-lg tabular-nums">{rank}</span>
          {folded && <span className="relative flex shrink-0 print:hidden"><TeamAvatars reg={reg} size={26} /></span>}
          <span className={`min-w-0 flex-1 font-bold text-slate-900 ${folded ? 'text-xs [overflow-wrap:anywhere]' : 'truncate text-sm'}`}>{reg?.club || teamName(reg)}</span>
          {row.played >= 1 && <span className={`shrink-0 text-[10px] font-bold rounded-md px-1.5 py-0.5 ${rank <= adv || wild ? 'text-blue-700 bg-blue-50' : 'text-amber-700 bg-amber-50'}`}>อันดับ {rank}{wild ? `(${wild})` : ''}</span>}
          <span className="shrink-0 text-right leading-tight">
            <span className="block text-base font-bold tabular-nums text-blue-700">{row.pts}</span>
            <span className={`text-[10px] text-slate-400 ${folded ? 'sr-only' : 'block'}`}>คะแนน</span>
          </span>
          <ChevronDown className={`w-5 h-5 text-slate-400 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
        </div>
        <div className={`${folded ? 'hidden print:flex' : 'flex'} items-center gap-2.5`}>
          <span className="relative flex shrink-0"><TeamAvatars reg={reg} size={34} flat /></span>
          <span className="min-w-0 flex-1 text-[12px] font-normal text-slate-600 leading-snug">
            {people.map((n, i) => <span key={i} className="block truncate">{n}</span>)}
          </span>
        </div>
      </div>
      {open && (
        <div className="px-3 pb-3 pt-3 space-y-3 border-t border-slate-200">
          <div>
            {sec('ผลการแข่งขัน')}
            <div className="grid grid-cols-4 gap-1.5">
              {stat('แข่ง', row.played)}
              {stat('ชนะ', row.won, 'text-emerald-700')}
              {stat('เสมอ', row.drawn)}
              {stat('แพ้', row.lost, 'text-red-600')}
            </div>
          </div>
          <div>
            {sec('เกมและแต้ม')}
            <div className="grid grid-cols-4 gap-1.5">
              {stat('เกม +/-', row.gf - row.ga)}
              {stat('แต้มได้', row.pf)}
              {stat('แต้มเสีย', row.pa)}
              {stat('แต้ม +/-', row.pf - row.pa)}
            </div>
          </div>
          <div>
            {sec('แมตช์ในกลุ่ม')}
            <div className="rounded-xl bg-white border border-slate-200 divide-y divide-slate-100">
              {matches.map((m) => {
                const isA = m.reg_a === row.id;
                const opp = regMap[(isA ? m.reg_b : m.reg_a) || ''];
                const done = m.status === 'finished' && m.reg_a && m.reg_b;
                const res = !done ? null : !m.winner ? 'draw' : m.winner === row.id ? 'win' : 'loss';
                const got = res === 'win' ? pts.win : res === 'draw' ? pts.draw : res === 'loss' ? pts.loss : null;
                return (
                  <div key={m.id} className="flex items-center gap-2 px-2.5 py-2 text-sm">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-slate-800">พบ {opp ? (opp.club || teamName(opp)) : 'รอผลการแข่ง'}</span>
                      <span className="flex items-center gap-1.5 text-xs font-mono tabular-nums text-slate-500">
                        {done && m.sets.length ? m.sets.map((x, i) => {
                          const mine = isA ? x[0] : x[1];
                          const theirs = isA ? x[1] : x[0];
                          return (
                            <span key={i} className="inline-flex items-center gap-0.5">
                              <span className={`inline-flex min-w-[22px] h-5 items-center justify-center rounded-full px-1 ${mine > theirs ? 'bg-emerald-100 font-bold text-blue-700' : ''}`}>{mine}</span>
                              <span className="text-slate-300">-</span>
                              <span className={`inline-flex min-w-[22px] h-5 items-center justify-center rounded-full px-1 ${theirs > mine ? 'text-slate-700' : ''}`}>{theirs}</span>
                            </span>
                          );
                        }) : done ? '-' : m.status === 'live' ? 'กำลังแข่ง' : 'รอแข่ง'}
                      </span>
                    </span>
                    {res && (
                      <span className={`shrink-0 min-w-[68px] text-center rounded-lg py-1 text-xs font-bold ${res === 'win' ? 'bg-emerald-100 text-emerald-700' : res === 'loss' ? 'bg-red-50 text-red-600' : 'bg-slate-100 text-slate-600'}`}>
                        {res === 'win' ? 'ชนะ' : res === 'loss' ? 'แพ้' : 'เสมอ'} +{got}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------- จัดสายเอง: สุ่ม/เลือกทีมลงกลุ่มทีละทีม (สุ่มเลี่ยงก๊วนเดียวกัน เลือกเองซ้ำได้) ---------- */
function ManualDraw({
  open, onClose, teams, groupCount, perGroup, onConfirm, draftKey, catName, tourName,
}: {
  draftKey: string; catName: string; tourName: string;
  open: boolean; onClose: () => void; teams: import('../types/matchon').Registration[];
  groupCount: number; perGroup: number; onConfirm: (groups: string[][]) => void;
}) {
  const [groups, setGroups] = useState<string[][]>([]);
  const [roll, setRoll] = useState<{ g: number; shown: string; reg?: import('../types/matchon').Registration; done: boolean; pickId?: string } | null>(null);
  const [pickFor, setPickFor] = useState<number | null>(null);
  const [msg, setMsg] = useState('');
  const timer = React.useRef<number | null>(null);
  const byId = Object.fromEntries(teams.map((t) => [t.id, t]));

  useEffect(() => {
    if (open) {
      let init: string[][] = Array.from({ length: groupCount }, () => []);
      try {
        const raw = JSON.parse(localStorage.getItem(draftKey) || 'null') as string[][] | null;
        const ids = new Set(teams.map((t) => t.id));
        if (raw && raw.length === groupCount && raw.every((g) => Array.isArray(g) && g.every((id) => ids.has(id)))) init = raw;
      } catch { /* ignore */ }
      setGroups(init); setMsg(''); setRoll(null); setPickFor(null);
    }
    return () => { if (timer.current) window.clearTimeout(timer.current); };
  }, [open, groupCount]);

  useEffect(() => {
    if (!open || !groups.length) return;
    try { localStorage.setItem(draftKey, JSON.stringify(groups)); } catch { /* ignore */ }
  }, [groups, open, draftKey]);

  const used = new Set(groups.flat());
  const pool = teams.filter((t) => !used.has(t.id));
  const cap = perGroup;
  const clash = (g: number, t: import('../types/matchon').Registration) => {
    const k = clubKey(t);
    return !!k && groups[g].some((id) => clubKey(byId[id]) === k);
  };
  const eligible = (g: number) => (groups[g].length >= cap ? [] : pool.filter((t) => !clash(g, t)));
  const place = (g: number, id: string) => setGroups((prev) => prev.map((gr, i) => (i === g ? [...gr, id] : gr)));

  const drawTo = (g: number, force = false) => {
    if (roll && !force) return;
    const el = eligible(g);
    if (!el.length) {
      setMsg(groups[g].length >= cap ? `กลุ่ม ${String.fromCharCode(65 + g)} เต็มแล้ว` : `ไม่มีทีมที่ลงกลุ่ม ${String.fromCharCode(65 + g)} ได้ (ทีมที่เหลือซ้ำก๊วนกับทีมในกลุ่ม)`);
      return;
    }
    setMsg('');
    const pick = el[Math.floor(Math.random() * el.length)];
    // ช้าลงเรื่อยๆ ช่วงท้ายเพื่อให้ลุ้น
    const ticks = 20;
    let n = 0;
    let delay = 60;
    const step = () => {
      n++;
      if (n >= ticks) {
        setRoll({ g, shown: teamName(pick), reg: pick, done: true, pickId: pick.id });
        return;
      }
      const t = el[Math.floor(Math.random() * el.length)];
      setRoll({ g, shown: teamName(t), reg: t, done: false });
      delay = Math.min(300, n < 12 ? delay * 1.05 : delay * 1.22);
      timer.current = window.setTimeout(step, delay);
    };
    setRoll({ g, shown: teamName(pick), reg: pick, done: false });
    timer.current = window.setTimeout(step, delay);
  };
  const remove = (g: number, id: string) => setGroups((prev) => prev.map((gr, i) => (i === g ? gr.filter((x) => x !== id) : gr)));
  const randomRest = () => {
    const ids = [...pool].sort(() => Math.random() - 0.5);
    setGroups((prev) => {
      const next = prev.map((g) => [...g]);
      for (const t of ids) {
        const k = clubKey(t);
        const cands = next.map((g, i) => ({ g, i })).filter(({ g }) => g.length < cap);
        const ok = cands.filter(({ g }) => !k || !g.some((id) => clubKey(byId[id]) === k)).sort((a, b) => a.g.length - b.g.length);
        const to = ok[0];
        if (to) to.g.push(t.id);
      }
      return next;
    });
  };
  const ready = pool.length === 0 && groups.every((g) => g.length >= 2);

  return (
    <ResponsiveSheet open={open} onClose={onClose} title="จัดสายเอง" subtitle={`สุ่มจะเลี่ยงก๊วนเดียวกันในกลุ่ม · เลือกเองซ้ำก๊วนได้ · ${groupCount} กลุ่ม กลุ่มละไม่เกิน ${cap} ทีม · บันทึกร่างอัตโนมัติ (ผู้เล่นยังไม่เห็นสายจนกว่าจะยืนยัน)`}>
      <div className="space-y-3">
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={randomRest} disabled={!!roll || !pool.length} className="min-h-[38px] px-3 rounded-xl bg-slate-100 disabled:opacity-40 text-xs font-semibold inline-flex items-center gap-1.5">
            <Shuffle className="w-3.5 h-3.5" /> สุ่มที่เหลือทั้งหมด
          </button>
          <button type="button" onClick={() => { setGroups(Array.from({ length: groupCount }, () => [])); setMsg(''); }} disabled={!!roll} className="min-h-[38px] px-3 rounded-xl bg-slate-100 text-xs font-semibold">
            ล้างทั้งหมด
          </button>
        </div>
        {msg && <div className="rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold px-3 py-2">{msg}</div>}
        <div className="font-bold text-sm text-slate-900">เหลือ {pool.length}/{teams.length} ทีม</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {groups.map((g, gi) => (
            <div key={gi} className="rounded-2xl border border-slate-200 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-sm text-slate-900">กลุ่ม {String.fromCharCode(65 + gi)} <span className="text-xs font-normal text-slate-500">: รุ่น {catName} ({g.length}/{cap})</span></span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    disabled={!!roll || !pool.length || g.length >= cap}
                    onClick={() => { setMsg(''); setPickFor(gi); }}
                    className="min-h-[34px] px-3 rounded-lg bg-slate-800 disabled:bg-slate-300 text-white text-xs font-semibold"
                  >
                    เลือกทีม
                  </button>
                  <button
                    type="button"
                    disabled={!!roll || !pool.length || g.length >= cap}
                    onClick={() => drawTo(gi)}
                    className="min-h-[34px] px-3 rounded-lg bg-violet-600 disabled:bg-slate-300 text-white text-xs font-semibold inline-flex items-center gap-1"
                  >
                    <Shuffle className="w-3.5 h-3.5" /> สุ่มทีม
                  </button>
                </div>
              </div>
              {g.map((id) => (
                <div key={id} className="flex items-center gap-2 rounded-xl bg-slate-50 px-2.5 py-1.5">
                  <TeamAvatars reg={byId[id]} size={24} flat />
                  <span className="flex-1 min-w-0 text-xs font-semibold text-slate-900 truncate">{teamName(byId[id])}</span>
                  <button type="button" aria-label="เอาออก" disabled={!!roll} onClick={() => remove(gi, id)} className="w-7 h-7 grid place-items-center rounded-lg bg-red-50 text-red-600"><X className="w-3.5 h-3.5" /></button>
                </div>
              ))}
              {!g.length && <div className="text-[11px] text-slate-400 text-center py-2">ยังไม่มีทีม</div>}
            </div>
          ))}
        </div>
        <button
          type="button"
          disabled={!ready || !!roll}
          onClick={() => onConfirm(groups)}
          className="w-full min-h-[46px] rounded-xl bg-blue-600 disabled:bg-slate-300 text-white text-sm font-semibold"
        >
          {ready ? 'ยืนยันและสร้างสาย' : pool.length ? `ต้องจัดทีมให้ครบก่อน (เหลือ ${pool.length} ทีม)` : 'ทุกกลุ่มต้องมีอย่างน้อย 2 ทีม'}
        </button>
      </div>

      {/* เลือกทีมเอง */}
      {pickFor !== null && createPortal(
        <div className="fixed inset-0 z-[300] bg-black/60 flex items-end sm:items-center justify-center p-3" onClick={() => setPickFor(null)}>
          <ScrollLock />
          <div className="w-full max-w-md max-h-[75vh] overflow-y-auto rounded-2xl bg-white p-4 space-y-2" onClick={(e) => e.stopPropagation()}>
            <div className="font-bold text-sm text-slate-900">เลือกทีมเข้ากลุ่ม {String.fromCharCode(65 + pickFor)} : รุ่น {catName}</div>
            {pool.map((t) => {
              const bad = clash(pickFor, t);
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => { place(pickFor, t.id); setPickFor(null); }}
                  className={`w-full flex items-center gap-2 rounded-xl border px-3 py-2 text-left ${bad ? 'border-amber-300 bg-amber-50/60' : 'border-slate-200'}`}
                >
                  <TeamAvatars reg={t} size={28} flat />
                  <span className="flex-1 min-w-0 text-sm font-semibold text-slate-900 truncate">{teamName(t)}</span>
                  {bad && <span className="text-[11px] text-amber-700 font-semibold shrink-0">ก๊วนซ้ำกับในกลุ่ม</span>}
                </button>
              );
            })}
            <button type="button" onClick={() => setPickFor(null)} className="w-full min-h-[40px] rounded-xl bg-slate-100 text-xs font-semibold">ปิด</button>
          </div>
        </div>,
        document.body,
      )}

      {/* popup แอนิเมชันสุ่มกลางจอ */}
      {roll && createPortal(
        <div className="fixed inset-0 z-[320] bg-black/70 flex items-center justify-center p-4">
          <ScrollLock />
          <div className="w-full max-w-lg rounded-3xl bg-white shadow-2xl overflow-hidden">
            <div className="bg-gradient-to-br from-violet-700 via-indigo-700 to-indigo-900 px-5 pt-5 pb-9 text-center text-white">
              <div className="text-[11px] tracking-widest uppercase text-white/60 font-semibold">จับสลากลงสาย</div>
              <div className="mt-1 text-sm sm:text-base font-semibold text-white/90 leading-snug break-words">{tourName}</div>
              <div className="mt-0.5 font-display text-2xl sm:text-3xl font-extrabold leading-tight break-words">รุ่น {catName}</div>
            </div>
            <div className="px-5 pb-6 pt-0 flex flex-col items-center gap-4">
              <div className="-mt-5 flex items-center gap-2 rounded-full bg-white shadow-md border border-slate-200 pl-1.5 pr-4 py-1.5">
                <span className="w-9 h-9 rounded-full bg-gradient-to-br from-violet-600 to-indigo-700 text-white grid place-items-center font-display text-lg font-extrabold">{String.fromCharCode(65 + roll.g)}</span>
                <span className="text-sm font-semibold text-slate-700">{roll.done ? 'สุ่มเข้า กลุ่ม ' : 'กำลังสุ่มทีมเข้า กลุ่ม '}{String.fromCharCode(65 + roll.g)}</span>
              </div>
              {roll.reg && <div className="rounded-full ring-4 ring-slate-100 p-1 bg-white"><TeamAvatars reg={roll.reg} size={88} flat /></div>}
              <div className={`w-full rounded-2xl px-5 py-5 text-center font-display text-2xl sm:text-4xl font-semibold leading-snug break-words transition-colors border shadow-sm ${roll.done ? 'bg-gradient-to-br from-emerald-400 to-emerald-600 border-emerald-500 text-white' : 'bg-gradient-to-b from-slate-50 to-slate-100 border-slate-200 text-slate-900'}`}>
                {roll.reg ? (
                  <>
                    {roll.reg.club && <div className="text-xl sm:text-2xl font-semibold text-black">{roll.reg.club}</div>}
                    <div>{playersNick(roll.reg)}</div>
                  </>
                ) : roll.shown}
              </div>
              {roll.done ? (
                <>
                  <div className="text-emerald-600 text-lg font-bold">🎉 ได้ทีมนี้!</div>
                  <div className="flex flex-wrap items-center justify-center gap-2.5 w-full">
                    <button type="button" onClick={() => { place(roll.g, roll.pickId!); setRoll(null); }} className="flex-1 min-w-[96px] min-h-[48px] px-5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-base font-bold shadow-sm">บันทึก</button>
                    <button type="button" onClick={() => { const g = roll.g; setRoll(null); window.setTimeout(() => drawTo(g, true), 50); }} className="flex-1 min-w-[96px] min-h-[48px] px-5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-base font-bold shadow-sm">สุ่มใหม่</button>
                    <button type="button" onClick={() => setRoll(null)} className="flex-1 min-w-[96px] min-h-[48px] px-5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-base font-bold">ปิด</button>
                  </div>
                </>
              ) : (
                <div className="text-xs text-slate-400">กำลังสุ่ม…</div>
              )}
            </div>
          </div>
        </div>,
        document.body,
      )}
    </ResponsiveSheet>
  );
}

/* ---------- popup กลุ่ม: ดูทีม/แมตช์ (ย่อขยายได้) และแก้ทีมหลังจัดสาย ---------- */
function GroupEditSheet({
  open, onClose, groupNo, catName, current, assigned, teams, regs, canEdit, showTeams, matches, renderMatch, onSave,
}: {
  showTeams: boolean; open: boolean; onClose: () => void; groupNo: number; catName: string; current: string[]; assigned: Set<string>;
  teams: import('../types/matchon').Registration[]; regs: Record<string, import('../types/matchon').Registration>; canEdit: boolean;
  matches: Match[]; renderMatch: (m: Match) => React.ReactNode; onSave: (ids: string[]) => void;
}) {
  const [ids, setIds] = useState<string[]>([]);
  const [add, setAdd] = useState('');
  const [showMatches, setShowMatches] = useState(true);
  const [showTeamList, setShowTeamList] = useState(false);
  useEffect(() => { if (open) { setIds(current); setAdd(''); setShowMatches(true); setShowTeamList(false); } /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [open, groupNo]);
  const byId = regs;
  const free = teams.filter((t) => !assigned.has(t.id) && !ids.includes(t.id));
  const changed = ids.length !== current.length || ids.some((x) => !current.includes(x));
  return (
    <ResponsiveSheet open={open} onClose={onClose} title={`กลุ่ม ${String.fromCharCode(65 + groupNo)} • ${catName}`} subtitle={canEdit ? 'ลบ/เพิ่มทีม แล้วกด บันทึก (แก้ได้เฉพาะกลุ่มที่ยังไม่มีผลแข่ง)' : `${ids.length} ทีม · ${matches.length} แมตช์`}>
      <div className="space-y-4">
        {showTeams && <div className="space-y-2">
          <button type="button" aria-expanded={showTeamList} onClick={() => setShowTeamList(!showTeamList)} className="w-full flex items-center justify-between min-h-[40px] px-3 rounded-xl bg-slate-100 text-xs font-bold text-slate-700">
            <span>ทีมในกลุ่ม ({ids.length})</span>
            <ChevronDown className={`w-4 h-4 text-slate-500 transition-transform ${showTeamList ? 'rotate-180' : ''}`} />
          </button>
          {showTeamList && ids.map((id, ti) => (
            <div key={id} className="flex items-center gap-2 rounded-xl border border-slate-200 p-2">
              <span className="w-8 shrink-0 text-center text-xs font-bold text-slate-500">{String.fromCharCode(65 + groupNo)}{ti + 1}</span>
              <TeamAvatars reg={byId[id]} size={26} flat />
              <span className="flex-1 min-w-0 text-sm font-semibold text-slate-900 truncate">{teamName(byId[id])}</span>
              {canEdit && (
                <button type="button" aria-label="ลบ" onClick={() => setIds(ids.filter((x) => x !== id))} className="w-9 h-9 grid place-items-center rounded-lg bg-red-50 text-red-600"><X className="w-4 h-4" /></button>
              )}
            </div>
          ))}
          {showTeamList && canEdit && (
            <div className="flex gap-2">
              <select value={add} onChange={(e) => setAdd(e.target.value)} className="flex-1 min-w-0 min-h-[42px] px-3 rounded-xl border border-slate-200 bg-white text-sm">
                <option value="">เพิ่มทีม (ที่ยังไม่อยู่ในกลุ่มใด)…</option>
                {free.map((t) => <option key={t.id} value={t.id}>{teamName(t)}</option>)}
              </select>
              <button type="button" disabled={!add} onClick={() => { setIds([...ids, add]); setAdd(''); }} className="min-h-[42px] px-4 rounded-xl bg-slate-100 disabled:opacity-40 text-xs font-semibold">เพิ่ม</button>
            </div>
          )}
        </div>}

        <div className="space-y-2">
          {showTeams && (          <button type="button" onClick={() => setShowMatches(!showMatches)} className="w-full flex items-center justify-between min-h-[40px] px-3 rounded-xl bg-slate-100 text-xs font-bold text-slate-700">
            <span>การจับคู่แมตช์ ({matches.length})</span>
            <ChevronDown className={`w-4 h-4 text-slate-500 transition-transform ${showMatches ? 'rotate-180' : ''}`} />
          </button>)}
          {(showMatches || !showTeams) && (
            <div className="space-y-2">
              {matches.map((m) => (
                <div key={m.id} onClick={onClose}>{renderMatch(m)}</div>
              ))}
              {!matches.length && <div className="text-xs text-slate-400 text-center py-3">ยังไม่มีแมตช์</div>}
            </div>
          )}
        </div>

        {canEdit && (
          <button type="button" disabled={!changed} onClick={() => onSave(ids)} className="w-full min-h-[46px] rounded-xl bg-blue-600 disabled:bg-slate-300 text-white text-sm font-semibold">บันทึก</button>
        )}
      </div>
    </ResponsiveSheet>
  );
}

/* ---------- ตัวอย่างสายน็อคเอาท์ก่อนจบรอบกลุ่ม ---------- */
function KoPreview({ tokens, custom, fill, show, isManager, onShow, onOrder, lower = false }: {
  lower?: boolean; tokens: string[]; custom: boolean; fill: boolean; show: boolean; isManager: boolean;
  onShow: (v: boolean) => void; onOrder: (o: string[] | null) => void;
}) {
  const n = tokens.filter((t) => t !== 'BYE').length;
  const size = bracketSize(tokens.length);
  const seeds = seedOrder(size);
  const padded = Array.from({ length: size }, (_, k) => tokens[k] ?? 'BYE');
  const pairs = koPairs(padded);
  const setSeat = (seed: number, tok: string) => {
    const i = seed - 1;
    if (i < 0 || i >= size) return;
    const j = tok === 'BYE' ? padded.findIndex((t, k) => t === 'BYE' && k !== i) : padded.indexOf(tok);
    if (j < 0 || j === i) return;
    const next = [...padded];
    [next[i], next[j]] = [next[j], next[i]];
    // ห้ามบายทั้งคู่ในแมตช์เดียวกัน
    const pos = seeds.map((_, k) => next[seeds[k] - 1]);
    for (let k = 0; k < size; k += 2) if (pos[k] === 'BYE' && pos[k + 1] === 'BYE') return;
    const trailing = next.slice(n).every((t) => t === 'BYE') && next.slice(0, n).every((t) => t !== 'BYE');
    onOrder(trailing ? next.slice(0, n) : next);
  };
  const P = pairs.length;
  const rounds = P >= 1 ? Math.round(Math.log2(P)) + 1 : 1;
  const startOf = (r: number) => { let t = 0; for (let k = 1; k < r; k++) t += P / 2 ** (k - 1); return t; };
  const noOf = (r: number, i: number) => startOf(r) + i + 1;
  const stub = <div className="w-4 shrink-0 border-t-2 border-slate-300" aria-hidden="true" />;
  const join = (
    <div className="relative w-4 shrink-0 self-stretch" aria-hidden="true">
      <div className="absolute left-0 top-1/4 bottom-1/4 border-l-2 border-slate-300" />
      <div className="absolute left-0 right-0 top-1/2 border-t-2 border-slate-300" />
    </div>
  );
  const renderNode = (r: number, i: number): React.ReactNode => {
    const isFinal = r === rounds;
    const title = isFinal ? 'ชิงชนะเลิศ' : r === rounds - 1 ? `รองชนะเลิศ · คู่ ${noOf(r, i)}` : `รอบ ${2 ** (rounds - r + 1)} ทีม · คู่ ${noOf(r, i)}`;
    const head = <div className={`text-[10px] font-bold ${isFinal ? 'text-amber-700' : 'text-slate-400'}`}>{title}</div>;
    let card: React.ReactNode;
    if (r === 1) {
      const [a, b] = pairs[i] || [];
      card = (
        <div className="w-48 shrink-0 rounded-xl border border-slate-200 bg-white p-1.5 space-y-1">
          {head}
          {[a, b].map((tok, side) => {
            const seed = seeds[2 * i + side];
            return isManager ? (
              <select key={side} value={tok || 'BYE'} aria-label={`คู่ที่ ${i + 1} ฝั่ง ${side ? 'ล่าง' : 'บน'}`} onChange={(e) => setSeat(seed, e.target.value)} className={`w-full min-h-[36px] px-1.5 rounded-lg border border-slate-200 text-xs font-semibold ${tok ? 'bg-white text-slate-800' : 'bg-slate-50 text-slate-500'}`}>
                {[...new Set(padded)].map((t) => <option key={t} value={t}>{koTokenLabel(t)}</option>)}
              </select>
            ) : (
              <div key={side} className={`min-h-[36px] flex items-center px-2 rounded-lg text-xs font-semibold ${tok ? 'bg-blue-50 text-blue-800' : 'bg-slate-50 text-slate-400'}`}>{koTokenLabel(tok)}</div>
            );
          })}
        </div>
      );
    } else {
      card = (
        <div className={`w-40 shrink-0 rounded-xl border p-1.5 space-y-1 ${isFinal ? 'border-amber-300 bg-amber-50' : 'border-slate-200 bg-white'}`}>
          {head}
          {[0, 1].map((k) => (
            <div key={k} className="min-h-[32px] flex items-center px-2 rounded-lg bg-slate-50 text-[11px] font-semibold text-slate-500">ผู้ชนะคู่ {noOf(r - 1, 2 * i + k)}</div>
          ))}
        </div>
      );
    }
    return (
      <div key={`${r}-${i}`} className="flex items-center">
        {r > 1 && (
          <>
            <div className="flex flex-col gap-2.5">{renderNode(r - 1, 2 * i)}{renderNode(r - 1, 2 * i + 1)}</div>
            {join}
          </>
        )}
        {card}
        {!isFinal && stub}
      </div>
    );
  };

  return (
    <section className="bg-white border border-slate-200/80 rounded-2xl p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-base font-bold text-slate-900">{lower ? 'สายน็อคเอาท์สายล่าง (ตัวอย่างก่อนจบรอบกลุ่ม)' : 'สายน็อคเอาท์ (ตัวอย่างก่อนจบรอบกลุ่ม)'}</h3>
          <p className="text-xs text-slate-500">{lower ? `ทีมที่ไม่ได้เข้าสายบน ${n} ทีม จะมาเจอกันในสายล่าง · คู่จริงอาจต่างจากตัวอย่างเมื่อเรียงตามผลงาน` : `ดูว่าอันดับของแต่ละกลุ่มจะไปเจอกับอันดับของกลุ่มไหน ${n} ทีมเข้ารอบ`}</p>
        </div>
        {isManager && (
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
            <input type="checkbox" checked={show} onChange={(e) => onShow(e.target.checked)} className="w-4 h-4" />
            แสดงให้นักกีฬาเห็น
          </label>
        )}
      </div>
      {isManager && !show && <div className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">ตอนนี้นักกีฬายังไม่เห็น{lower ? 'สายล่าง' : 'สายนี้'} ติ๊ก "แสดงให้นักกีฬาเห็น" เพื่อเปิด</div>}
      {fill && !custom && !lower && <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">โหมดเติมทีมให้ครบสาย: ตอนสร้างจริงจะเรียงมือวางตามผลงาน คู่จริงอาจต่างจากตัวอย่างนี้ จนกว่าผู้จัดจะกำหนดคู่เอง</div>}
      <div className="overflow-x-auto pb-2">
        <div className="min-w-max py-1">{renderNode(rounds, 0)}</div>
      </div>
      {isManager && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] text-slate-500">เลือกอันดับในช่องเพื่อสลับตำแหน่ง หรือเลือก "บาย" เพื่อให้ช่องนั้นได้บาย ระบบจะสร้างสายจริงตามที่กำหนด</span>
          {custom && <button type="button" onClick={() => onOrder(null)} className="min-h-[36px] px-3 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold">คืนค่าเริ่มต้น</button>}
        </div>
      )}
    </section>
  );
}
