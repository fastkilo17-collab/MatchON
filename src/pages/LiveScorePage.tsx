import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronRight, Link2, List, Maximize, Minus, PanelsTopLeft, Pencil, Plus, QrCode, Users } from 'lucide-react';
import { useMatchON } from '../context/MatchONContext';
import type { Match } from '../types/matchon';
import { CourtHero, CourtHeader } from '../components/CourtDesign';
import { matchQueue } from '../utils/matchQueue';
import { fmtTime, ruleForMatch, playersNick, ruleShort, teamName } from '../utils/bracket';
import { MatchScoreSheet } from '../components/MatchScoreSheet';
import { LiveButton, QrCodeSvg, ResponsiveSheet, TeamAvatars } from '../components/UiKit';
import { useLiveBridge } from '../lib/liveBridge';

function Whistle() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M7 10 21 7v4l-8 3a5.5 5.5 0 1 1-6-4Z M10 6 8 4m6 1V2m4 3 2-2" />
      <circle cx="7.5" cy="15.5" r="1" />
    </svg>
  );
}

type QrAction = 'show' | 'change' | 'copy';

export function LiveScorePage() {
  const {
    state,
    activeTournament,
    tCourts,
    tMatches,
    tCategories,
    tRules,
    regMap,
    catMap,
    adjustLivePoint,
    recordMatchSets,
    isManagerOf,
    can,
    toast,
    tReferees,
    assignReferee,
  } = useMatchON();

  const [qrCourtNo, setQrCourtNo] = useState<number | null>(null);
  const [editMatch, setEditMatch] = useState<Match | null>(null);
  const [refUrl, setRefUrl] = useState('');
  const [compact, setCompact] = useState<boolean>(() => {
    try { return localStorage.getItem('matchon.liveCompact') === '1'; } catch { return false; }
  });
  const setSize = (v: boolean) => {
    setCompact(v);
    try { localStorage.setItem('matchon.liveCompact', v ? '1' : '0'); } catch { /* ignore */ }
  };
  const [details, setDetails] = useState<Record<string, boolean>>({});
  const [refMode, setRefMode] = useState<string | null>(null);
  const [menuKey, setMenuKey] = useState<string | null>(null);

  const canOperate = !!activeTournament && isManagerOf(activeTournament.id) && can('score');
  const { fb, bridgeOn, error: bridgeError, refereeUrl, liveId } = useLiveBridge({
    tournament: activeTournament,
    courts: tCourts,
    matches: tMatches,
    regMap,
    catMap,
    canWrite: canOperate,
    recordSets: recordMatchSets,
    rules: tRules,
    categories: tCategories,
  });
  const [picking, setPicking] = useState(false);
  const [pickId, setPickId] = useState('');
  const [refLabel, setRefLabel] = useState('');
  const qrRequest = useRef(0);
  const [qrAction, setQrAction] = useState<QrAction>('show');
  const closeQr = () => {
    qrRequest.current++;
    setQrCourtNo(null);
    setPicking(false);
    setRefUrl('');
  };
  useEffect(() => {
    closeQr();
    setMenuKey(null);
    setRefMode(null);
    setEditMatch(null);
    return () => { qrRequest.current++; };
  }, [activeTournament?.id, canOperate]);

  const copyUrl = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      toast('คัดลอกลิงก์กรรมการแล้ว');
      return true;
    } catch {
      window.prompt('คัดลอกลิงก์กรรมการสำหรับสนามนี้', url);
      return false;
    }
  };
  const loadQr = async (no: number, label: string, action: QrAction, rotate = false) => {
    const request = ++qrRequest.current;
    setPicking(false);
    setRefLabel(label);
    setRefUrl('');
    try {
      const url = await refereeUrl(no, label, rotate);
      if (request !== qrRequest.current) return;
      if (action === 'copy' && await copyUrl(url)) {
        if (request === qrRequest.current) closeQr();
        return;
      }
      if (request !== qrRequest.current) return;
      setRefUrl(url);
      if (rotate) toast('เปลี่ยน QR code แล้ว ลิงก์เดิมใช้ไม่ได้');
    } catch (e: any) {
      if (request !== qrRequest.current) return;
      toast(e?.message || 'สร้างลิงก์กรรมการไม่สำเร็จ', 'err');
      setPicking(true);
    }
  };
  const openQr = (no: number, action: QrAction) => {
    if (!canOperate) return;
    qrRequest.current++;
    const cur = tReferees.find((r) => r.court_no === no);
    setPickId(cur?.id || '');
    setQrAction(action);
    setQrCourtNo(no);
    setRefUrl('');
    setRefLabel('');
    if (cur && action !== 'change') void loadQr(no, cur.name, action);
    else setPicking(true);
  };
  const [rotating, setRotating] = useState(false);
  const rotateQr = async () => {
    if (qrCourtNo === null || rotating) return;
    if (!window.confirm('เปลี่ยน QR code ใหม่? ลิงก์/QR เดิมจะใช้ไม่ได้ทันที (กรรมการต้องสแกนใหม่)')) return;
    setRotating(true);
    await loadQr(qrCourtNo, refLabel, 'show', true);
    setRotating(false);
  };
  // ยกเลิก QR กรรมการ: เปลี่ยนคีย์ให้ลิงก์เดิมใช้ไม่ได้ + เอากรรมการออกจากสนาม
  const revokeQr = async (no: number) => {
    if (!window.confirm(`ยกเลิก QR กรรมการสนาม ${no}? ลิงก์/QR เดิมจะใช้ไม่ได้ทันที และเอากรรมการออกจากสนามนี้`)) return;
    try {
      const request = ++qrRequest.current;
      await refereeUrl(no, undefined, true);
      assignReferee(null, no);
      if (request === qrRequest.current) closeQr();
      toast(`ยกเลิก QR กรรมการสนาม ${no} แล้ว`);
    } catch (e: any) {
      toast(e?.message || 'ยกเลิก QR ไม่สำเร็จ', 'err');
    }
  };
  // ยกเลิก QR กรรมการอัตโนมัติเมื่อแมตช์จบ (เฉพาะแมตช์ที่เห็นว่าเปลี่ยนเป็นจบระหว่างเปิดหน้านี้)
  const prevSt = useRef<Record<string, { st: string; court: number | null }> | null>(null);
  const autoRev = useRef({ refereeUrl, assignReferee, tReferees });
  autoRev.current = { refereeUrl, assignReferee, tReferees };
  useEffect(() => {
    const prev = prevSt.current;
    const next: Record<string, { st: string; court: number | null }> = {};
    for (const m of tMatches) next[m.id] = { st: m.status, court: m.court ?? (prev?.[m.id]?.court ?? null) };
    prevSt.current = next;
    if (!prev || !canOperate) return;
    for (const m of tMatches) {
      const p0 = prev[m.id];
      if (!p0 || p0.st === 'finished' || m.status !== 'finished') continue;
      const no = p0.court;
      if (!no || !autoRev.current.tReferees.some((r) => r.court_no === no)) continue;
      void (async () => {
        try {
          await autoRev.current.refereeUrl(no, undefined, true);
          autoRev.current.assignReferee(null, no);
          toast(`จบแมตช์ — ยกเลิก QR กรรมการสนาม ${no} อัตโนมัติ`);
        } catch {
          /* ไม่กระทบการแข่ง */
        }
      })();
    }
  }, [tMatches, canOperate]);
  const chooseReferee = async (refId: string | null, label: string) => {
    if (qrCourtNo === null) return;
    assignReferee(refId, qrCourtNo);
    await loadQr(qrCourtNo, label, qrAction);
  };

  const courts = tCourts.filter((c) => c.status !== 'maintenance').map((court) => {
    // Hide stale scores when the referee finishes before the local match updates.
    const ready = !canOperate && fb[court.no]?.status === 'READY';
    const liveM = !ready && tMatches.find((m) => m.court === court.no && m.status === 'live');
    const nextM = !ready && !liveM && tMatches.find((m) => m.court === court.no && m.status === 'scheduled' && m.reg_a && m.reg_b);
    const m = liveM || nextM || undefined;
    return { court, liveM, nextM, m, key: `${court.id}:${m?.id ?? ''}` };
  });
  const selected = canOperate ? courts.find((c) => c.key === menuKey) : undefined;
  const editCurrent = canOperate && editMatch && courts.some(({ m }) => m?.id === editMatch.id && m.court === editMatch.court);
  const manualKey = canOperate ? courts.find((c) => c.key === refMode)?.key : undefined;
  useEffect(() => {
    if (!editCurrent) setEditMatch(null);
    if (!manualKey) setRefMode(null);
    if (!selected) setMenuKey(null);
  }, [manualKey, selected?.key, editCurrent]);

  if (!activeTournament) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">
        ยังไม่มีรายการแข่งขัน
      </div>
    );
  }

  const { nextMatch, readyQueue } = matchQueue(tMatches);

  return (
    <div className="space-y-3">
      <CourtHero title="Live Score" nextMatch={nextMatch} readyQueue={readyQueue} action={
        <button type="button" onClick={() => setSize(!compact)} aria-label="การ์ดแบบย่อ" aria-pressed={compact}
          title={compact ? 'ขยายการ์ด' : 'ย่อการ์ด'}
          className="grid w-[30px] shrink-0 place-items-center rounded-lg border border-white/25 bg-white/15 hover:bg-white/25">
          {compact ? <PanelsTopLeft size={16} /> : <List size={16} />}
        </button>
      } subtitle={canOperate ? (
        <p role="status" className="flex items-center gap-1.5 text-[11px] font-medium text-white [overflow-wrap:anywhere]">
          <span className={`h-2 w-2 shrink-0 rounded-full ${bridgeOn ? 'bg-green-500' : bridgeError ? 'bg-red-500' : 'bg-amber-500'}`} />
          {bridgeOn ? 'เชื่อมต่อกรรมการแล้ว' : bridgeError ? `เชื่อม Firebase ไม่สำเร็จ: ${bridgeError}` : 'กำลังเชื่อมหน้ากรรมการ…'}
        </p>
      ) : undefined} />
      <div className="flex gap-2 text-xs font-semibold text-[#071f3e] empty:hidden">
        {(liveId || activeTournament.live_id) && (
          <a href={`${import.meta.env.BASE_URL}board.html?live=${liveId || activeTournament.live_id}`} target="_blank" rel="noreferrer"
            className="flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-white shadow-sm">
            <Maximize className="h-4 w-4" /> จอใหญ่
          </a>
        )}
        <LiveButton url={activeTournament.live_url} title={activeTournament.name} label="ดูไลฟ์รายการ" className="flex-1 min-h-[42px]! bg-blue-700! px-1! shadow-sm" />
      </div>

      {/* Live Courts Grid */}
      <div className={`grid grid-cols-1 items-start gap-3 lg:grid-cols-2 ${compact ? "xl:grid-cols-3" : ""}`}>
        {courts.map(({ court, liveM, nextM, m, key }) => {
          const f = fb[court.no];
          const manual = manualKey === key;
          const rule = m ? ruleForMatch(m, tCategories, tRules) : null;
          const fromRef = !!(m && f && f.status === 'LIVE' && f.matchCode === m.id.slice(0, 8) && (f.startedAt || f.scores.some((x) => x[0] || x[1])));
          const act = fromRef && f.activeSet >= 0 ? f.activeSet : 0;
          const shownSets: [number, number][] = fromRef
            ? (f.scores.slice(0, act).filter((x) => x[0] || x[1]) as [number, number][])
            : m?.sets || [];
          const shownCur: [number, number] = fromRef ? ((f.scores[act] || [0, 0]) as [number, number]) : [m?.cur_a || 0, m?.cur_b || 0];

          return (
            <div key={court.id} className="min-w-0 rounded-2xl border border-slate-200 bg-white p-3 text-[#071f3e] shadow-sm">
              <CourtHeader no={court.no} name={court.name} live={!!liveM} status={nextM ? 'รอเริ่มแข่ง' : 'ว่าง'} url={court.live_url}>
                {canOperate && (
                  <button type="button" onClick={() => setMenuKey(key)} aria-label={`จัดการกรรมการ ${court.name}`} aria-haspopup="dialog"
                    className="relative grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blue-100 text-blue-700 hover:bg-blue-200">
                    <Whistle />
                    {tReferees.some((r) => r.court_no === court.no) && <span className="absolute right-0 top-0 h-2.5 w-2.5 rounded-full border border-white bg-emerald-500" />}
                  </button>
                )}
              </CourtHeader>
              {m ? (
                <>
                  <button type="button" aria-expanded={!!details[m.id]} onClick={() => setDetails((d) => ({ ...d, [m.id]: !d[m.id] }))}
                    className="mt-1.5 flex min-h-8 w-full items-center gap-2 border-t border-slate-100 pt-1 text-left text-xs hover:text-blue-700">
                    {!!m.match_no && <span className="shrink-0 font-bold">แมตช์ #{m.match_no}</span>}
                    <span className="min-w-0 flex-1 truncate">{[catMap[m.category_id]?.name, m.round_label].filter(Boolean).join(' • ')}</span>
                    {m.scheduled_at && <span className="tabular-nums">{fmtTime(m.scheduled_at)}</span>}
                    <ChevronDown className={`h-3.5 w-3.5 shrink-0 ${details[m.id] ? 'rotate-180' : ''}`} />
                  </button>
                  {(() => {
                    const ra = m.reg_a ? regMap[m.reg_a] : null;
                    const rb = m.reg_b ? regMap[m.reg_b] : null;
                    const maxSets = rule?.play_two ? 2 : rule?.best_of || 3;
                    const setNo = Math.min(maxSets, (fromRef && f.activeSet >= 0 ? f.activeSet : shownSets.length) + 1);
                    const started = !!(liveM || shownCur[0] || shownCur[1] || shownSets.length);
                    const av = compact ? 28 : 38;
                    return (
                      <div>
                        <div className="divide-y divide-slate-100">
                          {([['a', ra, shownCur[0], 0], ['b', rb, shownCur[1], 1]] as const).map(([side, r, cur, k]) => (
                            <div key={side} className={`flex items-center gap-2 ${compact ? 'py-1' : 'py-2'}`}>
                              <TeamAvatars reg={r} size={av} />
                              <div className="min-w-0 flex-1">
                                <div className={`font-bold leading-snug [overflow-wrap:anywhere] ${compact ? 'truncate text-xs' : 'text-sm'}`}>{r ? playersNick(r) || teamName(r) : 'รอผลการแข่ง'}</div>
                                {!compact && r?.club && <div className="truncate text-[11px] text-slate-500">{r.club}</div>}
                              </div>
                              <div className="flex shrink-0 items-center gap-1.5 tabular-nums">
                                {shownSets.map((x, i) => (
                                  <span key={i} className={`text-xs ${x[k] > x[1 - k] ? 'font-bold text-slate-600' : 'text-slate-400'}`}>{x[k]}</span>
                                ))}
                                {started && <span className={`min-w-8 text-center font-display font-extrabold ${compact ? 'text-xl' : 'text-2xl'} ${shownCur[0] || shownCur[1] ? 'text-blue-700' : ''}`}>{cur}</span>}
                              </div>
                            </div>
                          ))}
                        </div>
                        {(details[m.id] || manual) && rule && <div className="mb-1 text-[11px] text-slate-500">เซต {setNo} · {ruleShort(rule)}</div>}
                      </div>
                    );
                  })()}

                  {/* Tactile Referee Controls (+1 / -1) */}
                  {manual && (
                    <div className="space-y-2 border-t border-slate-100 pt-2">
                      {(['a', 'b'] as const).map((side) => {
                        const id = side === 'a' ? m.reg_a : m.reg_b;
                        const team = id && regMap[id];
                        const name = team && (playersNick(team) || teamName(team));
                        return (
                          <div key={side} className="flex items-center gap-2 text-xs font-bold">
                            <span className="min-w-0 flex-1 truncate">{side.toUpperCase()} · {name || 'รอผลการแข่ง'}</span>
                            <button type="button" aria-label={`ลดแต้มทีม ${side.toUpperCase()}`} disabled={!(side === 'a' ? m.cur_a : m.cur_b)}
                              onClick={() => adjustLivePoint(m.id, side, -1)}
                              className="grid h-12 w-12 place-items-center rounded-xl bg-slate-100 disabled:opacity-40"><Minus size={18} /></button>
                            <button type="button" aria-label={`เพิ่มแต้มทีม ${side.toUpperCase()}`} onClick={() => adjustLivePoint(m.id, side, 1)}
                              className="flex h-12 w-20 items-center justify-center rounded-xl bg-blue-700 text-base text-white"><Plus size={18} />1</button>
                          </div>
                        );
                      })}
                      <button type="button" onClick={() => setRefMode(null)} className="min-h-10 w-full rounded-xl bg-slate-100 text-xs font-semibold">หยุดนับคะแนนเอง</button>
                    </div>
                  )}
                </>
              ) : (
                <div className="py-2 text-center text-xs text-slate-500">
                  ยังไม่มีแมตช์ลงสนาม {court.no} ในขณะนี้
                </div>
              )}
            </div>
          );
        })}
      </div>

      <ResponsiveSheet open={!!selected} onClose={() => setMenuKey(null)}
        title={`จัดการกรรมการ · ${selected?.court.name ?? ''}`}
        subtitle={selected?.m ? `แมตช์ #${selected.m.match_no}` : 'ยังไม่มีแมตช์ลงสนาม'}>
        {selected && (
          <div className="court-view">
            <button type="button" disabled={!selected.m} onClick={() => {
              setRefMode(refMode === selected.key ? null : selected.key);
              setMenuKey(null);
            }} className="mb-2 flex min-h-12 w-full items-center justify-center gap-3 rounded-xl bg-blue-700 text-sm font-bold text-white disabled:bg-slate-300">
              <Whistle />{refMode === selected.key ? 'หยุดนับคะแนนเอง' : 'นับคะแนนเอง (+1/-1)'}
            </button>
            <div className="divide-y divide-slate-200">
              {([
                ['show', QrCode, 'QR สำหรับกรรมการ'],
                ['change', Users, 'เปลี่ยนกรรมการ'],
                ['edit', Pencil, 'แก้ไขคะแนนรายเซต'],
                ['copy', Link2, 'คัดลอกลิงก์กรรมการ'],
              ] as const).map(([action, Icon, label]) => (
                <button key={action} type="button" disabled={action === 'edit' && !selected.m} onClick={() => {
                  setMenuKey(null);
                  if (action === 'edit') setEditMatch(selected.m ?? null);
                  else openQr(selected.court.no, action);
                }} className="flex min-h-14 w-full items-center gap-3 py-2 text-left text-sm font-semibold text-[#071f3e] disabled:opacity-40">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-100"><Icon size={20} /></span>
                  {label}<ChevronRight className="ml-auto" size={17} />
                </button>
              ))}
            </div>
          </div>
        )}
      </ResponsiveSheet>

      {/* Court Referee QR Sheet */}
      <ResponsiveSheet
        open={canOperate && qrCourtNo !== null}
        onClose={closeQr}
        title={`${picking && qrAction === 'change' ? 'เปลี่ยนกรรมการ' : 'QR กรรมการ'} · ${tCourts.find((c) => c.no === qrCourtNo)?.name ?? ''}`}
        subtitle={qrAction === 'copy' ? 'เลือกกรรมการเพื่อคัดลอกลิงก์ส่วนตัวของสนามนี้' : 'ให้กรรมการประจำสนามสแกนเพื่อเปิดหน้าให้คะแนนสนามนี้โดยตรง'}
      >
        <div className="flex flex-col items-center text-center space-y-4 py-2">
          {picking ? (
            <div className="w-full space-y-3 text-left">
              <div className="text-xs font-semibold text-slate-500">เลือกกรรมการประจำสนามนี้ (แสดงเฉพาะกรรมการที่ว่าง + ที่ประจำสนามนี้)</div>
              {(() => {
                const cur = tReferees.find((r) => r.court_no === qrCourtNo);
                return cur ? (
                  <div className="rounded-xl border-2 border-blue-500 bg-blue-50 px-4 py-2.5">
                    <div className="text-[11px] font-semibold text-blue-700">กรรมการที่เลือกอยู่</div>
                    <div className="text-sm font-bold text-slate-900">{cur.name} <span className="text-xs font-normal text-slate-500 tabular-nums">{cur.phone || ''}</span></div>
                  </div>
                ) : null;
              })()}
              <select
                value={pickId}
                onChange={(e) => setPickId(e.target.value)}
                className="w-full min-h-[48px] px-3 rounded-xl border border-slate-300 bg-white text-sm font-semibold"
              >
                <option value="">— เลือกกรรมการ —</option>
                {tReferees
                  .map((r, i) => ({ r, i }))
                  .filter(({ r }) => !r.court_no || r.court_no === qrCourtNo)
                  .map(({ r, i }) => (
                    <option key={r.id} value={r.id}>
                      {r.court_no === qrCourtNo ? '✓ ' : ''}กรรมการที่ {i + 1} · {r.name}{r.phone ? ` · ${r.phone}` : ''}
                    </option>
                  ))}
                <option value="special">กรรมการพิเศษ</option>
              </select>
              <button
                type="button"
                disabled={!pickId}
                onClick={() => {
                  if (pickId === 'special') void chooseReferee(null, 'กรรมการพิเศษ');
                  else {
                    const r = tReferees.find((x) => x.id === pickId);
                    if (r) void chooseReferee(r.id, r.name);
                  }
                }}
                className="w-full min-h-[48px] rounded-xl bg-blue-600 disabled:bg-slate-300 text-white text-sm font-semibold"
              >
                {qrAction === 'copy' ? 'คัดลอกลิงก์กรรมการ' : 'สร้าง QR code'}
              </button>
            </div>
          ) : refUrl ? (
            <>
              <div className="text-sm font-bold text-slate-900">กรรมการ: {refLabel || 'กรรมการพิเศษ'}</div>
              <QrCodeSvg value={refUrl} size={220} />
              <div className="text-xs text-slate-500 max-w-xs">
                สแกนเพื่อเปิดหน้ากรรมการ (referee.html) ของสนาม {qrCourtNo} · อย่าแชร์ให้ผู้ชม
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() => void copyUrl(refUrl)}
                  className="min-h-[40px] px-4 rounded-xl bg-slate-100 text-xs font-semibold"
                >
                  คัดลอกลิงก์
                </button>
                <a href={refUrl} target="_blank" rel="noreferrer" className="min-h-[40px] px-4 rounded-xl bg-blue-600 text-white text-xs font-semibold inline-flex items-center">
                  เปิดหน้ากรรมการ
                </a>
                <button type="button" onClick={() => qrCourtNo !== null && openQr(qrCourtNo, 'change')} className="min-h-[40px] px-4 rounded-xl bg-amber-100 text-amber-800 text-xs font-semibold">
                  เปลี่ยนกรรมการ
                </button>
                <button type="button" disabled={rotating} onClick={() => void rotateQr()} className="min-h-[40px] px-4 rounded-xl bg-red-100 text-red-700 text-xs font-semibold">
                  เปลี่ยน QR code
                </button>
                <button type="button" onClick={() => qrCourtNo !== null && void revokeQr(qrCourtNo)} className="min-h-[40px] px-4 rounded-xl bg-red-600 text-white text-xs font-semibold">
                  ยกเลิก QR กรรมการ
                </button>
              </div>
            </>
          ) : (
            <div className="text-sm text-slate-500 py-8">
              {bridgeError ? `เชื่อม Firebase ไม่สำเร็จ: ${bridgeError}` : 'กำลังเชื่อม Firebase…'}
            </div>
          )}
        </div>
      </ResponsiveSheet>

      <MatchScoreSheet match={editCurrent ? editMatch : null} onClose={() => setEditMatch(null)} />
    </div>
  );
}
