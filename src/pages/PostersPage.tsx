import React from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, CalendarDays, ExternalLink, ImagePlus, MapPin, Pencil, Plus, Search, Share2, Trash2, X } from 'lucide-react';
import { useCatalogState, useCatalogView } from '../lib/catalogView';
import { useMatchON } from '../context/MatchONContext';
import { PosterSlider, PosterZoom, ResponsiveSheet } from '../components/UiKit';
import { ScrollLock } from '../lib/scrollLock';
import { CATEGORY_PRESETS, TH_PROVINCES, addBoard, catStyle, deleteBoard, updateBoard, type BoardRow, fmtRange, mergeBoard, monthKey, venueLine, monthLabel, uploadBoardImage, useBoard, type BoardItem } from '../lib/posterBoard';
import { PageTabs } from '../components/PageTabs';

function CatChip({ name, small = false }: { name: string; small?: boolean }) {
  if (!name) return null;
  const c = catStyle(name);
  return <span className={`inline-flex items-center gap-1 rounded-full border font-bold shadow-sm whitespace-nowrap ${small ? 'text-[10px] px-1.5 py-0.5' : 'text-[11px] px-2 py-0.5'} ${c.cls}`}><span aria-hidden>{c.icon}</span>{name}</span>;
}

/** กล่องดูโปสเตอร์ขนาดใหญ่ + รายละเอียด */
export function PosterDetail({ item, onClose }: { item: BoardItem | null; onClose: () => void }) {
  const { isAdmin, setActiveTid, navigate, toast } = useMatchON();
  const [editing, setEditing] = React.useState(false);
  const [zoom, setZoom] = React.useState<number | null>(null);
  if (!item) return null;
  if (editing && item.row) {
    return createPortal(
      <div role="dialog" aria-label="แก้ไขโปสเตอร์" className="fixed inset-0 z-[210] bg-black/70 overflow-y-auto overscroll-contain p-3">
        <ScrollLock />
        <div className="mx-auto max-w-md my-4 space-y-2">
          <div className="flex items-center justify-between text-white"><span className="font-display font-bold">แก้ไขโปสเตอร์</span><button type="button" aria-label="ปิด" onClick={() => setEditing(false)} className="w-10 h-10 grid place-items-center rounded-full bg-white/15"><X className="w-5 h-5" /></button></div>
          <PosterForm initial={item.row} onDone={() => { setEditing(false); onClose(); toast('บันทึกแล้ว'); }} />
        </div>
      </div>,
      document.body,
    );
  }
  const del = async () => {
    if (!window.confirm('ลบโปสเตอร์นี้ออกจากกระดาน?')) return;
    try { await deleteBoard(item.id); onClose(); toast('ลบแล้ว'); } catch (e) { toast(e instanceof Error ? e.message : 'ลบไม่สำเร็จ'); }
  };
  return createPortal(
    <div role="dialog" aria-label={item.title || 'โปสเตอร์'} onClick={onClose} className="fixed inset-0 z-[200] bg-black/85 flex items-center justify-center p-3 overscroll-contain">
      <ScrollLock />
      <div onClick={(e) => e.stopPropagation()} className="relative w-full max-w-md max-h-[94vh] overflow-y-auto overscroll-contain rounded-3xl bg-white shadow-2xl">
        <button type="button" aria-label="ปิด" onClick={onClose} className="absolute right-3 top-3 z-10 w-10 h-10 grid place-items-center rounded-full bg-black/55 text-white"><X className="w-5 h-5" /></button>
        <PosterSlider images={item.images} maxH={Math.round(window.innerHeight * 0.6)} onZoom={setZoom} />
        <div className="p-4 space-y-2.5">
          {item.category && <div><CatChip name={item.category} /></div>}
          <div className={`font-display text-lg font-extrabold leading-snug ${item.title ? 'text-slate-900' : 'text-slate-400'}`}>{item.title || 'ยังไม่ระบุชื่อรายการ'}</div>
          <div className="space-y-1 text-sm text-slate-600">
            {item.start && <div className="flex items-center gap-1.5"><CalendarDays className="w-4 h-4 text-amber-600 shrink-0" />{fmtRange(item.start, item.end)}</div>}
            {(item.venue || item.province) && <div className="flex items-start gap-1.5"><MapPin className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" /><span className="min-w-0 break-words">{venueLine(item.venue, item.province)}</span></div>}
          </div>
          <div className="flex flex-wrap gap-2 pt-1">
            {item.kind === 'matchon' && (
              <button type="button" onClick={() => { onClose(); setActiveTid(item.id); navigate('home'); }} className="min-h-[44px] px-4 rounded-xl bg-blue-600 text-white text-sm font-bold inline-flex items-center gap-1.5">สมัคร / ดูรายการ <ArrowRight className="w-4 h-4" /></button>
            )}
            {item.source && (
              <a href={item.source} target="_blank" rel="noopener noreferrer" className="min-h-[44px] px-4 rounded-xl bg-slate-100 text-slate-800 text-sm font-semibold inline-flex items-center gap-1.5">ลิงค์สมัคร <ExternalLink className="w-4 h-4" /></a>
            )}
            {isAdmin && item.kind === 'board' && (
              <button type="button" onClick={() => setEditing(true)} className="min-h-[44px] px-4 rounded-xl bg-amber-50 text-amber-800 text-sm font-semibold inline-flex items-center gap-1.5"><Pencil className="w-4 h-4" /> แก้ไข</button>
            )}
            {isAdmin && item.kind === 'board' && (
              <button type="button" onClick={del} className="min-h-[44px] px-4 rounded-xl bg-red-50 text-red-700 text-sm font-semibold inline-flex items-center gap-1.5"><Trash2 className="w-4 h-4" /> ลบ</button>
            )}
          </div>
        </div>
      </div>
      <PosterZoom images={item.images} start={zoom} caption={item.title || undefined} onClose={() => setZoom(null)} />
    </div>,
    document.body,
  );
}

/** แถบสไลด์โปสเตอร์ในหน้าหลัก (สูงสุด 10 ใบ) */
export function PosterStrip() {
  const { state, navigate } = useMatchON();
  const { rows } = useBoard();
  const [open, setOpen] = React.useState<BoardItem | null>(null);
  const items = React.useMemo(() => mergeBoard(state.tournaments, rows), [state.tournaments, rows]);
  // เลื่อนอัตโนมัติทุก 5 วินาที (หยุดตอนแตะ/ชี้ หรือเปิดรูปอยู่) ถึงใบสุดท้ายแล้ววนกลับใบแรก
  const strip = React.useRef<HTMLDivElement>(null);
  const [hold, setHold] = React.useState(false);
  React.useEffect(() => {
    if (hold || open) return;
    const id = window.setInterval(() => {
      const el = strip.current;
      if (!el || el.children.length < 2) return;
      const step = (el.children[1] as HTMLElement).offsetLeft - (el.children[0] as HTMLElement).offsetLeft;
      if (el.scrollLeft + el.clientWidth >= el.scrollWidth - 4) el.scrollTo({ left: 0, behavior: 'smooth' });
      else el.scrollBy({ left: step, behavior: 'smooth' });
    }, 5000);
    return () => window.clearInterval(id);
  }, [hold, open, items.length]);
  if (!items.length) return null;
  const top = items.slice(0, 10);
  return (
    <section className="-mx-4 px-4 py-2 space-y-1.5 bg-blue-100/70 border-y border-blue-200 sm:mx-0 sm:rounded-3xl sm:border">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h3 className="font-display text-xl font-bold text-slate-900">โปสเตอร์รายการทั่วประเทศ</h3>
          <p className="text-xs text-slate-500 mt-0.5">ทั้งหมด {items.length} รายการ · เรียงตามวันใกล้ถึง</p>
        </div>
        <button type="button" onClick={() => navigate('posters')} className="inline-flex items-center gap-1 text-xs font-bold text-blue-700 min-h-[40px] shrink-0">ดูทั้งหมด ({items.length}) <ArrowRight className="w-4 h-4" /></button>
      </div>
      <div ref={strip} onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)} onTouchStart={() => setHold(true)} onTouchEnd={() => setHold(false)} onTouchCancel={() => setHold(false)} className="-mx-4 px-4 sm:mx-0 sm:px-0 flex gap-3 overflow-x-auto snap-x snap-mandatory pb-1 [scrollbar-width:none]">
        {top.map((p) => (
          <button key={p.key} type="button" onClick={() => setOpen(p)} aria-label={p.title || 'โปสเตอร์'} className="relative snap-start shrink-0 w-40 sm:w-48 aspect-[3/4] rounded-2xl overflow-hidden bg-slate-200 border border-slate-200 shadow-sm text-left">
            <img src={p.poster} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover" />
            {p.images.length > 1 && <span className="absolute right-1.5 top-1.5 rounded-full bg-black/60 text-white text-[10px] font-bold px-1.5 py-0.5">{p.images.length} รูป</span>}
            {p.category && <span className="absolute left-1.5 top-1.5"><CatChip name={p.category} small /></span>}
            <div className="absolute inset-x-0 bottom-0 pt-14 pb-2.5 px-2.5 bg-gradient-to-t from-black/95 via-black/70 to-transparent">
              {p.start && <div className="text-[11px] font-extrabold text-amber-300 tabular-nums [text-shadow:0_2px_6px_rgba(0,0,0,1),0_0_3px_rgba(0,0,0,1),0_1px_2px_rgba(0,0,0,1)]">{fmtRange(p.start, p.end)}</div>}
              {p.title && <div className="text-xs font-semibold text-white leading-tight line-clamp-2">{p.title}</div>}
              {venueLine(p.venue, p.province) && <div className="text-[10px] text-white/80 mt-0.5 line-clamp-1">{venueLine(p.venue, p.province)}</div>}
            </div>
          </button>
        ))}
        <button type="button" onClick={() => navigate('posters')} className="snap-start shrink-0 w-40 sm:w-48 aspect-[3/4] rounded-2xl border-2 border-dashed border-slate-300 grid place-items-center text-slate-500 text-sm font-bold">ดูทั้งหมด<br />→</button>
      </div>
      <PosterDetail item={open} onClose={() => setOpen(null)} />
    </section>
  );
}

