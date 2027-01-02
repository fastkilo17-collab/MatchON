export type UserRole = 'organizer' | 'player' | 'referee';

export type TournamentStatus = 'soon' | 'open' | 'live' | 'closed' | 'draft' | 'announced' | 'finished';
export type CategoryKind = 'singles' | 'doubles';
export type CategoryGender = 'male' | 'female' | 'mixed' | 'open';
export type BracketFormat = 'knockout' | 'round_robin' | 'group_stage' | 'group_knockout' | 'swiss' | 'league';
export type RegStatus = 'pending' | 'confirmed' | 'waitlist' | 'rejected' | 'cancelled';
export type PayStatus = 'unpaid' | 'slip_sent' | 'paid' | 'rejected';
export type MatchStatus = 'scheduled' | 'live' | 'finished';
export type MatchStage = 'main' | 'group' | 'knockout' | 'lower' | 'swiss';
export type CourtStatus = 'available' | 'maintenance';

export type NavRoute =
  | 'dbinfo'
  | 'perms'
  | 'dashboard'
  | 'tournaments'
  | 'register'
  | 'my'
  | 'athletes'
  | 'brackets'
  | 'schedule'
  | 'courts'
  | 'live'
  | 'rules'
  | 'staff'
  | 'results'
  | 'reports'
  | 'settings'
  | 'home'
  | 'site'
  | 'me'
  | 'mine'
  | 'cats'
  | 'info'
  | 'roster'
  | 'models'
  | 'sponsors'
  | 'posters'
  | 'ranking'
  | 'admin';

export interface Tournament {
  archived_at?: string | null;
  archive_hold?: boolean;
  summary?: { total: number; live: number; pending: number; teams: number; archived_at?: string | null };
  id: string;
  slug: string;
  short_link?: string;
  /** ลิงก์ไลฟ์ของรายการ (ว่าง = ไม่แสดงปุ่มดูไลฟ์) */
  live_url?: string;
  name: string;
  venue: string;
  description: string;
  start_date: string;
  end_date: string;
  reg_deadline: string;
  reg_opens_at?: string;
  courts: number;
  status: TournamentStatus;
  promptpay_id: string;
  match_minutes: number;
  rest_minutes: number;
  organizer_id?: string;
  live_id?: string | null;
  poster?: string | null;
  posters?: string[];
  format_text?: string;
  rules_text?: string;
  notice?: string;
  /** ลูกขนไก่ที่ใช้แข่ง */
  shuttle?: string;
  /** ช่องทางติดต่อสอบถาม */
  contact?: string;
  /** รายการแนะนำ (ติดดาวโดยผู้ดูแลเว็บ) */
  featured?: boolean;
  is_test?: boolean;
  organizer_name?: string;
  province?: string;
}

export interface Category {
  id: string;
  tournament_id: string;
  name: string;
  kind: CategoryKind;
  gender: CategoryGender;
  level: string | null;
  age_min: number | null;
  age_max: number | null;
  max_teams: number;
  fee: number;
  shuttle_fee?: number;
  shuttle_qty?: number;
  /** รางวัลอันดับ 1-4 ของสายบน(u) และสายล่าง(l) เป็นข้อความอิสระ (ตัวเลขล้วน = เงินบาท) เช่น "เหรียญทอง" */
  prizes?: { u?: (number | string)[]; l?: (number | string)[] };
  format: BracketFormat;
  best_of: number;
  points: number;
  cap: number;
  deuce: boolean;
  play_two?: boolean;
  rule_group?: string | null;
  rule_ko?: string | null;
}

