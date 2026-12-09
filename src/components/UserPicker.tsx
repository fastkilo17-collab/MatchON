import React, { useEffect, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { sb } from '../lib/supabase';

export interface PickedUser { id: string; display_name: string | null; avatar_url: string | null; email_hint: string | null }

/** ค้นหาผู้ใช้ (พิมพ์ ≥2 ตัว) แล้วเลือกจากรายการ — onChange ส่งรหัสผู้ใช้ที่เลือก หรือข้อความที่พิมพ์ (ใช้ค้นแบบเดิมได้) */
export function UserPicker({ value, onChange, tournamentId, placeholder, className = '' }: {
  value: string; onChange: (v: string) => void; tournamentId?: string; placeholder?: string; className?: string;
}) {
  const [text, setText] = useState('');
  const [picked, setPicked] = useState<PickedUser | null>(null);
  const [rows, setRows] = useState<PickedUser[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');
  const box = useRef<HTMLDivElement>(null);
  const seq = useRef(0);

  // ล้างจากภายนอก (เช่น เพิ่มสำเร็จแล้วตั้ง value เป็นค่าว่าง)
  useEffect(() => {
    if (value === '') { setPicked(null); setText(''); setRows([]); }
  }, [value]);

  useEffect(() => {
    if (picked || text.trim().length < 2) { setRows([]); setErr(''); setLoading(false); return; }
    const mine = ++seq.current;
    setLoading(true);
    const h = window.setTimeout(async () => {
      const { data, error } = await sb.rpc('search_users', { p_q: text.trim(), p_tournament: tournamentId || null });
      if (mine !== seq.current) return;
      setLoading(false);
      if (error) { setErr(error.message); setRows([]); return; }
      setErr('');
      setRows((data || []) as PickedUser[]);
    }, 250);
    return () => window.clearTimeout(h);
  }, [text, picked, tournamentId]);

  useEffect(() => {
    const close = (e: PointerEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, []);

  const pick = (u: PickedUser) => { setPicked(u); setOpen(false); setRows([]); onChange(u.id); };
  const clear = () => { setPicked(null); setText(''); onChange(''); };
  const avatar = (u: PickedUser) => (u.avatar_url
    ? <img src={u.avatar_url} alt="" referrerPolicy="no-referrer" className="w-8 h-8 rounded-full object-cover bg-slate-100 shrink-0" />
    : <div className="w-8 h-8 rounded-full bg-slate-100 grid place-items-center text-slate-400 text-sm shrink-0">👤</div>);

  return (
    <div ref={box} className={`relative ${className}`}>
      {picked ? (
        <div className="flex items-center gap-2.5 min-h-[44px] px-3 rounded-xl border border-blue-300 bg-blue-50/60">
          {avatar(picked)}
          <div className="min-w-0 flex-1">
            <div className="text-sm font-bold text-slate-900 truncate">{picked.display_name || picked.email_hint || 'ผู้ใช้'}</div>
            {picked.email_hint && <div className="text-[11px] text-slate-500 truncate">{picked.email_hint}</div>}
          </div>
          <button type="button" onClick={clear} aria-label="ล้างที่เลือก" className="min-w-[32px] min-h-[32px] grid place-items-center rounded-lg text-slate-500 hover:bg-white"><X className="w-4 h-4" /></button>
        </div>
      ) : (
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            value={text}
            onChange={(e) => { setText(e.target.value); setOpen(true); onChange(e.target.value); }}
            onFocus={() => setOpen(true)}
            placeholder={placeholder}
            autoComplete="off"
            className="w-full min-h-[44px] pl-9 pr-3.5 rounded-xl border border-slate-200 text-sm bg-white focus:border-blue-500 focus:outline-none"
          />
        </div>
      )}
      {open && !picked && text.trim().length >= 2 && (
        <div className="absolute z-30 left-0 right-0 mt-1 rounded-xl border border-slate-200 bg-white shadow-lg max-h-64 overflow-y-auto">
          {loading && <div className="px-3 py-2.5 text-xs text-slate-500">กำลังค้นหา…</div>}
          {!loading && err && <div className="px-3 py-2.5 text-xs text-red-600">{err}</div>}
          {!loading && !err && rows.length === 0 && <div className="px-3 py-2.5 text-xs text-slate-500">ไม่พบผู้ใช้ — ต้องล็อกอินเข้าเว็บมาอย่างน้อยหนึ่งครั้งจึงจะค้นเจอ</div>}
          {rows.map((u) => (
            <button key={u.id} type="button" onClick={() => pick(u)} className="w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-slate-50 border-b border-slate-100 last:border-0">
              {avatar(u)}
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-900 truncate">{u.display_name || 'ไม่มีชื่อ'}</div>
                {u.email_hint && <div className="text-[11px] text-slate-500 truncate">{u.email_hint}</div>}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
