import { sb as openingDb } from '../lib/supabase';
import React, { useEffect, useState } from 'react';
import { Bell } from 'lucide-react';
import {
  ShieldCheck,
  Activity,
  BarChart3,
  CalendarDays,
  ClipboardCheck,
  Edit3,
  ListChecks,
  GitBranch,
  LayoutDashboard,
  Database,
  MapPin,
  Menu,
  Plus,
  Scale,
  Settings,
  Ticket,
  Trophy,
  UserCheck,
  Users,
  UserRound,
  X,
  Sparkles,
  Award,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useMatchON } from '../context/MatchONContext';
import { BracketBanner, CourtTitle } from './CourtDesign';
import { AccountBox } from './AuthDialog';
import { ScrollLock } from '../lib/scrollLock';
import type { NavRoute, UserRole } from '../types/matchon';
import { ToastStack, ResponsiveSheet } from './UiKit';
import { HelpAlerts } from './HelpAlerts';
import { fmtDate, fmtTime, teamName } from '../utils/bracket';

export interface NavItem {
  id: NavRoute;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  group: 'main' | 'manage' | 'arena' | 'info';
  roles: UserRole[];
  adminOnly?: boolean;
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'ภาพรวมระบบ', shortLabel: 'ภาพรวม', icon: LayoutDashboard, group: 'main', roles: ['organizer'], adminOnly: true },
  { id: 'home', label: 'หน้าหลักรายการ', shortLabel: 'หน้าหลัก', icon: LayoutDashboard, group: 'main', roles: ['organizer', 'player', 'referee'] },
  { id: 'tournaments', label: 'รายการแข่งขัน', shortLabel: 'รายการ', icon: Trophy, group: 'main', roles: ['organizer', 'player', 'referee'] },
  { id: 'me', label: 'ข้อมูลของฉัน', shortLabel: 'ข้อมูลฉัน', icon: UserRound, group: 'main', roles: ['player', 'organizer', 'referee'] },
  { id: 'my', label: 'การสมัครของฉัน', shortLabel: 'ของฉัน', icon: Ticket, group: 'main', roles: ['player', 'organizer'] },

  { id: 'mine', label: 'รายการของฉัน', shortLabel: 'ของฉัน', icon: Trophy, group: 'manage', roles: ['organizer'] },
  { id: 'info', label: 'ข้อมูลรายการ', shortLabel: 'ข้อมูล', icon: Edit3, group: 'manage', roles: ['organizer'] },
  { id: 'cats', label: 'จัดการรุ่นการแข่งขัน', shortLabel: 'รุ่น', icon: ListChecks, group: 'manage', roles: ['organizer'] },
  { id: 'athletes', label: 'นักกีฬา', shortLabel: 'นักกีฬา', icon: Users, group: 'main', roles: ['organizer', 'player', 'referee'] },
  { id: 'sponsors', label: 'สปอนเซอร์', shortLabel: 'สปอนเซอร์', icon: Award, group: 'manage', roles: ['organizer'] },
  { id: 'models', label: 'โมเดลนักกีฬา', shortLabel: 'โมเดล', icon: Sparkles, group: 'main', roles: ['organizer', 'player', 'referee'] },
  { id: 'brackets', label: 'สายแข่งขัน', shortLabel: 'สายแข่งขัน', icon: GitBranch, group: 'manage', roles: ['organizer', 'player', 'referee'] },
  { id: 'schedule', label: 'ตารางการแข่งขัน', shortLabel: 'ตารางแข่งขัน', icon: CalendarDays, group: 'manage', roles: ['organizer', 'player', 'referee'] },

  { id: 'courts', label: 'จัดการสนาม', shortLabel: 'สนาม', icon: MapPin, group: 'arena', roles: ['organizer', 'referee'] },
  { id: 'live', label: 'Live Score', shortLabel: 'คะแนนสด', icon: Activity, group: 'arena', roles: ['organizer', 'player', 'referee'] },
  { id: 'staff', label: 'จัดการ Staff', shortLabel: 'Staff', icon: ShieldCheck, group: 'arena', roles: ['organizer'] },
  { id: 'rules', label: 'จัดการกติกา', shortLabel: 'กติกา', icon: Scale, group: 'arena', roles: ['organizer', 'referee'] },

  { id: 'ranking', label: 'อันดับ MatchON', shortLabel: 'อันดับ', icon: Award, group: 'info', roles: ['organizer', 'player', 'referee'] },
  { id: 'results', label: 'ผลการแข่งขัน', shortLabel: 'ผลแข่ง', icon: Trophy, group: 'info', roles: ['organizer', 'player', 'referee'] },
  { id: 'reports', label: 'รายงานและสถิติ', shortLabel: 'รายงาน', icon: BarChart3, group: 'info', roles: ['organizer'] },
  { id: 'perms', label: 'จัดการสิทธิ์', shortLabel: 'สิทธิ์', icon: ShieldCheck, group: 'info', roles: ['organizer', 'player', 'referee'], adminOnly: true },
  { id: 'dbinfo', label: 'ข้อมูลDB', shortLabel: 'ข้อมูลDB', icon: Database, group: 'info', roles: ['organizer', 'player', 'referee'], adminOnly: true },
  { id: 'settings', label: 'โปรไฟล์ & บัญชี', shortLabel: 'โปรไฟล์', icon: Settings, group: 'info', roles: ['organizer', 'player', 'referee'] },
];

