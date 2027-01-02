import { mergeLegacy, type BackupItem } from '../utils/backup';
import { featureDefault, type PermRole } from '../lib/perms';
import { finishLineLogin } from '../lib/line';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type {
  BracketFormat,
  BracketMeta,
  Category,
  Court,
  KoPlan,
  Match,
  MatchONState,
  NavRoute,
  PayStatus,
  Referee,
  Registration,
  RulePreset,
  Tournament,
} from '../types/matchon';
import {
  buildKnockout,
  buildRoundRobin,
  clubGroups,
  computeStandings,
  standingPtsFor,
  eligibleForBracket,
  bracketSize,
  avoidSameGroupFirstRound,
  koDefaultTokens,
  koPlanned,
  groupSizesOf,
  koPlaceholderRows,
  mergePlaceholders,
  fillPlaceholders,
  type StandingRow,
  matchResult,
  matchWinner,
  planAutoSchedule,
  ruleForMatch,
  tourStage,
  setWinner,
  shuffle,
  uuid, catTotal } from '../utils/bracket';
import { avatarDataUri, sb } from '../lib/supabase';
import { migrateTournamentPosters } from '../lib/tposters';
import { shortFromPath } from '../lib/shortLink';
import {
  EMPTY_DATA,
  loadAll,
  loadPosters,
  loadLive,
  liveTournamentIds,
  cachePosters,
  posterCache,
  loadProfile,
  deleteRegistrationDb,
  pushDiff,
  rpcAdminAdd,
  rpcRegister,
  type Data,
  type Profile,
  setTournamentFeatured,
} from '../lib/db';

interface ToastMessage {
  id: string;
  text: string;
  tone: 'ok' | 'err' | 'info';
}

interface MatchONContextValue {
  state: MatchONState;
  loading: boolean;
  loadFailed: boolean;
  /** โหลดสิทธิ์/ทีมงานเสร็จแล้ว (ใช้กันการเด้งออกจากหน้าตอนรีเฟรชก่อนรู้สิทธิ์) */
  permsReady: boolean;
  profile: Profile | null;
  canCreate: boolean;
  createTournament: (data: { name: string; venue: string; start_date: string; courts: number; mode: string; at?: string; organizer_id?: string }) => Promise<string | null>;
  isAdmin: boolean;
  isManagerOf: (tid: string) => boolean;
  /** บทบาทของฉันในรายการ (ไม่ระบุ = รายการที่เปิดอยู่) */
  permRole: PermRole | 'admin';
  can: (feature: string, tid?: string) => boolean;
  menuAllowed: (menuId: string, defaultForOrg: boolean, defaultForPlayer: boolean) => boolean;
  perms: Record<string, boolean>;
  reloadPerms: () => Promise<void>;
  reload: () => Promise<void>;
  signOut: () => Promise<void>;
  route: NavRoute;
  navigate: (next: NavRoute, opts?: { regTid?: string; filter?: string; replace?: boolean }) => void;
  routeParam: string | null;
  activeTournament: Tournament | null;
  setActiveTid: (id: string) => void;
  clearActiveTid: () => void;
  toast: (text: string, tone?: 'ok' | 'err' | 'info') => void;
  toasts: ToastMessage[];

  // Derived collections for active tournament
  tCategories: Category[];
  tRegistrations: Registration[];
  tMatches: Match[];
  tCourts: Court[];
  tBrackets: BracketMeta[];
  tRules: RulePreset[];
  tReferees: Referee[];
  regMap: Record<string, Registration>;
  catMap: Record<string, Category>;

  // Actions
  saveTournament: (data: Omit<Tournament, 'id' | 'slug'> & { id?: string }) => string;
  toggleFeatured: (id: string) => void;
  toggleTournamentStatus: (id: string) => void;
  deleteTournament: (id: string) => void;
  saveCategory: (data: Omit<Category, 'id'> & { id?: string }) => void;
  deleteCategory: (id: string) => void;
  addRegistration: (
    data: Omit<Registration, 'id' | 'created_at' | 'status' | 'pay_status' | 'seed'>,
    opts?: { autoConfirm?: boolean; payStatus?: PayStatus },
  ) => Promise<{ id: string; token?: string } | null>;
  simulateRegistrations: (categoryId: string, count?: number) => void;
  updateRegistration: (id: string, patch: Partial<Registration>) => void;
  deleteRegistration: (id: string) => Promise<boolean>;
  generateBracket: (
    categoryId: string,
    opts: { format: BracketFormat; groups: number; advance: number; seeded: boolean; hasLower?: boolean; manualGroups?: string[][] },
  ) => void;
  toggleBracketLock: (categoryId: string) => void;
  setKoPlan: (categoryId: string, patch: Partial<KoPlan> | null) => void;
  clearBracket: (categoryId: string) => void;
  clearKnockoutStage: (categoryId: string) => void;
  generateGroupKnockoutStage: (categoryId: string, opts?: { fill?: boolean }) => void;
  planKoMatches: (categoryId: string) => void;
  generateNextSwissRound: (categoryId: string) => void;
  setGroupTeams: (categoryId: string, groupNo: number, teamIds: string[]) => boolean;
  recordMatchSets: (matchId: string, sets: [number, number][], liveCur?: [number, number] | null, silent?: boolean, force?: boolean) => void;
  adjustLivePoint: (matchId: string, side: 'a' | 'b', delta: 1 | -1) => void;
  returnMatchToQueue: (matchId: string) => void;
  updateMatchMeta: (matchId: string, patch: Partial<Match>) => void;
  runAutoSchedule: (startIso: string, courtNos: number[], timeOnly?: boolean, setTime?: boolean, catStarts?: Record<string, string>, opts?: { order?: string[]; include?: string[] | null; matchMin?: number; restMin?: number }) => number;
  clearSchedule: () => number;
  callMatchToCourt: (matchId: string, courtNo: number) => void;
  cancelCourtCall: (matchId: string) => void;
  toggleCourtMaintenance: (courtId: string) => void;
  addCourt: () => void;
  deleteCourt: (courtId: string) => void;
  setCourtQueue: (courtId: string, ids: string[]) => void;
  setCourtLive: (courtId: string, url: string) => void;
  restoreBackup: (bk: BackupItem, expected: string | null) => Promise<{ ok: boolean; msg: string }>;
  addRulePreset: (rule: Omit<RulePreset, 'id'>) => void;
  deleteRulePreset: (id: string) => void;
  updateRulePreset: (id: string, patch: Partial<RulePreset>) => void;
  assignCategoryRule: (catId: string, kind: 'group' | 'ko', ruleId: string | null) => void;
  addReferee: (ref: Omit<Referee, 'id'>) => void;
  updateReferee: (id: string, patch: Partial<Referee>) => void;
  assignReferee: (refId: string | null, courtNo: number) => void;
  addStandardRules: () => void;
  deleteReferee: (id: string) => void;
}

const MatchONContext = createContext<MatchONContextValue | null>(null);

const dataOf = (s: MatchONState): Data => ({
  tournaments: s.tournaments,
  categories: s.categories,
  registrations: s.registrations,
  matches: s.matches,
  courts: s.courts,
  brackets: s.brackets,
  rules: s.rules,
  referees: s.referees,
  notifications: s.notifications,
});

const ACTIVE_KEY = 'matchon.activeTid';
const ROUTE_KEY = 'matchon.route';
// หน้าที่จำตอนรีเฟรชได้ (ไม่รวมหน้าที่ต้องมีข้อมูลประกอบ)
const ROUTES_OK: NavRoute[] = ['site', 'me', 'tournaments', 'home', 'my', 'athletes', 'roster', 'brackets', 'schedule', 'courts', 'live', 'rules', 'staff', 'results', 'reports', 'settings', 'mine', 'cats', 'info', 'dashboard', 'register', 'admin', 'perms', 'models', 'sponsors', 'posters', 'ranking', 'dbinfo'];
const DEFAULT_REF_PHONE = '0801234567';
// one referee per court, created automatically; the organizer edits names / phones later

function withAutoReferees(referees: Referee[], tid: string, courtCount: number): Referee[] {
  const have = referees.filter((r) => r.tournament_id === tid).length;
  if (have >= courtCount) return referees;
  const add: Referee[] = [];
  for (let k = have + 1; k <= courtCount; k++) {
    add.push({ id: uuid(), tournament_id: tid, name: `กรรมการ${k}`, phone: DEFAULT_REF_PHONE, court_no: null });
  }
  return [...referees, ...add];
}
/** รายการจากลิงก์แชร์ (?t=) จดไว้ครั้งเดียวตอนเปิดแอป ใช้เลือกรายการหลังโหลดข้อมูลเสร็จ */
let SHARED_TID = '';
let SHARED_SLUG = '';
const INITIAL_STATE: MatchONState = { role: 'player', activeTid: '', ...EMPTY_DATA };

