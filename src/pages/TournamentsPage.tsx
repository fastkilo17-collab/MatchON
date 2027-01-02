import React, { useState } from 'react';
import {
  ArrowLeft,
  CalendarDays,
  Check,
  Edit3,
  MapPin,
  Plus,
  Search,
  Trash2,
  Flag,
  Trophy,
  Users,
} from 'lucide-react';
import { useCatalogState, useCatalogView } from '../lib/catalogView';
import { TournamentInfo, type InfoSection } from '../components/TournamentInfo';
import { useMatchON } from '../context/MatchONContext';
import type { BracketFormat, Category, CategoryGender, CategoryKind, Tournament, TournamentStatus } from '../types/matchon';
import {
  baht,
  CATEGORY_PRESETS,
  fmtRange,
  FORMAT_TH,
  GENDER_TH,
  KIND_TH,
  catTotal,
  shuttleText,
  prizeText,
  prizeLines,
} from '../utils/bracket';
import { CategoryInfo } from '../components/CategoryInfo';
import { tourStage, byNearestDate } from '../utils/bracket';
import { PosterHeader, RegMeter, TourButtons, CatLine } from '../components/TourCard';
import { ResponsiveSheet, ShareButton } from '../components/UiKit';
import { cleanShort, shortError } from '../lib/shortLink';
import { cleanLiveUrl } from '../lib/liveUrl';
import { OrganizerLink, orgKey } from '../components/Organizer';
import { UserPicker } from '../components/UserPicker';
import { PageTabs } from '../components/PageTabs';
import { TH_PROVINCES, monthKey, monthLabel } from '../lib/posterBoard';
import { resizeImage, photoUrl, sb } from '../lib/supabase';
import { offloadPosters } from '../lib/tposters';

const PAGE_SIZE = 20;
type StatusFilter = 'all' | 'archive' | TournamentStatus;

export type TournamentsMode = 'list' | 'mine' | 'cats' | 'info';