const ROLE_META: Record<UserRole, { label: string; short: string }> = {
  organizer: { label: 'ผู้จัดการแข่งขัน', short: 'ผู้จัด' },
  player: { label: 'นักกีฬา / ผู้ชม', short: 'นักกีฬา' },
  referee: { label: 'กรรมการสนาม', short: 'กรรมการ' },
};

const GROUP_TITLES: Record<NavItem['group'], string> = {
  main: 'เมนูหลัก',
  manage: 'จัดการแข่งขัน',
  arena: 'สนามและคะแนนสด',
  info: 'ผลลัพธ์และระบบ',
};

/** กระดิ่งแจ้งเตือน: จำเวลาที่เปิดอ่านล่าสุดไว้ในเครื่อง */
function NotificationBell({ dark = false }: { dark?: boolean }) {
  const { state, isAdmin, isManagerOf, activeTournament, navigate, profile } = useMatchON();
  const [alerts, setAlerts] = useState<typeof state.notifications>([]);
  useEffect(() => {
    let active = true;
    setAlerts([]);
    if (!profile) return;
    const refresh = async () => {
      if (document.hidden) return;
      const { data } = await openingDb.from('opening_watches').select('tournament_id,notified_at')
        .not('notified_at','is',null).order('notified_at',{ascending:false}).limit(50);
      if (active && data) setAlerts(data.map(r => ({
        id: 'opening-' + r.tournament_id, registration_id: '', tournament_id: r.tournament_id,
        kind: 'opening', created_at: r.notified_at, read: false, title: 'เปิดรับสมัครแล้ว', body: 'แตะเพื่อดูรายการแข่งขัน',
      })));
    };
    void refresh();
    const timer = window.setInterval(refresh, 30000);
    document.addEventListener('visibilitychange', refresh);
    return () => { active = false; clearInterval(timer); document.removeEventListener('visibilitychange', refresh); };
  }, [profile?.id]);
  const [open, setOpen] = useState(false);
  const KEY = 'matchon.notifSeen';
  const [seen, setSeen] = useState<number>(() => {
    try { return Number(localStorage.getItem(KEY)) || 0; } catch { return 0; }
  });
  // ล้างเฉพาะในเครื่องนี้ (ไม่ลบข้อมูลจริงในระบบ)
  const CLR = 'matchon.notifCleared';
  const [cleared, setCleared] = useState<{ at: number; ids: string[] }>(() => {
    try { return JSON.parse(localStorage.getItem(CLR) || '') || { at: 0, ids: [] }; } catch { return { at: 0, ids: [] }; }
  });
  const saveCleared = (v: { at: number; ids: string[] }) => {
    setCleared(v);
    try { localStorage.setItem(CLR, JSON.stringify(v)); } catch { /* ignore */ }
  };
  const seenKey = new Set<string>();
  // ผู้จัด/staff: เห็นเฉพาะรายการที่เปิดอยู่ (ที่ตัวเองดูแล) และใบสมัครของตัวเอง
  const regById = new Map(state.registrations.map((r) => [r.id, r]));
  const relevant = state.notifications.filter((n) => isAdmin || !!regById.get(n.registration_id)?.is_mine || (n.tournament_id === activeTournament?.id && isManagerOf(n.tournament_id)));
  const tName = (id: string) => state.tournaments.find((t) => t.id === id)?.name || '';
  const catLabel = (regId: string) => {
    const name = state.categories.find((c) => c.id === regById.get(regId)?.category_id)?.name;
    return name ? ` : รุ่น ${name.replace(/^รุ่น\s*/, '')}` : '';
  };
  // ข้อความเก่าที่บันทึกไว้แล้ว: แสดงเป็นข้อความใหม่เฉพาะใบสมัครที่ชำระแล้ว
  const bodyOf = (n: { body: string; registration_id: string }) =>
    n.body === 'ผู้จัดอนุมัติใบสมัครของคุณเรียบร้อยแล้ว' && regById.get(n.registration_id)?.pay_status === 'paid'
      ? 'ชำระเงินเรียบร้อย ผู้จัดยืนยันสิทธิ์เข้าแข่งขันแล้วค่ะ' : n.body;
  const list = [...relevant, ...alerts.filter(n => tName(n.tournament_id))].filter((n) => new Date(n.created_at).getTime() > cleared.at && !cleared.ids.includes(n.id)).sort((a, b) => (b.created_at || '').localeCompare(a.created_at || '')).filter((n) => {
    // แจ้งเตือนเดียวกันที่ส่งให้ทั้ง 2 ทีม (ผู้จัดเห็นทั้งคู่) แสดงเพียงข้อความเดียว
    const k = `${n.tournament_id}|${n.title}|${n.body}|${(n.created_at || '').slice(0, 19)}`;
    if (seenKey.has(k)) return false;
    seenKey.add(k);
    return true;
  }).slice(0, 50);
  const unread = list.filter((n) => new Date(n.created_at).getTime() > seen).length;
  const openIt = () => {
    setOpen(true);
    const now = Date.now();
    setSeen(now);
    try { localStorage.setItem(KEY, String(now)); } catch { /* ignore */ }
  };
  return (
    <>
      <button type="button" onClick={openIt} aria-label="การแจ้งเตือน" title="การแจ้งเตือน" className={`relative shrink-0 w-10 h-10 rounded-full grid place-items-center transition-colors ${dark ? 'text-white hover:bg-white/10' : 'bg-slate-100 hover:bg-blue-50 text-slate-600 hover:text-blue-700'}`}>
        <Bell className="w-5 h-5" />
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold grid place-items-center tabular-nums">{unread > 9 ? '9+' : unread}</span>
        )}
      </button>
      <ResponsiveSheet open={open} onClose={() => setOpen(false)} title="การแจ้งเตือน" subtitle={list.length ? `ล่าสุด ${list.length} รายการ` : undefined}>
        {list.length > 0 && (
          <div className="flex justify-end -mt-1 mb-1">
            <button type="button" onClick={() => saveCleared({ at: Date.now(), ids: [] })} className="min-h-[36px] px-3 rounded-lg text-xs font-semibold text-red-600 hover:bg-red-50">ล้างทั้งหมด</button>
          </div>
        )}
        {list.length ? (
          <ul className="divide-y divide-slate-100">
            {list.map((n) => (
              <li key={n.id} className="py-3 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900">{n.title}</div>
                  <div className="text-xs text-slate-600 mt-0.5 break-words">{n.kind === 'opening' ? <button className="text-blue-700 font-bold py-1" onClick={() => { setOpen(false); navigate('home', { regTid: n.tournament_id }); }}>{n.body}</button> : bodyOf(n)}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5 break-words">{[tName(n.tournament_id), regById.get(n.registration_id) && teamName(regById.get(n.registration_id)!)].filter(Boolean).join(' · ')}{catLabel(n.registration_id)}</div>
                </div>
                <span className="text-[11px] text-slate-400 tabular-nums shrink-0 text-right">{fmtDate(n.created_at)}<br />{fmtTime(n.created_at)}</span>
                <button type="button" aria-label="ลบข้อความนี้" onClick={() => saveCleared({ ...cleared, ids: [...cleared.ids, n.id] })} className="shrink-0 w-8 h-8 grid place-items-center rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50">✕</button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="py-10 text-center text-sm text-slate-400">ยังไม่มีการแจ้งเตือน</div>
        )}
      </ResponsiveSheet>
    </>
  );
}

const pageTitles: Partial<Record<NavRoute, string>> = {
  home: 'หน้าหลักรายการ',
  mine: 'รายการของฉัน',
  info: 'ข้อมูลรายการ',
  cats: 'จัดการรุ่นการแข่งขัน',
  athletes: 'จัดการนักกีฬาและใบสมัคร',
  roster: 'จัดการนักกีฬาและใบสมัคร',
  models: 'โมเดลนักกีฬา',
  sponsors: 'สปอนเซอร์',
  brackets: 'สายการแข่งขัน',
  schedule: 'ตารางการแข่งขัน',
  staff: 'จัดการทีมงานและกรรมการ',
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const { state, route, navigate, activeTournament, toasts, profile, isAdmin, isManagerOf, can, menuAllowed, loading, permsReady } = useMatchON();
  const [menuOpen, setMenuOpen] = useState(false);
  const [acctOpen, setAcctOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => { try { return localStorage.getItem('matchon.side') === '1'; } catch { return false; } });
  const toggleSide = () => setCollapsed((c) => { const n = !c; try { localStorage.setItem('matchon.side', n ? '1' : '0'); } catch { /* ignore */ } return n; });

  const courtView = (route === 'dashboard' && isAdmin) || (route === 'courts' || route === 'live') && !!activeTournament;
  const athleteView = route === 'athletes' || route === 'roster';
  const athleteSummary = athleteView && !!activeTournament && isManagerOf(activeTournament.id);
  const pageTitle = athleteView && !athleteSummary
    ? 'รายชื่อนักกีฬาที่สมัคร'
    : pageTitles[route];
  const role = state.role;
  const visibleItems = NAV_ITEMS.filter((item) => (!item.adminOnly || isAdmin) && (item.id === 'ranking' || isAdmin || (item.roles.includes(role) && menuAllowed(item.id, item.roles.includes('organizer'), item.roles.includes('player')))));
  const currentMeta = NAV_ITEMS.find((item) => item.id === route);
  // หน้าที่สิทธิ์ปัจจุบันไม่เห็น (เช่น สลับไปรายการที่ไม่มีชื่อเป็นทีมงาน) -> กลับหน้าหลักรายการ
  useEffect(() => {
    if (loading || !permsReady) return; // ยังไม่รู้สิทธิ์ (เพิ่งรีเฟรช) อย่าเด้งออกจากหน้า
    if (route !== 'home' && NAV_ITEMS.some((n) => n.id === route) && !visibleItems.some((n) => n.id === route)) navigate('home', { replace: true });
  }, [route, loading, permsReady, visibleItems.map((n) => n.id).join(',')]); // eslint-disable-line react-hooks/exhaustive-deps

  const primaryBottomIds: NavRoute[] =
    role === 'organizer'
      ? [isAdmin ? 'dashboard' : 'home', 'courts', 'live', 'schedule']
      : role === 'referee'
        ? ['live', 'courts', 'schedule', 'results']
        : ['home', 'brackets', 'live', 'schedule'];

  const bottomTabs = primaryBottomIds
    .map((id) => NAV_ITEMS.find((item) => item.id === id))
    .filter(Boolean) as NavItem[];


  const handleNav = (id: NavRoute) => {
    navigate(id);
    setMenuOpen(false);
  };

  return (
    <div className={`min-h-dvh text-slate-900 flex flex-col md:flex-row ${courtView || ['brackets', 'rules', 'ranking', 'reports', 'results', 'dbinfo'].includes(route) ? 'court-view bg-[#edf2fa]' : 'bg-slate-50'}`}>
      {/* Desktop Bright Light Sidebar */}
      <aside className={`hidden md:flex md:flex-col ${collapsed ? 'md:w-[68px]' : 'md:w-56 xl:w-64'} transition-[width] duration-200 md:shrink-0 side-dark bg-white border-r border-slate-200 sticky top-0 h-dvh noprint overflow-hidden`}>
        <div className={`h-16 flex items-center border-b border-slate-100 shrink-0 ${collapsed ? 'justify-center px-0' : 'justify-between px-4 gap-2'}`}>
          {!collapsed && (
            <button type="button" onClick={() => handleNav('site')} className="flex items-center gap-2.5 min-w-0" aria-label="MatchON">
              <img src={`${import.meta.env.BASE_URL}img/matchon-wordmark.png`} alt="MatchON Badminton Platform" className="h-9 w-auto object-contain" />
            </button>
          )}
          <button type="button" onClick={toggleSide} aria-label={collapsed ? 'ขยายเมนู' : 'ย่อเมนู'} title={collapsed ? 'ขยายเมนู' : 'ย่อเมนู'} className="shrink-0 w-9 h-9 rounded-xl grid place-items-center text-slate-500 hover:bg-slate-100"><Menu className="w-5 h-5" /></button>
        </div>

        <nav className={`flex-1 overflow-y-auto overflow-x-hidden py-4 space-y-5 ${collapsed ? 'px-2' : 'px-3'}`}>
          {(['main', 'manage', 'arena', 'info'] as const).map((groupKey) => {
            const items = visibleItems.filter((i) => i.group === groupKey);
            if (!items.length) return null;
            return (
              <div key={groupKey}>
                {collapsed ? <div className="mx-3 mb-1.5 border-t border-slate-100" /> : <div className="px-3 mb-1.5 text-[11px] font-semibold text-slate-400 tracking-wide">
                  {GROUP_TITLES[groupKey]}
                </div>}
                <div className="space-y-0.5">
                  {items.map((item) => {
                    const Icon = item.icon;
                    const active = route === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleNav(item.id)}
                        title={collapsed ? item.label : undefined}
                        className={`w-full flex items-center ${collapsed ? 'justify-center px-0' : 'gap-3 px-3'} py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-blue-50 text-blue-700 font-semibold'
                            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                        }`}
                      >
                        <Icon className={`w-[18px] h-[18px] shrink-0 ${active ? 'text-blue-600' : 'text-slate-400'}`} />
                        {!collapsed && <span className="truncate">{item.label}</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Compact Sticky Top Header (56px mobile, 64px desktop) */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 bg-[#061d39] px-3 sm:gap-3 sm:px-4 md:h-16 lg:px-8 noprint">
          <button type="button" aria-label="MatchON" onClick={() => handleNav('site')} className="flex min-h-10 shrink-0 items-center">
            <span className="relative mr-1.5 -skew-x-12 font-display text-[23px] max-[360px]:text-[20px] font-extrabold leading-none text-white">
              <svg aria-hidden="true" viewBox="0 0 56 17" className="absolute -right-2 -top-3 w-12">
                <path d="M0 16Q17 2 40 5L40 7Q18 5 0 16M11 16Q25 9 41 10L41 13Q26 10 11 16" fill="#f5cc72" />
                <path d="M42 1L51 8L43 12ZM52 8a2.5 2.5 0 1 1 0 5a2.5 2.5 0 1 1 0-5" fill="white" />
              </svg>
              Match<span className="text-[#f5cc72]">ON</span>
            </span>
          </button>
          {!pageTitle && <h1 className="sr-only">{currentMeta?.label || 'MatchON'}</h1>}
          <div className="flex min-w-0 flex-1 items-center justify-end gap-2 lg:gap-3">
            {activeTournament && (
              <button type="button" onClick={() => handleNav('home')} title={activeTournament.name}
                className="min-h-10 min-w-0 max-w-[300px] flex-1 rounded-xl bg-white/10 px-1.5 text-xs font-semibold text-white hover:bg-white/20 sm:text-sm">
                <span className="line-clamp-2 leading-tight [overflow-wrap:anywhere]">{activeTournament.name}</span>
              </button>
            )}
            {profile && <NotificationBell dark />}
            {profile && (
              <button type="button" onClick={() => { if (window.matchMedia('(min-width: 768px)').matches) setAcctOpen(true); else handleNav('settings'); }} aria-label="บัญชีของฉัน" title={profile.display_name || 'โปรไฟล์'} className="shrink-0 w-10 h-10 rounded-full overflow-hidden ring-2 ring-white shadow bg-blue-100 grid place-items-center text-sm font-bold text-blue-700">
                {profile.avatar_url ? (
                  <img src={profile.avatar_url} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                ) : (
                  <span>{[...(profile.display_name || profile.email || '?')][0]}</span>
                )}
              </button>
            )}

            {!profile && (
              <button type="button" onClick={() => setAcctOpen(true)} className="hidden md:inline-flex items-center min-h-[40px] px-3.5 rounded-xl bg-blue-50 text-blue-700 text-sm font-semibold hover:bg-blue-100 whitespace-nowrap shrink-0">เข้าสู่ระบบ</button>
            )}

            {/* Mobile Quick Role Switcher */}
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              title="บัญชีผู้ใช้"
              className={`md:hidden min-h-[40px] px-3 rounded-xl bg-blue-50 text-blue-700 text-xs font-semibold hover:bg-blue-100 transition-colors whitespace-nowrap shrink-0 ${profile ? 'hidden' : ''}`}
            >
              {profile ? '' : 'เข้าสู่ระบบ'}
            </button>

            {/* Desktop Single Primary CTA */}
            {role === 'organizer' ? (
              <button
                type="button"
                onClick={() => handleNav('tournaments')}
                className="hidden md:inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 shadow-sm shadow-blue-600/15"
              >
                <Plus className="w-4 h-4" />
                <span>จัดการรายการ</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => activeTournament && activeTournament.status !== 'open' ? navigate('tournaments', { filter: 'open' }) : handleNav('register')}
                className="hidden md:inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 shadow-sm shadow-blue-600/15"
              >
                <ClipboardCheck className="w-4 h-4" />
                <span>สมัครแข่งขัน</span>
              </button>
            )}
          </div>
        </header>

        {/* Page Container */}
        <main className={`flex-1 w-full max-w-7xl mx-auto md:px-8 pb-24 md:pb-10 ${courtView ? 'bg-[#edf2fa] px-2.5 md:pt-6' : 'px-4 sm:px-6 pt-4 sm:pt-6'}`}>
          {pageTitle && !(athleteView && activeTournament && !athleteSummary) && (
            <div className={`-mx-4 -mt-4 overflow-hidden px-2.5 sm:-mx-6 sm:-mt-6 md:mx-0 md:mt-0 noprint ${athleteSummary ? 'md:rounded-t-2xl' : route === 'schedule' ? 'mb-2.5 md:rounded-2xl' : 'mb-4 md:rounded-2xl'}`}>
              {route === 'brackets' ? <BracketBanner manager={state.role === 'organizer' && can('bracket')} /> : <CourtTitle title={pageTitle} />}
            </div>
          )}
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar (Fixed 64px + safe-area) */}
      <nav
        aria-label="เมนูหลักบนมือถือ"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe noprint"
      >
        <div className="grid grid-cols-5 items-center h-16 px-1">
          {bottomTabs.map((item) => {
            const Icon = item.icon;
            const active = route === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`flex flex-col items-center justify-center min-h-[48px] px-1 rounded-xl transition-colors ${
                  active ? (courtView ? 'bg-blue-50 text-blue-700' : 'text-blue-600') : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <Icon className={`w-5 h-5 ${active ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
                <span className={`text-[10.5px] mt-1 leading-none whitespace-nowrap ${active ? 'font-semibold' : 'font-medium'}`}>
                  {item.shortLabel}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="เปิดเมนูทั้งหมด"
            className={`flex flex-col items-center justify-center min-h-[48px] px-1 rounded-xl transition-colors ${
              menuOpen ? 'text-blue-600' : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            <Menu className="w-5 h-5 stroke-[2]" />
            <span className="text-[10.5px] mt-1 leading-none font-medium whitespace-nowrap">เมนูทั้งหมด</span>
          </button>
        </div>
      </nav>

      {/* ลิ้นชักบัญชีผู้ใช้ (เดสก์ท็อป/แท็บเล็ต) */}
      <AnimatePresence>
        {acctOpen && (
          <div className="hidden md:block fixed inset-0 z-50 overscroll-contain">
            <ScrollLock />
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }} onClick={() => setAcctOpen(false)} className="absolute inset-0 bg-slate-900/35 backdrop-blur-[2px]" />
            <motion.aside initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }} className="absolute right-0 top-0 h-full w-[340px] max-w-[90vw] bg-white shadow-2xl flex flex-col">
              <div className="h-16 px-5 border-b border-slate-100 flex items-center justify-between shrink-0">
                <h2 className="font-display font-bold text-base text-slate-900">บัญชีของฉัน</h2>
                <button type="button" onClick={() => setAcctOpen(false)} aria-label="ปิด" className="w-10 h-10 grid place-items-center rounded-xl text-slate-500 hover:bg-slate-100"><X className="w-5 h-5" /></button>
              </div>
              <div className="p-5 overflow-y-auto overscroll-contain"><AccountBox onDone={() => setAcctOpen(false)} /></div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Mobile Full Menu Bottom Sheet */}
      <AnimatePresence>
        {menuOpen && (
          <div className="md:hidden fixed inset-0 z-50 flex items-end overscroll-contain">
            <ScrollLock />
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={() => setMenuOpen(false)}
              className="fixed inset-0 bg-slate-900/35 backdrop-blur-[2px]"
            />
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 w-full max-h-[85dvh] flex flex-col bg-white rounded-t-3xl shadow-2xl overflow-hidden"
            >
              <div className="pt-2.5 pb-1 flex justify-center shrink-0">
                <div className="w-10 h-1.5 rounded-full bg-slate-300" />
              </div>

              <div className="px-5 py-3 border-b border-slate-100 flex items-center justify-between gap-3">
                <div>
                  <h2 className="font-display font-bold text-base text-slate-900">เมนูทั้งหมด</h2>
                  <p className="text-xs text-slate-500">เลือกฟังก์ชันที่ต้องการใช้งาน</p>
                </div>
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  aria-label="ปิดเมนู"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {!profile && <div className="px-5 py-3 bg-slate-50 border-b border-slate-100"><AccountBox onDone={() => setMenuOpen(false)} /></div>}

              <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5 pb-safe">
                {(['main', 'manage', 'arena', 'info'] as const).map((groupKey) => {
                  const items = visibleItems.filter((i) => i.group === groupKey);
                  if (!items.length) return null;
                  return (
                    <div key={groupKey}>
                      <div className="text-xs font-semibold text-slate-400 mb-2">
                        {GROUP_TITLES[groupKey]}
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        {items.map((item) => {
                          const Icon = item.icon;
                          const active = route === item.id;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => handleNav(item.id)}
                              className={`flex items-center gap-2.5 px-3.5 py-3 min-h-[48px] rounded-xl border text-left text-sm font-medium transition-colors ${
                                active
                                  ? 'bg-blue-50 border-blue-200 text-blue-700 font-semibold'
                                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                              }`}
                            >
                              <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-blue-600' : 'text-slate-400'}`} />
                              <span className="truncate">{item.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <ToastStack toasts={toasts} />
      <HelpAlerts />
    </div>
  );
}
