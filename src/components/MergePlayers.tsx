import { useState } from 'react';
import { useMatchON } from '../context/MatchONContext';
import { photoUrl, sb } from '../lib/supabase';
import { PhotoLightbox } from './UiKit';

type P = { id: string; name: string; nick: string | null; photo: string | null; phone: string | null; entries: string[] };
type Group = { key: string; players: P[] };

/** ผู้ดูแลระบบ: รวมแถวนักกีฬาที่เป็นคนเดียวกัน (ย้อนกลับได้) */
export default function MergePlayers({ onChanged }: { onChanged: () => void }) {
  const { toast } = useMatchON();
  const [groups, setGroups] = useState<Group[] | null>(null);
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [zoom, setZoom] = useState<P | null>(null);

  const load = async (term = q) => {
    setBusy(true);
    const { data, error } = await sb.rpc('merge_candidates', { p_q: term.trim() });
    setBusy(false);
    setSel([]);
    if (error) return toast(error.message, 'err');
    setGroups((data as Group[]) || []);
  };

  const merge = async (g: Group) => {
    const picked = g.players.filter((p) => sel.includes(p.id));
    if (picked.length < 2) return toast('เลือกอย่างน้อย 2 คน', 'err');
    const keep = picked[0];
    if (!window.confirm(`ยืนยันว่า ${picked.length} รายการนี้เป็นคนเดียวกัน?\n${picked.map((p) => p.name).join(', ')}`)) return;
    setBusy(true);
    const { error } = await sb.rpc('merge_players', { p_keep: keep.id, p_others: picked.slice(1).map((p) => p.id) });
    setBusy(false);
    if (error) return toast(error.message, 'err');
    toast('รวมแล้ว', 'ok');
    onChanged();
    await load();
  };

  const undo = async () => {
    if (!window.confirm('ยกเลิกการรวมครั้งล่าสุด?')) return;
    const { data, error } = await sb.rpc('undo_last_merge');
    if (error) return toast(error.message, 'err');
    toast(data ? 'ยกเลิกการรวมแล้ว' : 'ไม่มีรายการให้ยกเลิก', 'ok');
    onChanged();
    await load();
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-3 space-y-3">
      <h3 className="text-sm font-bold">รวมนักกีฬาคนเดียวกัน (ผู้ดูแลระบบ)</h3>
      <p className="text-[11px] text-slate-500">ชื่อเหมือนอาจเป็นคนละคน ดูรูปและรายการก่อนติ๊ก · ค้นหาเพื่อรวมชื่อที่สะกดต่างกัน</p>
      <div className="flex gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ชื่อ (เว้นว่าง = ชื่อซ้ำ)" className="min-w-0 flex-1 min-h-[40px] px-3 rounded-xl border border-slate-200 text-sm" />
        <button type="button" disabled={busy} onClick={() => void load()} className="min-h-[40px] px-3 rounded-xl bg-blue-600 text-white text-sm font-semibold">ค้นหา</button>
      </div>
      <button type="button" onClick={() => void undo()} className="text-xs font-semibold text-slate-600 underline min-h-[32px]">ยกเลิกการรวมครั้งล่าสุด</button>
      {groups && !groups.length && <div className="text-xs text-slate-400">ไม่พบ</div>}
      {groups?.map((g) => (
        <div key={g.key} className="rounded-xl bg-slate-50 p-2 space-y-2">
          {g.players.map((p) => (
            <label key={p.id} className="flex items-start gap-2">
              <input type="checkbox" className="mt-2 w-5 h-5 shrink-0" checked={sel.includes(p.id)} onChange={(e) => setSel((s) => (e.target.checked ? [...s, p.id] : s.filter((x) => x !== p.id)))} />
              {p.photo ? (
                <button type="button" aria-label={`ดูรูปใหญ่ ${p.name}`} onClick={(e) => { e.preventDefault(); e.stopPropagation(); setZoom(p); }} className="shrink-0 rounded-full">
                  <img src={photoUrl(p.photo)} alt="" loading="lazy" className="w-10 h-10 rounded-full object-cover" />
                </button>
              ) : <span className="w-10 h-10 rounded-full bg-slate-200 shrink-0" />}
              <span className="min-w-0 text-xs">
                <span className="block font-semibold text-sm">{p.name}{p.nick && p.nick !== p.name ? ` (${p.nick})` : ''}</span>
                <span className="block text-slate-500">{p.phone || 'ไม่มีเบอร์'}</span>
                <span className="block text-slate-500 break-words">{p.entries.join(' | ')}</span>
              </span>
            </label>
          ))}
          <button type="button" disabled={busy || g.players.filter((p) => sel.includes(p.id)).length < 2} onClick={() => void merge(g)} className="w-full min-h-[40px] rounded-xl bg-slate-800 text-white text-sm font-semibold disabled:opacity-40">รวมที่เลือก</button>
        </div>
      ))}
      <PhotoLightbox src={zoom ? photoUrl(zoom.photo) : null} caption={zoom?.name} onClose={() => setZoom(null)} />
    </div>
  );
}
