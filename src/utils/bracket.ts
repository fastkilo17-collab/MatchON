import type {
  BracketFormat,
  Category,
  CategoryGender,
  CategoryKind,
  Match,
  MatchStatus,
  PayStatus,
  RegStatus,
  Registration,
  RulePreset,
  Tournament,
  TournamentStatus,
} from '../types/matchon';

export const STATUS_TH: Record<TournamentStatus, string> = {
  soon: 'เร็ว ๆ นี้',
  open: 'เปิดรับสมัคร',
  live: 'กำลังแข่งขัน',
  closed: 'ปิดรับสมัคร',
  draft: 'ฉบับร่าง',
  announced: 'ประกาศสายแข่ง',
  finished: 'จบรายการแข่ง',
};

export const KIND_TH: Record<CategoryKind, string> = {
  singles: 'เดี่ยว',
  doubles: 'คู่',
};

export const GENDER_TH: Record<CategoryGender, string> = {
  male: 'ชาย',
  female: 'หญิง',
  mixed: 'ผสม',
  open: 'ทั่วไป',
};

export const FORMAT_TH: Record<BracketFormat, string> = {
  knockout: 'น็อคเอาท์',
  round_robin: 'พบกันหมด (นัดเดียว)',
  league: 'ลีก เหย้า-เยือน (พบกัน 2 นัด)',
  group_stage: 'แบ่งกลุ่ม',
  group_knockout: 'แบ่งกลุ่ม+น็อคเอาท์',
  swiss: 'Swiss',
};

export const MATCH_TH: Record<MatchStatus, string> = {
  scheduled: 'รอแข่ง',
  live: 'กำลังแข่ง',
  finished: 'จบแล้ว',
};

export const REG_STATUS_TH: Record<RegStatus, string> = {
  pending: 'รอประเมิน',
  confirmed: 'ผ่าน',
  waitlist: 'สำรอง',
  rejected: 'ไม่ผ่าน',
  cancelled: 'ยกเลิก',
};

export const PAY_TH: Record<PayStatus, string> = {
  unpaid: 'ยังไม่ชำระ',
  slip_sent: 'รอตรวจสลิป',
  paid: 'ชำระแล้ว',
  rejected: 'ไม่ผ่าน',
};

export const CATEGORY_PRESETS: Array<[string, Partial<Category>]> = [
  ['ชายเดี่ยว มือ S', { kind: 'singles', gender: 'male', level: 'S', fee: 450, best_of: 3, points: 21, cap: 30 }],
  ['ชายเดี่ยว มือ P', { kind: 'singles', gender: 'male', level: 'P', fee: 400, best_of: 3, points: 21, cap: 30 }],
  ['ชายคู่ มือ P', { kind: 'doubles', gender: 'male', level: 'P', fee: 800, best_of: 3, points: 21, cap: 30 }],
  ['ชายคู่ มือ N', { kind: 'doubles', gender: 'male', level: 'N', fee: 700, best_of: 3, points: 21, cap: 30 }],
  ['หญิงเดี่ยว', { kind: 'singles', gender: 'female', fee: 400, best_of: 3, points: 21, cap: 30 }],
  ['หญิงคู่', { kind: 'doubles', gender: 'female', fee: 750, best_of: 3, points: 21, cap: 30 }],
  ['คู่ผสม', { kind: 'doubles', gender: 'mixed', fee: 800, best_of: 3, points: 21, cap: 30 }],
  ['รุ่นอายุ 40+', { kind: 'singles', gender: 'open', age_min: 40, fee: 450, best_of: 3, points: 21, cap: 30 }],
  ['รุ่นอายุ 50+', { kind: 'singles', gender: 'open', age_min: 50, fee: 450, best_of: 3, points: 21, cap: 30 }],
];

export const uuid = (): string => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
};

export function baht(amount: number): string {
  return `฿${Number(amount || 0).toLocaleString('th-TH')}`;
}

/** ชื่อนักกีฬาแบบชื่อเล่น เช่น "ชาย / โอ๊ต" */
export function playersNick(r?: Registration | null): string {
  if (!r) return '';
  const a = r.p1_nick || r.p1_name;
  const b = r.p2_nick || r.p2_name;
  return b ? `${a} / ${b}` : a;
}

/** ชื่อที่แสดงทั่วระบบ: ทีมขึ้นก่อน แล้วตามด้วยนักกีฬา เช่น "ก็วนเจอแน่ · ชาย / โอ๊ต" */
export function teamName(r?: Registration | null): string {
  if (!r) return 'รอผลการแข่ง';
  const p = playersNick(r);
  return r.club ? `${r.club} · ${p}` : p;
}

export function teamFullName(r?: Registration | null): string {
  if (!r) return 'รอผลการแข่ง';
  return r.p2_name ? `${r.p1_name} / ${r.p2_name}` : r.p1_name;
}

export function peopleCount(r: Registration): number {
  return r.p2_name ? 2 : 1;
}

/** เลขใบสมัครแบบ #0001 */
export const regNo = (r?: { reg_no?: number | null } | null) => (r?.reg_no ? `#${String(r.reg_no).padStart(4, '0')}` : '');

export function fmtDate(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' });
}

const TH_MON = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
/** ช่วงวันที่แบบย่อ: เดือน/ปีเดียวกันรวมกัน เช่น 30-31 ม.ค. 70 */
export function fmtRange(start?: string | null, end?: string | null): string {
  if (!start) return '';
  const p = (s: string) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
    return m ? { y: +m[1], m: +m[2] - 1, d: +m[3] } : null;
  };
  const a = p(start);
  const b = end ? p(end) : null;
  if (!a) return fmtDate(start);
  const yy = (y: number) => String((y + 543) % 100).padStart(2, '0');
  if (!b || (a.y === b.y && a.m === b.m && a.d === b.d)) return `${a.d} ${TH_MON[a.m]} ${yy(a.y)}`;
  if (a.y === b.y && a.m === b.m) return `${a.d}-${b.d} ${TH_MON[a.m]} ${yy(a.y)}`;
  if (a.y === b.y) return `${a.d} ${TH_MON[a.m]} - ${b.d} ${TH_MON[b.m]} ${yy(a.y)}`;
  return `${a.d} ${TH_MON[a.m]} ${yy(a.y)} - ${b.d} ${TH_MON[b.m]} ${yy(b.y)}`;
}

