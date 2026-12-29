import React, { useState } from 'react';
import {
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
import { useMatchON } from '../context/MatchONContext';
import type { BracketFormat, Category, CategoryGender, CategoryKind, Tournament, TournamentStatus } from '../types/matchon';
import {
  baht,
  CATEGORY_PRESETS,
  fmtRange,
  FORMAT_TH,
  GENDER_TH,
  KIND_TH,
  STATUS_TH,
  catTotal,
  shuttleText,
  prizeText,
  prizeLines,
} from '../utils/bracket';
import { CategoryInfo } from '../components/CategoryInfo';
import { tourStage, byNearestDate, fmtDate } from '../utils/bracket';
import { PosterHeader, RegMeter, TourButtons, CatLine } from '../components/TourCard';
import { ResponsiveSheet, ShareButton, Linkify } from '../components/UiKit';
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
  const [infoTid, setInfoTid] = useState<string | null>(null);
  const [editingT, setEditingT] = useState<Tournament | null>(null);
  const [organizerQ, setOrganizerQ] = useState('');
  const [savingT, setSavingT] = useState(false);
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
  const baseList = [...(archive ? archivedList : currentList)].sort(byNearestDate);
  const statusFilters: [StatusFilter, string][] = [['all', 'ทุกสถานะ'], ['open', 'เปิดรับสมัคร'], ['live', 'กำลังแข่งขัน'], ['finished', 'จบรายการ']];
  if (mode === 'list') statusFilters.push(['archive', 'คลังย้อนหลัง']);
  const changeStatus = (k: StatusFilter) => {
    if (archive !== (k === 'archive')) { setQ(''); setMon(''); setProv(''); }
    setStFilter(k);
    setPage(0);
  };
  const months = [...new Set(baseList.filter((t) => t.start_date).map((t) => monthKey(t.start_date)))].sort();
  const provs = [...new Set(baseList.map((t) => t.province || '').filter(Boolean))].sort();
  const shownTournaments = baseList.filter((t) => {
    if (mon && !(t.start_date && monthKey(t.start_date) === mon)) return false;
    if (!archive && stFilter !== 'all' && tourStage(t, state.matches) !== stFilter) return false;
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
    else if (mode === 'info') {
      // มาจากหน้า "ข้อมูลDB" -> เปิดฟอร์มแก้ไขเลย
      let editTid = '';
      try { editTid = sessionStorage.getItem('matchon.editTid') || ''; sessionStorage.removeItem('matchon.editTid'); } catch { /* ignore */ }
      if (editTid === activeTournament.id) openEditT(activeTournament);
      else setInfoTid(activeTournament.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, activeTournament?.id]);

  const openCreateT = () => {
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

  const openEditT = (t: Tournament) => {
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

  const pickPosters = async (files?: FileList | null) => {
    if (!files || !files.length) return;
    const out: string[] = [];
    for (const f of Array.from(files)) {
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
        /* ignore */
      }
    }
    setTForm((x) => ({ ...x, posters: [...x.posters, ...out].slice(0, 8) }));
  };

  const handleSaveT = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tForm.name.trim() || savingT) return;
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
    // ชื่อลิงก์สั้น: ผู้ดูแลระบบเท่านั้นที่แก้ได้ (คนอื่นคงค่าเดิม)
    const shortV = isAdmin ? tForm.short_link.replace(/-+$/, '') : editingT?.short_link || '';
    const shortErr = isAdmin ? shortError(shortV) : '';
    if (shortErr) return toast(shortErr, 'err');
    if (tForm.live_url.trim() && !cleanLiveUrl(tForm.live_url)) return toast('ลิงก์ไลฟ์ต้องขึ้นต้นด้วย https://', 'err');
    if (isAdmin && shortV && state.tournaments.some((x) => x.id !== editingT?.id && (x.short_link || '').toLowerCase() === shortV)) return toast('ชื่อลิงก์สั้นนี้ถูกใช้แล้ว เลือกชื่ออื่น', 'err');
    // ชื่อผู้จัดที่บัญชีอื่นใช้แล้ว ใช้ซ้ำไม่ได้ (ตรวจก่อนบันทึก)
    if (editingT && tForm.organizer_name.trim() && orgKey(tForm.organizer_name) !== orgKey(editingT.organizer_name)) {
      setSavingT(true);
      const { data, error } = await sb.rpc('organizer_name_ok', { p_tournament: editingT.id, p_name: tForm.organizer_name });
      setSavingT(false);
      if (error || !data) return toast(error?.message || 'ชื่อผู้จัดนี้มีผู้ใช้แล้ว ใช้ชื่ออื่น หรือให้ผู้ดูแลระบบตั้งให้', 'err');
    }
    // ย้ายรูปโปสเตอร์ไป Storage ก่อนบันทึก (เก็บเป็นลิงก์ ไม่ยัดรูปลงฐานข้อมูล)
    const tid = editingT.id;
    let posterList = tForm.posters;
    if (posterList.some((u) => u.startsWith('data:'))) {
      setSavingT(true);
      const r = await offloadPosters(tid, posterList);
      setSavingT(false);
      posterList = r.list;
      if (r.failed) toast(`อัปโหลดโปสเตอร์ไม่สำเร็จ ${r.failed} รูป (เก็บแบบเดิมไว้ก่อน)`, 'err');
    }
    saveTournament({
      id: tid,
      ...tForm,
      organizer_id: editingT.organizer_id,
      name: tForm.name.trim(),
      organizer_name: tForm.organizer_name.trim().replace(/\s+/g, ' '),
      short_link: shortV,
      is_test: isAdmin ? tForm.is_test : !!editingT?.is_test,
      live_url: cleanLiveUrl(tForm.live_url),
      venue: tForm.venue.trim(),
      description: tForm.description.trim(),
      poster: posterList[0] || null,
      posters: posterList,
      format_text: tForm.format_text.trim(),
      rules_text: tForm.rules_text.trim(),
      notice: tForm.notice.trim(),
    } as any);
    setTSheetOpen(false);
    if (mode === 'info' && editingT) setInfoTid(editingT.id);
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
          <h2 className="font-display text-xl font-bold text-slate-900">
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
                {l} <span className="opacity-60 tabular-nums">{k === 'archive' ? archivedList.length : k === 'all' ? currentList.length : currentList.filter((t) => tourStage(t, state.matches) === k).length}</span>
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
            if (archive) return (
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
                        <button type="button" onClick={() => openEditT(t)} aria-label={`แก้ไข ${t.name}`} className="min-h-[30px] min-w-[36px] flex items-center justify-center rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-600">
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
                    <button type="button" onClick={() => openEditT(t)} className="min-h-[44px] rounded-xl bg-blue-600 text-white text-sm font-bold">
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

      {/* ดูข้อมูลรายการ (อ่านอย่างเดียว) มีปุ่มแก้ไข */}
      {(() => {
        const it = infoTid ? state.tournaments.find((x) => x.id === infoTid) : null;
        const row = (k: string, v?: React.ReactNode) => (v === undefined || v === null || v === '' ? null : (
          <div className="flex gap-3 py-2 border-b border-slate-100 text-sm"><div className="w-28 shrink-0 text-slate-500">{k}</div><div className="min-w-0 flex-1 text-slate-900 whitespace-pre-line break-words">{v}</div></div>
        ));
        return (
          <ResponsiveSheet
            inline={pageMode}
            open={Boolean(it) && !(pageMode && tSheetOpen)}
            onClose={closeSheets}
            title="ข้อมูลรายการ"
            subtitle={it?.name}
            footer={it ? (
              <div className="grid grid-cols-2 gap-2.5">
                <button type="button" onClick={closeSheets} className="min-h-[46px] rounded-xl bg-slate-100 text-sm font-semibold">ปิด</button>
                {can('tour_edit', it.id) && <button type="button" onClick={() => { setInfoTid(null); openEditT(it); }} className="min-h-[46px] rounded-xl bg-blue-600 text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5"><Edit3 className="w-4 h-4" /> แก้ไข</button>}
              </div>
            ) : undefined}
          >
            {it && (
              <div>
                {(it.posters && it.posters.length ? it.posters : it.poster ? [it.poster] : []).length > 0 && (
                  <div className="flex gap-2 overflow-x-auto pb-2">{(it.posters && it.posters.length ? it.posters : [it.poster as string]).map((u, i) => <img key={i} src={photoUrl(u)} alt="" className="h-40 w-auto rounded-xl object-cover shrink-0" />)}</div>
                )}
                {row('ชื่อรายการ', it.name)}
                {row('ผู้จัด', it.organizer_name ? <OrganizerLink t={it} label={false} /> : '')}
                {row('สถานะ', STATUS_TH[tourStage(it, state.matches)])}
                {row('วันที่แข่ง', fmtRange(it.start_date, it.end_date))}
                {row('ปิดรับสมัคร', it.reg_deadline ? fmtDate(it.reg_deadline) : '')}
                {row('สถานที่', it.venue)}
                {row('จังหวัด', it.province)}
                {row('จำนวนสนาม', it.courts ? `${it.courts} สนาม` : '')}
                {row('รันแมตช์', it.match_minutes ? `ทุก ${it.match_minutes} นาที` : '')}
                {row('เวลาพักเหนื่อย', it.rest_minutes ? `${it.rest_minutes} นาที` : '')}
                {row('ลูกที่ใช้แข่ง', it.shuttle)}
                {row('ช่องทางติดต่อ', it.contact ? <Linkify text={it.contact} /> : '')}
                {row('PromptPay', it.promptpay_id)}
                {row('รายละเอียด', it.description ? <Linkify text={it.description} /> : '')}
                {row('รูปแบบการแข่ง', it.format_text ? <Linkify text={it.format_text} /> : '')}
                {row('กติกา', it.rules_text ? <Linkify text={it.rules_text} /> : '')}
                {row('ประกาศ', it.notice ? <Linkify text={it.notice} /> : '')}
              </div>
            )}
          </ResponsiveSheet>
        );
      })()}

      {/* Create / Edit Tournament Sheet */}
      <ResponsiveSheet
        inline={mode === 'info'}
        open={tSheetOpen}
        onClose={mode === 'info' && editingT ? () => { setTSheetOpen(false); setInfoTid(editingT.id); } : closeSheets}
        title={editingT ? 'แก้ไขรายการแข่งขัน' : 'สร้างรายการแข่งขันใหม่'}
        subtitle={editingT ? 'กำหนดชื่อรายการ สถานที่ จำนวนสนาม และเวลาแข่ง' : 'บันทึกเป็นฉบับร่าง เพิ่มรายละเอียดและเปิดรับสมัครได้ภายหลัง'}
        footer={
          <div className="flex items-center gap-2.5">
            {editingT && can('tour_delete', editingT.id) && (
              <button
                type="button"
                onClick={() => {
                  if (!window.confirm(`ลบรายการ "${editingT.name}" ? ข้อมูลทั้งหมดของรายการนี้จะถูกลบ กู้คืนไม่ได้`)) return;
                  deleteTournament(editingT.id);
                  setTSheetOpen(false);
                }}
                className="min-h-[46px] px-4 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 text-sm font-semibold transition-colors"
              >
                ลบรายการ
              </button>
            )}
            <button
              type="button"
              onClick={() => { setTSheetOpen(false); if (mode === 'info' && editingT) setInfoTid(editingT.id); }}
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
              {savingT ? 'กำลังบันทึก…' : editingT ? 'บันทึก' : 'สร้างฉบับร่าง'}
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
          {isAdmin && (
            <label className="flex items-center gap-2 min-h-[44px]">
              <input type="checkbox" checked={tForm.is_test} onChange={(e) => setTForm({ ...tForm, is_test: e.target.checked })} className="w-5 h-5" />
              <span className="text-sm font-semibold text-slate-700">รายการทดสอบ (ไม่นับคะแนนมือ)</span>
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
          <div className="grid grid-cols-3 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700">จำนวนสนาม</span>
              <input
                type="number"
                min={1}
                max={20}
                value={tForm.courts}
                onChange={(e) => setTForm({ ...tForm, courts: Number(e.target.value) })}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm tabular-nums"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700">รันแมตช์ (ทุกกี่นาที)</span>
              <input
                type="number"
                min={10}
                max={90}
                value={tForm.match_minutes}
                onChange={(e) => setTForm({ ...tForm, match_minutes: Number(e.target.value) })}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm tabular-nums"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700">เวลาพักเหนื่อย (นาที)</span>
              <input
                type="number"
                min={0}
                max={60}
                value={tForm.rest_minutes}
                onChange={(e) => setTForm({ ...tForm, rest_minutes: Number(e.target.value) })}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm tabular-nums"
              />
            </label>
          </div>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700">ลูกที่ใช้แข่ง</span>
            <input
              value={tForm.shuttle}
              onChange={(e) => setTForm({ ...tForm, shuttle: e.target.value })}
              placeholder="เช่น ลูกขนไก่ RSL Classic / Yonex AS-50"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm focus:border-blue-500 focus:outline-none"
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700">สถานะรายการ</span>
              <select
                value={tForm.status}
                onChange={(e) => setTForm({ ...tForm, status: e.target.value as TournamentStatus })}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value="open">เปิดรับสมัคร</option>
                <option value="closed">ปิดรับสมัคร (เป็น "ประกาศสายแข่ง" อัตโนมัติเมื่อสร้างสายแล้ว)</option>
                <option value="live">กำลังแข่งขัน</option>
                <option value="draft">ฉบับร่าง</option>
              </select>
            </label>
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
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700">รายละเอียดเพิ่มเติม</span>
            <textarea
              rows={2}
              value={tForm.description}
              onChange={(e) => setTForm({ ...tForm, description: e.target.value })}
              className="w-full p-3 rounded-xl border border-slate-200 text-sm focus:border-blue-500 focus:outline-none"
            />
          </label>
          <div className="space-y-2">
            <span className="text-xs font-semibold text-slate-700">รูปโปสเตอร์ (เลือกได้หลายรูป แสดงแบบเลื่อนสไลด์)</span>
            {tForm.posters.length > 0 && (
              <div className="grid grid-cols-3 gap-2">
                {tForm.posters.map((src, i) => (
                  <div key={i} className="relative rounded-xl overflow-hidden bg-slate-100 aspect-[3/4]">
                    <img src={src} alt={`โปสเตอร์ ${i + 1}`} className="w-full h-full object-cover" />
                    <button
                      type="button"
                      aria-label="ลบรูป"
                      onClick={() => { if (window.confirm('ลบรูปนี้?')) setTForm({ ...tForm, posters: tForm.posters.filter((_, k) => k !== i) }); }}
                      className="absolute top-1 right-1 w-7 h-7 rounded-full bg-red-600 text-white text-xs font-bold"
                    >
                      ✕
                    </button>
                    {i > 0 && (
                      <button
                        type="button"
                        aria-label="เลื่อนไปก่อน"
                        onClick={() => { const a2 = [...tForm.posters]; [a2[i - 1], a2[i]] = [a2[i], a2[i - 1]]; setTForm({ ...tForm, posters: a2 }); }}
                        className="absolute bottom-1 left-1 w-7 h-7 rounded-full bg-black/60 text-white text-xs"
                      >
                        ◀
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
            <label className="w-full min-h-[44px] flex items-center justify-center rounded-xl border border-dashed border-slate-300 text-xs font-semibold text-slate-600 cursor-pointer">
              + เพิ่มรูปโปสเตอร์
              <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => { void pickPosters(e.target.files); e.target.value = ''; }} />
            </label>
          </div>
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
          {editingT && (
            <button
              type="button"
              onClick={() => toggleTournamentStatus(editingT.id)}
              className="w-full min-h-[42px] rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-800"
            >
              สลับสถานะเปิด / ปิดรับสมัครทันที
            </button>
          )}
          </>}
        </form>
      </ResponsiveSheet>

      {/* Category Manager Sheet */}
      <ResponsiveSheet
        inline={pageMode}
        open={Boolean(catManagerTid) && !(pageMode && catFormOpen)}
        onClose={closeSheets}
        title="จัดการรุ่นการแข่งขัน"
        subtitle={state.tournaments.find((t) => t.id === catManagerTid)?.name}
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