/** หน้าแกลเลอรีโปสเตอร์ทั้งหมด */
export function PostersPage() {
  const { state, isAdmin, toast } = useMatchON();
  const { rows, loading } = useBoard();
  const { values, stripRef } = useCatalogView('posters', !loading);
  const [q, setQ] = useCatalogState(values, 'q', '');
  const [mon, setMon] = useCatalogState(values, 'mon', '');
  const [prov, setProv] = useCatalogState(values, 'prov', '');
  const [cat, setCat] = useCatalogState(values, 'cat', '');
  const [open, setOpen] = React.useState<BoardItem | null>(null);
  const [adding, setAdding] = React.useState(false);
  const all = React.useMemo(() => mergeBoard(state.tournaments, rows), [state.tournaments, rows]);
  const cats = [...new Set(all.map((x) => x.category).filter(Boolean))];
  const months = [...new Set(all.filter((x) => x.start).map((x) => monthKey(x.start)))];
  const provs = [...new Set(all.map((x) => x.province).filter(Boolean))].sort();
  const list = all.filter((x) => (!mon || (x.start && monthKey(x.start) === mon)) && (!prov || x.province === prov) && (!cat || x.category === cat) && (!q || `${x.title} ${x.venue} ${x.province}`.toLowerCase().includes(q.toLowerCase())));

  return (
    <div className="space-y-3 pb-6">
      <PageTabs active="posters" />

      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row gap-2">
          <label className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ค้นหาชื่อรายการ สนาม จังหวัด" className="w-full min-h-[44px] pl-9 pr-3 rounded-xl border border-slate-300 bg-white text-sm" />
          </label>
          <div className="flex gap-2">
              <select aria-label="จังหวัด" value={prov} onChange={(e) => setProv(e.target.value)} className="flex-1 min-w-0 min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-sm sm:w-48">
                <option value="">ทุกจังหวัด</option>
                {provs.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
              <select aria-label="เดือน" value={mon} onChange={(e) => setMon(e.target.value)} className="flex-1 min-w-0 min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-sm sm:w-40">
                <option value="">ทุกเดือน</option>
                {months.map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}
              </select>
          </div>
        </div>
        {cats.length > 0 && (
          <div ref={stripRef} className="flex flex-nowrap gap-1.5 overflow-x-auto overscroll-x-contain no-scrollbar pb-1">
            {['', ...cats].map((c) => (
              <button key={c || 'all'} type="button" aria-pressed={cat === c} onClick={() => setCat(c)} className={`shrink-0 min-h-[32px] px-2.5 rounded-full text-[11px] font-bold border inline-flex items-center gap-1 whitespace-nowrap ${cat === c ? 'bg-slate-900 border-slate-900 text-white' : 'bg-white border-slate-300 text-slate-700'}`}>
                {c ? <><span aria-hidden>{catStyle(c).icon}</span>{c} <span className="opacity-60 tabular-nums">{all.filter((x) => x.category === c).length}</span></> : <>ทุกประเภท <span className="opacity-60 tabular-nums">{all.length}</span></>}
              </button>
            ))}
          </div>
        )}
        <div className="flex items-center justify-between gap-3">
          <p className="text-base font-bold text-slate-900">ทั้งหมด {all.length} รายการ</p>
          <button
            type="button"
            aria-label="แชร์หน้านี้"
            onClick={async () => {
              const url = `${window.location.origin}${import.meta.env.BASE_URL}posters/?v=2`;
              try {
                if (navigator.share) { await navigator.share({ title: 'โปสเตอร์รายการแข่งแบดทั่วประเทศ — MatchON', text: 'รวมโปสเตอร์รายการแข่งแบดมินตันทั่วประเทศ ดูวันที่ สนาม และลิงก์สมัคร', url }); return; }
              } catch (err: any) { if (err?.name === 'AbortError') return; }
              try { await navigator.clipboard.writeText(url); toast('คัดลอกลิงก์แล้ว'); } catch { window.prompt('คัดลอกลิงก์นี้', url); }
            }}
            className="shrink-0 min-h-[40px] px-3.5 rounded-xl border border-slate-200 bg-white hover:border-blue-300 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5"
          ><Share2 className="w-4 h-4" /> แชร์</button>
        </div>
        {isAdmin && (
          <button type="button" onClick={() => setAdding(true)} className="min-h-[44px] px-4 rounded-xl bg-emerald-600 text-white text-sm font-bold inline-flex items-center gap-1.5"><Plus className="w-4 h-4" /> เพิ่มโปสเตอร์ (ผู้ดูแลเว็บ)</button>
        )}
        {isAdmin && (
          <ResponsiveSheet open={adding} onClose={() => setAdding(false)} title="เพิ่มโปสเตอร์">
            <PosterForm onDone={() => { setAdding(false); toast('เพิ่มโปสเตอร์แล้ว'); }} />
          </ResponsiveSheet>
        )}
      </div>

      {loading && !all.length ? (
        <div className="p-10 text-center text-sm text-slate-500">กำลังโหลด…</div>
      ) : list.length ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {list.map((p) => (
            <button key={p.key} type="button" onClick={() => setOpen(p)} aria-label={p.title || 'โปสเตอร์'} className="relative w-full aspect-[3/4] rounded-2xl overflow-hidden bg-slate-200 border border-slate-200 shadow-sm text-left block group">
              <img src={p.poster} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />
              {p.start ? <span className="absolute left-2 top-2 rounded-full bg-white text-slate-900 text-[11px] font-extrabold px-2.5 py-1 shadow-[0_4px_14px_rgba(0,0,0,0.9)] tabular-nums">{fmtRange(p.start, p.end)}</span> : isAdmin && <span className="absolute left-2 top-2 rounded-full bg-white/90 text-slate-600 text-[11px] font-bold px-2.5 py-1 shadow">ยังไม่ใส่วันที่</span>}
              {p.images.length > 1 && <span className="absolute right-2 top-2 rounded-full bg-black/60 text-white text-[11px] font-bold px-2 py-1">{p.images.length} รูป</span>}
              {p.category && <span className="absolute left-2 top-10 flex rounded-full shadow-[0_4px_14px_rgba(0,0,0,0.9)]"><CatChip name={p.category} /></span>}
              <div className="absolute inset-x-0 bottom-0 pt-14 pb-2.5 px-2.5 bg-gradient-to-t from-black/95 via-black/70 to-transparent">
                {p.title ? <div className="text-xs font-semibold text-white leading-tight line-clamp-2">{p.title}</div> : isAdmin && <div className="text-xs text-white/70">ยังไม่ระบุชื่อ</div>}
                {venueLine(p.venue, p.province) && <div className="text-[10px] text-white/80 mt-0.5 line-clamp-1">{venueLine(p.venue, p.province)}</div>}
              </div>
            </button>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center text-sm text-slate-500">ไม่พบโปสเตอร์ที่ตรงกับตัวกรอง</div>
      )}
      <PosterDetail item={open} onClose={() => setOpen(null)} />
    </div>
  );
}

type Img = { url?: string; file?: File; prev: string };

/** ฟอร์มเพิ่ม/แก้ไขโปสเตอร์: ต้องมีรูปอย่างน้อย 1 รูป ส่วนอื่นเว้นว่างได้ แก้ภายหลังได้ */
const venueKey = (v: string) => v.trim().replace(/\s+/g, ' ').toLowerCase();

function PosterForm({ initial, onDone }: { initial?: BoardRow; onDone: () => void }) {
  const { toast, state } = useMatchON();
  const { rows: saved } = useBoard();
  // ตัวเลือกที่เคยบันทึกไว้ + สนามของรายการใน MatchON + รายชื่อจังหวัด
  const venueOpts = React.useMemo(() => [...new Set([...saved.map((r) => r.venue || ''), ...state.tournaments.map((t) => t.venue || '')].filter(Boolean))].sort((a, b) => a.localeCompare(b, 'th')), [saved, state.tournaments]);
  const catOpts = React.useMemo(() => [...new Set([...CATEGORY_PRESETS, ...saved.map((r) => r.category || '').filter(Boolean)])], [saved]);
  const provOpts = React.useMemo(() => [...new Set([...saved.map((r) => r.province || '').filter(Boolean), ...TH_PROVINCES])], [saved]);
  const [f, setF] = React.useState({
    title: initial?.title || '', event_date: initial?.event_date || '', end_date: initial?.end_date || '',
    venue: initial?.venue || '', province: initial?.province || '', category: initial?.category || '', source_url: initial?.source_url || '',
  });
  const [imgs, setImgs] = React.useState<Img[]>(() => (initial ? (initial.posters && initial.posters.length ? initial.posters : [initial.poster_url]).map((u) => ({ url: u, prev: u })) : []));
  const [busy, setBusy] = React.useState(false);
  // สนามที่เคยใส่จังหวัดไว้ -> ใช้จังหวัดที่ใส่บ่อยที่สุดของสนามนั้น
  const venueProv = React.useMemo(() => {
    const count = new Map<string, Map<string, number>>();
    [...saved, ...state.tournaments].forEach((r) => {
      const v = venueKey(r.venue || '');
      const pv = (r.province || '').trim();
      if (!v || !pv) return;
      const m = count.get(v) || new Map<string, number>();
      m.set(pv, (m.get(pv) || 0) + 1);
      count.set(v, m);
    });
    return new Map([...count].map(([v, m]) => [v, [...m].sort((a, b) => b[1] - a[1])[0][0]]));
  }, [saved, state.tournaments]);
  // จังหวัดที่ระบบเติมให้ล่าสุด (ไม่ทับค่าที่ผู้ใช้พิมพ์เอง)
  const autoProv = React.useRef('');
  const setVenue = (venue: string) => {
    const found = venueProv.get(venueKey(venue)) || '';
    setF((cur) => {
      if (cur.province && cur.province !== autoProv.current) return { ...cur, venue };
      autoProv.current = found;
      return { ...cur, venue, province: found };
    });
  };
  const blobs = React.useRef<string[]>([]);
  React.useEffect(() => () => blobs.current.forEach((u) => URL.revokeObjectURL(u)), []);
  const pick = (list: FileList | null) => {
    const add = Array.from(list || []).map((file) => { const prev = URL.createObjectURL(file); blobs.current.push(prev); return { file, prev } as Img; });
    setImgs((cur) => [...cur, ...add].slice(0, 8));
  };
  const inp = 'w-full min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-sm';
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!imgs.length) { toast('เลือกรูปโปสเตอร์อย่างน้อย 1 รูป'); return; }
    setBusy(true);
    try {
      const urls: string[] = [];
      for (const im of imgs) urls.push(im.url || (await uploadBoardImage(im.file as File)));
      const row = {
        title: f.title.trim(), poster_url: urls[0], posters: urls, event_date: f.event_date || null, end_date: f.event_date && f.end_date ? f.end_date : null,
        venue: f.venue.trim() || null, province: f.province.trim() || null, category: f.category.trim() || null, source_url: f.source_url.trim() || null,
      };
      if (initial) await updateBoard(initial.id, row); else await addBoard(row);
      onDone();
    } catch (err) { toast(err instanceof Error ? err.message : 'บันทึกไม่สำเร็จ'); } finally { setBusy(false); }
  };
  return (
    <form onSubmit={submit} className="rounded-2xl bg-white border border-slate-300 p-4 space-y-3">
      <label className="flex items-center gap-2 min-h-[44px] px-3 rounded-xl border border-dashed border-slate-400 text-sm text-slate-600 cursor-pointer">
        <ImagePlus className="w-4 h-4" /> {imgs.length ? `${imgs.length} รูป · กดเพื่อเพิ่มรูป` : 'เลือกรูปโปสเตอร์ * (หลายรูปได้ สูงสุด 8)'}
        <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => { pick(e.target.files); e.target.value = ''; }} />
      </label>
      {imgs.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {imgs.map((im, i) => (
            <div key={im.prev} className="relative shrink-0">
              <img src={im.prev} alt={`รูปที่ ${i + 1}`} className="w-20 h-28 object-cover rounded-lg border border-slate-300" />
              <span className="absolute left-1 top-1 rounded bg-black/60 text-white text-[10px] font-bold px-1">{i + 1}</span>
              <button type="button" aria-label={`ลบรูปที่ ${i + 1}`} onClick={() => setImgs(imgs.filter((_, k) => k !== i))} className="absolute -right-1.5 -top-1.5 w-6 h-6 grid place-items-center rounded-full bg-red-600 text-white"><X className="w-3.5 h-3.5" /></button>
              {i > 0 && <button type="button" aria-label="เลื่อนไปก่อน" onClick={() => setImgs(imgs.map((x, k, a) => (k === i - 1 ? a[i] : k === i ? a[i - 1] : x)))} className="absolute left-0 bottom-0 w-6 h-6 grid place-items-center rounded-tr-lg bg-white/90 text-slate-800 text-xs font-bold">←</button>}
            </div>
          ))}
        </div>
      )}
      <p className="text-xs text-slate-500">ข้อมูลด้านล่างไม่บังคับ ใส่ภายหลังได้ (รายการที่ยังไม่ใส่วันที่จะอยู่ท้ายสุดและไม่หมดอายุ)</p>
      <input className={inp} placeholder="ชื่อรายการ" maxLength={120} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
      <div className="grid grid-cols-2 gap-2">
        <label className="text-xs text-slate-500 space-y-1">วันแข่ง<input type="date" className={inp} value={f.event_date} onChange={(e) => setF({ ...f, event_date: e.target.value })} /></label>
        <label className="text-xs text-slate-500 space-y-1">ถึงวันที่ (ถ้ามี)<input type="date" className={inp} value={f.end_date} min={f.event_date} onChange={(e) => setF({ ...f, end_date: e.target.value })} /></label>
      </div>
      <div className="space-y-1.5">
        <input className={inp} list="board-cats" autoComplete="off" placeholder="ประเภทรายการ (พิมพ์หรือเลือก)" maxLength={40} value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} />
        <div className="flex flex-wrap gap-1.5">
          {catOpts.map((c) => (
            <button key={c} type="button" onClick={() => setF({ ...f, category: f.category === c ? '' : c })} className={`min-h-[34px] px-3 rounded-full text-xs font-bold border inline-flex items-center gap-1 ${f.category === c ? `${catStyle(c).cls} ring-2 ring-slate-400` : 'bg-white border-slate-300 text-slate-600'}`}><span aria-hidden>{catStyle(c).icon}</span>{c}</button>
          ))}
        </div>
        <p className="text-[11px] text-slate-400">ประเภทใหม่ที่พิมพ์เอง จะบันทึกและขึ้นเป็นตัวเลือกในครั้งถัดไป</p>
      </div>
      <datalist id="board-cats">{catOpts.map((v) => <option key={v} value={v} />)}</datalist>
      <div className="grid grid-cols-2 gap-2">
        <input className={inp} list="board-venues" autoComplete="off" placeholder="สนาม/สถานที่ (พิมพ์หรือเลือก)" maxLength={120} value={f.venue} onChange={(e) => setVenue(e.target.value)} />
        <input className={inp} list="board-provinces" autoComplete="off" placeholder="จังหวัด (พิมพ์หรือเลือก)" maxLength={60} value={f.province} onChange={(e) => setF({ ...f, province: e.target.value })} />
      </div>
      <datalist id="board-venues">{venueOpts.map((v) => <option key={v} value={v} />)}</datalist>
      <datalist id="board-provinces">{provOpts.map((v) => <option key={v} value={v} />)}</datalist>
      <input className={inp} placeholder="ลิงก์ที่มา (เช่น เพจผู้จัด) https://…" value={f.source_url} onChange={(e) => setF({ ...f, source_url: e.target.value })} />
      <button type="submit" disabled={busy} className="w-full min-h-[46px] rounded-xl bg-blue-600 disabled:opacity-50 text-white text-sm font-bold">{busy ? 'กำลังบันทึก…' : initial ? 'บันทึกการแก้ไข' : 'บันทึกโปสเตอร์'}</button>
    </form>
  );
}