export function TournamentsPage({ mode = 'list' }: { mode?: TournamentsMode } = {}) {
  const {
    state,
    profile,
    isAdmin,
    canCreate,
    createTournament,
    routeParam,
    can,
    isManagerOf,
    toggleFeatured,
    activeTournament,
    setActiveTid,
    navigate,
    saveTournament,
    toggleTournamentStatus,
    deleteTournament,
    saveCategory,
    assignCategoryRule,
    deleteCategory,
    toast,
  } = useMatchON();

  const isOrganizer = state.role === 'organizer';
  const { values, stripRef } = useCatalogView(mode === 'list' ? 'tournaments' : null);
  const [q, setQ] = useCatalogState(values, 'q', '');
  const [ruleCat, setRuleCat] = useState<Category | null>(null);
  const [ruleForm, setRuleForm] = useState({ best_of: 3, points: 21, cap: 30, deuce: true });
  const [mon, setMon] = useCatalogState(values, 'mon', '');
  const [stFilter, setStFilter] = useCatalogState<StatusFilter>(values, 'stFilter', 'all');
  const [prov, setProv] = useCatalogState(values, 'prov', '');
  const [page, setPage] = useCatalogState(values, 'page', 0);
  const gridRef = React.useRef<HTMLDivElement>(null);

  // Tournament modal state
  const [tSheetOpen, setTSheetOpen] = useState(false);
  const [editPart, setEditPart] = useState<InfoSection>('general');
  const [infoTid, setInfoTid] = useState<string | null>(null);
  const [editingT, setEditingT] = useState<Tournament | null>(null);
  const [organizerQ, setOrganizerQ] = useState('');
  const [savingT, setSavingT] = useState(false);
  const [scheduled, setScheduled] = useState(false);
  const [opensAt, setOpensAt] = useState('');
  const [tForm, setTForm] = useState({
    name: '',
    venue: '',
    province: '',
    description: '',
    start_date: new Date().toISOString().slice(0, 10),
    end_date: new Date().toISOString().slice(0, 10),
    reg_deadline: new Date().toISOString().slice(0, 10) + 'T23:59',
    courts: 4,
    status: 'open' as TournamentStatus,
    promptpay_id: '',
    match_minutes: 30,
    rest_minutes: 15,
    shuttle: '',
    contact: '',
    poster: '' as string,
    posters: [] as string[],
    format_text: '',
    rules_text: '',
    notice: '',
    short_link: '',
    is_test: false,
    live_url: '',
    organizer_name: '',
  });

  // Category modal state
  const [catManagerTid, setCatManagerTid] = useState<string | null>(null);
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [catFormOpen, setCatFormOpen] = useState(false);
  const [catForm, setCatForm] = useState({
    name: '',
    kind: 'singles' as CategoryKind,
    gender: 'male' as CategoryGender,
    level: '',
    age_min: '',
    age_max: '',
    max_teams: 16,
    fee: 450,
    shuttle_fee: 0,
    shuttle_qty: 0,
    pu: ['', '', '', ''] as string[],
    pl: ['', '', '', ''] as string[],
    format: 'knockout' as BracketFormat,
    best_of: 3,
    points: 21,
    cap: 30,
    deuce: true,
  });

  const myList = state.tournaments.filter((t) => isAdmin || (t as any).organizer_id === profile?.id || isManagerOf(t.id));
  const archive = mode === 'list' && stFilter === 'archive';
  const currentList = mode === 'list' ? state.tournaments.filter((t) => !t.archived_at) : myList;
  const archivedList = mode === 'list' ? state.tournaments.filter((t) => t.archived_at) : [];
  const past = mode === 'list' && stFilter === 'finished';
  const baseList = [...(archive ? archivedList : past ? state.tournaments : currentList)].sort(byNearestDate);
  const inGroup = (t: Tournament, key: StatusFilter) => {
    const stage = tourStage(t, state.matches);
    return stage === key || (key === 'closed' && stage === 'announced') ||
      (key === 'finished' && !!t.archived_at && t.status !== 'draft');
  };
  const statusFilters: [StatusFilter, string][] = [['all', 'ทุกสถานะ'], ['open', 'เปิดรับสมัคร'], ['soon', 'เร็ว ๆ นี้'], ['closed', 'ปิดรับสมัคร / ประกาศสาย'], ['live', 'กำลังแข่งขัน'], ['finished', 'จบรายการ']];
  if (mode === 'list') statusFilters.push(['archive', 'คลังย้อนหลัง']);
  const changeStatus = (k: StatusFilter) => {
    if (archive !== (k === 'archive')) { setQ(''); setMon(''); setProv(''); }
    setStFilter(k);
    setPage(0);
  };
  React.useEffect(() => {
    if (mode !== 'list' || !['soon','open','finished','closed','live'].includes(routeParam || '')) return;
    setQ(''); setMon(''); setProv(''); setPage(0);
    setStFilter(routeParam as StatusFilter);
  }, [mode, routeParam]);
  const months = [...new Set(baseList.filter((t) => t.start_date).map((t) => monthKey(t.start_date)))].sort();
  const provs = [...new Set(baseList.map((t) => t.province || '').filter(Boolean))].sort();
  const shownTournaments = baseList.filter((t) => {
    if (mon && !(t.start_date && monthKey(t.start_date) === mon)) return false;
    if (!archive && stFilter !== 'all' && !inGroup(t, stFilter)) return false;
    if (prov && t.province !== prov) return false;
    const kw = q.trim().toLowerCase();
    if (kw && !`${t.name} ${t.venue || ''} ${t.province || ''} ${t.description || ''} ${t.organizer_name || ''}`.toLowerCase().includes(kw)) return false;
    return true;
  });
  const pages = Math.max(1, Math.ceil(shownTournaments.length / PAGE_SIZE));
  const cur = Math.min(page, pages - 1);
  const shown = mode === 'list' ? shownTournaments.slice(cur * PAGE_SIZE, (cur + 1) * PAGE_SIZE) : shownTournaments;
  const changePage = (next: number) => {
    setPage(next);
    gridRef.current?.scrollIntoView({ block: 'start' });
  };
  const openCard = (t: Tournament) => {
    setActiveTid(t.id);
    if (mode === 'cats') openCategoryManager(t.id);
    else if (mode === 'info') setInfoTid(t.id);
    else navigate('home');
  };
  const closeSheets = () => {
    setTSheetOpen(false);
    setCatManagerTid(null);
    setInfoTid(null);
    if (mode === 'cats' || mode === 'info') navigate('home');
  };
  React.useEffect(() => {
    if (!activeTournament || !myList.some((x) => x.id === activeTournament.id)) return;
    if (mode === 'cats') openCategoryManager(activeTournament.id);
    else if (mode === 'info') setInfoTid(activeTournament.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, activeTournament?.id]);

  const openCreateT = () => {
    setScheduled(false);
    setOpensAt('');
    setEditingT(null);
    setOrganizerQ('');
    const today = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
    setTForm({
      name: '',
      venue: '',
      province: '',
      description: '',
      start_date: today,
      end_date: today,
      reg_deadline: '',
      courts: 4,
      status: 'draft',
      promptpay_id: '',
      match_minutes: 30,
      rest_minutes: 15,
      shuttle: '',
      contact: '',
      poster: '',
      posters: [],
      format_text: '',
      rules_text: '',
      notice: '',
      short_link: '',
      is_test: false,
      live_url: '',
      organizer_name: '',
    });
    setTSheetOpen(true);
  };

  React.useEffect(() => {
    if (mode === 'list' && canCreate && routeParam === 'create') openCreateT();
  }, [mode, canCreate, routeParam]);

  const openEditT = (t: Tournament, part: InfoSection) => {
    if (!can('tour_edit', t.id) || (part === 'posters' && !can('poster', t.id))) return;
    if (part === 'posters' && t.posters === undefined && t.poster === undefined) return toast('กำลังโหลดโปสเตอร์ กรุณาลองอีกครั้ง', 'info');
    setEditPart(part);
    setScheduled(!!t.reg_opens_at);
    setOpensAt(t.reg_opens_at || '');
    setEditingT(t);
    setTForm({
      name: t.name,
      venue: t.venue,
      province: t.province || '',
      description: t.description,
      start_date: t.start_date,
      end_date: t.end_date,
      reg_deadline: t.reg_deadline && t.reg_deadline.length <= 10 ? t.reg_deadline + 'T23:59' : t.reg_deadline,
      courts: t.courts,
      status: t.status,
      promptpay_id: t.promptpay_id,
      match_minutes: t.match_minutes,
      rest_minutes: t.rest_minutes,
      shuttle: t.shuttle || '',
      contact: t.contact || '',
      poster: t.poster || '',
      posters: t.posters && t.posters.length ? t.posters : t.poster ? [t.poster] : [],
      format_text: t.format_text || '',
      rules_text: t.rules_text || '',
      notice: t.notice || '',
      short_link: t.short_link || '',
      is_test: !!t.is_test,
      live_url: t.live_url || '',
      organizer_name: t.organizer_name || '',
    });
    setTSheetOpen(true);
  };

  const pickPosters = async (files?: FileList | null, replace?: number) => {
    if (!files || !files.length) return;
    setSavingT(true);
    const out: string[] = [];
    for (const f of Array.from(files).slice(0, replace === undefined ? 8 - tForm.posters.length : 1)) {
      try {
        const blob = await resizeImage(f, 1100, 0.78);
        out.push(
          await new Promise<string>((res, rej) => {
            const fr = new FileReader();
            fr.onload = () => res(String(fr.result));
            fr.onerror = () => rej(new Error('อ่านรูปไม่สำเร็จ'));
            fr.readAsDataURL(blob);
          }),
        );
      } catch {
        toast('อ่านรูปไม่สำเร็จ กรุณาเลือกรูปใหม่', 'err');
      }
    }
    setTForm((x) => ({ ...x, posters: replace === undefined ? [...x.posters, ...out].slice(0, 8)
      : x.posters.map((src, i) => i === replace && out.length ? out[0] : src) }));
    setSavingT(false);
  };

  const handleSaveT = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingT) return;
    const timed = tForm.status === 'soon' && scheduled;
    if ((!editingT || editPart === 'registration') && timed) {
      if (!opensAt || !(Date.parse(opensAt + ':00+07:00') > Date.now())) return toast('เลือกเวลาเปิดในอนาคตตามเวลาไทย', 'err');
      if (tForm.reg_deadline && opensAt >= tForm.reg_deadline) return toast('เวลาเปิดต้องมาก่อนเวลาปิดรับสมัคร', 'err');
      if (opensAt.slice(0,10) > (editingT?.end_date || tForm.start_date)) return toast('เวลาเปิดต้องไม่เกินวันสิ้นสุดการแข่งขัน', 'err');
    }
    if ((!editingT || editPart === 'general') && tForm.name.trim().length < 3) return toast('กรอกชื่ออย่างน้อย 3 ตัวอักษร', 'err');
    if (!editingT) {
      if (!canCreate) return toast('กรุณาเข้าสู่ระบบด้วย LINE', 'err');
      if (tForm.name.trim().length < 3 || !tForm.venue.trim()) return toast('กรอกชื่ออย่างน้อย 3 ตัวอักษรและระบุสถานที่', 'err');
      setSavingT(true);
      try {
        let organizer_id: string | undefined;
        if (isAdmin && organizerQ.trim()) {
          const { data, error } = await sb.rpc('resolve_user', { p_q: organizerQ.trim() });
          if (error || !data) return toast(error?.message || 'ไม่พบบัญชีผู้จัด', 'err');
          organizer_id = data as string;
        }
        const id = await createTournament({
          mode: timed ? 'scheduled' : tForm.status, at: timed ? opensAt + ':00+07:00' : undefined,
          name: tForm.name.trim(), venue: tForm.venue.trim(), start_date: tForm.start_date, courts: tForm.courts, organizer_id,
        });
        if (id) {
          setTSheetOpen(false);
          navigate('mine');
        }
      } finally {
        setSavingT(false);
      }
      return;
    }
    const tid = editingT.id;
    if (!can('tour_edit', tid)) return;
    let patch: Partial<Tournament>;
    if (editPart === 'general') {
      if (editingT.reg_opens_at && editingT.reg_opens_at.slice(0,10) > (tForm.end_date || tForm.start_date)) return toast('กรุณาแก้เวลาเปิดรับสมัครก่อนเลื่อนวันแข่งขัน', 'err');
      if (tForm.end_date && tForm.end_date < tForm.start_date) return toast('วันสิ้นสุดต้องไม่ก่อนวันเริ่มแข่ง', 'err');
      // ชื่อผู้จัดที่บัญชีอื่นใช้แล้ว ใช้ซ้ำไม่ได้ (ตรวจก่อนบันทึก)
      if (editingT && tForm.organizer_name.trim() && orgKey(tForm.organizer_name) !== orgKey(editingT.organizer_name)) {
        setSavingT(true);
        const { data, error } = await sb.rpc('organizer_name_ok', { p_tournament: editingT.id, p_name: tForm.organizer_name });
        setSavingT(false);
        if (error || !data) return toast(error?.message || 'ชื่อผู้จัดนี้มีผู้ใช้แล้ว ใช้ชื่ออื่น หรือให้ผู้ดูแลระบบตั้งให้', 'err');
      }
      patch = {
        name: tForm.name.trim(), organizer_name: tForm.organizer_name.trim().replace(/\s+/g, ' '),
        venue: tForm.venue.trim(), province: tForm.province, courts: tForm.courts,
        start_date: tForm.start_date, end_date: tForm.end_date || tForm.start_date,
        ...(isAdmin ? { is_test: tForm.is_test } : {}),
      };
    } else if (editPart === 'links') {
      // ชื่อลิงก์สั้น: ผู้ดูแลระบบเท่านั้นที่แก้ได้ (คนอื่นคงค่าเดิม)
      const shortV = isAdmin ? tForm.short_link.replace(/-+$/, '') : editingT?.short_link || '';
      const shortErr = isAdmin ? shortError(shortV) : '';
      if (shortErr) return toast(shortErr, 'err');
      if (tForm.live_url.trim() && !cleanLiveUrl(tForm.live_url)) return toast('ลิงก์ไลฟ์ต้องขึ้นต้นด้วย https://', 'err');
      if (isAdmin && shortV && state.tournaments.some((x) => x.id !== editingT?.id && (x.short_link || '').toLowerCase() === shortV)) return toast('ชื่อลิงก์สั้นนี้ถูกใช้แล้ว เลือกชื่ออื่น', 'err');
      patch = { live_url: cleanLiveUrl(tForm.live_url), ...(isAdmin ? { short_link: shortV } : {}) };
    } else if (editPart === 'details') {
      patch = { description: tForm.description.trim(), format_text: tForm.format_text.trim(),
        rules_text: tForm.rules_text.trim(), notice: tForm.notice.trim(), shuttle: tForm.shuttle.trim() };
    } else if (editPart === 'registration') {
      patch = { status: tForm.status, reg_opens_at: timed ? opensAt : '', reg_deadline: tForm.reg_deadline, promptpay_id: tForm.promptpay_id, contact: tForm.contact.trim() };
    } else {
      if (!can('poster', tid)) return;
      setSavingT(true);
      const r = await offloadPosters(tid, tForm.posters);
      setSavingT(false);
      if (r.failed) {
        setTForm((x) => ({ ...x, posters: r.list }));
        return toast('อัปโหลดรูปไม่ครบ กรุณาลองบันทึกอีกครั้ง', 'err');
      }
      patch = { posters: r.list, poster: r.list[0] || null };
    }
    const current = state.tournaments.find((t) => t.id === tid);
    if (!current) return;
    saveTournament({ ...current, ...patch });
    setTSheetOpen(false);
  };

  const openCategoryManager = (tid: string) => {
    setCatManagerTid(tid);
    setEditingCatId(null);
    setCatForm({
      name: '',
      kind: 'singles',
      gender: 'male',
      level: '',
      age_min: '',
      age_max: '',
      max_teams: 16,
      fee: 450,
      shuttle_fee: 0,
      shuttle_qty: 0,
      pu: ['', '', '', ''],
      pl: ['', '', '', ''],
      format: 'knockout',
      best_of: 3,
      points: 21,
      cap: 30,
      deuce: true,
    });
  };

  const applyPreset = (idx: number) => {
    const [label, opts] = CATEGORY_PRESETS[idx];
    setCatForm((prev) => ({
      ...prev,
      name: label,
      kind: opts.kind || 'singles',
      gender: opts.gender || 'open',
      level: opts.level || '',
      age_min: opts.age_min != null ? String(opts.age_min) : '',
      age_max: opts.age_max != null ? String(opts.age_max) : '',
      fee: opts.fee ?? 450,
      shuttle_fee: 0,
      shuttle_qty: 0,
      pu: ['', '', '', ''],
      pl: ['', '', '', ''],
      best_of: opts.best_of ?? 3,
      points: opts.points ?? 21,
      cap: opts.cap ?? 30,
    }));
  };

  const loadCatForEdit = (c: Category) => {
    setCatFormOpen(true);
    setEditingCatId(c.id);
    setCatForm({
      name: c.name,
      kind: c.kind,
      gender: c.gender,
      level: c.level || '',
      age_min: c.age_min != null ? String(c.age_min) : '',
      age_max: c.age_max != null ? String(c.age_max) : '',
      max_teams: c.max_teams,
      fee: c.fee,
      shuttle_fee: c.shuttle_fee || 0,
      shuttle_qty: c.shuttle_qty || 0,
      pu: [0, 1, 2, 3].map((i) => String(c.prizes?.u?.[i] || '')),
      pl: [0, 1, 2, 3].map((i) => String(c.prizes?.l?.[i] || '')),
      format: c.format,
      best_of: c.best_of,
      points: c.points,
      cap: c.cap,
      deuce: c.deuce,
    });
  };

  const handleSaveCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!catManagerTid || !catForm.name.trim()) return;
    saveCategory({
      id: editingCatId || undefined,
      tournament_id: catManagerTid,
      name: catForm.name.trim(),
      kind: catForm.kind,
      gender: catForm.gender,
      level: catForm.level.trim() || null,
      age_min: catForm.age_min === '' ? null : Number(catForm.age_min),
      age_max: catForm.age_max === '' ? null : Number(catForm.age_max),
      max_teams: Number(catForm.max_teams) || 16,
      fee: Number(catForm.fee) || 0,
      shuttle_fee: Number(catForm.shuttle_fee) || 0,
      shuttle_qty: Number(catForm.shuttle_qty) || 0,
      prizes: { u: catForm.pu.map((x: string) => x.trim()), l: catForm.pl.map((x: string) => x.trim()) },
      format: catForm.format,
      best_of: Number(catForm.best_of) || 3,
      points: Number(catForm.points) || 21,
      cap: Number(catForm.cap) || 30,
      deuce: catForm.deuce,
    });
    setEditingCatId(null);
    setCatForm((p) => ({ ...p, name: '', level: '', age_min: '', age_max: '' }));
    setCatFormOpen(false);
  };

  // เมนู "จัดการรุ่น" และ "ข้อมูลรายการ" แสดงเป็นหน้า (ไม่ใช่ popup)
  const pageMode = mode === 'cats' || mode === 'info';
  const inlineSub = pageMode && (catFormOpen || (mode === 'info' && tSheetOpen));
  const inlineOpen = pageMode && (Boolean(infoTid) || Boolean(catManagerTid) || inlineSub);

  const managedCategories = catManagerTid
    ? state.categories.filter((c) => c.tournament_id === catManagerTid)
    : [];

  return (
    <div className="space-y-6">
      {!inlineOpen && mode !== 'list' && (
        <div>
          <h2 className="hidden print:block font-display text-xl font-bold text-slate-900">
            {mode === 'mine' ? 'รายการของฉัน' : mode === 'cats' ? 'จัดการรุ่นการแข่งขัน' : 'ข้อมูลรายการ'}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {mode === 'mine' ? 'รายการที่คุณเป็นผู้จัดหรือทีมงาน กดการ์ดเพื่อเข้าหน้าหลักของรายการ' : 'เลือกรายการที่ต้องการจัดการ'}
          </p>
        </div>
      )}
      {/* Bright Airy Arena Hero Banner */}


      {/* Tournaments Grid */}
      {!inlineOpen && <section className="space-y-3">
        {mode === 'list' && <PageTabs active="tournaments" />}
        {mode !== 'list' && (
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-display text-lg font-bold text-slate-900">รายการของฉัน ({shownTournaments.length})</h3>
            {canCreate && (
              <button
                type="button"
                onClick={openCreateT}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 transition-colors"
              >
                <Plus className="w-4 h-4 text-blue-600" />
                เพิ่มรายการ
              </button>
            )}
          </div>
        )}

        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-2">
          <label className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input type="search" value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} placeholder="ค้นหาชื่อรายการ สนาม จังหวัด ผู้จัด" className="w-full min-h-[44px] pl-9 pr-3 rounded-xl border border-slate-300 bg-white text-sm" />
          </label>
          <div className="flex gap-2">
            <select aria-label="จังหวัด" value={prov} onChange={(e) => { setProv(e.target.value); setPage(0); }} className="flex-1 min-w-0 min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-sm sm:w-48">
              <option value="">ทุกจังหวัด</option>
              {provs.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
            <select aria-label="เดือน" value={mon} onChange={(e) => { setMon(e.target.value); setPage(0); }} className="flex-1 min-w-0 min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-sm sm:w-40">
              <option value="">ทุกเดือน</option>
              {months.map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}
            </select>
          </div>
          </div>
          <div ref={stripRef} className="flex flex-nowrap gap-1.5 overflow-x-auto overscroll-x-contain no-scrollbar pb-1">
            {statusFilters.map(([k, l]) => (
              <button key={k} type="button" aria-pressed={stFilter === k} onClick={() => changeStatus(k)} className={`shrink-0 min-h-[32px] px-2.5 rounded-full text-[11px] font-bold border inline-flex items-center gap-1 whitespace-nowrap ${stFilter === k ? 'bg-slate-900 border-slate-900 text-white' : 'bg-white border-slate-300 text-slate-700'}`}>
                {l} <span className="opacity-60 tabular-nums">{k === 'archive' ? archivedList.length : k === 'all' ? currentList.length : (k === 'finished' && mode === 'list' ? state.tournaments : currentList).filter(t => inGroup(t, k)).length}</span>
              </button>
            ))}
          </div>
          {mode === 'list' && canCreate && (
            <button type="button" onClick={openCreateT} className="min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold inline-flex items-center gap-1.5">
              <Plus className="w-4 h-4" /> เพิ่มรายการ
            </button>
          )}
        </div>

        <div ref={gridRef} className="grid grid-cols-1 md:grid-cols-2 gap-4 scroll-mt-20">
          {archive && !shown.length && (
            <p className="col-span-full py-6 text-sm text-center text-slate-500">{archivedList.length ? 'ไม่พบรายการย้อนหลังตามตัวกรอง' : 'ยังไม่มีรายการในคลังย้อนหลัง'}</p>
          )}
          {shown.map((t) => {
            const isSelected = activeTournament?.id === t.id;
            if (archive || (past && t.archived_at)) return (
              <article key={t.id} className={`bg-white rounded-2xl border p-4 flex flex-col gap-2 ${isSelected ? 'border-blue-600' : 'border-slate-200/80'}`}>
                <h4 className="font-display text-base font-bold text-slate-900 break-words">{t.name}</h4>
                <div className="text-xs text-slate-600">{fmtRange(t.start_date, t.end_date) || 'ไม่ระบุวันแข่ง'} · {t.venue || t.province || 'ไม่ระบุสนาม'}</div>
                <div className="mt-auto grid grid-cols-2 gap-2 pt-1">
                  <button type="button" onClick={() => openCard(t)} className="min-h-[44px] rounded-xl bg-slate-100 text-slate-800 text-xs font-semibold hover:bg-slate-200">รายละเอียด</button>
                  <button type="button" onClick={() => { setActiveTid(t.id); navigate('results'); }} className="min-h-[44px] rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800">ผลการแข่งขัน</button>
                </div>
              </article>
            );
            // รายการจบแล้ว: พับรายละเอียด เหลือแค่ปุ่มผลการแข่งขัน
            const done = tourStage(t, state.matches) === 'finished';

            return (
              <article
                key={t.id}
                role="link"
                tabIndex={0}
                onClick={() => openCard(t)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') openCard(t);
                }}
                className={`bg-white rounded-2xl border overflow-hidden flex flex-col justify-between transition-colors cursor-pointer hover:border-blue-300 ${
                  isSelected ? 'border-2 border-blue-600 ring-4 ring-blue-500/30 shadow-md' : 'border-slate-200/80'
                }`}
              >
                <PosterHeader t={t} statusOnTop afterDate={isAdmin ? (
                  <button type="button" onClick={(e) => { e.stopPropagation(); toggleFeatured(t.id); }} onKeyDown={(e) => e.stopPropagation()} aria-label={t.featured ? 'เอาออกจากรายการแนะนำ' : 'ตั้งเป็นรายการแนะนำ'} aria-pressed={!!t.featured} className={`h-[30px] w-[34px] grid place-items-center rounded-lg border shadow-md ${t.featured ? 'bg-amber-400 border-amber-400 text-amber-950' : 'bg-white border-slate-200 text-slate-400'}`}>
                    <Flag className={`w-4 h-4 ${t.featured ? 'fill-current' : ''}`} />
                  </button>
                ) : undefined} mark={isSelected ? <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2 py-1 text-[11px] font-bold text-white shadow-md"><Check className="w-3.5 h-3.5" />กำลังดูอยู่</span> : undefined} />
                {!done && <div className="px-4 pt-3 pb-2 space-y-2.5">
                  <div className="space-y-1.5 text-xs text-slate-600">
                    <div className="flex items-center gap-2">
                      <div className="min-w-0 flex-1"><OrganizerLink t={t} /></div>
                      <div className="shrink-0" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
                        <ShareButton tid={t.id} name={t.name} short={t.short_link} compact onDone={(m) => toast(m)} />
                      </div>
                    </div>
                    <CatLine
                      t={t}
                      onManage={isOrganizer && can('cat_manage', t.id) ? () => openCategoryManager(t.id) : undefined}
                      end={t.status !== 'draft' && can('tour_edit', t.id) ? (
                        <button type="button" onClick={() => navigate('info', { regTid: t.id })} aria-label={`แก้ไข ${t.name}`} className="min-h-[30px] min-w-[36px] flex items-center justify-center rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-600">
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                      ) : undefined}
                    />
                  </div>

                  <RegMeter t={t} />
                </div>}

                {/* Action Row */}
                <div className={done ? 'mx-4 my-2.5' : 'mx-4 mb-2.5 pt-2 border-t border-slate-100'}>
                  <TourButtons t={t} extra={t.status === 'draft' && can('tour_edit', t.id) ? (
                    <button type="button" onClick={() => navigate('info', { regTid: t.id })} className="min-h-[44px] rounded-xl bg-blue-600 text-white text-sm font-bold">
                      แก้ไขรายละเอียดรายการ
                    </button>
                  ) : undefined} />
                </div>
              </article>
            );
          })}
        </div>
        {mode === 'list' && pages > 1 && (
          <nav aria-label="หน้ารายการแข่งขัน" className="flex flex-wrap items-center justify-center gap-3">
            <button type="button" disabled={cur === 0} onClick={() => changePage(cur - 1)} className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 disabled:opacity-40">ก่อนหน้า</button>
            <span aria-live="polite" className="text-sm font-semibold text-slate-700 tabular-nums">หน้า {cur + 1} / {pages}</span>
            <button type="button" disabled={cur === pages - 1} onClick={() => changePage(cur + 1)} className="min-h-[44px] px-3.5 rounded-xl bg-blue-50 text-xs font-semibold text-blue-700 disabled:opacity-40">ถัดไป →</button>
          </nav>
        )}
      </section>}

      {infoTid && (() => {
        const it = state.tournaments.find((t) => t.id === infoTid);
        if (!it) return null;
        const open = it.status === 'open';
        return (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <button type="button" aria-label="ย้อนกลับ" onClick={closeSheets} className="w-11 h-11 shrink-0 grid place-items-center bg-white rounded-xl border border-slate-200"><ArrowLeft size={20} /></button>
              <div className="min-w-0">
                <h2 className="hidden print:block font-display font-bold text-xl">ข้อมูลรายการ</h2>
                <p className="text-sm text-slate-600 truncate">{it.name}</p>
              </div>
            </div>
            <TournamentInfo key={it.id} it={it} onEdit={(part) => openEditT(it, part)} onDelete={() => {
              if (!can('tour_delete', it.id) || !window.confirm(`ลบรายการ "${it.name}" ? ข้อมูลทั้งหมดของรายการนี้จะถูกลบ กู้คืนไม่ได้`)) return;
              deleteTournament(it.id);
              setInfoTid(null);
              navigate('mine');
            }} />
            <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] md:bottom-0 z-20 bg-white/95 border border-slate-200 p-2 rounded-2xl shadow-md flex gap-2">
              <button type="button" onClick={() => navigate('home', { regTid: it.id })} className="flex-1 min-h-11 bg-slate-100 text-slate-800 rounded-xl text-sm font-bold">ดูตัวอย่าง</button>
              {can('tour_edit', it.id) && <button type="button" onClick={() => {
                if (window.confirm(`${open ? 'ปิด' : 'เปิด'}รับสมัคร “${it.name}” ตอนนี้หรือไม่?`)) toggleTournamentStatus(it.id);
              }} className="flex-1 min-h-11 bg-blue-600 text-white rounded-xl text-sm font-bold">{open ? 'ปิดรับสมัคร' : 'เปิดรับสมัคร'}</button>}
            </div>
          </div>
        );
      })()}

      {/* Create / Edit Tournament Sheet */}
      <ResponsiveSheet
        open={tSheetOpen}
        onClose={() => { if (!savingT) setTSheetOpen(false); }}
        title={editingT ? { general: 'ข้อมูลทั่วไป', posters: 'โปสเตอร์การแข่งขัน', details: 'รายละเอียดและกติกา', links: 'ลิงก์และการถ่ายทอดสด', registration: 'การเปิดรับสมัคร' }[editPart] : 'สร้างรายการแข่งขันใหม่'}
        subtitle={editingT ? editingT.name : 'เลือกเผยแพร่ทันทีหรือเก็บเป็นฉบับร่าง'}
        footer={
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={savingT} onClick={() => setTSheetOpen(false)}
              className="flex-1 min-h-[46px] px-4 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-semibold"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              form="t-form"
              disabled={savingT}
              className="flex-[2] min-h-[46px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
            >
              {savingT ? 'กำลังบันทึก…' : editingT ? 'บันทึก' : tForm.status === 'draft' ? 'สร้างฉบับร่าง' : 'สร้างและเผยแพร่'}
            </button>
          </div>
        }
      >
        <form id="t-form" onSubmit={handleSaveT} className="space-y-4">
          {!editingT && isAdmin && (
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700">บัญชีผู้จัด (อีเมล หรือชื่อที่แสดงในระบบ)</span>
              <UserPicker value={organizerQ} onChange={setOrganizerQ} placeholder="ว่าง = ตัวคุณเองเป็นผู้จัด · พิมพ์ชื่อแล้วเลือก" />
              <span className="block text-[11px] text-slate-500">ผู้จัดต้องล็อกอินเข้าระบบอย่างน้อยหนึ่งครั้ง จะจัดการได้เฉพาะรายการนี้ และจะอยู่ในหน้า “จัดการ Staff” เป็น (ผู้จัด)</span>
            </label>
          )}
          {(!editingT || editPart === 'registration') && <fieldset className="space-y-2">
            <legend className="text-sm font-bold text-slate-900">การเผยแพร่และรับสมัคร</legend>
            <select aria-label="การเผยแพร่และรับสมัคร" className="w-full min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm"
              value={tForm.status === 'soon' && scheduled ? 'scheduled' : tForm.status}
              onChange={e => {
                const mode = e.target.value;
                setScheduled(mode === 'scheduled');
                setTForm({ ...tForm, status: mode === 'scheduled' ? 'soon' : mode as TournamentStatus });
              }}>
              <option value="draft">ฉบับร่าง · ยังไม่เผยแพร่</option>
              <option value="soon">ประชาสัมพันธ์ก่อน · เปิดเองภายหลัง</option>
              <option value="scheduled">ประชาสัมพันธ์และตั้งเวลาเปิดอัตโนมัติ</option>
              <option value="open">เปิดรับสมัครทันที</option>
              {editingT && <option value="closed">ปิดรับสมัคร</option>}
              {editingT && <option value="live">กำลังแข่งขัน</option>}
            </select>
            {tForm.status === 'soon' && <div className="rounded-xl bg-orange-50 p-3 text-xs text-orange-900 space-y-2">
              <p>ผู้ชมเห็นรายการ แชร์ลิงก์ และกดรับแจ้งเตือนได้ แต่ยังสมัครไม่ได้</p>
              {scheduled && <label className="block font-semibold">วันและเวลาเปิดรับสมัคร (เวลาไทย)
                <input required type="datetime-local" value={opensAt} onChange={e => setOpensAt(e.target.value)} className="block mt-1 w-full min-w-0 min-h-11 bg-white rounded-lg px-2 text-sm"/>
              </label>}
            </div>}
            {!editingT && tForm.status !== 'draft' && <p className="text-xs text-slate-600">หลังสร้างรายการ ให้เพิ่มรุ่นแข่งขันก่อนรับใบสมัคร</p>}
          </fieldset>}
          {(!editingT || editPart === 'general') && (
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700">ชื่อรายการแข่งขัน *</span>
            <input
              required
              minLength={3} maxLength={120}
              value={tForm.name}
              onChange={(e) => setTForm({ ...tForm, name: e.target.value })}
              placeholder="เช่น MatchON Badminton Open 2026"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm focus:border-blue-500 focus:outline-none"
            />
          </label>
          )}
          {!editingT ? (
            <>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700">สนาม / สถานที่ *</span>
                <input required maxLength={200} value={tForm.venue} onChange={(e) => setTForm({ ...tForm, venue: e.target.value })}
                  placeholder="ชื่อสนามหรือสถานที่จัดแข่ง" className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm" />
              </label>
              <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-3">
                <label className="block space-y-1 min-w-0">
                  <span className="text-xs font-semibold text-slate-700">วันแข่งขัน *</span>
                  <input required type="date" value={tForm.start_date} onChange={(e) => setTForm({ ...tForm, start_date: e.target.value })}
                    className="w-full min-w-0 min-h-[44px] px-2 rounded-xl border border-slate-200 text-sm" />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700">จำนวนสนาม *</span>
                  <input required type="number" min={1} max={20} value={tForm.courts || ''} onChange={(e) => setTForm({ ...tForm, courts: Number(e.target.value) })}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm" />
                </label>
              </div>
            </>
          ) : <>
          {editPart === 'general' && <>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700">ชื่อผู้จัดที่แสดง (ชมรม/ทีมงาน)</span>
              <input
                value={tForm.organizer_name}
                onChange={(e) => setTForm({ ...tForm, organizer_name: e.target.value })}
                list="org-names"
                autoComplete="off"
                maxLength={60}
                placeholder="ว่าง = ใช้ชื่อบัญชีผู้จัด"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm focus:border-blue-500 focus:outline-none"
              />
              <datalist id="org-names">{[...new Set(myList.map((x) => x.organizer_name || '').filter(Boolean))].map((v) => <option key={v} value={v} />)}</datalist>
              <span className="block text-[11px] text-slate-500">หลายรายการใช้ชื่อเดียวกันให้ตรงกัน ประวัติและดาวจะรวมกัน</span>
            </label>
            {isAdmin && (
              <label className="flex items-center gap-2 min-h-[44px]">
                <input type="checkbox" checked={tForm.is_test} onChange={(e) => setTForm({ ...tForm, is_test: e.target.checked })} className="w-5 h-5" />
                <span className="text-sm font-semibold text-slate-700">รายการทดสอบ (ไม่นับคะแนนมือ)</span>
              </label>
            )}
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700">สนาม / สถานที่</span>
              <input
                value={tForm.venue}
                onChange={(e) => setTForm({ ...tForm, venue: e.target.value })}
                placeholder="เช่น สปอร์ตคอมเพล็กซ์ พระราม 9"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm focus:border-blue-500 focus:outline-none"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700">จังหวัด</span>
              <select value={tForm.province} onChange={(e) => setTForm({ ...tForm, province: e.target.value })} className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 bg-white text-sm focus:border-blue-500 focus:outline-none">
                <option value="">เลือกจังหวัด</option>
                {TH_PROVINCES.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700">วันเริ่มแข่ง</span>
                <input
                  type="date"
                  value={tForm.start_date}
                  onChange={(e) => setTForm({ ...tForm, start_date: e.target.value })}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700">วันสิ้นสุด</span>
                <input
                  type="date"
                  value={tForm.end_date}
                  onChange={(e) => setTForm({ ...tForm, end_date: e.target.value })}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm"
                />
              </label>
            </div>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700">จำนวนสนาม</span>
                <input
                  type="number" required
                  min={1}
                  max={20}
                  value={tForm.courts}
                  onChange={(e) => setTForm({ ...tForm, courts: Number(e.target.value) })}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm tabular-nums"
                />
              </label>
          </>}
          {editPart === 'links' && <>
            {isAdmin && (
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700">ชื่อลิงก์สั้น (ไม่บังคับ)</span>
                <input
                  value={tForm.short_link}
                  onChange={(e) => setTForm({ ...tForm, short_link: cleanShort(e.target.value) })}
                  placeholder="เช่น khlung-open-3"
                  inputMode="url"
                  autoCapitalize="none"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm focus:border-blue-500 focus:outline-none"
                />
                <span className="block text-[11px] text-slate-500 break-all">
                  {shortError(tForm.short_link.replace(/-+$/, '')) || (tForm.short_link ? `ลิงก์: ${window.location.origin}/${tForm.short_link.replace(/-+$/, '')}` : 'ใช้ a-z 0-9 และขีด (-) เมื่อตั้งแล้ว ปุ่มแชร์จะใช้ลิงก์สั้นนี้ (เฉพาะเว็บบน Cloudflare)')}
                </span>
              </label>
            )}
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700">ลิงก์ไลฟ์ Facebook / YouTube (ไม่บังคับ)</span>
              <input
                value={tForm.live_url}
                onChange={(e) => setTForm({ ...tForm, live_url: e.target.value })}
                placeholder="https://www.facebook.com/…/videos/…"
                inputMode="url"
                autoCapitalize="none"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm focus:border-blue-500 focus:outline-none"
              />
              <span className="block text-[11px] text-slate-500">เว้นว่างไว้ = ไม่แสดงปุ่ม "ดูไลฟ์" · ไลฟ์ต้องตั้งเป็นสาธารณะ</span>
            </label>
          </>}
          {editPart === 'registration' && <>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700">ปิดรับสมัคร (วัน-เวลา)</span>
              <input
                type="datetime-local"
                value={tForm.reg_deadline}
                onChange={(e) => setTForm({ ...tForm, reg_deadline: e.target.value })}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700">PromptPay รับเงิน</span>
                <input
                  value={tForm.promptpay_id}
                  onChange={(e) => setTForm({ ...tForm, promptpay_id: e.target.value })}
                  placeholder="081-xxx-xxxx"
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm tabular-nums"
                />
              </label>
            </div>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700">ช่องทางติดต่อสอบถาม</span>
              <input
                value={tForm.contact}
                onChange={(e) => setTForm({ ...tForm, contact: e.target.value })}
                placeholder="เช่น โทร 081-xxx-xxxx / LINE @matchon / Facebook"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm focus:border-blue-500 focus:outline-none"
              />
            </label>
          </>}
          {editPart === 'details' && <>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700">ลูกแบดที่ใช้</span>
              <input
                value={tForm.shuttle}
                onChange={(e) => setTForm({ ...tForm, shuttle: e.target.value })}
                placeholder="เช่น ลูกขนไก่ RSL Classic / Yonex AS-50"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm focus:border-blue-500 focus:outline-none"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700">รายละเอียดเพิ่มเติม</span>
              <textarea
                rows={2}
                value={tForm.description}
                onChange={(e) => setTForm({ ...tForm, description: e.target.value })}
                className="w-full p-3 rounded-xl border border-slate-200 text-sm focus:border-blue-500 focus:outline-none"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700">รูปแบบการแข่งขัน</span>
              <textarea rows={3} value={tForm.format_text} onChange={(e) => setTForm({ ...tForm, format_text: e.target.value })} placeholder="เช่น แบ่งกลุ่มเก็บแต้ม แล้วเข้ารอบน็อคเอาท์ 8 ทีม" className="w-full p-3 rounded-xl border border-slate-200 text-sm focus:border-blue-500 focus:outline-none" />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700">รายละเอียดกติกา</span>
              <textarea rows={3} value={tForm.rules_text} onChange={(e) => setTForm({ ...tForm, rules_text: e.target.value })} placeholder="เช่น 2 เซต เซตละ 21 แต้ม ลูกที่ใช้ ฯลฯ" className="w-full p-3 rounded-xl border border-slate-200 text-sm focus:border-blue-500 focus:outline-none" />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700">เงื่อนไขที่ต้องแจ้งให้นักกีฬาทราบ</span>
              <textarea rows={3} value={tForm.notice} onChange={(e) => setTForm({ ...tForm, notice: e.target.value })} placeholder="เช่น มาถึงก่อนเวลา 30 นาที ชุดแข่งต้องสุภาพ ฯลฯ" className="w-full p-3 rounded-xl border border-slate-200 text-sm focus:border-blue-500 focus:outline-none" />
            </label>
          </>}
          {editPart === 'posters' && <>
            <div className="flex gap-3 overflow-x-auto pb-2 snap-x">
              {tForm.posters.map((src, i) => (
                <div key={i} className="w-36 shrink-0 snap-start space-y-1.5">
                  <label className="block cursor-pointer relative">
                    <img src={photoUrl(src)} alt={`โปสเตอร์ ${i + 1}`} className="w-full aspect-[3/4] rounded-xl object-contain bg-slate-100" />
                    <span className="absolute bottom-2 left-2 rounded-lg bg-black/70 text-white text-xs px-2 py-1">เปลี่ยนรูป</span>
                    <input type="file" accept="image/*" disabled={savingT} className="sr-only" onChange={(e) => { void pickPosters(e.target.files, i); e.target.value = ''; }} />
                  </label>
                  <div className="flex gap-1 items-center">
                    <button type="button" disabled={!i || savingT} onClick={() => setTForm({ ...tForm, posters: [src, ...tForm.posters.filter((_, k) => k !== i)] })} className="flex-1 min-h-10 rounded-xl text-xs font-bold text-blue-700 bg-blue-50">{i ? 'ตั้งเป็นรูปหลัก' : 'รูปหลัก'}</button>
                    <button type="button" disabled={savingT} aria-label={`ลบรูป ${i + 1}`} onClick={() => { if (window.confirm('ลบรูปนี้ออกจากรายการ?')) setTForm({ ...tForm, posters: tForm.posters.filter((_, k) => k !== i) }); }} className="grid place-items-center w-10 h-10 rounded-xl bg-red-50 text-red-600"><Trash2 size={17} /></button>
                  </div>
                </div>
              ))}
              {tForm.posters.length < 8 && <label className="flex flex-col items-center justify-center w-36 h-48 shrink-0 cursor-pointer snap-start border-2 border-dashed border-blue-300 bg-blue-50 text-blue-700 text-sm font-semibold rounded-xl">
                <Plus />เพิ่มโปสเตอร์
                <input type="file" accept="image/*" multiple disabled={savingT} className="sr-only" onChange={(e) => { void pickPosters(e.target.files); e.target.value = ''; }} />
              </label>}
            </div>
            <p className="text-xs text-slate-500">{tForm.posters.length} / 8 รูป · แตะรูปเพื่อเปลี่ยน แล้วกดบันทึก</p>
          </>}
          </>}
        </form>
      </ResponsiveSheet>

      {/* Category Manager Sheet */}
      <ResponsiveSheet
        inline={pageMode}
        open={Boolean(catManagerTid) && !(pageMode && catFormOpen)}
        onClose={closeSheets}
        title={pageMode ? state.tournaments.find((t) => t.id === catManagerTid)?.name || 'จัดการรุ่นการแข่งขัน' : 'จัดการรุ่นการแข่งขัน'}
        subtitle={pageMode ? undefined : state.tournaments.find((t) => t.id === catManagerTid)?.name}
      >
        {/* Existing Categories */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-semibold text-slate-500">รุ่นที่เปิดแข่ง ({managedCategories.length})</div>
            {can('cat_manage', catManagerTid || undefined) && <button
              type="button"
              onClick={() => { if (catManagerTid) openCategoryManager(catManagerTid); setCatFormOpen(true); }}
              className="min-h-[40px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
            >
              + เพิ่มรุ่น
            </button>}
          </div>
          {managedCategories.length ? (
            <div className="space-y-2.5">
              {managedCategories.map((c) => (
                <div key={c.id} className="relative p-3.5 rounded-2xl border border-slate-200 bg-white">
                  <CategoryInfo
                    c={c}
                    padRight={can('cat_manage', c.tournament_id)}
                    action={can('cat_rules', c.tournament_id) ? <button
                      type="button"
                      onClick={() => { setRuleCat(c); setRuleForm({ best_of: c.best_of, points: c.points, cap: c.cap, deuce: c.deuce }); }}
                      className="mt-1.5 min-h-[36px] px-3 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold"
                    >
                      ตั้งค่ากติกาประจำรุ่น
                    </button> : undefined}
                  />
                  {can('cat_manage', c.tournament_id) && <div className="absolute top-2 right-2 flex items-center gap-1">
                    <button type="button" onClick={() => loadCatForEdit(c)} className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-slate-100 text-slate-600">
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button type="button" onClick={() => { if (window.confirm(`ลบรุ่น "${c.name}" ? ใบสมัครและแมตช์ของรุ่นนี้จะถูกลบด้วย`)) deleteCategory(c.id); }} className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-red-50 text-red-600">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>}
                </div>
              ))}
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-slate-50 text-xs text-slate-500 text-center">
              ยังไม่มีรุ่นการแข่งขัน กดปุ่ม "เพิ่มรุ่น" ได้เลย
            </div>
          )}
        </div>
      </ResponsiveSheet>

      {/* Add / Edit category popup */}
      <ResponsiveSheet
        inline={pageMode}
        open={catFormOpen}
        onClose={() => { setCatFormOpen(false); setEditingCatId(null); }}
        title={editingCatId ? 'แก้ไขรุ่น' : 'เพิ่มรุ่น'}
        subtitle={state.tournaments.find((t) => t.id === catManagerTid)?.name}
      >
        <form onSubmit={handleSaveCategory} className="space-y-3.5">
          <div className="text-xs font-semibold text-slate-700">
            {editingCatId ? 'แก้ไขรุ่นการแข่งขัน' : 'เพิ่มรุ่นใหม่ (หรือแตะตัวช่วยด่วน)'}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {CATEGORY_PRESETS.map(([label], i) => (
              <button
                key={label}
                type="button"
                onClick={() => applyPreset(i)}
                className="min-h-[36px] px-3 rounded-xl bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0 transition-colors"
              >
                + {label}
              </button>
            ))}
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-600">ชื่อรุ่น *</span>
            <input
              required
              value={catForm.name}
              onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
              placeholder="เช่น ชายคู่ มือ P"
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm"
            />
          </label>

          <div className="grid grid-cols-3 gap-2">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-600">ระดับมือ</span>
              <select
                value={catForm.level}
                onChange={(e) => setCatForm({ ...catForm, level: e.target.value })}
                className="w-full min-h-[44px] px-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value="">ไม่กำหนด</option>
                {['BG', 'N', 'S', 'P', 'C'].map((v) => <option key={v} value={v}>{v}</option>)}
                {catForm.level && !['BG', 'N', 'S', 'P', 'C'].includes(catForm.level) && <option value={catForm.level}>{catForm.level}</option>}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-600">ประเภท</span>
              <select
                value={catForm.kind}
                onChange={(e) => setCatForm({ ...catForm, kind: e.target.value as CategoryKind })}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value="singles">เดี่ยว</option>
                <option value="doubles">คู่</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-600">เพศ</span>
              <select
                value={catForm.gender}
                onChange={(e) => setCatForm({ ...catForm, gender: e.target.value as CategoryGender })}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value="male">ชาย</option>
                <option value="female">หญิง</option>
                <option value="mixed">ผสม</option>
                <option value="open">ทั่วไป</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-600">รับสูงสุด (ทีม)</span>
              <input type="number" min={2} value={catForm.max_teams} onChange={(e) => setCatForm({ ...catForm, max_teams: Number(e.target.value) })} className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm tabular-nums" />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-600">ระบบสาย</span>
              <select
                value={catForm.format}
                onChange={(e) => setCatForm({ ...catForm, format: e.target.value as BracketFormat })}
                className="w-full min-h-[44px] px-2.5 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value="knockout">น็อคเอาท์</option>
                <option value="round_robin">พบกันหมด (นัดเดียว)</option>
                <option value="league">ลีก เหย้า-เยือน</option>
                <option value="group_stage">แบ่งกลุ่ม</option>
                <option value="group_knockout">แบ่งกลุ่ม+น็อคเอาท์</option>
                <option value="swiss">Swiss</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-600">ค่าสมัคร (฿)</span>
              <input type="number" min={0} value={catForm.fee} onChange={(e) => setCatForm({ ...catForm, fee: Number(e.target.value) })} className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm tabular-nums" />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-600">ค่าลูกแบด (฿)</span>
              <input type="number" min={0} placeholder="เช่น 600" value={catForm.shuttle_fee} onChange={(e) => setCatForm({ ...catForm, shuttle_fee: Number(e.target.value) })} className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm tabular-nums" />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-600">จำนวนลูก</span>
              <input type="number" min={0} placeholder="เช่น 10" value={catForm.shuttle_qty} onChange={(e) => setCatForm({ ...catForm, shuttle_qty: Number(e.target.value) })} className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm tabular-nums" />
            </label>
          </div>

          <div className="space-y-2 rounded-xl border border-slate-200 p-3">
            <div className="text-xs font-semibold text-slate-700">รางวัล อันดับ 1 – 4 (พิมพ์ข้อความได้ เช่น เหรียญทอง · ตัวเลขล้วน = เงินบาท)</div>
            {([['pu', 'สายบน / รุ่นนี้'], ['pl', 'สายล่าง (ถ้ามี)']] as const).map(([k, label]) => (
              <div key={k} className="space-y-1">
                <div className="text-[11px] text-slate-500">{label}</div>
                <div className="grid grid-cols-2 gap-2">
                  {[0, 1, 2, 3].map((i) => (
                    <input
                      key={i}
                      type="text"
                      maxLength={40}
                      placeholder={`อันดับ ${i + 1}`}
                      value={(catForm as any)[k][i]}
                      onChange={(e) => {
                        const arr = [...(catForm as any)[k]];
                        arr[i] = e.target.value;
                        setCatForm({ ...catForm, [k]: arr } as any);
                      }}
                      className="w-full min-h-[40px] px-2 rounded-lg border border-slate-200 text-xs tabular-nums"
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center gap-2 pt-1">
            {catFormOpen && (
              <button
                type="button"
                onClick={() => { setEditingCatId(null); setCatFormOpen(false); }}
                className="min-h-[44px] px-4 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700"
              >
                ยกเลิก
              </button>
            )}
            <button
              type="submit"
              className="flex-1 min-h-[44px] rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors"
            >
              {editingCatId ? 'บันทึกการแก้ไขรุ่น' : '+ เพิ่มรุ่นนี้'}
            </button>
          </div>
        </form>
      </ResponsiveSheet>

      {/* กติกาประจำรุ่น: เลือกชุดกติกาของรอบกลุ่ม / น็อคเอาท์ (เหมือนหน้ากติกา & กรรมการ) */}
      {(() => {
        const rc = ruleCat ? state.categories.find((x) => x.id === ruleCat.id) || ruleCat : null;
        const tRules = state.rules.filter((r) => r.tournament_id === catManagerTid);
        const fmt = rc ? (state.brackets.find((b) => b.category_id === rc.id)?.format || rc.format) : 'group_stage';
        const canAssign = can('cat_manage', catManagerTid || undefined);
        const selCls = 'min-h-[44px] w-full px-3 rounded-xl border border-slate-300 bg-white disabled:bg-slate-100 disabled:text-slate-400 text-sm';
        return (
          <ResponsiveSheet
            open={!!ruleCat}
            onClose={() => setRuleCat(null)}
            title="กำหนดกติกาประจำรุ่น"
            subtitle="ใช้กับทุกแมตช์ของรุ่นนี้ · เปลี่ยนแล้วบันทึกทันที"
            footer={<button type="button" onClick={() => setRuleCat(null)} className="w-full min-h-[46px] rounded-xl bg-slate-100 hover:bg-slate-200 text-sm font-semibold text-slate-800">เสร็จสิ้น</button>}
          >
            {rc && (
              <div className="space-y-3">
                <div>
                  <div className="text-base font-bold text-slate-900">{rc.name}</div>
                  <div className="text-xs text-slate-500">{FORMAT_TH[fmt]}</div>
                </div>
                {tRules.length === 0 ? (
                  <div className="rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs p-3 leading-relaxed">
                    รายการนี้ยังไม่มีชุดกติกา สร้างชุดกติกา (เช่น 1 เซต 30 แต้ม, 2 ใน 3 เซต 21 แต้ม) ได้ที่เมนู "กติกา &amp; กรรมการ" ก่อน แล้วกลับมาเลือกที่นี่
                    <button type="button" onClick={() => { setRuleCat(null); navigate('rules'); }} className="mt-2 block min-h-[40px] px-3 rounded-xl bg-white border border-amber-300 font-semibold">ไปสร้างชุดกติกา</button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <label className="space-y-1 block">
                      <span className="text-xs font-semibold text-slate-500">รอบกลุ่ม</span>
                      <select
                        disabled={!canAssign || fmt === 'knockout'}
                        value={rc.rule_group || ''}
                        onChange={(e) => assignCategoryRule(rc.id, 'group', e.target.value || null)}
                        className={selCls}
                      >
                        <option value="">รอบกลุ่ม: ค่าเริ่มต้น</option>
                        {tRules.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                      </select>
                    </label>
                    <label className="space-y-1 block">
                      <span className="text-xs font-semibold text-slate-500">น็อคเอาท์</span>
                      <select
                        disabled={!canAssign || fmt === 'group_stage' || fmt === 'round_robin' || fmt === 'league' || fmt === 'swiss'}
                        value={rc.rule_ko || ''}
                        onChange={(e) => assignCategoryRule(rc.id, 'ko', e.target.value || null)}
                        className={selCls}
                      >
                        <option value="">น็อคเอาท์: ค่าเริ่มต้น</option>
                        {tRules.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                      </select>
                    </label>
                  </div>
                )}
              </div>
            )}
          </ResponsiveSheet>
        );
      })()}
    </div>
  );
}