/** เรียงรายการตามวันแข่งใกล้สุดก่อน: รายการที่ยังไม่จบ (เริ่มเร็วสุดก่อน) ตามด้วยรายการที่จบแล้ว (ล่าสุดก่อน) */
export function byNearestDate(a: Tournament, b: Tournament): number {
  const today = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
  const sd = (t: Tournament) => (t.start_date || '9999-12-31').slice(0, 10);
  const ed = (t: Tournament) => (t.end_date || t.start_date || '9999-12-31').slice(0, 10);
  const pa = ed(a) < today, pb = ed(b) < today;
  if (pa !== pb) return pa ? 1 : -1;
  return pa ? sd(b).localeCompare(sd(a)) : sd(a).localeCompare(sd(b));
}

/** สถานะรายการที่แสดงจริง (คำนวณอัตโนมัติ): เปิดรับ → ปิดรับ → ประกาศสายแข่ง → กำลังแข่งขัน → จบ */
export function tourStage(t: Tournament, matches: Match[]): TournamentStatus {
  if (t.status === 'soon' || t.status === 'draft') return t.status;
  const today = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
  const mine = t.summary ? [] : matches.filter((m) => m.tournament_id === t.id && !isByeMatch(m));
  const total = t.summary?.total ?? mine.length;
  if (t.status === 'live' || t.summary?.live || mine.some((m) => m.status === 'live')) return 'live';
  if (t.end_date && today > t.end_date.slice(0, 10) && t.status !== 'open') return 'finished';
  if (total && (t.summary ? !t.summary.pending : mine.every((m) => m.status === 'finished'))) return 'finished';
  if (t.status === 'open') return 'open';
  if (t.start_date && t.end_date && today >= t.start_date.slice(0, 10) && today <= t.end_date.slice(0, 10)) return 'live';
  return total ? 'announced' : 'closed';
}

export function fmtTime(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
}

export function scoreText(m: Match): string {
  const done = (m.sets || []).map(([a, b]) => `${a}-${b}`).join('  ');
  if (m.status === 'live') {
    return `${done}${done ? '  ' : ''}${m.cur_a}-${m.cur_b}`;
  }
  return done;
}

export function ruleForMatch(
  match: Match,
  categories: Category[],
  rules: RulePreset[],
): { best_of: number; points: number; deuce: boolean; cap: number; play_two: boolean } {
  const cat = categories.find((c) => c.id === match.category_id);
  // พบกันหมด/ลีก/แบ่งกลุ่ม/swiss ใช้ "กติการอบกลุ่ม" ทั้งรุ่น; น็อกเอาท์ใช้กติกาน็อกเอาท์
  const groupLike = match.stage === 'group' || match.stage === 'swiss' || (match.stage === 'main' && (cat?.format === 'round_robin' || cat?.format === 'league' || cat?.format === 'group_stage'));
  const ruleId = groupLike ? cat?.rule_group : cat?.rule_ko;
  const preset = ruleId ? rules.find((r) => r.id === ruleId) : undefined;
  return {
    best_of: preset?.best_of ?? cat?.best_of ?? 3,
    points: preset?.points ?? cat?.points ?? 21,
    deuce: preset?.deuce ?? cat?.deuce ?? true,
    cap: preset?.cap ?? cat?.cap ?? 30,
    // a fixed 2-set game can end 1-1, so it only applies where draws make sense (groups / round robin / swiss)
    play_two:
      !!(preset ? preset.play_two : cat?.play_two) &&
      (match.stage === 'group' || match.stage === 'swiss' || cat?.format === 'round_robin' || cat?.format === 'league' || cat?.format === 'group_stage'),
  };
}

export function ruleText(r: { best_of: number; points: number; deuce: boolean; cap: number; play_two?: boolean; win_pts?: number; draw_pts?: number; loss_pts?: number; set_pts?: Record<string, number> | null }): string {
  const pt = r.set_pts && Object.keys(r.set_pts).length
    ? ` · คะแนน ${Object.entries(r.set_pts).map(([k, v]) => `${k}=${v}`).join(' ')}`
    : ` · ชนะ ${r.win_pts ?? 2} เสมอ ${r.draw_pts ?? 1} แพ้ ${r.loss_pts ?? 0} คะแนน`;
  const setLabel = r.play_two
    ? '2 เซต (2-0 ชนะ · 1-1 เสมอ)'
    : r.best_of === 1
      ? '1 เซต'
      : `${Math.floor(r.best_of / 2) + 1} ใน ${r.best_of} เซต`;
  return `${setLabel} · ${r.points} แต้ม${r.deuce ? ` (ดิวสูงสุด ${r.cap})` : ' (ไม่ดิว)'}${pt}`;
}

export function setWinner(
  a: number,
  b: number,
  rule: { points: number; deuce: boolean; cap: number },
): 'a' | 'b' | null {
  const { points, deuce, cap } = rule;
  if (a < 0 || b < 0) return null;
  if (!deuce) {
    if (a >= points && a > b) return 'a';
    if (b >= points && b > a) return 'b';
    return null;
  }
  if (a >= cap && a > b) return 'a';
  if (b >= cap && b > a) return 'b';
  if (a >= points && a - b >= 2) return 'a';
  if (b >= points && b - a >= 2) return 'b';
  return null;
}

export function matchWinner(sets: [number, number][], rule: { best_of: number }): 'a' | 'b' | null {
  const need = Math.floor((rule.best_of || 3) / 2) + 1;
  let wa = 0;
  let wb = 0;
  for (const [sa, sb] of sets) {
    if (sa > sb) wa++;
    else if (sb > sa) wb++;
  }
  if (wa >= need) return 'a';
  if (wb >= need) return 'b';
  return null;
}

// How a match ends: normal (first to win enough sets) or "2 sets" (always 2 sets, 1-1 is a draw).
export function matchResult(
  sets: [number, number][],
  rule: { best_of: number; play_two?: boolean },
): { done: boolean; winner: 'a' | 'b' | null; draw: boolean } {
  if (rule.play_two) {
    if (sets.length < 2) return { done: false, winner: null, draw: false };
    let wa = 0;
    let wb = 0;
    for (const [sa, sb] of sets.slice(0, 2)) {
      if (sa > sb) wa++;
      else if (sb > sa) wb++;
    }
    return { done: true, winner: wa > wb ? 'a' : wb > wa ? 'b' : null, draw: wa === wb };
  }
  const w = matchWinner(sets, rule);
  return { done: !!w, winner: w, draw: false };
}