export interface Registration {
  id: string;
  tournament_id: string;
  category_id: string;
  club: string;
  p1_name: string;
  p1_nick: string;
  p1_phone: string;
  p1_year?: number | null;
  p1_photo?: string | null;
  p1_display_photo?: string | null;
  p1_history?: string;
  p1_video?: string;
  p2_name?: string;
  p2_nick?: string;
  p2_phone?: string;
  p2_year?: number | null;
  p2_photo?: string | null;
  p2_display_photo?: string | null;
  p2_history?: string;
  p2_video?: string;
  edit_token?: string;
  reg_open?: boolean;
  status: RegStatus;
  pay_status: PayStatus;
  note?: string;
  video_url?: string;
  seed: number | null;
  is_mine?: boolean;
  /** เลขใบสมัคร (รันต่อกันทั้งระบบ) */
  reg_no?: number | null;
  slip_path?: string | null;
  created_at: string;
}

export interface Match {
  id: string;
  tournament_id: string;
  category_id: string;
  match_no: number | null;
  round: number;
  round_label: string;
  slot: number;
  stage: MatchStage;
  group_no?: number;
  reg_a: string | null;
  reg_b: string | null;
  /** ป้ายช่องของแมตช์น็อคเอาท์ที่สร้างล่วงหน้า เช่น "A1" "*3:1" (ว่างเมื่อมีทีมจริงแล้ว) */
  label_a?: string | null;
  label_b?: string | null;
  status: MatchStatus;
  court: number | null;
  scheduled_at: string | null;
  sets: [number, number][];
  cur_a: number;
  cur_b: number;
  winner: string | null;
  next_match: string | null;
  next_slot: 'a' | 'b' | null;
  updated_at: string;
}

export interface Court {
  id: string;
  tournament_id: string;
  no: number;
  name: string;
  status: CourtStatus;
  /** คิวแมตช์ถัดไปที่จะถูกเรียกลงสนามอัตโนมัติเมื่อสนามว่าง (id แมตช์ เรียงตามลำดับ) */
  queue?: string[];
  /** ลิงก์ไลฟ์ประจำสนาม */
  live_url?: string | null;
}

/** แผนรอบน็อคเอาท์ล่วงหน้า: แสดงให้นักกีฬาเห็นว่าอันดับของกลุ่มไหนจะไปเจอกัน และผู้จัดกำหนดเองได้ */
export interface KoPlan {
  show: boolean;
  fill?: boolean;
  /** รายการช่องเรียงตามมือวาง 1..N เช่น "A1","B2","*3:1" (ว่าง = ใช้ค่าเริ่มต้น) */
  order?: string[] | null;
  /** แสดงตัวอย่างสายล่างให้นักกีฬาเห็น */
  lower_show?: boolean;
  /** ช่องสายล่างเรียงตามมือวาง (มี "BYE" ได้; ว่าง = ค่าเริ่มต้น) */
  lower_order?: string[] | null;
}

export interface BracketMeta {
  tournament_id: string;
  category_id: string;
  format: BracketFormat;
  groups: number;
  advance: number;
  seeded: boolean;
  locked: boolean;
  has_lower?: boolean;
  ko_plan?: KoPlan | null;
}

export interface RulePreset {
  id: string;
  tournament_id: string;
  name: string;
  best_of: number;
  points: number;
  deuce: boolean;
  cap: number;
  play_two?: boolean;
  win_pts?: number;
  draw_pts?: number;
  loss_pts?: number;
  /** คะแนนหลังจบแมตช์แยกตามผลเซต (คีย์ "เซตที่เราชนะ-เซตที่คู่แข่งชนะ" เช่น "2-1") */
  set_pts?: Record<string, number> | null;
}

export interface Referee {
  id: string;
  tournament_id: string;
  name: string;
  phone: string;
  court_no: number | null;
}

export interface NotificationItem {
  id: string;
  tournament_id: string;
  registration_id: string;
  kind: 'opening' | 'schedule' | 'approval' | 'payment' | 'result';
  title: string;
  body: string;
  created_at: string;
  read: boolean;
}

export interface MatchONState {
  role: UserRole;
  activeTid: string;
  tournaments: Tournament[];
  categories: Category[];
  registrations: Registration[];
  matches: Match[];
  courts: Court[];
  brackets: BracketMeta[];
  rules: RulePreset[];
  referees: Referee[];
  notifications: NotificationItem[];
}
