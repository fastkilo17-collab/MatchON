import { ScrollLock } from '../lib/scrollLock';
import React from 'react';
import { Camera, Pencil, Plus, Trash2 } from 'lucide-react';
import { useMatchON } from '../context/MatchONContext';
import { PhotoThumb, PhotoLightbox } from './UiKit';
import { avatarDataUri, photoUrl } from '../lib/supabase';
import { deleteModel, saveModel, uploadModelPhoto, useModels, type AthleteModel } from '../lib/models';
import type { Tournament } from '../types/matchon';

/** ผู้จัดของรายการนี้แก้ไขโมเดลได้ (ฐานข้อมูลตรวจสิทธิ์อีกชั้น) */
export function useCanEditModels(t: Tournament | null | undefined, feature = 'model'): boolean {
  const { state, profile, isAdmin, isManagerOf, can } = useMatchON();
  if (!t) return false;
  return state.role === 'organizer' && can(feature, t.id) && (isAdmin || (t as any).organizer_id === profile?.id || isManagerOf(t.id));
}

/** แสดงโมเดลแยกตามรุ่น (นักกีฬาดูได้อย่างเดียว / ผู้จัดเพิ่ม-แก้ไข-ลบได้) */
export function ModelsView({ tournament, editable }: { tournament: Tournament; editable: boolean }) {
  const { state, toast } = useMatchON();
  const { items, loading, reload } = useModels(tournament.id);
  const cats = state.categories.filter((c) => c.tournament_id === tournament.id);
  const [form, setForm] = React.useState<Partial<AthleteModel> | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [zoom, setZoom] = React.useState<{ src: string; name: string } | null>(null);

  const submit = async () => {
    if (!form || !form.name?.trim()) { toast('กรอกชื่อนักกีฬาตัวอย่าง', 'err'); return; }
    setBusy(true);
    try {
      await saveModel({ ...form, tournament_id: tournament.id, name: form.name });
      setForm(null);
      await reload();
      toast('บันทึกแล้ว');
    } catch (e: any) { toast(e?.message || 'บันทึกไม่สำเร็จ', 'err'); }
    setBusy(false);
  };
  const pick = async (f?: File) => {
    if (!f) return;
    setBusy(true);
    try { const url = await uploadModelPhoto(tournament.id, f); setForm((p) => (p ? { ...p, photo: url } : p)); }
    catch (e: any) { toast(e?.message || 'อัปโหลดรูปไม่สำเร็จ', 'err'); }
    setBusy(false);
  };
  const remove = async (m: AthleteModel) => {
    if (!window.confirm(`ลบ "${m.name}" ?`)) return;
    try { await deleteModel(m.id); await reload(); } catch (e: any) { toast(e?.message || 'ลบไม่สำเร็จ', 'err'); }
  };

  const groups = [...cats.map((c) => ({ id: c.id as string | null, name: c.name, max: c.max_teams || 0 })), { id: null as string | null, name: 'ทุกรุ่น / อื่นๆ', max: 0 }];

  return (
    <div className="space-y-4">
      {loading && <div className="text-sm text-slate-400">กำลังโหลด…</div>}
      {groups.map((g) => {
        const list = items.filter((m) => (m.category_id || null) === g.id);
        if (!list.length && !editable) return null;
        if (!list.length && g.id === null) return null;
        return (
          <section key={g.id || 'none'} className="rounded-2xl border-2 border-slate-200 bg-white overflow-hidden">
            <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-blue-50 border-b-2 border-slate-200">
              <h4 className="font-display font-bold text-blue-800 flex items-center gap-2">{g.name}<span className="text-[11px] font-semibold text-slate-500 tabular-nums">{list.length} คน</span></h4>
              {!!g.max && <span className="shrink-0 rounded-full bg-blue-600 text-white px-3 py-1 text-xs font-bold shadow-sm tabular-nums">รับสมัคร {g.max} ทีม</span>}
            </div>
            <div className="p-3">
            {list.length || editable ? (
              <div className="grid grid-cols-4 gap-2">
                {list.map((m) => (
                  <div key={m.id} className="relative aspect-square self-start w-full rounded-2xl overflow-hidden bg-slate-200 min-w-0">
                    <img src={m.photo ? photoUrl(m.photo) : avatarDataUri(m.name)} alt={m.name} loading="lazy" onClick={() => setZoom({ src: m.photo ? photoUrl(m.photo) : avatarDataUri(m.name), name: m.nick && m.nick !== m.name ? `${m.name} (${m.nick})` : m.name })} className="absolute inset-0 w-full h-full object-cover cursor-zoom-in" />
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-1.5 pt-5 pb-1.5 leading-tight text-center pointer-events-none">
                      <div className="text-[11px] font-semibold text-white truncate">{m.nick || m.name}</div>
                      {m.note && <div className="text-[9px] text-amber-200 truncate">{m.note}</div>}
                    </div>
                    {editable && (
                      <div className="absolute top-1 right-1 flex flex-col gap-1">
                        <button type="button" aria-label="แก้ไข" onClick={() => setForm(m)} className="w-5 h-5 grid place-items-center rounded-full bg-white/90 text-slate-700"><Pencil className="w-3 h-3" /></button>
                        <button type="button" aria-label="ลบ" onClick={() => void remove(m)} className="w-5 h-5 grid place-items-center rounded-full bg-white/90 text-red-600"><Trash2 className="w-3 h-3" /></button>
                      </div>
                    )}
                  </div>
                ))}
                {editable && (
                  <button type="button" onClick={() => setForm({ category_id: g.id, name: '' })} aria-label={`เพิ่มโมเดล ${g.name}`} className="aspect-square self-start w-full min-w-0 rounded-2xl border-2 border-dashed border-blue-300 bg-blue-50/50 hover:bg-blue-50 text-blue-700 text-xs font-semibold flex flex-col items-center justify-center gap-1">
                    <Plus className="w-5 h-5" /> เพิ่ม
                  </button>
                )}
              </div>
            ) : <div className="text-sm text-slate-400 text-center py-2">ยังไม่มีโมเดล</div>}
            </div>
          </section>
        );
      })}

      <PhotoLightbox src={zoom?.src || null} caption={zoom?.name} onClose={() => setZoom(null)} />
      {editable && form && (
        <div className="fixed inset-0 z-[80] bg-black/50 grid place-items-end sm:place-items-center overscroll-contain" onClick={() => setForm(null)}>
          <ScrollLock />
          <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-5 space-y-3 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <h4 className="font-display font-bold text-lg">{form.id ? 'แก้ไขโมเดลนักกีฬา' : 'เพิ่มโมเดลนักกีฬา'}</h4>
            <div className="flex items-center gap-3">
              <PhotoThumb photo={form.photo} name={form.name} nick={form.nick ?? undefined} size={64} />
              <label className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-xl bg-slate-100 text-sm font-semibold cursor-pointer">
                <Camera className="w-4 h-4" /> {busy ? 'กำลังอัปโหลด…' : 'เลือกรูป'}
                <input type="file" accept="image/*" className="hidden" disabled={busy} onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ''; }} />
              </label>
            </div>
            <label className="block space-y-1"><span className="text-xs font-semibold text-slate-700">รุ่น</span>
              <select value={form.category_id || ''} onChange={(e) => setForm({ ...form, category_id: e.target.value || null })} className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm bg-white">
                <option value="">ทุกรุ่น / อื่นๆ</option>
                {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </label>
            <label className="block space-y-1"><span className="text-xs font-semibold text-slate-700">ชื่อ</span>
              <input value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm" /></label>
            <label className="block space-y-1"><span className="text-xs font-semibold text-slate-700">ชื่อเล่น</span>
              <input value={form.nick || ''} onChange={(e) => setForm({ ...form, nick: e.target.value })} className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm" /></label>
            <label className="block space-y-1"><span className="text-xs font-semibold text-slate-700">หมายเหตุ (เช่น ระดับฝีมือ)</span>
              <input value={form.note || ''} maxLength={120} onChange={(e) => setForm({ ...form, note: e.target.value })} className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm" /></label>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button type="button" onClick={() => setForm(null)} className="min-h-[46px] rounded-xl bg-slate-100 text-sm font-semibold">ยกเลิก</button>
              <button type="button" disabled={busy} onClick={() => void submit()} className="min-h-[46px] rounded-xl bg-blue-600 text-white text-sm font-semibold disabled:opacity-60">บันทึก</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