export function seedOrder(size: number): number[] {
  let order = [1];
  while (order.length < size) {
    const len = order.length * 2;
    order = order.flatMap((s) => [s, len + 1 - s]);
  }
  return order;
}

export function roundLabel(teamsInRound: number): string {
  if (teamsInRound === 2) return 'ชิงชนะเลิศ';
  if (teamsInRound === 4) return 'รองชนะเลิศ';
  return `รอบ ${teamsInRound} ทีม`;
}

export function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function buildKnockout(
  teams: (string | null)[],
  opts: { tournamentId: string; categoryId: string; startMatchNo: number; stage?: 'main' | 'knockout' | 'lower' },
): Match[] {
  const n = teams.length;
  if (n < 2) throw new Error('ต้องมีอย่างน้อย 2 ทีมเพื่อจัดสาย');
  const size = 2 ** Math.ceil(Math.log2(n));
  const rounds = Math.log2(size);
  const order = seedOrder(size);
  const grid: Match[][] = [];
  const now = new Date().toISOString();

  for (let r = 1; r <= rounds; r++) {
    const count = size / 2 ** r;
    const teamsInRound = size / 2 ** (r - 1);
    grid.push(
      Array.from({ length: count }, (_, i) => ({
        id: uuid(),
        tournament_id: opts.tournamentId,
        category_id: opts.categoryId,
        match_no: null,
        round: r,
        round_label: roundLabel(teamsInRound),
        slot: i,
        stage: opts.stage || 'main',
        reg_a: null,
        reg_b: null,
        status: 'scheduled',
        court: null,
        scheduled_at: null,
        sets: [],
        cur_a: 0,
        cur_b: 0,
        winner: null,
        next_match: null,
        next_slot: null,
        updated_at: now,
      })),
    );
  }

  for (let r = 0; r < rounds - 1; r++) {
    grid[r].forEach((m, i) => {
      m.next_match = grid[r + 1][Math.floor(i / 2)].id;
      m.next_slot = i % 2 === 0 ? 'a' : 'b';
    });
  }

  const seat = (s: number) => (s <= n ? teams[s - 1] ?? null : null);
  grid[0].forEach((m, i) => {
    m.reg_a = seat(order[2 * i]);
    m.reg_b = seat(order[2 * i + 1]);
  });

  const slotOf: Record<string, Match> = {};
  grid.flat().forEach((m) => {
    slotOf[m.id] = m;
  });

  grid[0].forEach((m) => {
    if ((m.reg_a && !m.reg_b) || (!m.reg_a && m.reg_b)) {
      m.status = 'finished';
      m.winner = m.reg_a || m.reg_b;
      if (m.next_match && slotOf[m.next_match]) {
        const nx = slotOf[m.next_match];
        if (m.next_slot === 'a') nx.reg_a = m.winner;
        else nx.reg_b = m.winner;
      }
    }
  });

  const flat = grid.flat();
  flat.forEach((m) => {
    // เลขแมตช์ยังไม่กำหนดตอนจัดสาย — จะใส่ตอนจัดตารางแข่ง/เรียกลงสนาม
    m.match_no = null;
  });
  return flat;
}

/** สร้างแมตช์น็อคเอาท์ล่วงหน้า (ยังไม่รู้ทีม) จากรายการช่อง เช่น A1,B2,*3:1 — ช่องเก็บเป็น label_a/label_b */
export function buildKoPlaceholders(
  tokens: string[],
  opts: { tournamentId: string; categoryId: string; stage: 'knockout' | 'lower'; tag?: string },
): Match[] {
  const rows = buildKnockout(tokens.map((t) => (t === 'BYE' ? null : t)), { tournamentId: opts.tournamentId, categoryId: opts.categoryId, startMatchNo: 1, stage: opts.stage });
  return rows.map((m) => ({
    ...m,
    round_label: opts.tag ? `${opts.tag} · ${m.round_label}` : m.round_label,
    label_a: m.reg_a,
    label_b: m.reg_b,
    reg_a: null,
    reg_b: null,
    winner: null,
  }));
}

/** รุ่นนี้มีแมตช์น็อคเอาท์ที่สร้างล่วงหน้าไว้ (ยังไม่ใส่ทีมจริง) */
export const koPlanned = (ms: Match[]): boolean =>
  ms.some((m) => (m.stage === 'knockout' || m.stage === 'lower') && m.round === 1 && (m.label_a || m.label_b));

/** ชื่อฝั่งของแมตช์: ทีมจริง > ป้ายช่องที่วางแผนไว้ > รอผล */
export function slotName(m: Match, side: 'a' | 'b', regMap: Record<string, Registration>): string {
  const id = side === 'a' ? m.reg_a : m.reg_b;
  if (id) return teamName(regMap[id]);
  const lb = side === 'a' ? m.label_a : m.label_b;
  return lb ? koTokenLabel(lb) : 'รอผลการแข่ง';
}

export function buildRoundRobin(
  teams: string[],
  opts: {
    tournamentId: string;
    categoryId: string;
    startMatchNo: number;
    stage?: 'main' | 'group';
    groupNo?: number;
    legs?: 1 | 2;
  },
): Match[] {
  const first = buildRoundRobinLeg(teams, { ...opts, leg: 1 });
  if (opts.legs !== 2) return first;
  const nRounds = Math.max(...first.map((m) => m.round));
  const second = buildRoundRobinLeg(teams, { ...opts, leg: 2, roundOffset: nRounds });
  return [...first, ...second];
}

