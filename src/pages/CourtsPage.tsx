import React, { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Activity,
  Link2,
  List,
  Pencil,
  Megaphone,
  PauseCircle,
  Play,
  Plus,
  RotateCcw,
  MoreHorizontal,
  ArrowUp,
  ArrowDown,
  ChevronDown,
  X,
  Trash2,
} from 'lucide-react';
import { useMatchON } from '../context/MatchONContext';
import type { Match } from '../types/matchon';
import { matchQueue } from '../utils/matchQueue';
import { fmtTime, playersNick, teamName } from '../utils/bracket';
import { cleanLiveUrl } from '../lib/liveUrl';
import { MatchScoreSheet } from '../components/MatchScoreSheet';
import { CourtHero, CourtHeader } from '../components/CourtDesign';
import { MatchNo, ResponsiveSheet, TeamAvatars } from '../components/UiKit';

function CourtMenu({ name, maintenance, onReturn, onQueue, onEditLive, hasLiveUrl, canCancelCall, onCancelCall, onToggle, onDelete }: { name: string; maintenance: boolean; onReturn?: () => void; onQueue?: () => void; onEditLive?: () => void; hasLiveUrl: boolean; canCancelCall: boolean; onCancelCall: () => void; onToggle: () => void; onDelete: () => void }) {
  const [open, setOpen] = useState(false);
  const item = 'w-full flex items-center gap-2 min-h-[40px] px-3 text-left text-xs font-semibold hover:bg-slate-50';
  const run = (fn: () => void) => () => { setOpen(false); fn(); };
  return (
    <div className="relative shrink-0">
      <button type="button" aria-label={`เมนู ${name}`} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="inline-flex items-center justify-center min-h-10 min-w-10 rounded-xl hover:bg-slate-100 text-slate-900">
        <MoreHorizontal className="w-5 h-5" />
      </button>
      {open && (
        <>
          <button type="button" aria-label="ปิดเมนู" className="fixed inset-0 z-30 cursor-default" onClick={() => setOpen(false)} />
          <div role="menu" className="absolute right-0 top-full mt-1 z-40 min-w-[180px] rounded-xl border border-slate-200 bg-white shadow-lg py-1">
            {onReturn && <button type="button" role="menuitem" onClick={run(onReturn)} className={`${item} text-slate-700`}><RotateCcw className="w-3.5 h-3.5" /> ส่งกลับคิว</button>}
            {onQueue && <button type="button" role="menuitem" onClick={run(onQueue)} className={`${item} text-slate-700`}><List className="w-3.5 h-3.5" /> คิวแมตช์ถัดไป</button>}
            {onEditLive && <button type="button" role="menuitem" onClick={run(onEditLive)} className={`${item} text-slate-700`}><Link2 className="w-3.5 h-3.5" /> {hasLiveUrl ? 'แก้ลิงก์ไลฟ์' : 'เพิ่มลิงก์ไลฟ์'}</button>}
            {canCancelCall && <button type="button" role="menuitem" onClick={run(onCancelCall)} className={`${item} text-slate-700`}><RotateCcw className="w-3.5 h-3.5" /> ยกเลิกการเรียก</button>}
            <button type="button" role="menuitem" onClick={run(onToggle)} className={`${item} text-slate-700`}>{maintenance ? <Play className="w-3.5 h-3.5" /> : <PauseCircle className="w-3.5 h-3.5" />} {maintenance ? 'เปิดใช้สนาม' : 'งดใช้สนาม'}</button>
            <button type="button" role="menuitem" onClick={run(onDelete)} className={`${item} text-red-600`}><Trash2 className="w-3.5 h-3.5" /> ลบสนาม</button>
          </div>
        </>
      )}
    </div>
  );
}

