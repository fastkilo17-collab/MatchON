import React, { useMemo, useState } from 'react';
import { AlertTriangle, ArrowDown, ChevronDown, ArrowUp, CalendarX, GripVertical, Trophy, Wand2 } from 'lucide-react';
import { MatchFilters } from '../components/MatchFilters';
import { useMatchON } from '../context/MatchONContext';
import type { Match } from '../types/matchon';
import {
  findScheduleConflicts,
  koTokenLabel,
  isByeMatch,
  fmtDate,
  fmtTime,
  MATCH_TH,
  planAutoSchedule,
  schedPhase,
  SCHED_PHASES,
  playersNick,
  scoreText,
  teamName,
} from '../utils/bracket';
import { MatchScoreSheet } from '../components/MatchScoreSheet';
import { MatchNo, ResponsiveSheet, TeamAvatars } from '../components/UiKit';

export function SchedulePage() {
  const {
    state,
    activeTournament,
    tMatches,
    tCategories,
    tCourts,
    regMap,
    catMap,
    runAutoSchedule,
    clearSchedule,
    saveTournament,
  } = useMatchON();
  const [openDays, setOpenDays] = useState<Record<string, boolean>>({});

  const [statusFilter, setStatusFilter] = useState<'all' | 'scheduled' | 'live' | 'finished'>('all');
  const [catFilter, setCatFilter] = useState<string>('');
  const [query, setQuery] = useState('');
  const [editingMatch, setEditingMatch] = useState<Match | null>(null);
  const [autoOpen, setAutoOpen] = useState(false);

  const defaultStart = useMemo(() => {
    const d = new Date();
    d.setMinutes(0, 0, 0);
    d.setHours(d.getHours() + 1);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  }, []);
  const [startDT, setStartDT] = useState(defaultStart);
  const [selectedCourts, setSelectedCourts] = useState<number[]>([]);
  const [catStart, setCatStart] = useState<Record<string, string>>({});
  const [useCourt, setUseCourt] = useState(false);
  const [useTime, setUseTime] = useState(true);
  const timeOnly = !useCourt;
  const [order, setOrder] = useState<string[]>([]);
  const [skip, setSkip] = useState<Record<string, boolean>>({});
  const [dragId, setDragId] = useState<string | null>(null);
  const [matchMin, setMatchMin] = useState(30);
  const [restMin, setRestMin] = useState(15);
  const [confirmClear, setConfirmClear] = useState(false);

  if (!activeTournament) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">
        ยังไม่มีรายการแข่งขัน
      </div>
    );
  }

  const isManager = state.role === 'organizer';
  const sourceNos = new Map<string, number>();
  for (const m of tMatches) {
    if (m.next_match && m.next_slot && m.match_no != null) {
      sourceNos.set(`${m.next_match}:${m.next_slot}`, m.match_no);
    }
  }
  const sMatches = tMatches.filter((m) => !isByeMatch(m));
  const conflicts = findScheduleConflicts(tMatches, activeTournament, regMap);
  const availableCourtNos = tCourts.filter((c) => c.status === 'available').map((c) => c.no);

  // หน่วยจัดตาราง = รุ่น + ช่วงการแข่ง (รอบแบ่งกลุ่ม / น็อคเอาท์ / สายล่าง) ที่ยังมีแมตช์รอจัด
  const PH_TH: Record<string, string> = { g: 'รอบแบ่งกลุ่ม', m: 'สายแข่งขัน', k: 'น็อคเอาท์', l: 'น็อคเอาท์สายล่าง' };
  const pendingUnits: Array<{ id: string; name: string; n: number; cid: string; ph: string }> = [];
  for (const c of tCategories) {
    const cm = tMatches.filter((m) => m.category_id === c.id && m.status === 'scheduled' && !m.scheduled_at && !isByeMatch(m));
    const hasLower = cm.some((m) => schedPhase(m) === 'l');
    for (const ph of SCHED_PHASES) {
      const n = cm.filter((m) => schedPhase(m) === ph).length;
      if (!n) continue;
      const only = SCHED_PHASES.filter((x) => cm.some((m) => schedPhase(m) === x)).length === 1;
      const label = ph === 'k' && hasLower ? 'น็อคเอาท์สายบน' : PH_TH[ph];
      pendingUnits.push({ id: `${c.id}|${ph}`, name: only && ph !== 'g' ? c.name : `${c.name} · ${label}`, n, cid: c.id, ph });
    }
  }
  const orderedCats = [...pendingUnits].sort((a, b) => {
    const ia = order.indexOf(a.id), ib = order.indexOf(b.id);
    return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib);
  });
  const includeIds = orderedCats.filter((u) => !skip[u.id]).map((u) => u.id);
  const moveCat = (id: string, to: number) => {
    const ids = orderedCats.map((c) => c.id).filter((x) => x !== id);
    ids.splice(Math.max(0, Math.min(ids.length, to)), 0, id);
    setOrder(ids);
  };
  /** ตั้งลำดับ: ทุกรุ่นทำรอบแบ่งกลุ่มก่อน แล้วค่อยน็อคเอาท์ (คงลำดับรุ่นเดิมในแต่ละช่วง) */
  const groupsFirst = () => {
    const rank = (ph: string) => SCHED_PHASES.indexOf(ph as any);
    setOrder([...orderedCats].sort((a, b) => rank(a.ph) - rank(b.ph)).map((u) => u.id));
  };
  const catStartIso = () => {
    const cs: Record<string, string> = {};
    Object.entries(catStart).forEach(([k, v]) => { if (v) cs[k] = new Date(v).toISOString(); });
    return cs;
  };
  // ประมาณเวลาเริ่มของแต่ละรุ่นตามลำดับที่ตั้ง
  const preview: Record<string, string> = {};
  if (autoOpen && selectedCourts.length && startDT) {
    const plan = planAutoSchedule(
      tMatches,
      { ...activeTournament, match_minutes: matchMin, rest_minutes: restMin },
      new Date(startDT).toISOString(),
      selectedCourts,
      timeOnly,
      catStartIso(),
      orderedCats.map((c) => c.id),
      includeIds,
    );
    const unitOf: Record<string, string> = Object.fromEntries(tMatches.map((m) => [m.id, `${m.category_id}|${schedPhase(m)}`]));
    for (const x of plan) {
      const c = unitOf[x.id];
      if (!preview[c] || x.scheduled_at < preview[c]) preview[c] = x.scheduled_at;
    }
  }

  const openAutoPlanner = () => {
    setMatchMin(activeTournament.match_minutes || 30);
    setRestMin(activeTournament.rest_minutes ?? 15);
    setOrder(pendingUnits.map((c) => c.id));
    setSkip({});
    setSelectedCourts(availableCourtNos);
    setAutoOpen(true);
  };

  const handleRunAuto = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourts.length || (!useCourt && !useTime) || !includeIds.length) return;
    if (matchMin !== activeTournament.match_minutes || restMin !== activeTournament.rest_minutes) {
      saveTournament({ ...activeTournament, match_minutes: matchMin, rest_minutes: restMin });
    }
    runAutoSchedule(new Date(startDT).toISOString(), selectedCourts, timeOnly, useTime, catStartIso(), {
      order: orderedCats.map((c) => c.id),
      include: includeIds,
      matchMin,
      restMin,
    });
    setAutoOpen(false);
  };

  const filtered = sMatches
    .filter((m) => {
      if (statusFilter !== 'all' && m.status !== statusFilter) return false;
      if (catFilter && m.category_id !== catFilter) return false;
      const q = query.trim().toLowerCase();
      if (!q) return true;
      const names = [
        teamName(m.reg_a ? regMap[m.reg_a] : null),
        teamName(m.reg_b ? regMap[m.reg_b] : null),
        catMap[m.category_id]?.name || '',
        m.match_no ? `แมตช์ #${m.match_no}` : '',
      ];
      return names.some((s) => s.toLowerCase().includes(q));
    })
    .sort((a, b) => {
      const fa = a.status === 'finished' ? 1 : 0;
      const fb = b.status === 'finished' ? 1 : 0;
      if (fa !== fb) return fa - fb; // แมตช์ที่จบแล้วไปต่อท้าย
      const ta = a.scheduled_at ? +new Date(a.scheduled_at) : Number.MAX_SAFE_INTEGER;
      const tb = b.scheduled_at ? +new Date(b.scheduled_at) : Number.MAX_SAFE_INTEGER;
      if (ta !== tb) return ta - tb;
      return (a.match_no || 999) - (b.match_no || 999);
    });

  return (
    <div className="space-y-2.5">
      {/* Header */}
      <div className={`${isManager ? 'flex' : 'hidden print:flex'} flex-col sm:flex-row sm:items-center justify-end gap-3`}>
        <h2 className="hidden print:block font-display text-xl font-bold text-slate-900">ตารางการแข่งขัน</h2>

        {isManager && (
          <div className="flex flex-wrap items-center gap-2">
            {confirmClear ? (
              <>
                <span className="text-xs font-semibold text-red-700">ล้างเวลา/สนาม/เลขแมตช์ของแมตช์ที่ยังไม่แข่ง?</span>
                <button type="button" onClick={() => { clearSchedule(); setConfirmClear(false); }} className="min-h-[44px] px-4 rounded-xl bg-red-600 text-white text-xs font-semibold">ยืนยัน</button>
                <button type="button" onClick={() => setConfirmClear(false)} className="min-h-[44px] px-4 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700">ไม่ใช่</button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl bg-white border border-red-200 text-red-600 hover:bg-red-50 text-xs sm:text-sm font-semibold whitespace-nowrap"
                >
                  <CalendarX className="w-4 h-4" />
                  ยกเลิกตารางแข่ง
                </button>
                <button
                  type="button"
                  onClick={openAutoPlanner}
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold whitespace-nowrap shadow-sm shadow-blue-600/15"
                >
                  <Wand2 className="w-4 h-4" />
                  จัดตารางอัตโนมัติ
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {/* Real Conflict Warning (only shown if conflicts exist) */}
      {conflicts.length > 0 && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-800">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            พบเวลาชนกันหรือนักกีฬาพักไม่พอ ({conflicts.length} จุด)
          </div>
          <ul className="text-xs text-amber-800/90 space-y-0.5 pl-6 list-disc">
            {conflicts.slice(0, 4).map((c, idx) => (
              <li key={idx}>{c}</li>
            ))}
          </ul>
        </div>
      )}

      <MatchFilters compact query={query} setQuery={setQuery}
        placeholder="ค้นหาชื่อนักกีฬา รุ่น หรือ #แมตช์..."
        active={!!catFilter || statusFilter !== 'all'}>
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar p-1 bg-slate-200/70 rounded-2xl" aria-label="กรองตามรุ่น">
          {[{ id: '', name: 'ทุกรุ่น' }, ...tCategories].map((c) => (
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
              ['all', `ทั้งหมด (${sMatches.length})`],
              ['live', `กำลังแข่ง (${sMatches.filter((m) => m.status === 'live').length})`],
              ['scheduled', `รอแข่ง (${sMatches.filter((m) => m.status === 'scheduled').length})`],
              ['finished', `จบแล้ว (${sMatches.filter((m) => m.status === 'finished').length})`],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              aria-pressed={statusFilter === k}
              onClick={() => setStatusFilter(k)}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                statusFilter === k ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </MatchFilters>

      {/* Schedule List (จัดกลุ่มตามวัน) */}
      <div className="space-y-4">
        {filtered.length ? (
          (() => {
            const dayKey = (m: Match) => {
              const f = m.status === 'finished' ? 'fin:' : '';
              if (!m.scheduled_at) return f + 'none';
              const d = new Date(m.scheduled_at);
              return `${f}${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
            };
            const days: Array<{ key: string; items: Match[] }> = [];
            for (const m of filtered) {
              const k = dayKey(m);
              const last = days[days.length - 1];
              if (last && last.key === k) last.items.push(m);
              else days.push({ key: k, items: [m] });
            }
            const multi = days.length > 1;
            const todayKey = (() => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; })();
            const firstOpen = days.find((x) => x.key === todayKey) || days.find((x) => !x.key.startsWith('fin:') && x.items.some((y) => y.status !== 'finished')) || days[0];
            const isOpen = (k: string) => (!multi ? true : openDays[k] ?? k === firstOpen.key);
            const side = (r: any, align: 'left' | 'right', lbl?: string | null, res?: 'win' | 'lose' | null, sourceNo?: number) => (
              <div className={`min-w-0 ${align === 'right' ? 'text-right' : 'text-left'}`}>
                <div className={`text-[13px] leading-tight flex items-center gap-1 ${align === 'right' ? 'justify-end' : ''} ${res === 'win' ? 'font-extrabold text-[#0a66ff]' : 'font-medium text-slate-900'}`}>
                  {res === 'win' && align === 'left' && <Trophy className="w-3.5 h-3.5 shrink-0 text-amber-500" aria-label="ชนะ" />}
                  <span className={r ? 'truncate' : 'text-xs [overflow-wrap:anywhere]'}>{r ? playersNick(r) : sourceNo != null ? `รอผลแข่งแมตช์ ${sourceNo}` : lbl ? koTokenLabel(lbl) : 'รอผลการแข่ง'}</span>
                  {res === 'win' && align === 'right' && <Trophy className="w-3.5 h-3.5 shrink-0 text-amber-500" aria-label="ชนะ" />}
                </div>
                {r?.club && <div className={`text-[11px] leading-tight font-normal truncate text-slate-500`}>{r.club}</div>}
              </div>
            );
            return days.map((d) => (
              <section key={d.key} className="overflow-hidden rounded-xl">
                <h3 className="text-sm font-bold text-white print:text-black">
                  <button
                    type="button"
                    disabled={!multi}
                    onClick={() => setOpenDays((o) => ({ ...o, [d.key]: !isOpen(d.key) }))}
                    className="w-full bg-[#061d39] px-3 min-h-11 print:bg-white flex items-center justify-between gap-2 text-left"
                    aria-expanded={isOpen(d.key)}
                  >
                    <span className="flex items-center gap-1.5 min-w-0">
                      {multi && <ChevronDown className={`w-4 h-4 text-white/80 print:text-black shrink-0 transition-transform ${isOpen(d.key) ? '' : '-rotate-90'}`} />}
                      <span className="py-1">{d.key.startsWith('fin:') ? 'จบแล้ว · ' : ''}{d.key.endsWith('none') ? 'ยังไม่กำหนดเวลา' : fmtDate(d.items[0].scheduled_at!)}</span>
                      {multi && <span className="text-[11px] font-semibold text-white/80 print:text-black shrink-0">({d.items.length})</span>}
                    </span>
                    {!d.key.startsWith('fin:') && (() => {
                      const left = d.items.filter((x) => x.status !== 'finished').length;
                      return left > 0 ? <span className="text-xs font-bold text-[#f4cd75] bg-white/10 print:text-black rounded-md px-1.5 py-0.5 shrink-0">เหลือ {left} แมตช์</span> : <span className="text-xs font-bold text-emerald-700 bg-emerald-50 rounded-md px-1.5 py-0.5 shrink-0">จบครบแล้ว</span>;
                    })()}
                  </button>
                </h3>
                {isOpen(d.key) && (
                <div className="bg-white rounded-b-xl border border-t-0 border-slate-300 divide-y divide-slate-300 overflow-hidden">
                  {d.items.map((m) => {
                    const ra = m.reg_a ? regMap[m.reg_a] : null;
                    const rb = m.reg_b ? regMap[m.reg_b] : null;
                    const fin = m.status === 'finished' && !!m.winner;
                    const resA = fin && m.reg_a ? (m.winner === m.reg_a ? 'win' : 'lose') : null;
                    const resB = fin && m.reg_b ? (m.winner === m.reg_b ? 'win' : 'lose') : null;
                    return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => isManager && setEditingMatch(m)}
                      className={`w-full px-3 py-2.5 text-left transition-colors space-y-1.5 ${m.status === 'live' ? 'bg-red-50 border-l-4 border-red-500 hover:bg-red-50' : m.status === 'finished' ? 'hover:bg-slate-50/70' : 'hover:bg-slate-50/70'}`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2 min-w-0 text-xs text-slate-500">
                          {m.match_no ? <MatchNo n={m.match_no} /> : <span className="text-slate-400">—</span>}
                          <span className="truncate">{catMap[m.category_id]?.name || ''}</span>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{m.round_label}</span>
                        </div>
                        <span className="shrink-0 flex items-center gap-1.5">
                          {m.status === 'live' && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-red-600 text-white px-1.5 py-0.5 text-[11px] font-extrabold shrink-0">
                              <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />LIVE
                            </span>
                          )}
                          <span className="text-[13px] font-light tabular-nums text-slate-600">
                            {m.scheduled_at ? fmtTime(m.scheduled_at) : '--:--'}
                          </span>
                        </span>
                      </div>
                      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto_minmax(0,1fr)_auto] items-center gap-x-2">
                        <span><TeamAvatars reg={ra} size={30} flat /></span>
                        {side(ra, 'left', m.label_a, resA, sourceNos.get(`${m.id}:a`))}
                        <span className="text-xs font-semibold text-slate-400">vs</span>
                        {side(rb, 'right', m.label_b, resB, sourceNos.get(`${m.id}:b`))}
                        <span><TeamAvatars reg={rb} size={30} flat /></span>
                      </div>
                      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-xs">
                        <span className="flex items-center gap-1.5 justify-self-start min-w-0">
                          {m.court && m.status !== 'finished' && (
                            <span className="shrink-0 rounded-md bg-blue-50 text-blue-700 px-1.5 py-0.5 text-[11px] font-bold">สนาม {m.court}</span>
                          )}
                        </span>
                        <span className={`font-mono font-bold tabular-nums text-center ${m.status === 'live' ? 'text-red-600' : 'text-slate-500'}`}>
                          {m.status === 'finished' && m.sets.length > 0 ? (
                            <span className="inline-flex items-center gap-1.5">
                              {m.sets.map((st, i) => (
                                <span key={i} className="inline-flex items-center gap-0.5">
                                  <span className="text-slate-300">(</span>
                                  <span className={st[0] > st[1] ? 'text-blue-700' : 'text-slate-500'}>{st[0]}</span>
                                  <span className="text-slate-300">-</span>
                                  <span className={st[1] > st[0] ? 'text-blue-700' : 'text-slate-500'}>{st[1]}</span>
                                  <span className="text-slate-300">)</span>
                                </span>
                              ))}
                            </span>
                          ) : m.status === 'live' ? scoreText(m) || MATCH_TH[m.status] : ''}
                        </span>
                        <span className="justify-self-end">
                          {m.status === 'finished' ? (
                            <span className="inline-flex items-center rounded-md bg-emerald-100 text-emerald-800 px-1.5 py-0.5 text-[11px] font-bold">จบแล้ว</span>
                          ) : (
                            <span className={`text-[11px] font-bold ${m.status === 'live' ? 'text-red-600' : 'text-slate-500'}`}>{MATCH_TH[m.status]}</span>
                          )}
                        </span>
                      </div>
                    </button>
                    );
                  })}
                </div>
                )}
              </section>
            ));
          })()
        ) : (
          <div className="bg-white border border-slate-200/80 rounded-2xl p-10 text-center text-sm text-slate-500">ไม่พบแมตช์ในตารางการแข่งขัน</div>
        )}
      </div>

      {/* Auto-Schedule Sheet */}
      <ResponsiveSheet
        open={autoOpen}
        onClose={() => setAutoOpen(false)}
        title="จัดตารางแข่งขันอัตโนมัติ"
        subtitle="ระบบคำนวณสนามว่าง เวลาพักนักกีฬา และลำดับรอบให้โดยอัตโนมัติ"
      >
        <form onSubmit={handleRunAuto} className="space-y-4">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700">เวลาเริ่มแข่งรอบถัดไป</span>
            <input
              type="datetime-local"
              value={startDT}
              onChange={(e) => setStartDT(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700">แมตช์ละ (นาที)</span>
              <input type="number" min={5} max={180} value={matchMin} onChange={(e) => setMatchMin(Math.max(5, Math.min(180, +e.target.value || 0)))} className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm tabular-nums" />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700">พักระหว่างแมตช์ (นาที)</span>
              <input type="number" min={0} max={120} value={restMin} onChange={(e) => setRestMin(Math.max(0, Math.min(120, +e.target.value || 0)))} className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm tabular-nums" />
            </label>
          </div>

          {orderedCats.length > 0 && (
            <div className="space-y-2 rounded-xl border border-slate-200 p-3">
              <div className="text-xs font-semibold text-slate-700">เลือกรุ่น/รอบที่จะจัด (ติ๊กออกเพื่อข้าม) และลำดับก่อนหลัง (ลากหรือกดลูกศร) · ช่องเวลา = กำหนดเวลาเริ่มเอง เว้นว่างให้ระบบคำนวณตามลำดับ</div>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => setSkip({})} className="min-h-[36px] px-3 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold">เลือกทั้งหมด</button>
                <button type="button" onClick={() => setSkip(Object.fromEntries(orderedCats.map((u) => [u.id, true])))} className="min-h-[36px] px-3 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold">ล้างทั้งหมด</button>
                {new Set(orderedCats.map((u) => u.ph)).size > 1 && <button type="button" onClick={groupsFirst} className="min-h-[36px] px-3 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold">รอบกลุ่มทุกรุ่นก่อน</button>}
              </div>
              {orderedCats.map((c, i) => (
                <div
                  key={c.id}
                  draggable
                  onDragStart={() => setDragId(c.id)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => { if (dragId && dragId !== c.id) moveCat(dragId, i); setDragId(null); }}
                  onDragEnd={() => setDragId(null)}
                  className={`rounded-xl border p-2 space-y-1.5 bg-white ${dragId === c.id ? 'opacity-50 border-blue-400' : 'border-slate-200'} ${skip[c.id] ? 'opacity-50' : ''}`}
                >
                  <div className="flex items-start gap-2">
                    <input type="checkbox" checked={!skip[c.id]} onChange={(e) => setSkip({ ...skip, [c.id]: !e.target.checked })} aria-label={`จัด ${c.name}`} className="w-5 h-5 shrink-0 mt-0.5" />
                    <GripVertical className="w-4 h-4 text-slate-400 shrink-0 cursor-grab mt-1" />
                    <span className="w-5 text-sm font-bold text-blue-700 tabular-nums shrink-0">{skip[c.id] ? '–' : includeIds.indexOf(c.id) + 1}</span>
                    <span className="flex-1 min-w-0 text-sm font-semibold text-slate-800 leading-snug break-words">{c.name} <span className="text-[11px] font-normal text-slate-400">({c.n} แมตช์)</span></span>
                  </div>
                  <div className="flex items-center justify-between gap-2 pl-[3.25rem]">
                    <span className="text-xs text-slate-500 tabular-nums min-w-0">
                      {!skip[c.id] && preview[c.id] ? `เริ่ม ${fmtDate(preview[c.id])} ${fmtTime(preview[c.id])}` : skip[c.id] ? 'ข้าม ไม่จัดรอบนี้' : ''}
                    </span>
                    <span className="flex gap-1.5 shrink-0">
                      <button type="button" aria-label="เลื่อนขึ้น" disabled={i === 0} onClick={() => moveCat(c.id, i - 1)} className="w-9 h-9 grid place-items-center rounded-lg border border-slate-200 disabled:opacity-30"><ArrowUp className="w-4 h-4" /></button>
                      <button type="button" aria-label="เลื่อนลง" disabled={i === orderedCats.length - 1} onClick={() => moveCat(c.id, i + 1)} className="w-9 h-9 grid place-items-center rounded-lg border border-slate-200 disabled:opacity-30"><ArrowDown className="w-4 h-4" /></button>
                    </span>
                  </div>
                  <input
                    type="datetime-local"
                    value={catStart[c.id] || ''}
                    onChange={(e) => setCatStart({ ...catStart, [c.id]: e.target.value })}
                    aria-label={`เวลาเริ่มเอง ${c.name}`}
                    className="w-full min-h-[40px] px-2 rounded-lg border border-slate-200 text-xs"
                  />
                </div>
              ))}
            </div>
          )}

          <div className="flex items-center gap-4 p-3 bg-slate-100 rounded-xl text-sm font-semibold text-slate-700">
            <span className="text-xs text-slate-500">จัด:</span>
            <label className="inline-flex items-center gap-2 min-h-[36px] cursor-pointer">
              <input type="checkbox" checked={useCourt} onChange={(e) => setUseCourt(e.target.checked)} className="w-4 h-4" /> สนาม
            </label>
            <label className="inline-flex items-center gap-2 min-h-[36px] cursor-pointer">
              <input type="checkbox" checked={useTime} onChange={(e) => setUseTime(e.target.checked)} className="w-4 h-4" /> เวลา
            </label>
          </div>
          {timeOnly && (
            <p className="text-xs text-slate-500">
              กำหนดเฉพาะเวลาเริ่ม ไม่ผูกสนาม — เลือกจำนวนสนามด้านล่างเพื่อกำหนดว่าแข่งพร้อมกันได้กี่คู่ แล้วค่อยเรียกคู่ลงสนามที่ว่างตอนแข่งจริง
            </p>
          )}
          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-700">{timeOnly ? 'จำนวนสนามที่แข่งพร้อมกัน (เลือกกี่สนามก็ได้)' : 'เลือกสนามที่ใช้จัดตาราง'}</div>
            <div className="grid grid-cols-3 gap-2">
              {tCourts.map((c) => {
                const checked = selectedCourts.includes(c.no);
                return (
                  <label
                    key={c.id}
                    className={`flex items-center gap-2 p-3 min-h-[44px] rounded-xl border text-xs font-semibold cursor-pointer ${
                      checked
                        ? 'bg-blue-50 border-blue-400 text-blue-800'
                        : 'bg-white border-slate-200 text-slate-600'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setSelectedCourts((prev) =>
                          prev.includes(c.no) ? prev.filter((x) => x !== c.no) : [...prev, c.no],
                        )
                      }
                      className="accent-blue-600"
                    />
                    <span>{c.name}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            disabled={!includeIds.length}
            className="w-full min-h-[48px] rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold disabled:opacity-40"
          >
            {orderedCats.length > 0 && includeIds.length < orderedCats.length ? `เริ่มจัดตาราง ${includeIds.length} จาก ${orderedCats.length} รายการที่เลือก` : 'เริ่มจัดตารางแมตช์ที่ยังว่าง'}
          </button>
        </form>
      </ResponsiveSheet>

      <MatchScoreSheet match={editingMatch} onClose={() => setEditingMatch(null)} />
    </div>
  );
}