function buildRoundRobinLeg(
  teams: string[],
  opts: {
    tournamentId: string;
    categoryId: string;
    startMatchNo: number;
    stage?: 'main' | 'group';
    groupNo?: number;
    /** 2 = ลีกเหย้า-เยือน (นัดที่สองสลับเจ้าบ้าน) */
    legs?: 1 | 2;
    leg?: 1 | 2;
    roundOffset?: number;
  },
): Match[] {
  if (teams.length < 2) throw new Error('ต้องมีอย่างน้อย 2 ทีม');
  const list: Array<string | null> = [...teams];
  if (list.length % 2) list.push(null);
  const n = list.length;
  const rows: Match[] = [];
  let no = opts.startMatchNo;
  const now = new Date().toISOString();
  const groupLetter = opts.groupNo != null ? String.fromCharCode(65 + opts.groupNo) : null;

  for (let r = 0; r < n - 1; r++) {
    for (let i = 0; i < n / 2; i++) {
      const a = list[i];
      const b = list[n - 1 - i];
      if (a && b) {
        rows.push({
          id: uuid(),
          tournament_id: opts.tournamentId,
          category_id: opts.categoryId,
          match_no: null,
          round: (opts.roundOffset || 0) + r + 1,
          round_label: groupLetter ? `กลุ่ม ${groupLetter} · นัดที่ ${r + 1}` : `นัดที่ ${(opts.roundOffset || 0) + r + 1}${opts.legs === 2 ? (opts.leg === 2 ? ' (เยือน)' : ' (เหย้า)') : ''}`,
          slot: i,
          stage: opts.stage || 'main',
          group_no: opts.groupNo,
          reg_a: opts.leg === 2 ? b : a,
          reg_b: opts.leg === 2 ? a : b,
          status: 'scheduled',
          court: null,
          scheduled_at: null,
          sets: [],
          cur_a: 0,
          cur_b: 0,
          winner: null,
          next_match: null,
          next_slot: null,
          updated_at: now,
        });
      }
    }
    const popped = list.pop()!;
    list.splice(1, 0, popped);
  }
  return rows;
}

export interface StandingRow {
  id: string;
  played: number;
  won: number;
  lost: number;
  gf: number;
  ga: number;
  pf: number;
  pa: number;
  drawn: number;
  pts: number;
}

export type StandingPts = { win: number; draw: number; loss: number; bySets?: Record<string, number> | null };
export const DEFAULT_PTS: StandingPts = { win: 2, draw: 1, loss: 0 };
/** คะแนนชนะ/เสมอ/แพ้ ของรุ่น (จากชุดกติการอบแบ่งกลุ่มที่ผูกกับรุ่น) */
export function standingPtsFor(categoryId: string, categories: Category[], rules: RulePreset[]): StandingPts {
  const cat = categories.find((c) => c.id === categoryId);
  const p = cat?.rule_group ? rules.find((r) => r.id === cat.rule_group) : undefined;
  return { win: p?.win_pts ?? 2, draw: p?.draw_pts ?? 1, loss: p?.loss_pts ?? 0, bySets: p?.set_pts || null };
}

export function computeStandings(teamIds: string[], matches: Match[], pts: StandingPts = DEFAULT_PTS): StandingRow[] {
  const row: Record<string, StandingRow> = {};
  teamIds.forEach((id) => {
    row[id] = { id, played: 0, won: 0, lost: 0, gf: 0, ga: 0, pf: 0, pa: 0, drawn: 0, pts: 0 };
  });

  for (const m of matches) {
    if (m.status !== 'finished' || !m.reg_a || !m.reg_b || !row[m.reg_a] || !row[m.reg_b]) continue;
    const ra = row[m.reg_a];
    const rb = row[m.reg_b];
    ra.played++;
    rb.played++;
    let wa = 0, wb = 0;
    for (const [sa, sb] of m.sets || []) { if (sa > sb) wa++; else if (sb > sa) wb++; }
    const base = (r: 'w' | 'd' | 'l') => (r === 'w' ? pts.win : r === 'd' ? pts.draw : pts.loss);
    let outA: 'w' | 'd' | 'l' = 'd';
    if (!m.winner) {
      ra.drawn++;
      rb.drawn++;
    } else if (m.winner === m.reg_a) {
      ra.won++;
      rb.lost++;
      outA = 'w';
    } else if (m.winner === m.reg_b) {
      rb.won++;
      ra.lost++;
      outA = 'l';
    }
    const outB = outA === 'w' ? 'l' : outA === 'l' ? 'w' : 'd';
    ra.pts += pts.bySets?.[`${wa}-${wb}`] ?? base(outA);
    rb.pts += pts.bySets?.[`${wb}-${wa}`] ?? base(outB);
    for (const [sa, sb] of m.sets || []) {
      ra.pf += sa;
      ra.pa += sb;
      rb.pf += sb;
      rb.pa += sa;
      if (sa > sb) {
        ra.gf++;
        rb.ga++;
      } else if (sb > sa) {
        rb.gf++;
        ra.ga++;
      }
    }
  }

  return Object.values(row).sort((a, b) => {
    if (b.pts !== a.pts) return b.pts - a.pts;
    const pd = b.pf - b.pa - (a.pf - a.pa); // equal points: points scored minus conceded
    if (pd !== 0) return pd;
    const gd = b.gf - b.ga - (a.gf - a.ga);
    if (gd !== 0) return gd;
    return b.pf - b.pa - (a.pf - a.pa);
  });
}

const MIN = 60000;

export function findScheduleConflicts(
  matches: Match[],
  t: Tournament,
  regMap: Record<string, Registration>,
): string[] {
  const dur = (t.match_minutes || 30) * MIN;
  const rest = (t.rest_minutes ?? 15) * MIN;
  const sch = matches
    .filter((m) => m.court && m.scheduled_at && m.status !== 'finished')
    .map((m) => ({ m, s: +new Date(m.scheduled_at!) }))
    .sort((a, b) => a.s - b.s);

  const out: string[] = [];
  for (let i = 0; i < sch.length; i++) {
    for (let j = i + 1; j < sch.length; j++) {
      const A = sch[i];
      const B = sch[j];
      if (B.s - A.s >= dur + rest) break;
      const label = `แมตช์ #${A.m.match_no ?? '?'} และ #${B.m.match_no ?? '?'}`;
      if (A.m.court === B.m.court && B.s < A.s + dur) {
        out.push(`${label}: สนาม ${A.m.court} เวลาชนกัน`);
      }
      const ta = [A.m.reg_a, A.m.reg_b].filter(Boolean) as string[];
      const tb = [B.m.reg_a, B.m.reg_b].filter(Boolean) as string[];
      for (const id of ta) {
        if (!tb.includes(id)) continue;
        const player = teamName(regMap[id]);
        out.push(
          B.s < A.s + dur
            ? `${label}: ${player} แข่งสองสนามพร้อมกัน`
            : `${label}: ${player} พักไม่ถึง ${t.rest_minutes ?? 15} นาที`,
        );
      }
    }
  }
  return out;
}