export function CourtsPage() {
  const {
    state,
    activeTournament,
    tCourts,
    tMatches,
    tReferees,
    regMap,
    catMap,
    navigate,
    callMatchToCourt,
    returnMatchToQueue,
    toast,
    updateMatchMeta,
    toggleCourtMaintenance,
    deleteCourt,
    addCourt,
    setCourtQueue,
    cancelCourtCall,
    can,
    setCourtLive,
  } = useMatchON();

  const reduceMotion = useReducedMotion();
  const [liveEdit, setLiveEdit] = useState<{ id: string; name: string; url: string } | null>(null);

  const [callCourtNo, setCallCourtNo] = useState<number | null>(null);
  const [scoreMatch, setScoreMatch] = useState<Match | null>(null);
  const [openCourt, setOpenCourt] = useState<Record<string, boolean>>({});
  const [openQ, setOpenQ] = useState<Record<string, boolean>>({});
  const [addSel, setAddSel] = useState<Record<string, string>>({});

  if (!activeTournament) {
    return <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">ยังไม่มีรายการแข่งขัน</div>;
  }

  const isManager = (state.role === 'organizer' && can('court')) || state.role === 'referee';
  const { liveMatches, readyQueue, busyOf, nextMatch } = matchQueue(tMatches);
  const queuedIds = new Set(tCourts.flatMap((c) => c.queue || []));
  const addable = readyQueue.filter((m) => !queuedIds.has(m.id));
  const matchById = new Map(tMatches.map((m) => [m.id, m]));
  const freeCount = tCourts.filter(
    (c) => c.status === 'available' && !liveMatches.some((m) => m.court === c.no),
  ).length;

  const firstLiveCourt = tCourts.find((c) => c.status !== 'maintenance' && liveMatches.some((m) => m.court === c.no));

  return (
    <div className="space-y-3">
      <CourtHero title="จัดการสนามแข่งขัน" nextMatch={nextMatch} readyQueue={readyQueue} stats={[tCourts.length, liveMatches.length, freeCount, readyQueue.length]} />
      <div className="flex items-center justify-center gap-2">
        <button
          type="button"
          onClick={() => navigate('live')}
          className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[42px] px-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold whitespace-nowrap"
        >
          <Activity className="w-4 h-4" />
          Live Score
        </button>
        {state.role === 'organizer' && can('court') && (
          <button
            type="button"
            onClick={addCourt}
            className="w-[42%] max-w-36 inline-flex items-center justify-center gap-1.5 min-h-[42px] px-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 text-xs font-semibold whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            เพิ่มสนาม
          </button>
        )}
      </div>

      {/* Courts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 items-start">
        {tCourts.map((court) => {
          const liveM = liveMatches.find((m) => m.court === court.no);
          const waitM = !liveM
            ? tMatches
                .filter((m) => m.court === court.no && m.status === 'scheduled' && m.reg_a && m.reg_b)
                .sort((a, b) => (a.match_no || 0) - (b.match_no || 0))[0]
            : undefined;
          const m = liveM || waitM;
          const kind =
            court.status === 'maintenance'
              ? 'off'
              : liveM
                ? 'live'
                : waitM
                  ? 'wait'
                  : 'free';

          const statusMeta = { live: 'กำลังแข่ง', wait: 'รอเริ่มแข่ง', free: 'สนามว่าง', off: 'งดใช้งาน' }[kind];
          const expanded = kind !== 'live' || (openCourt[court.id] ?? court.id === firstLiveCourt?.id);

          const compact = kind === 'live' && expanded && isManager;
          const q = (court.queue || []).filter((id) => matchById.get(id)?.status === 'scheduled');
          const open = !!openQ[court.id];
          const toggleQueue = () => setOpenQ((o) => ({ ...o, [court.id]: !o[court.id] }));
          const courtRefs = tReferees
            .filter((r) => r.court_no === court.no)
            .map((r) => r.name)
            .join(', ');

          return (
            <div
              key={court.id}
              className={`min-w-0 rounded-2xl border border-slate-200 bg-white shadow-sm text-[#071f3e] ${compact ? 'px-3 py-2' : 'p-3 space-y-2'}`}
            >
              <CourtHeader no={court.no} name={court.name} live={kind === 'live'} status={statusMeta} url={kind === 'off' ? undefined : court.live_url}>
                {isManager && (
                  <CourtMenu
                    name={court.name}
                    maintenance={court.status === 'maintenance'}
                    onReturn={kind === 'live' && m ? () => {
                      const label = m.match_no ? `แมตช์ #${m.match_no}` : 'แมตช์นี้';
                      if (window.confirm(`ส่ง${label} จาก${court.name} กลับคิวหรือไม่?\nระบบจะล้างคะแนนของแมตช์นี้ และนำแมตช์นี้กับคู่ที่รอเริ่มออกจาก${court.name}`)) {
                        returnMatchToQueue(m.id);
                      }
                    } : undefined}
                    onQueue={kind === 'free' || kind === 'wait' ? () => {
                      setOpenCourt((o) => ({ ...o, [court.id]: true }));
                      setOpenQ((o) => ({ ...o, [court.id]: true }));
                    } : undefined}
                    hasLiveUrl={!!court.live_url}
                    onEditLive={kind !== 'off' && state.role === 'organizer' && can('court') ? () => setLiveEdit({ id: court.id, name: court.name, url: court.live_url || '' }) : undefined}
                    canCancelCall={kind === 'wait' && !!m}
                    onCancelCall={() => m && cancelCourtCall(m.id)}
                    onToggle={() => toggleCourtMaintenance(court.id)}
                    onDelete={() => { if (window.confirm(`ลบ ${court.name} ? แมตช์ที่ยังไม่แข่งในสนามนี้จะกลับเป็นไม่กำหนดสนาม`)) deleteCourt(court.id); }}
                  />
                )}
              </CourtHeader>

              {kind !== 'off' && m && (
                <button
                  type="button"
                  disabled={kind !== 'live'}
                  aria-expanded={kind === 'live' ? expanded : undefined}
                  onClick={() => setOpenCourt((o) => ({ ...o, [court.id]: !expanded }))}
                  className="w-full flex items-center gap-2 min-h-8 border-t border-slate-100 pt-1 text-left text-xs enabled:hover:text-blue-700"
                >
                  {!!m.match_no && <span className="shrink-0 font-bold">แมตช์ #{m.match_no}</span>}
                  <span className="flex-1 min-w-0 truncate">{[catMap[m.category_id]?.name, m.round_label].filter(Boolean).join(' • ')}</span>
                  {m.scheduled_at && <span className="tabular-nums">{fmtTime(m.scheduled_at)}</span>}
                  {kind === 'live' && <ChevronDown className={`w-4 h-4 shrink-0 transition-transform ${expanded ? 'rotate-180' : ''}`} />}
                </button>
              )}
              {expanded && kind !== 'off' && (
                <>
                  {m ? (
                    <div className="divide-y divide-slate-100">
                      {(['a', 'b'] as const).map((side) => {
                        const rid = side === 'a' ? m.reg_a : m.reg_b;
                        const r = rid ? regMap[rid] : null;
                        const k = side === 'a' ? 0 : 1;
                        return (
                          <div key={side} className={`flex items-center justify-between gap-2 ${compact ? 'min-h-10 py-1' : 'py-2'}`}>
                            <span className="flex items-center gap-2 min-w-0">
                              <TeamAvatars reg={r} size={compact ? 32 : 38} />
                              <span className="min-w-0 leading-tight">
                                <span className="block text-sm font-bold [overflow-wrap:anywhere]">{r ? playersNick(r) || teamName(r) : teamName(r)}</span>
                                {r?.club && <span className="block text-[11px] text-slate-500 truncate">{r.club}</span>}
                              </span>
                            </span>
                            <span className="flex items-center gap-1 shrink-0 tabular-nums">
                              {m.sets.map((st, i) => (
                                <span key={i} className={`w-5 text-center text-xs ${st[k] > st[1 - k] ? 'font-bold text-emerald-600' : 'font-medium text-slate-400'}`}>{st[k]}</span>
                              ))}
                              {kind === 'live' && <span className="min-w-8 text-center font-display text-2xl font-extrabold">{k === 0 ? m.cur_a : m.cur_b}</span>}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="py-2 text-center text-xs text-slate-500">พร้อมเรียกแมตช์ลงสนาม</div>
                  )}
                  {courtRefs && <div className="text-xs text-slate-500 pb-1">กรรมการประจำสนาม: {courtRefs}</div>}

                  {isManager && kind === 'live' && m && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setScoreMatch(m)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[42px] px-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        บันทึกคะแนน
                      </button>
                      <button
                        type="button"
                        aria-expanded={open}
                        onClick={toggleQueue}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[42px] px-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold"
                      >
                        <List className="w-3.5 h-3.5 shrink-0" />
                        คิวแมตช์ถัดไป
                        {q.length > 0 && <span className="text-blue-700">({q.length})</span>}
                      </button>
                    </div>
                  )}
                  {isManager && (() => {
                    const move = (i: number, d: number) => {
                      const a = [...q];
                      const j = i + d;
                      if (j < 0 || j >= a.length) return;
                      [a[i], a[j]] = [a[j], a[i]];
                      setCourtQueue(court.id, a);
                    };
                    const panel = (
                      <div className="rounded-xl border border-slate-200">
                        {kind !== 'live' && (
                          <button type="button" aria-expanded={open} onClick={toggleQueue} className="w-full flex items-center gap-2 min-h-[40px] px-3 text-xs font-bold text-slate-700">
                            คิวแมตช์ถัดไป
                            {q.length > 0 && <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-blue-600 text-white text-[11px] grid place-items-center tabular-nums">{q.length}</span>}
                            <ChevronDown className={`w-4 h-4 ml-auto text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
                          </button>
                        )}
                        {open && (
                          <div className={`px-3 pb-3 space-y-2 ${kind === 'live' ? 'pt-3' : ''}`}>
                            <p className="text-[11px] text-slate-400">แมตช์ในคิวจะถูกเรียกลงสนามนี้อัตโนมัติเมื่อสนามว่าง (ตามลำดับ)</p>
                            {q.map((id, i) => {
                              const qm = matchById.get(id)!;
                              const ra = qm.reg_a ? regMap[qm.reg_a] : null;
                              const rb = qm.reg_b ? regMap[qm.reg_b] : null;
                              return (
                                <div key={id} className="flex items-center gap-1.5 rounded-lg bg-slate-50 px-2 py-1.5">
                                  <span className="w-5 text-center text-xs font-bold text-slate-400 tabular-nums">{i + 1}</span>
                                  <div className="min-w-0 flex-1 leading-tight">
                                    <div className="text-xs font-semibold text-slate-800 truncate">{qm.match_no ? `แมตช์ #${qm.match_no} · ` : ''}{ra ? playersNick(ra) : '-'} vs {rb ? playersNick(rb) : '-'}</div>
                                    <div className="text-[11px] text-slate-500 truncate">{qm.round_label}</div>
                                  </div>
                                  <button type="button" aria-label="เลื่อนขึ้น" disabled={i === 0} onClick={() => move(i, -1)} className="w-8 h-8 grid place-items-center rounded-lg hover:bg-slate-200 disabled:opacity-30"><ArrowUp className="w-4 h-4" /></button>
                                  <button type="button" aria-label="เลื่อนลง" disabled={i === q.length - 1} onClick={() => move(i, 1)} className="w-8 h-8 grid place-items-center rounded-lg hover:bg-slate-200 disabled:opacity-30"><ArrowDown className="w-4 h-4" /></button>
                                  <button type="button" aria-label="เอาออกจากคิว" onClick={() => setCourtQueue(court.id, q.filter((x) => x !== id))} className="w-8 h-8 grid place-items-center rounded-lg hover:bg-red-50 text-red-600"><X className="w-4 h-4" /></button>
                                </div>
                              );
                            })}
                            {!q.length && <div className="text-xs text-slate-400 text-center py-1">ยังไม่มีแมตช์ในคิว</div>}
                            <div className="flex gap-2">
                              <select value={addSel[court.id] || ''} onChange={(e) => setAddSel((o) => ({ ...o, [court.id]: e.target.value }))} className="flex-1 min-w-0 min-h-[38px] px-2 rounded-lg border border-slate-200 bg-white text-xs">
                                <option value="">เพิ่มแมตช์เข้าคิว…</option>
                                {addable.map((am) => (
                                  <option key={am.id} value={am.id}>{am.match_no ? `#${am.match_no} ` : ''}{am.reg_a && regMap[am.reg_a] ? playersNick(regMap[am.reg_a]) : '-'} vs {am.reg_b && regMap[am.reg_b] ? playersNick(regMap[am.reg_b]) : '-'}</option>
                                ))}
                              </select>
                              <button type="button" disabled={!addSel[court.id]} onClick={() => { setCourtQueue(court.id, [...q, addSel[court.id]]); setAddSel((o) => ({ ...o, [court.id]: '' })); }} className="min-h-[38px] px-3 rounded-lg bg-blue-600 disabled:bg-slate-300 text-white text-xs font-semibold">เพิ่ม</button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                    if (kind !== 'live') return panel;
                    return (
                      <AnimatePresence initial={false}>
                        {open && (
                          <motion.div
                            key="live-queue"
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: reduceMotion ? 0 : 0.22, ease: 'easeInOut' }}
                            className="overflow-hidden"
                          >
                            <div className="pt-2">{panel}</div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    );
                  })()}
                  {isManager && kind !== 'live' && (
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                      {kind === 'wait' && m && (
                        <button
                          type="button"
                          onClick={() => updateMatchMeta(m.id, { status: 'live' })}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[42px] px-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                        >
                          <Play className="w-3.5 h-3.5" />
                          เริ่มแข่ง
                        </button>
                      )}
                      {(kind === 'free' || kind === 'wait') && (
                        <button
                          type="button"
                          onClick={() => setCallCourtNo(court.no)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[42px] px-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold"
                        >
                          <Megaphone className="w-3.5 h-3.5 text-blue-600" />
                          เรียกแมตช์
                        </button>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          );
        })}
      </div>

      {/* Call Match to Court Sheet */}
      <ResponsiveSheet
        open={callCourtNo !== null}
        onClose={() => setCallCourtNo(null)}
        title={`เรียกคู่ลงสนาม ${callCourtNo ?? ''}`}
        subtitle="เรียงตามเวลา · คู่ที่ทีมกำลังแข่งอยู่จะเป็นสีเทาและเรียกไม่ได้"
      >
        {readyQueue.length ? (
          <div className="space-y-2">
            {readyQueue.map((m, idx) => {
              const busy = busyOf(m);
              const called = !busy && m.court ? m.court : null;
              return (
                <button
                  key={m.id}
                  type="button"
                  aria-disabled={busy != null}
                  onClick={() => {
                    if (busy != null) { toast(`ทีมในแมตช์นี้กำลังแข่งอยู่ที่สนาม ${busy || '-'} เรียกลงสนามไม่ได้`, 'err'); return; }
                    if (callCourtNo != null) callMatchToCourt(m.id, callCourtNo);
                    setCallCourtNo(null);
                  }}
                  className={`w-full p-3.5 min-h-[60px] rounded-xl border border-l-4 text-left flex items-center justify-between gap-3 transition-colors ${
                    busy != null
                      ? 'border-slate-200 border-l-slate-400 bg-slate-100 text-slate-400'
                      : called
                        ? 'border-amber-200 border-l-amber-500 bg-amber-50 hover:bg-amber-100/70'
                        : 'border-slate-200 border-l-blue-500 hover:border-blue-400 hover:bg-blue-50/40'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs text-slate-500">
                      <MatchNo n={m.match_no} />
                      <span className="truncate">{catMap[m.category_id]?.name || ''} · {m.round_label}</span>
                    </div>
                    <div className={`text-sm font-bold truncate mt-0.5 ${busy != null ? 'text-slate-500' : 'text-slate-900'}`}>
                      {teamName(m.reg_a ? regMap[m.reg_a] : null)} vs {teamName(m.reg_b ? regMap[m.reg_b] : null)}
                    </div>
                    {busy != null && <div className="text-xs font-semibold text-slate-500 mt-0.5">กำลังแข่งอยู่ สนาม {busy || '-'}</div>}
                    {called && <div className="text-xs font-bold text-amber-700 mt-0.5">ลงอยู่ สนาม {called} • รอแข่ง</div>}
                  </div>
                  <span className="shrink-0 text-right leading-tight">
                    <span className="block text-sm font-bold tabular-nums">{m.scheduled_at ? fmtTime(m.scheduled_at) : '--:--'}</span>
                    {busy == null && <span className="block text-xs font-semibold text-blue-600">{idx === 0 ? 'คิวถัดไป' : called ? 'ย้ายสนาม' : 'เลือก'}</span>}
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="py-8 text-center text-sm text-slate-500">
            ไม่มีแมตช์ที่พร้อมเรียกในขณะนี้
          </div>
        )}
      </ResponsiveSheet>

      <MatchScoreSheet match={scoreMatch} onClose={() => setScoreMatch(null)} />

      <ResponsiveSheet open={!!liveEdit} onClose={() => setLiveEdit(null)} title={`ลิงก์ไลฟ์ ${liveEdit?.name || ''}`}>
        {liveEdit && (
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (liveEdit.url.trim() && !cleanLiveUrl(liveEdit.url)) return toast('ลิงก์ไลฟ์ต้องขึ้นต้นด้วย https://', 'err');
              setCourtLive(liveEdit.id, cleanLiveUrl(liveEdit.url));
              setLiveEdit(null);
            }}
          >
            <input
              value={liveEdit.url}
              onChange={(e) => setLiveEdit({ ...liveEdit, url: e.target.value })}
              placeholder="https://www.facebook.com/…/videos/…"
              inputMode="url"
              autoCapitalize="none"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm focus:border-blue-500 focus:outline-none"
            />
            <p className="text-[11px] text-slate-500">เว้นว่างแล้วบันทึก = ลบลิงก์ · ไลฟ์ต้องตั้งเป็นสาธารณะ</p>
            <button type="submit" className="w-full min-h-[46px] rounded-xl bg-blue-600 text-white text-sm font-bold">บันทึก</button>
          </form>
        )}
      </ResponsiveSheet>
    </div>
  );
}
