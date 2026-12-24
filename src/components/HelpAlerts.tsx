import { useCallback, useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { useMatchON } from '../context/MatchONContext';
import { sb } from '../lib/supabase';

interface Help { id: string; tournament_id: string; court_no: number; kind: 'organizer' | 'shuttle' | 'injury'; info: string | null; created_at: string }

const META = {
  organizer: { icon: '📞', text: 'กรรมการขอติดต่อผู้จัด', cls: 'border-blue-500 bg-blue-50 text-blue-900' },
  shuttle: { icon: '🏸', text: 'ขอลูกเพิ่ม', cls: 'border-amber-500 bg-amber-50 text-amber-900' },
  injury: { icon: '🚑', text: 'นักกีฬาบาดเจ็บ', cls: 'border-red-600 bg-red-50 text-red-900' },
};

/** แจ้งเตือนจากหน้ากรรมการ: ค้างไว้จนกว่าผู้จัด/staff จะกดปิด */
export function HelpAlerts() {
  const { state, profile, isAdmin, isManagerOf, toast } = useMatchON();
  const [list, setList] = useState<Help[]>([]);
  const seen = useRef<Set<string>>(new Set());
  const on = !!profile && (isAdmin || state.tournaments.some((t) => isManagerOf(t.id)));

  const load = useCallback(async () => {
    const { data, error } = await sb.from('help_requests').select('id,tournament_id,court_no,kind,info,created_at').is('closed_at', null).order('created_at');
    if (error || !data) return;
    const rows = data as Help[];
    // สั่นเมื่อมีรายการใหม่หรือส่งซ้ำ
    const fresh = rows.filter((r) => !seen.current.has(r.id + r.created_at));
    seen.current = new Set(rows.map((r) => r.id + r.created_at));
    if (fresh.length) navigator.vibrate?.([200, 100, 200]);
    setList(rows);
  }, []);

  useEffect(() => {
    if (!on) { setList([]); return; }
    void load();
    const id = window.setInterval(() => { if (!document.hidden) void load(); }, 8000);
    const vis = () => { if (!document.hidden) void load(); };
    document.addEventListener('visibilitychange', vis);
    return () => { window.clearInterval(id); document.removeEventListener('visibilitychange', vis); };
  }, [on, load]);

  const close = async (id: string) => {
    setList((p) => p.filter((r) => r.id !== id));
    const { error } = await sb.from('help_requests').update({ closed_at: new Date().toISOString() }).eq('id', id);
    if (error) { toast('ปิดแจ้งเตือนไม่สำเร็จ', 'err'); void load(); }
  };

  if (!on || !list.length) return null;
  return (
    <div aria-live="assertive" className="fixed bottom-24 left-3 right-3 sm:left-auto sm:w-80 z-[220] flex flex-col gap-2 max-h-[55vh] overflow-y-auto">
      {list.map((r) => {
        const m = META[r.kind];
        const tname = state.tournaments.find((t) => t.id === r.tournament_id)?.name || '';
        return (
          <div key={r.id} role="alert" className={`flex items-start gap-3 rounded-2xl border-2 p-3 shadow-xl ${m.cls}`}>
            <span className="text-2xl leading-none">{m.icon}</span>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-extrabold">สนาม {r.court_no} · {m.text}</div>
              <div className="text-xs opacity-80 break-words">{[tname, r.info].filter(Boolean).join(' — ')}</div>
              <div className="text-[11px] opacity-70">{new Date(r.created_at).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })} น.</div>
            </div>
            <button type="button" aria-label="ปิด" onClick={() => void close(r.id)} className="w-10 h-10 shrink-0 grid place-items-center rounded-full bg-white/80"><X className="w-5 h-5" /></button>
          </div>
        );
      })}
    </div>
  );
}