/** ช่วงการแข่งสำหรับจัดตาราง: g=รอบแบ่งกลุ่ม/swiss, m=สายหลัก, k=น็อคเอาท์(สายบน), l=สายล่าง */
export type SchedPhase = 'g' | 'm' | 'k' | 'l';
export const SCHED_PHASES: SchedPhase[] = ['g', 'm', 'k', 'l'];
export const schedPhase = (m: Match): SchedPhase => (m.stage === 'group' || m.stage === 'swiss' ? 'g' : m.stage === 'knockout' ? 'k' : m.stage === 'lower' ? 'l' : 'm');
/** รหัสหน่วยจัดตาราง = รุ่น + ช่วงการแข่ง */
export const schedUnit = (m: Match): string => `${m.category_id}|${schedPhase(m)}`;

export function planAutoSchedule(
  matches: Match[],
  t: Tournament,
  startIso: string,
  courts: number[],
  timeOnly = false,
  catStarts: Record<string, string> = {},
  catOrder: string[] = [],
  include: string[] | null = null,
): Array<{ id: string; court: number | null; scheduled_at: string }> {
  const dur = (t.match_minutes || 30) * MIN;
  const rest = (t.rest_minutes ?? 15) * MIN;
  const start = +new Date(startIso);
  const catStart = (u: string) => (catStarts[u] ? +new Date(catStarts[u]) : start);
  const earliest = Math.min(start, ...Object.values(catStarts).filter(Boolean).map((x) => +new Date(x)));
  const courtFree: Record<number, number> = Object.fromEntries(courts.map((c) => [c, earliest]));
  const teamFree: Record<string, number> = {};
  const ends: Record<string, number> = {};

  const existing = matches.filter((m) => m.court && m.scheduled_at && m.status !== 'finished');
  for (const m of existing) {
    const e = +new Date(m.scheduled_at!) + dur;
    if (m.court != null && courtFree[m.court] != null) {
      courtFree[m.court] = Math.max(courtFree[m.court], e);
    }
    for (const id of [m.reg_a, m.reg_b]) {
      if (id) teamFree[id] = Math.max(teamFree[id] || 0, e + rest);
    }
    ends[m.id] = e;
  }

  const feeders: Record<string, string[]> = {};
  matches.forEach((m) => {
    if (m.next_match) {
      (feeders[m.next_match] = feeders[m.next_match] || []).push(m.id);
    }
  });

  const ord = (u: string) => { const i = catOrder.indexOf(u); return i < 0 ? 999 : i; };
  // ช่วงหลังของรุ่นเดียวกัน (เช่น น็อคเอาท์) ต้องไม่ถูกจัดก่อนช่วงแรก (รอบกลุ่ม)
  const eff: Record<string, number> = {};
  {
    const byCat: Record<string, SchedPhase[]> = {};
    for (const m of matches) { const ph = schedPhase(m); const a = (byCat[m.category_id] = byCat[m.category_id] || []); if (!a.includes(ph)) a.push(ph); }
    for (const [cid, phs] of Object.entries(byCat)) {
      let run = -1;
      for (const ph of SCHED_PHASES.filter((x) => phs.includes(x))) {
        const u = `${cid}|${ph}`;
        if (include && !include.includes(u)) continue;
        run = Math.max(run, ord(u));
        eff[u] = run;
      }
    }
  }
  // รอบแบ่งกลุ่ม/swiss ต้องมาก่อนรอบน็อคเอาท์ของรุ่นเดียวกันเสมอ
  const stageRank = (m: Match) => SCHED_PHASES.indexOf(schedPhase(m));
  const groupEnd: Record<string, number> = {};
  for (const m of existing) if (m.stage === 'group' || m.stage === 'swiss') groupEnd[m.category_id] = Math.max(groupEnd[m.category_id] || 0, ends[m.id]);
  const todo = matches
    .filter((m) => (!include || include.includes(schedUnit(m))) && m.status === 'scheduled' && (timeOnly ? !m.scheduled_at : !m.court || !m.scheduled_at) && (m.reg_a || m.reg_b || m.label_a || m.label_b || feeders[m.id]))
    .sort((a, b) => (eff[schedUnit(a)] ?? 999) - (eff[schedUnit(b)] ?? 999) || catStart(schedUnit(a)) - catStart(schedUnit(b)) || stageRank(a) - stageRank(b) || a.round - b.round || (a.match_no || 0) - (b.match_no || 0) || a.slot - b.slot);

  const plan: Array<{ id: string; court: number | null; scheduled_at: string }> = [];
  for (const m of todo) {
    let ready = catStart(schedUnit(m));
    for (const id of [m.reg_a, m.reg_b]) {
      if (id) ready = Math.max(ready, teamFree[id] || 0);
    }
    for (const f of feeders[m.id] || []) {
      if (ends[f] != null) ready = Math.max(ready, ends[f] + rest);
    }
    if ((m.stage === 'knockout' || m.stage === 'lower') && groupEnd[m.category_id]) ready = Math.max(ready, groupEnd[m.category_id] + rest);
    let best: { c: number; s: number } | null = null;
    for (const c of courts) {
      const s = Math.max(courtFree[c], ready);
      if (!best || s < best.s) best = { c, s };
    }
    if (!best) continue;
    courtFree[best.c] = best.s + dur;
    ends[m.id] = best.s + dur;
    if (m.stage === 'group' || m.stage === 'swiss') groupEnd[m.category_id] = Math.max(groupEnd[m.category_id] || 0, best.s + dur);
    for (const id of [m.reg_a, m.reg_b]) {
      if (id) teamFree[id] = best.s + dur + rest;
    }
    // time-only: the slot number only limits how many matches run at once; the court is chosen when the match is called
    plan.push({ id: m.id, court: timeOnly ? null : best.c, scheduled_at: new Date(best.s).toISOString() });
  }
  return plan;
}

export function downloadCsv(filename: string, rows: Array<Array<string | number | null | undefined>>): void {
  const csvContent = rows
    .map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(','))
    .join('\n');
  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

// Deterministic visual matrix SVG for PromptPay & Referee QR display
export function buildQrMatrix(seedStr: string, size = 21): boolean[][] {
  let hash = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    hash ^= seedStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const nextBit = () => {
    hash ^= hash << 13;
    hash ^= hash >>> 17;
    hash ^= hash << 5;
    return (hash >>> 0) % 2 === 0;
  };
  const grid: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));
  const drawFinder = (r0: number, c0: number) => {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const border = r === 0 || r === 6 || c === 0 || c === 6;
        const center = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        grid[r0 + r][c0 + c] = border || center;
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const inFinder =
        (r < 8 && c < 8) || (r < 8 && c >= size - 8) || (r >= size - 8 && c < 8);
      if (!inFinder) {
        grid[r][c] = nextBit();
      }
    }
  }
  return grid;
}