export function MatchONProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<MatchONState>(INITIAL_STATE);
  const stateRef = useRef(state);
  stateRef.current = state;
  const [route, setRoute] = useState<NavRoute>(() => {
    try {
      // ลิงก์แชร์: ?t=<id รายการ>&p=<หน้า>
      const qs = new URLSearchParams(window.location.search);
      const sharedT = qs.get('t');
      const sharedP = qs.get('p') as NavRoute | null;
      const sharedS = !sharedT ? shortFromPath(window.location.pathname, import.meta.env.BASE_URL) : '';
      if (sharedS) {
        SHARED_SLUG = sharedS;
        return sharedP && ROUTES_OK.includes(sharedP) ? sharedP : 'home';
      }
      if (!sharedT && sharedP && ROUTES_OK.includes(sharedP)) return sharedP;
      if (sharedT) {
        SHARED_TID = sharedT;
        localStorage.setItem(ACTIVE_KEY, sharedT);
        const sp = qs.get('p') as NavRoute | null;
        return sp && ROUTES_OK.includes(sp) ? sp : 'home';
      }
      // ลิงก์เปล่า (ไม่มี ?t / ?p) = หน้าเว็บหลักเสมอ ไม่เด้งไปหน้าที่เคยเปิดค้างไว้
      return 'site';
    } catch {
      return 'site';
    }
  });
  const [routeParam, setRouteParam] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<Profile | null>(null);

  const manageable = useRef<Set<string>>(new Set());
  const [perms, setPerms] = useState<Record<string, boolean>>({});
  const [staffOf, setStaffOf] = useState<Set<string>>(new Set());
  const [permsReady, setPermsReady] = useState(false);
  const sessionVersion = useRef(0);
  const reloadPerms = useCallback(async () => {
    const session = sessionVersion.current;
    const [pr, sr] = await Promise.all([
      sb.from('role_permissions').select('perm,role,allowed'),
      profileRef.current ? sb.from('tournament_staff').select('tournament_id').eq('user_id', profileRef.current.id).eq('role', 'staff') : Promise.resolve({ data: [] as any[] }),
    ]);
    if (session !== sessionVersion.current) return;
    const m: Record<string, boolean> = {};
    (pr.data || []).forEach((x: any) => { m[`${x.perm}|${x.role}`] = !!x.allowed; });
    setPerms(m);
    setStaffOf(new Set((sr.data || []).map((x: any) => x.tournament_id)));
    setPermsReady(true);
  }, []);
  const synced = useRef<Data>(EMPTY_DATA);
  const latest = useRef<Data>(EMPTY_DATA);
  const profileRef = useRef<Profile | null>(null);
  const timer = useRef<number | null>(null);
  const busy = useRef(false);
  const again = useRef(false);
  const ready = useRef(false);

  const toast = useCallback((text: string, tone: 'ok' | 'err' | 'info' = 'ok') => {
    const id = uuid();
    setToasts((prev) => [...prev.slice(-3), { id, text, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  // role is derived from the signed in account, never chosen by hand
  const canCreate = profile?.role === 'super_admin' || /^line_u[0-9a-f]{32}@line[.]matchon[.]app$/.test(profile?.email || '');
  const isAdmin = profile?.role === 'super_admin';

  // ผู้ดูแลระบบ: ย้ายโปสเตอร์เดิมที่ยัดอยู่ในฐานข้อมูลไป Storage (ครั้งเดียวต่อรอบเปิดเว็บ ลดข้อมูลที่ส่งออก)
  const posterMigrated = useRef(false);
  const firstLoad = useRef(true);
  const viewerTick = useRef(0);
  const request = useRef(0);
  const editVersion = useRef(0);
  const [loadedScope, setLoadedScope] = useState('');
  const [loadFailed, setLoadFailed] = useState(false);
  const registerTid = route === 'register' && !state.activeTid
    ? state.tournaments.find((t) => t.status === 'open')?.id : undefined;
  const wanted = ['site', 'tournaments', 'posters', 'ranking'].includes(route) ? 'catalog'
    : ['home', 'athletes', 'roster', 'register', 'brackets', 'schedule', 'courts', 'live', 'results', 'rules'].includes(route)
      ? registerTid || state.activeTid || (loading && SHARED_TID) || 'all' : 'all';
  const scopeRef = useRef(wanted);
  scopeRef.current = wanted;
  const switching = loadedScope !== 'manage' && loadedScope !== wanted;

  // เก็บหน้ารวมและรายละเอียดล่าสุดในหน่วยความจำเฉพาะผู้ชมของเซสชันนี้
  const viewerCache = useRef(new Map<string, { data: Data; at: number }>());
  const applyLoaded = useCallback((l: Awaited<ReturnType<typeof loadAll>>) => {
    const cache = viewerCache.current;
    if (l.scope === 'manage' || l.profile?.id !== profileRef.current?.id) cache.clear();
    if (l.scope !== 'manage' && l.scope !== 'all') {
      if (l.scope !== 'catalog') {
        for (const key of cache.keys()) if (key !== 'catalog') cache.delete(key);
      }
      cache.set(l.scope, { data: l.data, at: Date.now() });
    }
    setLoadedScope(l.scope);
    viewerTick.current = 0;
    manageable.current = l.manageable;
    profileRef.current = l.profile;
    // every court gets a referee automatically (managers only)
    let referees = l.data.referees;
    for (const t of l.data.tournaments) {
      if (l.manageable.has(t.id)) {
        referees = withAutoReferees(referees, t.id, l.data.courts.filter((c) => c.tournament_id === t.id).length);
      }
    }
    const data2 = referees === l.data.referees ? l.data : { ...l.data, referees };
    synced.current = l.data;
    latest.current = data2;
    setProfile(l.profile);
    profileRef.current = l.profile;
    void reloadPerms();
    // อ่าน/ล้างค่า "โหลดครั้งแรก" นอก updater (updater อาจถูกเรียกซ้ำ ทำให้ค่าเพี้ยน)
    const first = firstLoad.current;
    firstLoad.current = false;
    // ลิงก์สั้นที่ไม่มีรายการนี้ -> กลับหน้าเว็บหลัก (ไม่ให้เด้งไปรายการอื่น)
    if (first && SHARED_SLUG && !l.data.tournaments.some((t) => (t.short_link || '').toLowerCase() === SHARED_SLUG)) setRoute('site');
    setState((prev) => {
      let activeTid = prev.activeTid;
      if (first && SHARED_TID) {
        activeTid = SHARED_TID;
      } else if (first && SHARED_SLUG && l.data.tournaments.some((t) => (t.short_link || '').toLowerCase() === SHARED_SLUG)) {
        activeTid = l.data.tournaments.find((t) => (t.short_link || '').toLowerCase() === SHARED_SLUG)!.id;
      } else if (!activeTid && first) {
        try {
          activeTid = localStorage.getItem(ACTIVE_KEY) || '';
        } catch {
          /* ignore */
        }
      }
      // หลังโหลดครั้งแรก ถ้าผู้ใช้ล้างการเลือกไว้ (activeTid ว่าง) ให้คงว่างไว้
      if ((first || activeTid) && !l.data.tournaments.some((t) => t.id === activeTid)) activeTid = l.data.tournaments[0]?.id || '';
      return { ...prev, ...data2, activeTid };
    });
  }, []);

  const reload = useCallback(async (recover = false) => {
    const version = ++request.current;
    const scope = scopeRef.current;
    const before = editVersion.current;
    setLoadFailed(false);
    try {
      const p = await loadProfile();
      if (version !== request.current) return;
      if (!recover && (busy.current || timer.current) && profileRef.current?.id === p?.id) return;
      const l = await loadAll(p, firstLoad.current && SHARED_SLUG && scope !== 'catalog'
        ? { id: '', slug: SHARED_SLUG }
        : scope === 'all' || scope === 'catalog' ? scope : { id: scope });
      if (version !== request.current) return;
      if (!firstLoad.current && scopeRef.current !== scope && l.scope !== 'manage') {
        void reload();
        return;
      }
      if (before !== editVersion.current && profileRef.current?.id === p?.id) return;
      applyLoaded(l);
      // โปสเตอร์ (ไฟล์ใหญ่) โหลดตามหลัง: เติมทั้งในสถานะและตัวเทียบ synced พร้อมกัน เพื่อไม่ให้ถูกมองเป็นการแก้ไข
      const need = l.data.tournaments.filter((t) => t.posters === undefined &&
        (l.scope === 'all' || l.scope === 'manage' || (l.scope === 'catalog' && !t.archived_at) || l.scope === t.id)).map((t) => t.id);
      if (need.length) {
        void loadPosters(need).then((pm) => {
          if (profileRef.current?.id !== p?.id) return;
          const fill = <T extends { tournaments: typeof l.data.tournaments }>(d: T): T => ({
            ...d,
            tournaments: d.tournaments.map((t) => (t.posters === undefined && pm[t.id] ? { ...t, ...pm[t.id] } : t)),
          });
          const cached = viewerCache.current.get(l.scope);
          if (cached) cached.data = fill(cached.data);
          if (synced.current) synced.current = fill(synced.current);
          if (latest.current) latest.current = fill(latest.current);
          setState((prev) => fill(prev));
        }).catch(() => {});
      }
      if (p?.role === 'super_admin' && !posterMigrated.current) {
        posterMigrated.current = true;
        void migrateTournamentPosters()
          .then((n) => {
            if (n > 0) {
              toast(`ย้ายโปสเตอร์ไป Storage แล้ว ${n} รายการ`);
              for (const t of l.data.tournaments) delete posterCache[t.id];
              void reload();
            }
          })
          .catch(() => {});
      }
    } catch (e) {
      if (version !== request.current) return;
      console.error(e);
      setLoadFailed(true);
    }
  }, [applyLoaded, toast]);

  // first load + react to sign in / sign out
  useEffect(() => {
    let alive = true;
    (async () => {
      try { await finishLineLogin(); } catch (e: any) { setTimeout(() => toast(`ล็อกอิน LINE ไม่สำเร็จ: ${e?.message || e}`, 'err'), 500); }
      await reload();
      if (alive) {
        ready.current = true;
        setLoading(false);
      }
    })();
    const { data: sub } = sb.auth.onAuthStateChange((ev, session) => {
      if (ev === 'SIGNED_OUT' || (ev === 'SIGNED_IN' && session?.user.id !== profileRef.current?.id)) {
        sessionVersion.current++;
        request.current++;
        if (timer.current) window.clearTimeout(timer.current);
        timer.current = null;
        again.current = false;
        manageable.current = new Set();
        synced.current = latest.current = EMPTY_DATA;
        profileRef.current = null;
        setProfile(null);
        setStaffOf(new Set());
        setPerms({});
        setPermsReady(false);
        viewerCache.current.clear();
        setLoadedScope('');
        setState((prev) => ({ ...prev, ...EMPTY_DATA }));
      }
      if (ev === 'SIGNED_IN' || ev === 'SIGNED_OUT' || ev === 'USER_UPDATED') {
        setTimeout(() => void reload(), 0);
      }
    });
    return () => {
      alive = false;
      sub.subscription.unsubscribe();
    };
  }, [reload]);

  // write-behind sync: only accounts that can manage something ever write
  const flush = useCallback(async () => {
    if (busy.current) {
      again.current = true;
      return;
    }
    const p = profileRef.current;
    if (!p) return;
    const session = sessionVersion.current;
    busy.current = true;
    try {
      do {
        again.current = false;
        const cur = latest.current;
        await pushDiff(synced.current, cur, p.id, manageable.current);
        if (session !== sessionVersion.current) return;
        synced.current = cur;
      } while (again.current);
    } catch (e: any) {
      if (session !== sessionVersion.current) return;
      console.error(e);
      toast(`บันทึกไม่สำเร็จ: ${e?.message || 'ไม่ทราบสาเหตุ'}`, 'err');
      await reload(true);
    } finally {
      busy.current = false;
    }
  }, [reload, toast]);

  useEffect(() => {
    latest.current = dataOf(state);
    if (!ready.current || !profileRef.current || (!manageable.current.size && profileRef.current.role !== 'super_admin')) return;
    if (Object.keys(latest.current).every((k) => latest.current[k as keyof Data] === synced.current[k as keyof Data])) return;
    editVersion.current++;
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => { timer.current = null; void flush(); }, 500);
  }, [state, flush]);

  // เปลี่ยนจากหน้ารวมไปหน้ารายการ โหลดรายละเอียดเฉพาะรายการที่เปิด
  React.useLayoutEffect(() => {
    if (loading || !switching || !loadedScope) return;
    const cached = viewerCache.current.get(wanted);
    if (cached && Date.now() - cached.at < 60000 && (wanted === 'catalog' ||
      ['home', 'schedule', 'live', 'results', 'brackets', 'rules'].includes(route))) {
      synced.current = latest.current = cached.data;
      setState((prev) => ({ ...prev, ...cached.data }));
      setLoadedScope(wanted);
    }
    void reload();
  }, [loading, switching, wanted, loadedScope, route, reload]);

  useEffect(() => {
    let active = true;
    let pending = false;
    const iv = window.setInterval(async () => {
      if (loading || switching || document.hidden || pending || busy.current || timer.current) return;
      const snapshot = latest.current;
      if (manageable.current.size && (Object.keys(snapshot) as (keyof Data)[]).some((k) =>
        snapshot[k] !== synced.current[k] && JSON.stringify(snapshot[k]) !== JSON.stringify(synced.current[k]))) return;
      const version = request.current;
      pending = true;
      try {
        viewerTick.current++;
        const due = snapshot.tournaments.some(t => t.status === 'soon' && t.reg_opens_at &&
          Date.parse(t.reg_opens_at + ':00+07:00') <= Date.now());
        if (due || viewerTick.current % 9 === 0 || (loadedScope === 'manage' && scopeRef.current !== 'catalog')) {
          await reload();
          return;
        }
        if (loadedScope === 'catalog' && (route === 'ranking' || route === 'posters')) return;
        const ids = snapshot.tournaments.filter((t) =>
          (loadedScope === 'catalog' || loadedScope === 'manage' || loadedScope === 'all' || t.id === loadedScope) &&
          tourStage(t, snapshot.matches) === 'live'
        ).map((t) => t.id);
        const single = !['catalog', 'manage', 'all'].includes(loadedScope);
        if (!single || !ids.length) {
          const live = new Set(await liveTournamentIds(single ? loadedScope : undefined));
          if (!active || version !== request.current || snapshot !== latest.current) return;
          for (const t of snapshot.tournaments) {
            if (live.has(t.id) && !ids.includes(t.id)) ids.push(t.id);
          }
        }
        if (!ids.length) return;
        const patch = await loadLive(snapshot, ids, loadedScope === 'catalog');
        if (!active || version !== request.current || snapshot !== latest.current || busy.current || timer.current) return;
        const cached = viewerCache.current.get(loadedScope);
        if (cached) cached.data = { ...cached.data, ...patch };
        synced.current = { ...synced.current, ...patch };
        latest.current = { ...snapshot, ...patch };
        setState((prev) => ({ ...prev, ...patch }));
      } catch (e) {
        console.warn('โหลดคะแนนสดไม่สำเร็จ', e);
      } finally {
        pending = false;
      }
    }, 20000);
    return () => { active = false; window.clearInterval(iv); };
  }, [reload, loading, switching, loadedScope, route]);

  const signOut = useCallback(async () => {
    await sb.auth.signOut();
    toast('ออกจากระบบแล้ว', 'info');
  }, [toast]);

  const isManagerOf = useCallback((id: string) => manageable.current.has(id), [state.tournaments]); // eslint-disable-line react-hooks/exhaustive-deps

  const replaceNext = useRef(false);
  const histSynced = useRef(false);
  const navigate = useCallback(
    (next: NavRoute, opts?: { regTid?: string; filter?: string; replace?: boolean }) => {
      if (opts?.replace) replaceNext.current = true;
      if (opts?.regTid) {
        setState((prev) => ({ ...prev, activeTid: opts.regTid! }));
      }
      // ไปหน้าที่ต้องใช้รายการแข่ง แต่ยังไม่ได้เลือก -> เลือกรายการแรกให้
      if (!opts?.regTid && next !== 'site' && next !== 'tournaments' && next !== 'me') {
        setState((prev) => (prev.activeTid || !prev.tournaments.length ? prev : { ...prev, activeTid: prev.tournaments[0].id }));
      }
      setRouteParam(opts?.filter ?? null);
      setRoute(next);
      try { localStorage.setItem(ROUTE_KEY, next); } catch { /* ignore */ }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [],
  );

  const setActiveTid = useCallback((id: string) => {
    try {
      localStorage.setItem(ACTIVE_KEY, id);
    } catch {
      /* ignore */
    }
    setState((prev) => ({ ...prev, activeTid: id }));
  }, []);

  // กดโลโก้ MatchON -> หน้าเว็บหลัก และล้างรายการแข่งที่เลือกอยู่
  const clearActiveTid = useCallback(() => {
    try { localStorage.removeItem(ACTIVE_KEY); } catch { /* ignore */ }
    setState((prev) => (prev.activeTid ? { ...prev, activeTid: '' } : prev));
  }, []);

  const activeTournament = useMemo(
    () => (state.activeTid ? state.tournaments.find((t) => t.id === state.activeTid) || state.tournaments[0] || null : null),
    [state.tournaments, state.activeTid],
  );

  const tid = activeTournament?.id || '';

  // ให้ URL ในแถบที่อยู่ตรงกับหน้าที่เปิดอยู่ (คัดลอกส่งต่อแล้วเปิดหน้าเดิมได้)
  useEffect(() => {
    if (loading || firstLoad.current) return;
    try {
      const noTid = route === 'site' || route === 'tournaments' || route === 'me' || route === 'posters' || route === 'perms' || route === 'models' || route === 'sponsors' || route === 'ranking' || route === 'dbinfo';
      const qs = new URLSearchParams();
      if (tid && !noTid) qs.set('t', tid);
      if (route !== 'site') qs.set('p', route);
      // หน้าโปสเตอร์ใช้ลิงก์ /posters/ (มีหน้าการ์ดตัวอย่างลิงก์สำหรับ LINE/Facebook) แล้วพาเข้าแอป
      const short = import.meta.env.BASE_URL === '/' && tid && !noTid ? (activeTournament?.short_link || '') : '';
      if (short) { qs.delete('t'); if (route === 'home') qs.delete('p'); }
      const next = route === 'posters'
        ? `${import.meta.env.BASE_URL}posters/`
        : (short ? `/${short}` : import.meta.env.BASE_URL) + (qs.toString() ? `?${qs.toString()}` : '');
      if (next !== window.location.pathname + window.location.search) {
        // เปลี่ยนหน้า -> เพิ่มประวัติ (ปุ่มย้อนกลับของเบราว์เซอร์/มือถือกลับหน้าที่ผ่านมา) ครั้งแรกและการพาไปหน้าอื่นอัตโนมัติ -> แทนที่ของเดิม
        if (!histSynced.current || replaceNext.current) window.history.replaceState(null, '', next);
        else window.history.pushState(null, '', next);
      }
      histSynced.current = true;
      replaceNext.current = false;
    } catch { /* ignore */ }
  }, [route, tid, loading, activeTournament?.short_link]);

  // ปุ่มย้อนกลับ/เดินหน้าของเบราว์เซอร์ -> กลับไปหน้า/รายการตามลิงก์ในประวัติ
  useEffect(() => {
    const onPop = () => {
      try {
        const base = import.meta.env.BASE_URL;
        const path = window.location.pathname;
        const qs = new URLSearchParams(window.location.search);
        let r: NavRoute = 'site';
        const sl = shortFromPath(path, base);
        if (sl) {
          const f = stateRef.current.tournaments.find((x) => (x.short_link || '').toLowerCase() === sl);
          if (f) setState((prev) => ({ ...prev, activeTid: f.id }));
          const p = qs.get('p') as NavRoute | null;
          r = p && ROUTES_OK.includes(p) ? p : 'home';
        } else if (path.startsWith(`${base}posters`)) r = 'posters';
        else {
          const p = qs.get('p') as NavRoute | null;
          if (p && ROUTES_OK.includes(p)) r = p;
        }
        const t = qs.get('t');
        if (t && stateRef.current.tournaments.some((x) => x.id === t)) setState((prev) => ({ ...prev, activeTid: t }));
        setRouteParam(null);
        setRoute(r);
        try { localStorage.setItem(ROUTE_KEY, r); } catch { /* ignore */ }
      } catch { /* ignore */ }
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // บทบาทของฉันต่อรายการ: admin > ผู้จัด > staff > นักกีฬา/ผู้ชม
  const roleIn = useCallback(
    (t: { id: string; organizer_id?: string | null } | null | undefined): PermRole | 'admin' => {
      if (isAdmin) return 'admin';
      if (!t || !profile) return 'player';
      if (t.organizer_id === profile.id) return 'organizer';
      if (staffOf.has(t.id)) return 'staff';
      return 'player';
    },
    [isAdmin, profile, staffOf],
  );
  // สิทธิ์ตามรายการที่เปิดอยู่เท่านั้น: มีชื่อเป็นผู้จัด/staff ของรายการนี้ = ใช้สิทธิ์นั้น  ไม่มีชื่อ = นักกีฬา/ผู้ชม
  const permRole: PermRole | 'admin' = useMemo(() => roleIn(activeTournament), [roleIn, activeTournament]);
  const can = useCallback(
    (feature: string, tidArg?: string) => {
      const t = tidArg ? state.tournaments.find((x) => x.id === tidArg) : activeTournament;
      const r = roleIn(t);
      if (r === 'admin') return true;
      if (r === 'player') return false;
      const v = perms[`${feature}|${r}`];
      return v === undefined ? featureDefault(feature, r) : v;
    },
    [state.tournaments, activeTournament, roleIn, perms],
  );
  const menuAllowed = useCallback(
    (menuId: string, defOrg: boolean, defPlayer: boolean) => {
      if (permRole === 'admin') return true;
      const v = perms[`menu:${menuId}|${permRole}`];
      return v === undefined ? (permRole === 'player' ? defPlayer : defOrg) : v;
    },
    [permRole, perms],
  );

  const tCategories = useMemo(
    () => state.categories.filter((c) => c.tournament_id === tid),
    [state.categories, tid],
  );
  const tRegistrations = useMemo(
    () => state.registrations.filter((r) => r.tournament_id === tid),
    [state.registrations, tid],
  );
  const tMatches = useMemo(
    () => state.matches.filter((m) => m.tournament_id === tid),
    [state.matches, tid],
  );
  const tCourts = useMemo(
    () => state.courts.filter((c) => c.tournament_id === tid).sort((a, b) => a.no - b.no),
    [state.courts, tid],
  );
  const tBrackets = useMemo(
    () => state.brackets.filter((b) => b.tournament_id === tid),
    [state.brackets, tid],
  );
  const tRules = useMemo(
    () => state.rules.filter((r) => r.tournament_id === tid),
    [state.rules, tid],
  );
  const tReferees = useMemo(
    () => state.referees.filter((r) => r.tournament_id === tid),
    [state.referees, tid],
  );

  const regMap = useMemo(
    () => Object.fromEntries(tRegistrations.map((r) => [r.id, r])),
    [tRegistrations],
  );
  const catMap = useMemo(
    () => Object.fromEntries(tCategories.map((c) => [c.id, c])),
    [tCategories],
  );

  // ติดดาวรายการแนะนำ (เฉพาะผู้ดูแลเว็บ)
  const toggleFeatured = useCallback(
    (id: string) => {
      const cur = stateRef.current.tournaments.find((t) => t.id === id);
      if (!cur) return;
      const next = !cur.featured;
      const apply = (v: boolean) => setState((prev) => ({ ...prev, tournaments: prev.tournaments.map((t) => (t.id === id ? { ...t, featured: v } : t)) }));
      apply(next);
      setTournamentFeatured(id, next)
        .then(() => toast(next ? 'ตั้งเป็นรายการแนะนำแล้ว' : 'เอาออกจากรายการแนะนำแล้ว'))
        .catch((e) => { apply(!next); toast(e?.message || 'ตั้งรายการแนะนำไม่สำเร็จ', 'err'); });
    },
    [toast],
  );

  const createTournament = useCallback<MatchONContextValue['createTournament']>(async (data) => {
    if (!canCreate || busy.current || timer.current) {
      toast('กรุณารอให้บันทึกข้อมูลเสร็จแล้วลองอีกครั้ง', 'info');
      return null;
    }
    const session = sessionVersion.current;
    busy.current = true;
    try {
      const { data: id, error } = await sb.rpc(data.mode === 'draft' ? 'create_tournament_draft' : 'create_tournament_publication', {
        ...(data.mode === 'draft' ? {} : { p_mode: data.mode, p_at: data.at || null }),
        p_name: data.name, p_venue: data.venue, p_date: data.start_date,
        p_courts: data.courts, p_owner: isAdmin ? data.organizer_id || null : null,
      });
      if (error) throw error;
      if (!id || session !== sessionVersion.current) return null;
      viewerCache.current.clear();
      await reload(true);
      if (session !== sessionVersion.current) return null;
      if (latest.current.tournaments.some((t) => t.id === id)) {
        setActiveTid(id);
        toast(data.mode === 'draft' ? 'สร้างฉบับร่างแล้ว แก้ไขเพิ่มเติมได้ในรายการของฉัน' : 'เผยแพร่รายการแล้ว เพิ่มรุ่นการแข่งขันได้ในรายการของฉัน');
      } else {
        toast('สร้างรายการแล้ว กรุณาโหลดหน้าใหม่เพื่อดูรายการ', 'info');
      }
      return id;
    } catch (e: any) {
      toast(e?.message || 'สร้างรายการไม่สำเร็จ', 'err');
      return null;
    } finally {
      busy.current = false;
    }
  }, [canCreate, isAdmin, reload, setActiveTid, toast]);

  const saveTournament = useCallback(
    (data: Omit<Tournament, 'id' | 'slug'> & { id?: string }): string => {
      const id = data.id || uuid();
      if (data.posters) cachePosters(id, data.posters);
      const slug =
        data.name
          .toLowerCase()
          .replace(/[^a-z0-9ก-๙]+/g, '-')
          .replace(/(^-|-$)/g, '') || id.slice(0, 8);
      setState((prev) => {
        const exists = prev.tournaments.find((t) => t.id === id);
        const nextT: Tournament = { ...data, id, slug: exists?.name === data.name ? exists.slug : slug };
        const tournaments = exists
          ? prev.tournaments.map((t) => (t.id === id ? nextT : t))
          : [nextT, ...prev.tournaments];

        if (exists?.courts === data.courts) return { ...prev, activeTid: id, tournaments };
        // Sync courts count
        const curCourts = prev.courts.filter((c) => c.tournament_id === id);
        let otherCourts = prev.courts.filter((c) => c.tournament_id !== id);
        const desired = Math.min(20, Math.max(1, data.courts || 4));
        const synced: Court[] = [];
        for (let no = 1; no <= desired; no++) {
          const found = curCourts.find((c) => c.no === no);
          synced.push(found || { id: uuid(), tournament_id: id, no, name: `สนาม ${no}`, status: 'available' });
        }
        return {
          ...prev,
          activeTid: id,
          tournaments,
          courts: [...otherCourts, ...synced],
          referees: withAutoReferees(prev.referees, id, desired),
        };
      });
      toast(data.id ? 'บันทึกรายการแข่งขันแล้ว' : 'สร้างรายการแข่งขันใหม่แล้ว');
      return id;
    },
    [toast],
  );

  const toggleTournamentStatus = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        tournaments: prev.tournaments.map((t) =>
          t.id === id ? { ...t, reg_opens_at: '', status: t.status === 'open' ? 'closed' : 'open' } : t,
        ),
      }));
      toast('อัปเดตสถานะการรับสมัครแล้ว');
    },
    [toast],
  );

  const deleteTournament = useCallback(
    (id: string) => {
      setState((prev) => {
        const tournaments = prev.tournaments.filter((t) => t.id !== id);
        return {
          ...prev,
          tournaments,
          activeTid: prev.activeTid === id ? tournaments[0]?.id || '' : prev.activeTid,
          categories: prev.categories.filter((c) => c.tournament_id !== id),
          registrations: prev.registrations.filter((r) => r.tournament_id !== id),
          matches: prev.matches.filter((m) => m.tournament_id !== id),
          courts: prev.courts.filter((c) => c.tournament_id !== id),
          brackets: prev.brackets.filter((b) => b.tournament_id !== id),
        };
      });
      toast('ลบรายการแข่งขันแล้ว');
    },
    [toast],
  );

  const saveCategory = useCallback(
    (data: Omit<Category, 'id'> & { id?: string }) => {
      const id = data.id || uuid();
      setState((prev) => {
        const exists = prev.categories.some((c) => c.id === id);
        const nextCat: Category = { ...data, id };
        return {
          ...prev,
          categories: exists
            ? prev.categories.map((c) => (c.id === id ? nextCat : c))
            : [...prev.categories, nextCat],
        };
      });
      toast(data.id ? 'แก้ไขรุ่นแข่งขันแล้ว' : 'เพิ่มรุ่นแข่งขันแล้ว');
    },
    [toast],
  );

  const deleteCategory = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        categories: prev.categories.filter((c) => c.id !== id),
        registrations: prev.registrations.filter((r) => r.category_id !== id),
        matches: prev.matches.filter((m) => m.category_id !== id),
        brackets: prev.brackets.filter((b) => b.category_id !== id),
      }));
      toast('ลบรุ่นแข่งขันแล้ว');
    },
    [toast],
  );

  const addRegistration = useCallback(
    async (
      data: Omit<Registration, 'id' | 'created_at' | 'status' | 'pay_status' | 'seed'>,
      opts?: { autoConfirm?: boolean; payStatus?: PayStatus },
    ): Promise<{ id: string; token?: string } | null> => {
      const p1 = { name: data.p1_name, nick: data.p1_nick, phone: data.p1_phone, year: data.p1_year, photo: data.p1_photo, history: data.p1_history, video: data.p1_video };
      const p2 = data.p2_name
        ? { name: data.p2_name, nick: data.p2_nick, phone: data.p2_phone, year: data.p2_year, photo: data.p2_photo, history: data.p2_history, video: data.p2_video }
        : undefined;
      try {
        let out: { id: string; token?: string } | null = null;
        if (manageable.current.has(data.tournament_id)) {
          await rpcAdminAdd({
            tournamentId: data.tournament_id,
            categoryId: data.category_id,
            club: data.club,
            p1,
            p2,
            status: opts?.autoConfirm ? 'confirmed' : 'pending',
            paid: (opts?.payStatus ?? 'unpaid') === 'paid',
          });
        } else {
          out = await rpcRegister({ tournamentId: data.tournament_id, categoryId: data.category_id, club: data.club, p1, p2, video: data.video_url });
        }
        await reload();
        return out || { id: '' };
      } catch (e: any) {
        toast(e?.message || 'สมัครไม่สำเร็จ', 'err');
        return null;
      }
    },
    [reload, toast],
  );

  const simulateRegistrations = useCallback(
    (categoryId: string, count = 4) => {
      const cat = state.categories.find((c) => c.id === categoryId);
      if (!cat || !manageable.current.has(cat.tournament_id)) return;
      const sampleFirst = ['ก้อง', 'เบสท์', 'ไนท์', 'มิว', 'เจตน์', 'ออม', 'ฟ้า', 'ซัน', 'นิว', 'ตูน'];
      const sampleClubs = ['Smash Club', 'ก๊วนเจอแน่', 'Rama 9 Shuttle', 'Ari BC', 'Sathorn Smash'];
      void (async () => {
        try {
          for (let i = 0; i < count; i++) {
            const n1 = sampleFirst[Math.floor(Math.random() * sampleFirst.length)];
            const n2 = sampleFirst[Math.floor(Math.random() * sampleFirst.length)];
            const num = Math.floor(100 + Math.random() * 899);
            await rpcAdminAdd({
              tournamentId: cat.tournament_id,
              categoryId: cat.id,
              club: sampleClubs[Math.floor(Math.random() * sampleClubs.length)],
              p1: { name: `นักกีฬา ${n1} ทดสอบ ${num}`, nick: `${n1}${num % 10}`, phone: `089${num}1234`, photo: avatarDataUri(`${n1}${num}`) },
              p2: cat.kind === 'doubles' ? { name: `นักกีฬา ${n2} คู่`, nick: `${n2}${num % 7}`, photo: avatarDataUri(`${n2}${num}b`) } : undefined,
              status: 'confirmed',
              paid: true,
            });
          }
          await reload();
          toast(`เพิ่มนักกีฬาจำลอง ${count} ทีมในรุ่น ${cat.name} แล้ว`);
        } catch (e: any) {
          toast(e?.message || 'เพิ่มนักกีฬาจำลองไม่สำเร็จ', 'err');
        }
      })();
    },
    [state.categories, reload, toast],
  );

  const deleteRegistration = useCallback(
    async (id: string): Promise<boolean> => {
      try {
        await deleteRegistrationDb(id);
        setState((prev) => ({
          ...prev,
          registrations: prev.registrations.filter((r) => r.id !== id),
          matches: prev.matches.map((m) => ({
            ...m,
            reg_a: m.reg_a === id ? null : m.reg_a,
            reg_b: m.reg_b === id ? null : m.reg_b,
            winner: m.winner === id ? null : m.winner,
          })),
        }));
        toast('ลบใบสมัครแล้ว');
        return true;
      } catch (e: any) {
        toast(e?.message || 'ลบใบสมัครไม่สำเร็จ (ต้องเป็นเจ้าของรายการ)', 'err');
        return false;
      }
    },
    [toast],
  );

  const updateRegistration = useCallback(
    (id: string, patch: Partial<Registration>) => {
      setState((prev) => {
        const target = prev.registrations.find((r) => r.id === id);
        const updatedRegs = prev.registrations.map((r) => (r.id === id ? { ...r, ...patch } : r));
        const newNotes = [...prev.notifications];
        if (target) {
          // แจ้งเตือนตามผลประเมิน / การชำระเงิน
          const status = patch.status ?? target.status;
          const statusChanged = status !== target.status;
          const paidNow = patch.pay_status === 'paid' && target.pay_status !== 'paid';
          const cat = prev.categories.find((c) => c.id === (patch.category_id ?? target.category_id));
          const settled = (patch.pay_status ?? target.pay_status) === 'paid' || catTotal(cat) === 0;
          let msg: [string, string] | null = null;
          if (status === 'confirmed' && settled && (statusChanged || paidNow)) msg = ['ยืนยันสิทธิ์เข้าแข่งขันแล้ว', catTotal(cat) === 0 ? 'ผู้จัดยืนยันสิทธิ์เข้าแข่งขันแล้วค่ะ' : 'ชำระเงินเรียบร้อย ผู้จัดยืนยันสิทธิ์เข้าแข่งขันแล้วค่ะ'];
          else if (status === 'confirmed' && statusChanged) msg = ['ประเมิน ผ่าน', 'สามารถชำระเงินเพื่อยืนยันสิทธิ์ได้เลยค่ะ'];
          else if (status === 'waitlist' && statusChanged) msg = ['ประเมิน ผ่าน สำรอง', 'รอประกาศเรียกสำรองชำระเงินเพื่อยืนยันสิทธิ์'];
          if (msg) {
            newNotes.unshift({
              id: uuid(),
              tournament_id: target.tournament_id,
              registration_id: target.id,
              kind: 'approval',
              title: msg[0],
              body: msg[1],
              created_at: new Date().toISOString(),
              read: false,
            });
          }
        }
        return { ...prev, registrations: updatedRegs, notifications: newNotes };
      });
      toast('อัปเดตข้อมูลนักกีฬาแล้ว');
    },
    [toast],
  );

  const generateBracket = useCallback(
    (categoryId: string, opts: { format: BracketFormat; groups: number; advance: number; seeded: boolean; hasLower?: boolean; manualGroups?: string[][] }) => {
      const cat = state.categories.find((c) => c.id === categoryId);
      if (!cat) return;
      const teams = state.registrations.filter(
        (r) => r.category_id === categoryId && eligibleForBracket(r, cat),
      );
      if (teams.length < 2) {
        toast('ต้องมีทีมที่ผ่านและชำระแล้วอย่างน้อย 2 ทีม', 'err');
        return;
      }

      let order: Registration[];
      if (opts.seeded) {
        const seededList = teams.filter((r) => r.seed != null).sort((a, b) => (a.seed || 99) - (b.seed || 99));
        const rest = shuffle(teams.filter((r) => r.seed == null));
        order = [...seededList, ...rest];
      } else {
        order = shuffle(teams);
      }

      const ids = order.map((r) => r.id);
      const existingMaxNo = Math.max(
        0,
        ...state.matches
          .filter((m) => m.tournament_id === cat.tournament_id && m.category_id !== categoryId)
          .map((m) => m.match_no || 0),
      );
      let nextNo = existingMaxNo + 1;
      let rows: Match[] = [];

      if (opts.format === 'knockout') {
        rows = buildKnockout(ids, {
          tournamentId: cat.tournament_id,
          categoryId,
          startMatchNo: nextNo,
          stage: 'main',
        });
      } else if (opts.format === 'round_robin' || opts.format === 'league') {
        rows = buildRoundRobin(ids, {
          tournamentId: cat.tournament_id,
          categoryId,
          startMatchNo: nextNo,
          stage: 'main',
          legs: opts.format === 'league' ? 2 : 1,
        });
      } else if (opts.format === 'group_stage' || opts.format === 'group_knockout') {
        const G = Math.max(1, opts.manualGroups ? opts.manualGroups.length : opts.groups || 2);
        if (opts.manualGroups ? opts.manualGroups.some((g) => g.length < 2) : ids.length < G * 2) {
          toast('จำนวนทีมน้อยเกินไปสำหรับจำนวนกลุ่มนี้ (อย่างน้อยกลุ่มละ 2 ทีม)', 'err');
          return;
        }
        const groups: string[][] = opts.manualGroups ? opts.manualGroups.map((g) => [...g]) : clubGroups(order, G);
        groups.forEach((g, gi) => {
          const gm = buildRoundRobin(g, {
            tournamentId: cat.tournament_id,
            categoryId,
            startMatchNo: nextNo,
            stage: 'group',
            groupNo: gi,
          });
          nextNo += gm.length;
          rows.push(...gm);
        });
      } else if (opts.format === 'swiss') {
        const half = Math.floor(ids.length / 2);
        for (let i = 0; i < half; i++) {
          rows.push({
            id: uuid(),
            tournament_id: cat.tournament_id,
            category_id: categoryId,
            match_no: null,
            round: 1,
            round_label: 'รอบที่ 1',
            slot: i,
            stage: 'swiss',
            reg_a: ids[i],
            reg_b: ids[i + half],
            status: 'scheduled',
            court: null,
            scheduled_at: null,
            sets: [],
            cur_a: 0,
            cur_b: 0,
            winner: null,
            next_match: null,
            next_slot: null,
            updated_at: new Date().toISOString(),
          });
        }
      }

      if (opts.format === 'group_knockout') {
        const sizes = groupSizesOf(rows);
        rows.push(...koPlaceholderRows(cat.tournament_id, categoryId, sizes, opts.advance || 2, !!opts.hasLower, null, false));
      }
      setState((prev) => ({
        ...prev,
        matches: [...prev.matches.filter((m) => m.category_id !== categoryId), ...rows],
        brackets: [
          ...prev.brackets.filter((b) => b.category_id !== categoryId),
          {
            tournament_id: cat.tournament_id,
            category_id: categoryId,
            format: opts.format,
            groups: opts.groups,
            advance: opts.advance,
            seeded: opts.seeded,
            locked: false,
            has_lower: !!opts.hasLower && opts.format === 'group_knockout',
          },
        ],
      }));
      toast(`จัดสาย ${cat.name} เรียบร้อย (${rows.length} แมตช์)`);
    },
    [state.categories, state.registrations, state.matches, toast],
  );

  const setKoPlan = useCallback(
    (categoryId: string, patch: Partial<KoPlan> | null) => {
      setState((prev) => {
        const brackets = prev.brackets.map((b) =>
          b.category_id === categoryId
            ? { ...b, ko_plan: patch === null ? null : { show: false, ...(b.ko_plan || {}), ...patch } }
            : b,
        );
        const cm = prev.matches.filter((m) => m.category_id === categoryId);
        if (!koPlanned(cm)) return { ...prev, brackets };
        // ผู้จัดเปลี่ยนคู่ล่วงหน้า → อัปเดตป้ายช่องของแมตช์ที่สร้างไว้ (คงเลขแมตช์/เวลาเดิมถ้าขนาดสายเท่าเดิม)
        const b = brackets.find((x) => x.category_id === categoryId);
        const cat = prev.categories.find((c) => c.id === categoryId);
        if (!b || !cat) return { ...prev, brackets };
        const sizes = groupSizesOf(cm);
        const fresh = koPlaceholderRows(cat.tournament_id, categoryId, sizes, b.advance || 2, !!b.has_lower, b.ko_plan?.order || null, !!b.ko_plan?.fill, b.ko_plan?.lower_order || null);
        return { ...prev, brackets, matches: [...prev.matches.filter((m) => !(m.category_id === categoryId && (m.stage === 'knockout' || m.stage === 'lower'))), ...mergePlaceholders(fresh, cm.filter((m) => m.stage === 'knockout' || m.stage === 'lower'))] };
      });
    },
    [],
  );

  /** สร้างแมตช์น็อคเอาท์ล่วงหน้า (ยังไม่รู้ทีม) ให้ลงตารางแข่งได้ — ใช้กับรุ่นที่จัดรอบกลุ่มไว้แล้ว */
  const planKoMatches = useCallback(
    (categoryId: string) => {
      const cat = state.categories.find((c) => c.id === categoryId);
      const b = state.brackets.find((x) => x.category_id === categoryId);
      const cm = state.matches.filter((m) => m.category_id === categoryId);
      if (!cat || !b || b.format !== 'group_knockout' || !cm.some((m) => m.stage === 'group')) {
        toast('รุ่นนี้ยังไม่มีรอบแบ่งกลุ่ม', 'err');
        return;
      }
      if (cm.some((m) => (m.stage === 'knockout' || m.stage === 'lower') && !m.label_a && !m.label_b && m.round === 1 && (m.reg_a || m.reg_b)) && !koPlanned(cm)) {
        toast('รุ่นนี้สร้างรอบน็อคเอาท์จริงแล้ว', 'err');
        return;
      }
      const fresh = koPlaceholderRows(cat.tournament_id, categoryId, groupSizesOf(cm), b.advance || 2, !!b.has_lower, b.ko_plan?.order || null, !!b.ko_plan?.fill, b.ko_plan?.lower_order || null);
      if (!fresh.length) {
        toast('จำนวนทีมเข้ารอบน้อยเกินไป', 'err');
        return;
      }
      const real = fresh.filter((m) => !(m.status === 'finished')).length;
      setState((prev) => ({
        ...prev,
        matches: [...prev.matches.filter((m) => !(m.category_id === categoryId && (m.stage === 'knockout' || m.stage === 'lower'))), ...fresh],
      }));
      toast(`เพิ่มแมตช์น็อคเอาท์ล่วงหน้า ${real} แมตช์ ลงตารางแล้ว กด "จัดตารางอัตโนมัติ" เพื่อกำหนดเวลา`);
    },
    [state.categories, state.brackets, state.matches, toast],
  );

  const toggleBracketLock = useCallback(
    (categoryId: string) => {
      setState((prev) => ({
        ...prev,
        brackets: prev.brackets.map((b) =>
          b.category_id === categoryId ? { ...b, locked: !b.locked } : b,
        ),
      }));
      toast('อัปเดตสถานะล็อกสายแล้ว');
    },
    [toast],
  );

  const clearBracket = useCallback(
    (categoryId: string) => {
      setState((prev) => ({
        ...prev,
        matches: prev.matches.filter((m) => m.category_id !== categoryId),
        brackets: prev.brackets.filter((b) => b.category_id !== categoryId),
      }));
      toast('ล้างสายการแข่งขันรุ่นนี้แล้ว');
    },
    [toast],
  );

  /** ล้างเฉพาะสายน็อคเอาท์ (สายบน/สายล่าง) ของรุ่น ไม่แตะรอบแบ่งกลุ่ม */
  const clearKnockoutStage = useCallback(
    (categoryId: string) => {
      setState((prev) => ({
        ...prev,
        matches: prev.matches.filter((m) => !(m.category_id === categoryId && (m.stage === 'knockout' || m.stage === 'lower'))),
      }));
      toast('ล้างสายน็อคเอาท์แล้ว รอบแบ่งกลุ่มยังอยู่ครบ');
    },
    [toast],
  );

  const generateGroupKnockoutStage = useCallback(
    (categoryId: string, gopts?: { fill?: boolean }) => {
      const cat = state.categories.find((c) => c.id === categoryId);
      const b = state.brackets.find((x) => x.category_id === categoryId);
      if (!cat) return;
      const grp = state.matches.filter((m) => m.category_id === categoryId && m.stage === 'group');
      if (grp.some((m) => m.status !== 'finished')) {
        toast('กรุณากรอกผลรอบแบ่งกลุ่มให้ครบทุกคู่ก่อน', 'err');
        return;
      }
      const groupNos = [...new Set(grp.map((m) => m.group_no ?? 0))].sort((a, c) => a - c);
      const stPts = standingPtsFor(categoryId, state.categories, state.rules);
      const groupOf: Record<string, number> = {};
      const tops = groupNos.map((g) => {
        const gm = grp.filter((m) => (m.group_no ?? 0) === g);
        const ids = [...new Set(gm.flatMap((m) => [m.reg_a, m.reg_b]).filter(Boolean) as string[])];
        ids.forEach((id) => { groupOf[id] = g; });
        return computeStandings(ids, gm, stPts);
      });
      const adv = b?.advance || 2;
      const hasLower = !!b?.has_lower;
      const fill = !!gopts?.fill;
      // ผลงานเฉลี่ยต่อแมตช์ (เทียบข้ามกลุ่มที่จำนวนทีมไม่เท่ากัน)
      const perf = (r: StandingRow) => {
        const p = Math.max(1, r.played);
        return [r.pts / p, (r.pf - r.pa) / p, (r.gf - r.ga) / p];
      };
      const byPerf = (x: StandingRow, y: StandingRow) => {
        const a = perf(x), c = perf(y);
        for (let i = 0; i < 3; i++) if (c[i] !== a[i]) return c[i] - a[i];
        return 0;
      };
      const level = (k: number) => {
        const rows = tops.map((g) => g[k]).filter(Boolean) as StandingRow[];
        return (fill ? [...rows].sort(byPerf) : rows).map((r) => r.id);
      };
      let order: (string | null)[] = [];
      for (let k = 0; k < adv; k++) order.push(...level(k));
      let usedLevels = adv;
      const maxLen = Math.max(0, ...tops.map((g) => g.length));
      let filled = 0;
      if (fill && order.length >= 2) {
        const size = bracketSize(order.length);
        // เติมทีมอันดับถัดไปที่ดีที่สุด (เช่น ที่ 3 ดีที่สุด แล้วที่ 4 ดีที่สุด) จนครบสายไม่มีบาย
        while (order.length < size && usedLevels < maxLen) {
          const cand = level(usedLevels);
          const need = size - order.length;
          const take = cand.slice(0, need);
          order.push(...take);
          filled += take.length;
          if (take.length < cand.length) {
            // เติมไม่หมดทั้งระดับ: ทีมที่เหลือของระดับนี้ไปสายล่าง
            break;
          }
          usedLevels++;
        }
        order = avoidSameGroupFirstRound(order as string[], groupOf);
      }
      // ผู้จัดกำหนดคู่ล่วงหน้าไว้ (ko_plan.order) → ใช้ตามนั้น
      const planTokens = b?.ko_plan?.order;
      const defLen = koDefaultTokens(tops.map((g) => g.length), adv, fill).length;
      if (planTokens && (planTokens.length === defLen || planTokens.length === bracketSize(defLen))) {
        const resolve = (tok: string): string | undefined => {
          if (tok === 'BYE') return undefined;
          const gm = /^([A-Z])(\d+)$/.exec(tok);
          if (gm) return tops[gm[1].charCodeAt(0) - 65]?.[Number(gm[2]) - 1]?.id;
          const wm = /^\*(\d+):(\d+)$/.exec(tok);
          if (wm) return tops.map((g) => g[Number(wm[1]) - 1]).filter(Boolean).sort(byPerf)[Number(wm[2]) - 1]?.id;
          return undefined;
        };
        const slots = planTokens.map((t) => (t === 'BYE' ? null : resolve(t) ?? undefined));
        const planned = slots.filter(Boolean) as string[];
        if (!slots.includes(undefined) && planned.length >= 2 && new Set(planned).size === planned.length) {
          order = slots as (string | null)[];
          filled = planTokens.filter((t) => t.startsWith('*')).length;
        }
      }
      const lowerOrder: string[] = [];
      if (hasLower) {
        const inUpper = new Set(order.filter(Boolean) as string[]);
        for (let k = adv; k < maxLen; k++) {
          lowerOrder.push(...level(k).filter((id) => !inUpper.has(id)));
        }
      }
      let lowerFinal: (string | null)[] = fill && lowerOrder.length >= 4 ? avoidSameGroupFirstRound(lowerOrder, groupOf) : lowerOrder;
      // ผู้จัดกำหนดคู่สายล่างไว้ (ko_plan.lower_order)
      const lowTok = b?.ko_plan?.lower_order;
      if (hasLower && lowTok && lowTok.filter((t) => t !== 'BYE').length === lowerOrder.length) {
        const upperIds = new Set(order.filter(Boolean) as string[]);
        const resolveLow = (tok: string): string | undefined => {
          const gm = /^([A-Z])(\d+)$/.exec(tok);
          if (gm) { const id = tops[gm[1].charCodeAt(0) - 65]?.[Number(gm[2]) - 1]?.id; return id && !upperIds.has(id) ? id : undefined; }
          const wm = /^~(\d+):(\d+)$/.exec(tok);
          if (wm) return tops.map((g) => g[Number(wm[1]) - 1]).filter((r) => r && !upperIds.has(r.id)).sort(byPerf as any)[Number(wm[2]) - 1]?.id;
          return undefined;
        };
        const lslots = lowTok.map((t) => (t === 'BYE' ? null : resolveLow(t) ?? undefined));
        const lids = lslots.filter(Boolean) as string[];
        if (!lslots.includes(undefined) && new Set(lids).size === lids.length && lids.length === lowerOrder.length && lids.every((id) => lowerOrder.includes(id))) lowerFinal = lslots as (string | null)[];
      }
      if (order.filter(Boolean).length < 2) {
        toast('มีผู้เข้ารอบน้อยเกินไป', 'err');
        return;
      }
      const tag = (rows: Match[], label: string) => (hasLower ? rows.map((m) => ({ ...m, round_label: `${label} · ${m.round_label}` })) : rows);
      const ko = tag(buildKnockout(order, { tournamentId: cat.tournament_id, categoryId, startMatchNo: 1, stage: 'knockout' }), 'สายบน');
      const low = hasLower && lowerFinal.filter(Boolean).length >= 2
        ? tag(buildKnockout(lowerFinal, { tournamentId: cat.tournament_id, categoryId, startMatchNo: 1, stage: 'lower' }), 'สายล่าง')
        : [];
      const oldKo = state.matches.filter((m) => m.category_id === categoryId && (m.stage === 'knockout' || m.stage === 'lower'));
      const planned = koPlanned(oldKo);
      const koM = planned ? fillPlaceholders(ko, oldKo.filter((m) => m.stage === 'knockout')) : ko;
      const lowM = planned && low.length ? fillPlaceholders(low, oldKo.filter((m) => m.stage === 'lower')) : low;
      setState((prev) => ({
        ...prev,
        matches: [
          ...prev.matches.filter((m) => !(m.category_id === categoryId && (m.stage === 'knockout' || m.stage === 'lower'))),
          ...koM,
          ...lowM,
        ],
      }));
      toast(fill ? `สร้างรอบน็อคเอาท์ เรียบร้อย (${order.filter(Boolean).length} ทีม${filled ? ` · เติมทีมอันดับถัดไป ${filled} ทีม` : ''})` : 'สร้างรอบน็อคเอาท์ เรียบร้อย');
    },
    [state.categories, state.brackets, state.matches, state.rules, toast],
  );

  /** แก้ทีมในกลุ่มหลังจัดสาย: สร้างแมตช์พบกันหมดของกลุ่มนั้นใหม่ (ทำได้เมื่อกลุ่มนั้นยังไม่มีผลแข่ง) */
  const setGroupTeams = useCallback(
    (categoryId: string, groupNo: number, teamIds: string[]): boolean => {
      const cat = state.categories.find((c) => c.id === categoryId);
      if (!cat) return false;
      const old = state.matches.filter((m) => m.category_id === categoryId && m.stage === 'group' && (m.group_no ?? 0) === groupNo);
      if (old.some((m) => m.status !== 'scheduled' || m.sets.length || m.cur_a || m.cur_b)) {
        toast('กลุ่มนี้เริ่มแข่งหรือมีผลแล้ว แก้ทีมไม่ได้', 'err');
        return false;
      }
      if (teamIds.length < 2) {
        toast('กลุ่มต้องมีอย่างน้อย 2 ทีม', 'err');
        return false;
      }
      const rows = buildRoundRobin(teamIds, { tournamentId: cat.tournament_id, categoryId, startMatchNo: 1, stage: 'group', groupNo });
      setState((prev) => ({
        ...prev,
        matches: [...prev.matches.filter((m) => !(m.category_id === categoryId && m.stage === 'group' && (m.group_no ?? 0) === groupNo)), ...rows],
      }));
      toast('แก้ทีมในกลุ่มแล้ว');
      return true;
    },
    [state.categories, state.matches, toast],
  );

  const generateNextSwissRound = useCallback(
    (categoryId: string) => {
      const cat = state.categories.find((c) => c.id === categoryId);
      if (!cat) return;
      const sw = state.matches.filter((m) => m.category_id === categoryId && m.stage === 'swiss');
      if (!sw.length) return;
      const last = Math.max(...sw.map((m) => m.round));
      if (sw.some((m) => m.round === last && m.status !== 'finished')) {
        toast('กรุณากรอกผลรอบล่าสุดให้ครบก่อน', 'err');
        return;
      }
      const ids = [...new Set(sw.flatMap((m) => [m.reg_a, m.reg_b]).filter(Boolean) as string[])];
      const rank = computeStandings(ids, sw, standingPtsFor(categoryId, state.categories, state.rules)).map((r) => r.id);
      const met = new Set(sw.flatMap((m) => [`${m.reg_a}:${m.reg_b}`, `${m.reg_b}:${m.reg_a}`]));
      const pool = [...rank];
      const pairs: Array<[string, string]> = [];
      while (pool.length > 1) {
        const a = pool.shift()!;
        const idx = pool.findIndex((x) => !met.has(`${a}:${x}`));
        const [b] = pool.splice(idx >= 0 ? idx : 0, 1);
        pairs.push([a, b]);
      }
      let maxNo = Math.max(0, ...state.matches.map((m) => m.match_no || 0)) + 1;
      const rows: Match[] = pairs.map(([a, b], i) => ({
        id: uuid(),
        tournament_id: cat.tournament_id,
        category_id: categoryId,
        match_no: null,
        round: last + 1,
        round_label: `รอบที่ ${last + 1}`,
        slot: i,
        stage: 'swiss',
        reg_a: a,
        reg_b: b,
        status: 'scheduled',
        court: null,
        scheduled_at: null,
        sets: [],
        cur_a: 0,
        cur_b: 0,
        winner: null,
        next_match: null,
        next_slot: null,
        updated_at: new Date().toISOString(),
      }));
      setState((prev) => ({ ...prev, matches: [...prev.matches, ...rows] }));
      toast(`สร้างรอบที่ ${last + 1} (Swiss) แล้ว`);
    },
    [state.categories, state.matches, toast],
  );

  const recordMatchSets = useCallback(
    (matchId: string, sets: [number, number][], liveCur?: [number, number] | null, silent?: boolean, force?: boolean) => {
      setState((prev) => {
        const target = prev.matches.find((m) => m.id === matchId);
        if (!target) return prev;
        const rule = ruleForMatch(target, prev.categories, prev.rules);
        const res = matchResult(sets, rule);
        let mw = res.winner;
        let finished = res.done;
        if (force && !finished && sets.length) {
          // the referee ended the match early: decide by sets won, then by points
          let wa = 0, wb = 0, pa = 0, pb = 0;
          for (const [x, y] of sets) { if (x > y) wa++; else if (y > x) wb++; pa += x; pb += y; }
          mw = wa !== wb ? (wa > wb ? 'a' : 'b') : pa !== pb ? (pa > pb ? 'a' : 'b') : null;
          finished = true;
        }
        const winnerId = mw ? (mw === 'a' ? target.reg_a : target.reg_b) : null;
        const now = new Date().toISOString();

        const updatedMatches = prev.matches.map((m) => {
          if (m.id === matchId) {
            return {
              ...m,
              sets,
              cur_a: finished ? 0 : liveCur?.[0] ?? 0,
              cur_b: finished ? 0 : liveCur?.[1] ?? 0,
              winner: winnerId,
              status: finished ? ('finished' as const) : ('live' as const),
              updated_at: now,
            };
          }
          if (winnerId && target.next_match && m.id === target.next_match) {
            return {
              ...m,
              reg_a: target.next_slot === 'a' ? winnerId : m.reg_a,
              reg_b: target.next_slot === 'b' ? winnerId : m.reg_b,
              updated_at: now,
            };
          }
          return m;
        });
        return { ...prev, matches: updatedMatches };
      });
      if (!silent) toast('บันทึกคะแนนแข่งขันแล้ว');
    },
    [toast],
  );

  const adjustLivePoint = useCallback(
    (matchId: string, side: 'a' | 'b', delta: 1 | -1) => {
      setState((prev) => {
        const m = prev.matches.find((x) => x.id === matchId);
        if (!m || m.status === 'finished') return prev;
        const rule = ruleForMatch(m, prev.categories, prev.rules);
        const nextA = Math.max(0, side === 'a' ? m.cur_a + delta : m.cur_a);
        const nextB = Math.max(0, side === 'b' ? m.cur_b + delta : m.cur_b);
        const sw = setWinner(nextA, nextB, rule);
        const now = new Date().toISOString();

        let nextSets = m.sets;
        let curA = nextA;
        let curB = nextB;
        let winnerId = m.winner;
        let status = 'live' as Match['status'];

        if (sw) {
          nextSets = [...m.sets, [nextA, nextB]];
          curA = 0;
          curB = 0;
          const res = matchResult(nextSets, rule);
          if (res.done) {
            winnerId = res.winner === 'a' ? m.reg_a : res.winner === 'b' ? m.reg_b : null;
            status = 'finished';
          }
        }

        const updatedMatches = prev.matches.map((item) => {
          if (item.id === matchId) {
            return {
              ...item,
              sets: nextSets,
              cur_a: curA,
              cur_b: curB,
              winner: winnerId,
              status,
              updated_at: now,
            };
          }
          if (status === 'finished' && winnerId && m.next_match && item.id === m.next_match) {
            return {
              ...item,
              reg_a: m.next_slot === 'a' ? winnerId : item.reg_a,
              reg_b: m.next_slot === 'b' ? winnerId : item.reg_b,
              updated_at: now,
            };
          }
          return item;
        });
        return { ...prev, matches: updatedMatches };
      });
    },
    [],
  );

  const updateMatchMeta = useCallback(
    (matchId: string, patch: Partial<Match>) => {
      setState((prev) => ({
        ...prev,
        matches: prev.matches.map((m) =>
          m.id === matchId ? { ...m, ...patch, updated_at: new Date().toISOString() } : m,
        ),
      }));
      toast('อัปเดตข้อมูลแมตช์แล้ว');
    },
    [toast],
  );

  const returnMatchToQueue = useCallback(
    (matchId: string) => {
      setState((prev) => {
        const t = prev.matches.find((x) => x.id === matchId);
        const now = new Date().toISOString();
        return {
          ...prev,
          matches: prev.matches.map((m) => {
            if (m.id === matchId) return { ...m, status: 'scheduled' as const, court: null, sets: [], cur_a: 0, cur_b: 0, winner: null, updated_at: now };
            // แมตช์อื่นที่ยังค้างชื่อสนามนี้ (รอเริ่ม) ต้องไม่โผล่ขึ้นการ์ดสนามแทน
            if (t && t.court != null && m.tournament_id === t.tournament_id && m.court === t.court && m.status === 'scheduled') return { ...m, court: null, updated_at: now };
            return m;
          }),
        };
      });
      toast('ส่งกลับคิวแล้ว (ล้างคะแนนและสนามของแมตช์นี้)');
    },
    [toast],
  );

  // ยกเลิกการเรียกลงสนาม: ล้างสนามของแมตช์นี้ และของทุกแมตช์ที่ยังรอเริ่มในสนามเดียวกัน
  const cancelCourtCall = useCallback(
    (matchId: string) => {
      setState((prev) => {
        const t = prev.matches.find((x) => x.id === matchId);
        if (!t || t.court == null) return prev;
        const now = new Date().toISOString();
        return {
          ...prev,
          matches: prev.matches.map((m) =>
            m.tournament_id === t.tournament_id && m.court === t.court && m.status === 'scheduled' ? { ...m, court: null, updated_at: now } : m,
          ),
        };
      });
      toast('ยกเลิกการเรียกแล้ว');
    },
    [toast],
  );

  const runAutoSchedule = useCallback(
    (startIso: string, courtNos: number[], timeOnly = false, setTime = true, catStarts: Record<string, string> = {}, opts: { order?: string[]; include?: string[] | null; matchMin?: number; restMin?: number } = {}): number => {
      const setCourt = !timeOnly;
      if (!activeTournament) return 0;
      const tt = { ...activeTournament, match_minutes: opts.matchMin ?? activeTournament.match_minutes, rest_minutes: opts.restMin ?? activeTournament.rest_minutes };
      const plan = planAutoSchedule(tMatches, tt, startIso, courtNos, timeOnly, catStarts, opts.order || [], opts.include ?? null);
      if (!plan.length) {
        toast('ไม่มีแมตช์ที่รอจัดตาราง (หรือจัดครบแล้ว)', 'info');
        return 0;
      }
      const map = Object.fromEntries(plan.map((p) => [p.id, p]));
      setState((prev) => {
        // ใส่เลขแมตช์ตามลำดับเวลาที่จัดได้ ต่อจากเลขสูงสุดของรายการ
        let next = Math.max(0, ...prev.matches.filter((m) => m.tournament_id === activeTournament.id).map((m) => m.match_no || 0)) + 1;
        const order = [...plan].sort((a, b) => +new Date(a.scheduled_at) - +new Date(b.scheduled_at));
        const noOf: Record<string, number> = {};
        for (const p of order) {
          const cur = prev.matches.find((x) => x.id === p.id);
          if (cur && !cur.match_no) noOf[p.id] = next++;
        }
        return {
          ...prev,
          matches: prev.matches.map((m) =>
            map[m.id]
              ? {
                  ...m,
                  court: setCourt ? map[m.id].court : m.court,
                  scheduled_at: setTime ? map[m.id].scheduled_at : m.scheduled_at,
                  match_no: m.match_no || noOf[m.id] || null,
                }
              : m,
          ),
        };
      });
      toast(`จัดตารางอัตโนมัติแล้ว ${plan.length} แมตช์`);
      return plan.length;
    },
    [activeTournament, tMatches, toast],
  );

  const clearSchedule = useCallback((): number => {
    if (!activeTournament) return 0;
    const ids = new Set(
      tMatches.filter((m) => m.status === 'scheduled' && (m.scheduled_at || m.court || m.match_no)).map((m) => m.id),
    );
    if (!ids.size) {
      toast('ไม่มีแมตช์ที่ต้องยกเลิกตาราง', 'info');
      return 0;
    }
    setState((prev) => ({
      ...prev,
      matches: prev.matches.map((m) =>
        ids.has(m.id) ? { ...m, scheduled_at: null, court: null, match_no: null, updated_at: new Date().toISOString() } : m,
      ),
    }));
    toast(`ยกเลิกตารางแข่ง ${ids.size} แมตช์แล้ว`);
    return ids.size;
  }, [activeTournament, tMatches, toast]);

  const callMatchToCourt = useCallback(
    (matchId: string, courtNo: number) => {
      setState((prev) => {
        const target = prev.matches.find((m) => m.id === matchId);
        if (!target) return prev;
        const now = new Date().toISOString();
        const nextMatches = prev.matches.map((m) => {
          if (m.id === matchId) {
            return { ...m, court: courtNo, scheduled_at: m.scheduled_at || now, match_no: m.match_no || Math.max(0, ...prev.matches.filter((x) => x.tournament_id === m.tournament_id).map((x) => x.match_no || 0)) + 1, status: 'scheduled' as const };
          }
          if (m.tournament_id === target.tournament_id && m.court === courtNo && m.status === 'scheduled') {
            return { ...m, court: null };
          }
          return m;
        });

        const newNotes = [...prev.notifications];
        const calledNo = nextMatches.find((x) => x.id === matchId)?.match_no ?? target.match_no;
        [target.reg_a, target.reg_b].filter(Boolean).forEach((regId) => {
          newNotes.unshift({
            id: uuid(),
            tournament_id: target.tournament_id,
            registration_id: regId!,
            kind: 'schedule',
            title: `เรียกลงสนาม ${courtNo}`,
            body: `แมตช์ #${calledNo ?? '-'} (${target.round_label}) กรุณาเตรียมตัวที่สนาม ${courtNo}`,
            created_at: now,
            read: false,
          });
        });

        return { ...prev, matches: nextMatches, notifications: newNotes };
      });
      toast(`เรียกแมตช์ลงสนาม ${courtNo} แล้ว`);
    },
    [toast],
  );

  const toggleCourtMaintenance = useCallback(
    (courtId: string) => {
      setState((prev) => ({
        ...prev,
        courts: prev.courts.map((c) =>
          c.id === courtId
            ? { ...c, status: c.status === 'maintenance' ? 'available' : 'maintenance' }
            : c,
        ),
      }));
      toast('อัปเดตสถานะสนามแล้ว');
    },
    [toast],
  );

  // รอให้ฐานข้อมูลยืนยันก่อนโหลดใหม่ ห้ามใช้ไฟล์แทน state ระหว่างรอ
  const restoreBackup = useCallback(
    async (bk: BackupItem, expected: string | null) => {
      const uid = profileRef.current?.id;
      if (!uid || busy.current || timer.current) return { ok: false, msg: 'รอให้ระบบบันทึกงานเดิมเสร็จแล้วลองใหม่' };
      const session = sessionVersion.current;
      const tid = bk.id;
      const ex = latest.current.tournaments.find((t) => t.id === tid);
      const admin = profileRef.current?.role === 'super_admin';
      if (!admin && ex?.organizer_id !== uid) return { ok: false, msg: 'เฉพาะเจ้าของรายการหรือผู้ดูแลระบบ' };
      if (bk.live || latest.current.matches.some((m) => m.tournament_id === tid && m.status === 'live')) {
        return { ok: false, msg: 'พบแมตช์ที่กำลังแข่ง ไม่สามารถกู้คืนได้' };
      }
      busy.current = true;
      request.current++;
      try {
        if (bk.snapshot) {
          const { error } = await sb.rpc('restore_tournament_backup', {
            p_tid: tid, p_payload: bk.snapshot.payload, p_expected: expected,
          });
          if (error) throw error;
        } else {
          if (!ex || !expected || !isManagerOf(tid)) throw new Error('ต้องสำรองรายการเดิมก่อน');
          const cur = synced.current;
          const next = mergeLegacy(cur, bk.legacy);
          const { data, error } = await sb.rpc('export_tournament_backup', { p_tid: tid });
          if (error || data?.digest !== expected) throw new Error('ข้อมูลเปลี่ยนไป กรุณาสำรองอีกครั้ง');
          await pushDiff(cur, next, uid, new Set([tid]));
        }
        if (session !== sessionVersion.current) return { ok: false, msg: 'บัญชีเปลี่ยน กรุณาตรวจสอบผลอีกครั้ง' };
        viewerCache.current.clear();
        await reload(true);
        return { ok: true, msg: bk.snapshot ? 'กู้คืนข้อมูลแล้ว' : 'ส่งข้อมูลรุ่น 1 แล้ว กรุณาตรวจสอบผลหลังโหลดใหม่' };
      } catch (e: any) {
        if (session === sessionVersion.current) await reload(true);
        return { ok: false, msg: e?.message || 'กู้คืนไม่สำเร็จ' };
      } finally {
        busy.current = false;
      }
    },
    [isManagerOf, reload],
  );

  const setCourtLive = useCallback((courtId: string, url: string) => {
    setState((prev) => ({ ...prev, courts: prev.courts.map((c) => (c.id === courtId ? { ...c, live_url: url || null } : c)) }));
    toast(url ? 'บันทึกลิงก์ไลฟ์แล้ว' : 'ลบลิงก์ไลฟ์แล้ว');
  }, [toast]);

  const setCourtQueue = useCallback((courtId: string, ids: string[]) => {
    setState((prev) => ({ ...prev, courts: prev.courts.map((c) => (c.id === courtId ? { ...c, queue: ids } : c)) }));
  }, []);

  // คิวแมตช์ถัดไป: เมื่อสนามไม่มีแมตช์กำลังแข่ง เรียกแมตช์แรกในคิวลงสนามอัตโนมัติ (ใช้ขั้นตอนเดียวกับปุ่ม "เรียกแมตช์")
  useEffect(() => {
    if (!activeTournament || !isManagerOf(activeTournament.id)) return;
    const tid = activeTournament.id;
    const ms = state.matches.filter((m) => m.tournament_id === tid);
    const patches: { court: Court; keep: string[]; call?: string }[] = [];
    const liveTeams = new Set(ms.filter((m) => m.status === 'live').flatMap((m) => [m.reg_a, m.reg_b]).filter(Boolean) as string[]);
    const claimed = new Set<string>();
    for (const c of state.courts.filter((x) => x.tournament_id === tid)) {
      const q = c.queue || [];
      if (!q.length) continue;
      // ตัดรายการที่ใช้ไม่ได้แล้ว (จบ/กำลังแข่ง/ถูกลบ)
      const valid = q.filter((id) => {
        const m = ms.find((x) => x.id === id);
        return !!m && m.status === 'scheduled' && !!m.reg_a && !!m.reg_b;
      });
      let call: string | undefined;
      const hasLive = ms.some((m) => m.court === c.no && m.status === 'live');
      if (c.status === 'available' && !hasLive && valid.length) {
        const first = ms.find((x) => x.id === valid[0])!;
        const teams = [first.reg_a, first.reg_b].filter(Boolean) as string[];
        if (!teams.some((t) => liveTeams.has(t)) && !claimed.has(first.id)) {
          call = first.id;
          claimed.add(first.id);
          teams.forEach((t) => liveTeams.add(t));
        }
      }
      const keep = call ? valid.slice(1) : valid;
      if (call || keep.length !== q.length) patches.push({ court: c, keep, call });
    }
    if (!patches.length) return;
    setState((prev) => ({
      ...prev,
      courts: prev.courts.map((c) => {
        const p = patches.find((x) => x.court.id === c.id);
        return p ? { ...c, queue: p.keep } : c;
      }),
    }));
    patches.filter((p) => p.call).forEach((p) => callMatchToCourt(p.call!, p.court.no));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.matches, state.courts, activeTournament?.id]);

  const deleteCourt = useCallback(
    (courtId: string) => {
      const court = state.courts.find((c) => c.id === courtId);
      if (!court) return;
      if (state.matches.some((m) => m.tournament_id === court.tournament_id && m.court === court.no && m.status === 'live')) {
        toast('สนามนี้กำลังแข่งอยู่ ลบไม่ได้', 'err');
        return;
      }
      setState((prev) => ({
        ...prev,
        courts: prev.courts.filter((c) => c.id !== courtId),
        // แมตช์ที่ยังไม่แข่งที่ลงสนามนี้ → กลับเป็นไม่กำหนดสนาม, กรรมการประจำสนามนี้ → ว่าง
        matches: prev.matches.map((m) =>
          m.tournament_id === court.tournament_id && m.court === court.no && m.status !== 'finished' ? { ...m, court: null } : m,
        ),
        referees: prev.referees.map((r) => (r.tournament_id === court.tournament_id && r.court_no === court.no ? { ...r, court_no: null } : r)),
      }));
      toast(`ลบ ${court.name} แล้ว`);
    },
    [state.courts, state.matches, toast],
  );

  const addCourt = useCallback(() => {
    if (!activeTournament) return;
    setState((prev) => {
      const current = prev.courts.filter((c) => c.tournament_id === activeTournament.id);
      const nextNo = Math.max(0, ...current.map((c) => c.no)) + 1;
      if (nextNo > 24) return prev;
      return {
        ...prev,
        courts: [
          ...prev.courts,
          { id: uuid(), tournament_id: activeTournament.id, no: nextNo, name: `สนาม ${nextNo}`, status: 'available' },
        ],
        referees: withAutoReferees(prev.referees, activeTournament.id, current.length + 1),
      };
    });
    toast('เพิ่มสนามใหม่แล้ว');
  }, [activeTournament, toast]);

  const addRulePreset = useCallback(
    (rule: Omit<RulePreset, 'id'>) => {
      setState((prev) => ({
        ...prev,
        rules: [...prev.rules, { ...rule, id: uuid() }],
      }));
      toast('เพิ่มชุดกติกาแล้ว');
    },
    [toast],
  );

  const updateRulePreset = useCallback(
    (id: string, patch: Partial<RulePreset>) => {
      setState((prev) => ({ ...prev, rules: prev.rules.map((r) => (r.id === id ? { ...r, ...patch } : r)) }));
      toast('แก้ไขชุดกติกาแล้ว');
    },
    [toast],
  );

  const deleteRulePreset = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        rules: prev.rules.filter((r) => r.id !== id),
      }));
      toast('ลบชุดกติกาแล้ว');
    },
    [toast],
  );

  const assignCategoryRule = useCallback(
    (catId: string, kind: 'group' | 'ko', ruleId: string | null) => {
      setState((prev) => ({
        ...prev,
        categories: prev.categories.map((c) =>
          c.id === catId
            ? kind === 'group'
              ? { ...c, rule_group: ruleId }
              : { ...c, rule_ko: ruleId }
            : c,
        ),
      }));
      toast('บันทึกกติกาประจำรุ่นแล้ว');
    },
    [toast],
  );

  const addReferee = useCallback(
    (ref: Omit<Referee, 'id'>) => {
      setState((prev) => ({
        ...prev,
        referees: [...prev.referees, { ...ref, id: uuid() }],
      }));
      toast('เพิ่มกรรมการเรียบร้อย');
    },
    [toast],
  );

  const updateReferee = useCallback((id: string, patch: Partial<Referee>) => {
    setState((prev) => ({ ...prev, referees: prev.referees.map((r) => (r.id === id ? { ...r, ...patch } : r)) }));
  }, []);

  // a referee takes a court when the organizer picks them for that court's QR (null = special referee, nobody is booked)
  const assignReferee = useCallback((refId: string | null, courtNo: number) => {
    setState((prev) => {
      const tid = prev.activeTid;
      return {
        ...prev,
        referees: prev.referees.map((r) =>
          r.tournament_id !== tid
            ? r
            : r.id === refId
              ? { ...r, court_no: courtNo }
              : r.court_no === courtNo
                ? { ...r, court_no: null }
                : r,
        ),
      };
    });
  }, []);

  const addStandardRules = useCallback(() => {
    if (!activeTournament) return;
    const tid = activeTournament.id;
    setState((prev) => {
      const have = new Set(prev.rules.filter((r) => r.tournament_id === tid).map((r) => r.name));
      const std: Array<Omit<RulePreset, 'id'>> = [
        { tournament_id: tid, name: '1 เซต 21 แต้ม', best_of: 1, points: 21, deuce: true, cap: 30 },
        { tournament_id: tid, name: '2 ใน 3 เซต 21 แต้ม', best_of: 3, points: 21, deuce: true, cap: 30 },
        { tournament_id: tid, name: '3 ใน 5 เซต 21 แต้ม', best_of: 5, points: 21, deuce: true, cap: 30 },
        { tournament_id: tid, name: '2 เซต 21 แต้ม (2-0=2, 1-1=1)', best_of: 3, points: 21, deuce: true, cap: 30, play_two: true },
      ];
      const add = std.filter((r) => !have.has(r.name)).map((r) => ({ ...r, id: uuid() }));
      return add.length ? { ...prev, rules: [...prev.rules, ...add] } : prev;
    });
    toast('เพิ่มชุดกติกามาตรฐานแล้ว');
  }, [activeTournament, toast]);

  const deleteReferee = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        referees: prev.referees.filter((r) => r.id !== id),
      }));
      toast('ลบกรรมการแล้ว');
    },
    [toast],
  );

  const value: MatchONContextValue = {
    state: { ...state, role: (permRole === 'player' ? 'player' : 'organizer') as MatchONState['role'] },
    loading: loading || switching,
    loadFailed,
    permsReady,
    profile,
    canCreate,
    createTournament,
    isAdmin,
    isManagerOf,
    permRole,
    can,
    menuAllowed,
    perms,
    reloadPerms,
    reload,
    signOut,
    route,
    navigate,
    routeParam,
    activeTournament,
    setActiveTid,
    clearActiveTid,
    toast,
    toasts,
    tCategories,
    tRegistrations,
    tMatches,
    tCourts,
    tBrackets,
    tRules,
    tReferees,
    regMap,
    catMap,
    saveTournament,
    toggleFeatured,
    toggleTournamentStatus,
    deleteTournament,
    saveCategory,
    deleteCategory,
    addRegistration,
    simulateRegistrations,
    updateRegistration,
    deleteRegistration,
    generateBracket,
    toggleBracketLock,
    setKoPlan,
    clearBracket,
    clearKnockoutStage,
    generateGroupKnockoutStage,
    planKoMatches,
    generateNextSwissRound,
    setGroupTeams,
    recordMatchSets,
    adjustLivePoint,
    updateMatchMeta,
    returnMatchToQueue,
    runAutoSchedule,
    clearSchedule,
    callMatchToCourt,
    cancelCourtCall,
    toggleCourtMaintenance,
    addCourt,
    deleteCourt,
    setCourtQueue,
    setCourtLive,
    restoreBackup,
    addRulePreset,
    deleteRulePreset,
    updateRulePreset,
    assignCategoryRule,
    addReferee,
    updateReferee,
    assignReferee,
    addStandardRules,
    deleteReferee,
  };

  return <MatchONContext.Provider value={value}>{children}</MatchONContext.Provider>;
}

export function useMatchON() {
  const ctx = useContext(MatchONContext);
  if (!ctx) throw new Error('useMatchON must be used inside MatchONProvider');
  return ctx;
}