/** ยอดที่ต้องจ่ายต่อรุ่น = ค่าสมัคร + ค่าลูกแบด */
export const catTotal = (c?: { fee?: number; shuttle_fee?: number } | null): number => (c?.fee || 0) + (c?.shuttle_fee || 0);
/** ข้อความอธิบายค่าลูกแบด เช่น "ค่าลูกแบด ฿600 (10 ลูก)" */
export const shuttleText = (c: { shuttle_fee?: number; shuttle_qty?: number }): string =>
  c.shuttle_fee ? `ค่าลูกแบด ฿${c.shuttle_fee.toLocaleString('th-TH')}${c.shuttle_qty ? ` (${c.shuttle_qty} ลูก)` : ''}` : '';

const REG_ORDER: Record<string, number> = { pending: 0, confirmed: 1, waitlist: 2, rejected: 3, cancelled: 4 };
const PAY_ORDER: Record<string, number> = { unpaid: 0, slip_sent: 1, paid: 2, rejected: 3 };
/** เลขลำดับสมัคร (1 = สมัครก่อนสุด) ต่อรายการ */
export function regSeqMap(regs: Registration[]): Record<string, number> {
  const out: Record<string, number> = {};
  [...regs]
    .sort((a, b) => +new Date(a.created_at || 0) - +new Date(b.created_at || 0))
    .forEach((r, i) => { out[r.id] = i + 1; });
  return out;
}
/** เรียงตามลำดับสมัคร เก่า → ใหม่ (สมัครล่าสุดอยู่ท้าย) */
export const byRegTime = (a: Registration, b: Registration) => +new Date(a.created_at || 0) - +new Date(b.created_at || 0);
/** เรียงตามสถานะประเมิน แล้วสถานะชำระเงิน แล้วลำดับสมัคร */
export const byStatusThenPay = (a: Registration, b: Registration) =>
  (REG_ORDER[a.status] ?? 9) - (REG_ORDER[b.status] ?? 9) || (PAY_ORDER[a.pay_status] ?? 9) - (PAY_ORDER[b.pay_status] ?? 9) || byRegTime(a, b);
/** ชื่อจริงพร้อมชื่อเล่นในวงเล็บ เช่น "สมชาย ใจดี (ชาย) / ..." */
export function teamRealWithNick(r: Registration): string {
  const one = (n?: string, k?: string) => (n ? (k && k !== n ? `${n} (${k})` : n) : '');
  return [one(r.p1_name, r.p1_nick), one(r.p2_name, r.p2_nick)].filter(Boolean).join(' / ');
}

/** กติกาแบบสั้น เช่น "กติกา : 2 ใน 3 เซต 21 แต้ม ดิวถึง 30" */
export function ruleShort(r: { best_of: number; points: number; deuce: boolean; cap: number; play_two?: boolean }): string {
  const sets = r.play_two ? 'แข่ง 2 เซต' : r.best_of === 1 ? '1 เซต' : `${Math.floor(r.best_of / 2) + 1} ใน ${r.best_of} เซต`;
  return `กติกา : ${sets} ${r.points} แต้ม ${r.deuce ? `ดิวถึง ${r.cap}` : 'ไม่ดิว'}`;
}

/** คำนวณกลุ่ม/ทีมต่อกลุ่มอัตโนมัติ */
export function groupPlan(n: number, mode: 'groups' | 'perGroup', value: number): { groups: number; perGroup: number } {
  const v = Math.max(1, Math.floor(value) || 1);
  if (mode === 'groups') {
    const g = Math.min(v, Math.max(1, Math.floor(n / 2)));
    return { groups: g, perGroup: Math.ceil(n / g) };
  }
  const per = Math.max(2, v);
  const g = Math.max(1, Math.round(n / per));
  return { groups: g, perGroup: Math.ceil(n / g) };
}

/** แบ่งทีมลงกลุ่มแบบงู (snake) ตามลำดับที่ให้มา */
export function snakeGroups(ids: string[], G: number): string[][] {
  const groups: string[][] = Array.from({ length: G }, () => []);
  ids.forEach((id, i) => {
    const r = Math.floor(i / G);
    groups[r % 2 === 0 ? i % G : G - 1 - (i % G)].push(id);
  });
  return groups;
}

type PrizeArr = (number | string)[];
type PrizeCat = { prizes?: { u?: PrizeArr; l?: PrizeArr } } | null | undefined;
/** ตัวเลขล้วน = เงินบาท (฿1,000) ส่วนข้อความอื่น (เช่น เหรียญทอง) แสดงตามที่พิมพ์ */
const prizeItem = (x: number | string | undefined): string => {
  const t = String(x ?? '').trim();
  if (!t || t === '0') return '';
  return /^\d+(\.\d+)?$/.test(t) ? `฿${Number(t).toLocaleString('th-TH')}` : t;
};
export const sumPrizes = (c?: PrizeCat): number =>
  [...(c?.prizes?.u || []), ...(c?.prizes?.l || [])].reduce<number>((s, x) => s + (/^\d+(\.\d+)?$/.test(String(x ?? '').trim()) ? Number(x) : 0), 0);
export function prizeText(c?: PrizeCat): string {
  const f = (a?: PrizeArr) => (a || []).map((x, i) => (prizeItem(x) ? `${i + 1}:${prizeItem(x)}` : '')).filter(Boolean).join(' ');
  const u = f(c?.prizes?.u), l = f(c?.prizes?.l);
  return [u && `รางวัล${l ? 'สายบน' : ''} ${u}`, l && `สายล่าง ${l}`].filter(Boolean).join(' · ');
}

export const clubKey = (r?: Registration | null): string => (r?.club || '').trim().toLowerCase();

/** แบ่งกลุ่มแบบงู แต่ไม่ให้ทีม/ก๊วนเดียวกันอยู่กลุ่มเดียวกัน (ถ้าเลี่ยงได้) */
export function clubGroups(regs: Registration[], G: number): string[][] {
  const cap = Math.ceil(regs.length / G);
  const groups: Registration[][] = Array.from({ length: G }, () => []);
  regs.forEach((r, i) => {
    const row = Math.floor(i / G);
    const pref = row % 2 === 0 ? i % G : G - 1 - (i % G);
    const k = clubKey(r);
    const clash = (g: Registration[]) => !!k && g.some((x) => clubKey(x) === k);
    const order = [pref, ...groups.map((_, gi) => gi).filter((gi) => gi !== pref).sort((a, b) => groups[a].length - groups[b].length || a - b)];
    const pick =
      order.find((gi) => groups[gi].length < cap && !clash(groups[gi])) ??
      order.find((gi) => groups[gi].length < cap) ??
      pref;
    groups[pick].push(r);
  });
  return groups.map((g) => g.map((r) => r.id));
}

const prizeArr = (a?: PrizeArr): string => {
  const v = (a || []).map((x) => prizeItem(x).replace(/^฿/, ''));
  while (v.length && !v[v.length - 1]) v.pop();
  if (!v.length) return '';
  return v.map((x) => x || '-').join(' / ');
};
/** เช่น "สายบน 8,000 / 4,000 / เหรียญทอง" (ตัวเลขล้วนเป็นบาท) */
export function prizeLines(c?: PrizeCat): string[] {
  const u = prizeArr(c?.prizes?.u), l = prizeArr(c?.prizes?.l);
  return [u && `${l ? 'สายบน' : 'รางวัล'} ${u}`, l && `สายล่าง ${l}`].filter(Boolean) as string[];
}

/** แมตช์ที่ได้บาย (จบแล้วแต่มีฝั่งว่าง) — ไม่นับเป็นแมตช์จริง */
export const isByeMatch = (m: { status: string; reg_a: string | null; reg_b: string | null }) => m.status === 'finished' && (!m.reg_a || !m.reg_b);

/** ทีมที่เข้าสายได้: สถานะ "ผ่าน" และชำระแล้ว (รุ่นที่ไม่มีค่าสมัครไม่ต้องชำระ) */
export function eligibleForBracket(r: Registration, cat?: { fee?: number; shuttle_fee?: number } | null): boolean {
  if (r.status !== 'confirmed') return false;
  return r.pay_status === 'paid' || catTotal(cat) === 0;
}

/** ขนาดสายน็อคเอาท์ที่ปัดขึ้นเป็นกำลังของ 2 */
export const bracketSize = (n: number): number => 2 ** Math.ceil(Math.log2(Math.max(2, n)));

/**
 * สลับทีมไม่ให้ทีมกลุ่มเดียวกันเจอกันรอบแรก (teams เรียงตามมือวาง: index = seed-1)
 * สลับกับทีมที่มือวางใกล้ที่สุดซึ่งไม่ทำให้เกิดคู่กลุ่มเดียวกันใหม่
 */
export function avoidSameGroupFirstRound(teams: string[], groupOf: Record<string, number | undefined>): string[] {
  const out = [...teams];
  const n = out.length;
  if (n < 4) return out;
  const order = seedOrder(bracketSize(n));
  const mate = (seed: number): number => {
    const i = order.indexOf(seed);
    return i % 2 === 0 ? order[i + 1] : order[i - 1];
  };
  const g = (seed: number) => (seed <= n ? groupOf[out[seed - 1]] : undefined);
  const clash = (a: number, b: number) => a <= n && b <= n && g(a) !== undefined && g(a) === g(b);
  for (let pass = 0; pass < 3; pass++) {
    let changed = false;
    for (let i = 0; i < order.length; i += 2) {
      const a = order[i];
      const b = order[i + 1];
      if (!clash(a, b)) continue;
      // ย้ายทีมที่มือวางต่ำกว่า (เลขมากกว่า) ออก
      const y = Math.max(a, b);
      const x = Math.min(a, b);
      const cands: number[] = [];
      for (let c = 1; c <= n; c++) if (c !== x && c !== y && c !== mate(y)) cands.push(c);
      cands.sort((p, q) => Math.abs(p - y) - Math.abs(q - y));
      for (const c of cands) {
        const gy = g(y);
        const gc = g(c);
        const cm = mate(c);
        const okY = !(gc !== undefined && gc === g(x));
        const okC = !(gy !== undefined && cm <= n && g(cm) === gy && cm !== y);
        if (okY && okC) {
          [out[y - 1], out[c - 1]] = [out[c - 1], out[y - 1]];
          changed = true;
          break;
        }
      }
    }
    if (!changed) break;
  }
  return out;
}

/* ---------- แผนรอบน็อคเอาท์ล่วงหน้า (ช่อง = อันดับในกลุ่ม) ---------- */
export const groupLetter = (i: number): string => String.fromCharCode(65 + i);

/** ช่องมือวางเริ่มต้นของสายน็อคเอาท์ จากขนาดของแต่ละกลุ่ม (sizes[i] = จำนวนทีมในกลุ่ม i) */
export function koDefaultTokens(sizes: number[], adv: number, fill: boolean): string[] {
  const out: string[] = [];
  for (let k = 1; k <= adv; k++) sizes.forEach((n, g) => { if (n >= k) out.push(`${groupLetter(g)}${k}`); });
  if (fill && out.length >= 2) {
    const size = bracketSize(out.length);
    const maxLen = Math.max(0, ...sizes);
    let lvl = adv + 1;
    while (out.length < size && lvl <= maxLen) {
      const cnt = sizes.filter((n) => n >= lvl).length;
      const take = Math.min(size - out.length, cnt);
      for (let j = 1; j <= take; j++) out.push(`*${lvl}:${j}`);
      if (take < cnt) break;
      lvl++;
    }
  }
  return out;
}

/** ช่องของสายล่าง (ตัวอย่าง): ทีมอันดับถัดจากที่เข้าสายบน ที่ยังไม่ได้อยู่ในสายบน */
export function koLowerTokens(sizes: number[], adv: number, upper: string[]): string[] {
  const used = new Set(upper);
  const maxLen = Math.max(0, ...sizes);
  const out: string[] = [];
  for (let lvl = adv + 1; lvl <= maxLen; lvl++) {
    const letters = sizes.map((n, g) => (n >= lvl ? g : -1)).filter((g) => g >= 0);
    const wild = upper.filter((t) => t.startsWith(`*${lvl}:`)).length;
    if (wild > 0) {
      const direct = letters.filter((g) => used.has(`${groupLetter(g)}${lvl}`)).length;
      for (let j = 1; j <= letters.length - direct - wild; j++) out.push(`~${lvl}:${j}`);
    } else {
      letters.forEach((g) => { const t = `${groupLetter(g)}${lvl}`; if (!used.has(t)) out.push(t); });
    }
  }
  return out;
}

/** ลำดับที่ผู้จัดกำหนดใช้ได้ไหม: ช่องจริงตรงกับค่าเริ่มต้นทุกช่อง (ลำดับต่างได้) และมีความยาวเท่าจำนวนทีม หรือเท่าขนาดสาย (มี BYE) */
export function validKoOrder(order: string[] | null | undefined, def: string[]): boolean {
  if (!order) return false;
  if (order.length !== def.length && order.length !== bracketSize(def.length)) return false;
  const real = order.filter((t) => t !== 'BYE');
  return real.length === def.length && new Set(real).size === real.length && real.every((t) => def.includes(t));
}

export function koTokenLabel(tok?: string): string {
  if (!tok || tok === 'BYE') return 'บาย';
  const lw = /^~(\d+):(\d+)$/.exec(tok);
  if (lw) return `อันดับ ${lw[1]} ที่เหลือ (${lw[2]})`;
  const m = /^([A-Z])(\d+)$/.exec(tok);
  if (m) return `อันดับ ${m[2]} กลุ่ม ${m[1]}`;
  const w = /^\*(\d+):(\d+)$/.exec(tok);
  if (w) return `อันดับ ${w[1]} ดีที่สุด (${w[2]})`;
  return tok;
}

/** จับคู่รอบแรกตามมือวาง (seed) จากรายการช่อง */
export function koPairs(tokens: string[]): Array<[string | undefined, string | undefined]> {
  const n = tokens.length;
  if (n < 2) return [];
  const order = seedOrder(bracketSize(n));
  const out: Array<[string | undefined, string | undefined]> = [];
  for (let i = 0; i < order.length; i += 2) {
    const at = (k: number) => { const t = k <= n ? tokens[k - 1] : undefined; return t === 'BYE' ? undefined : t; };
    out.push([at(order[i]), at(order[i + 1])]);
  }
  return out;
}

/** จำนวนทีมในแต่ละกลุ่ม (เรียงตามกลุ่ม) จากแมตช์รอบแบ่งกลุ่ม */
export function groupSizesOf(ms: Match[]): number[] {
  const g: Record<number, Set<string>> = {};
  ms.filter((m) => m.stage === 'group').forEach((m) => {
    const set = (g[m.group_no ?? 0] = g[m.group_no ?? 0] || new Set<string>());
    if (m.reg_a) set.add(m.reg_a);
    if (m.reg_b) set.add(m.reg_b);
  });
  return Object.keys(g).map(Number).sort((a, b) => a - b).map((k) => g[k].size);
}

/** แมตช์น็อคเอาท์ล่วงหน้า (สายบน + สายล่างถ้ามี) จากขนาดกลุ่มและจำนวนที่เข้ารอบ */
export function koPlaceholderRows(tid: string, cid: string, sizes: number[], adv: number, hasLower: boolean, order: string[] | null, fill: boolean, lowerOrder: string[] | null = null): Match[] {
  const def = koDefaultTokens(sizes, adv, fill);
  const okOrder = validKoOrder(order, def);
  const upper = okOrder ? order! : def;
  if (upper.filter((t) => t !== 'BYE').length < 2) return [];
  const tag = hasLower ? 'สายบน' : undefined;
  const out = buildKoPlaceholders(upper, { tournamentId: tid, categoryId: cid, stage: 'knockout', tag });
  if (hasLower) {
    const lowDef = koLowerTokens(sizes, adv, upper);
    const lower = validKoOrder(lowerOrder, lowDef) ? lowerOrder! : lowDef;
    if (lower.filter((t) => t !== 'BYE').length >= 2) out.push(...buildKoPlaceholders(lower, { tournamentId: tid, categoryId: cid, stage: 'lower', tag: 'สายล่าง' }));
  }
  return out;
}

/** ใส่ป้ายช่องใหม่ลงแมตช์เดิม (คงรหัส/เลขแมตช์/เวลา/สนาม) ถ้าขนาดสายเท่าเดิม ไม่เช่นนั้นใช้ของใหม่ทั้งหมด */
export function mergePlaceholders(fresh: Match[], old: Match[]): Match[] {
  const out: Match[] = [];
  for (const stage of ['knockout', 'lower'] as const) {
    const f = fresh.filter((m) => m.stage === stage);
    const o = old.filter((m) => m.stage === stage);
    if (!f.length) continue;
    const same = o.length === f.length && Math.max(...o.map((m) => m.round)) === Math.max(...f.map((m) => m.round));
    if (!same) { out.push(...f); continue; }
    const byKey = (arr: Match[]) => Object.fromEntries(arr.map((m) => [`${m.round}:${m.slot}`, m]));
    const ok = byKey(o);
    f.forEach((m) => {
      const e = ok[`${m.round}:${m.slot}`];
      const bye = m.status === 'finished';
      out.push({ ...e, round_label: m.round_label, label_a: m.label_a, label_b: m.label_b, status: m.status, ...(bye ? { match_no: null, scheduled_at: null, court: null } : {}), updated_at: new Date().toISOString() });
    });
  }
  return out;
}

/** เติมทีมจริงลงแมตช์น็อคเอาท์ที่สร้างล่วงหน้า (คงรหัส/เลขแมตช์/เวลา/สนามเดิม) ถ้าขนาดสายไม่ตรงให้ใช้สายใหม่ */
export function fillPlaceholders(fresh: Match[], old: Match[]): Match[] {
  if (!old.length || old.length !== fresh.length || Math.max(...old.map((m) => m.round)) !== Math.max(...fresh.map((m) => m.round))) return fresh;
  const ok = Object.fromEntries(old.map((m) => [`${m.round}:${m.slot}`, m]));
  const idMap: Record<string, string> = {};
  fresh.forEach((f) => { const e = ok[`${f.round}:${f.slot}`]; if (e) idMap[f.id] = e.id; });
  return fresh.map((f) => {
    const e = ok[`${f.round}:${f.slot}`];
    if (!e) return f;
    const bye = f.status === 'finished';
    return {
      ...f,
      id: e.id,
      next_match: f.next_match ? idMap[f.next_match] || f.next_match : null,
      label_a: null,
      label_b: null,
      ...(bye ? {} : { match_no: e.match_no, scheduled_at: e.scheduled_at, court: e.court }),
    };
  });
}

