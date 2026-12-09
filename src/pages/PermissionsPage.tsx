import React, { useEffect, useMemo, useState } from 'react';
import { RotateCcw, Save, ShieldCheck } from 'lucide-react';
import { useMatchON } from '../context/MatchONContext';
import { NAV_ITEMS } from '../components/AppShell';
import { FEATURES, PERM_ROLES, featureDefault, type PermRole } from '../lib/perms';
import { sb } from '../lib/supabase';

const MENUS = NAV_ITEMS.filter((n) => !n.adminOnly);
const menuDefault = (id: string, role: PermRole) => {
  const it = MENUS.find((m) => m.id === id);
  return !!it && it.roles.includes(role === 'player' ? 'player' : 'organizer');
};

function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={`relative w-10 h-6 rounded-full transition-colors shrink-0 ${on ? 'bg-emerald-600' : 'bg-slate-300'}`}
    >
      <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${on ? 'translate-x-4' : ''}`} />
    </button>
  );
}

export function PermissionsPage() {
  const { isAdmin, perms, reloadPerms, toast } = useMatchON();
  const [draft, setDraft] = useState<Record<string, boolean>>({});
  const [saving, setSaving] = useState(false);

  const effective = useMemo(() => {
    const m: Record<string, boolean> = {};
    for (const r of PERM_ROLES) {
      for (const it of MENUS) m[`menu:${it.id}|${r.id}`] = menuDefault(it.id, r.id);
      for (const f of FEATURES) if (r.id !== 'player') m[`${f.key}|${r.id}`] = featureDefault(f.key, r.id);
    }
    return { ...m, ...perms };
  }, [perms]);
  useEffect(() => setDraft(effective), [effective]);

  if (!isAdmin) return <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">เฉพาะผู้ดูแลระบบ</div>;

  const dirty = Object.keys(draft).some((k) => draft[k] !== effective[k]);
  const set = (k: string, v: boolean) => setDraft((d) => ({ ...d, [k]: v }));
  const reset = () => {
    const m: Record<string, boolean> = {};
    for (const r of PERM_ROLES) {
      for (const it of MENUS) m[`menu:${it.id}|${r.id}`] = menuDefault(it.id, r.id);
      for (const f of FEATURES) if (r.id !== 'player') m[`${f.key}|${r.id}`] = featureDefault(f.key, r.id);
    }
    setDraft(m);
  };
  const save = async () => {
    setSaving(true);
    const rows = Object.entries(draft).map(([k, allowed]) => {
      const [perm, role] = k.split('|');
      return { perm, role, allowed };
    });
    const { error } = await sb.from('role_permissions').upsert(rows, { onConflict: 'perm,role' });
    setSaving(false);
    if (error) return toast(error.message, 'err');
    await reloadPerms();
    toast('บันทึกสิทธิ์แล้ว');
  };

  const groups = [...new Set(FEATURES.map((f) => f.group))];
  const head = (roles: { id: string; label: string }[]) => (
    <div className="flex items-center gap-3 text-[10px] font-bold text-slate-500">
      {roles.map((r) => <span key={r.id} className="w-10 text-center leading-tight">{r.label}</span>)}
    </div>
  );

  return (
    <div className="space-y-5 pb-20">
      <div>
        <h2 className="font-display text-xl font-bold text-slate-900 flex items-center gap-2"><ShieldCheck className="w-5 h-5 text-blue-700" /> จัดการสิทธิ์</h2>
        <p className="text-xs text-slate-500 mt-0.5">เปิด-ปิดเมนูที่แต่ละบทบาทเห็น และฟีเจอร์ที่ทำได้ (บังคับที่ฐานข้อมูลด้วย) ผู้ดูแลระบบทำได้ทุกอย่างเสมอ</p>
      </div>

      <section className="bg-white border border-slate-200/80 rounded-2xl overflow-hidden">
        <header className="px-4 py-2.5 bg-sky-50 border-b border-slate-200 flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-sky-900">เมนู (แสดง/ซ่อน)</h3>
          {head(PERM_ROLES)}
        </header>
        <ul className="divide-y divide-slate-100">
          {MENUS.map((it) => (
            <li key={it.id} className="px-4 py-2 flex items-center justify-between gap-3">
              <span className="text-sm text-slate-800 min-w-0 truncate">{it.label}</span>
              <div className="flex items-center gap-3">
                {PERM_ROLES.map((r) => (
                  <Toggle key={r.id} on={!!draft[`menu:${it.id}|${r.id}`]} onChange={(v) => set(`menu:${it.id}|${r.id}`, v)} label={`${it.label} - ${r.label}`} />
                ))}
              </div>
            </li>
          ))}
        </ul>
      </section>

      {groups.map((g) => (
        <section key={g} className="bg-white border border-slate-200/80 rounded-2xl overflow-hidden">
          <header className="px-4 py-2.5 bg-amber-50 border-b border-slate-200 flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-amber-900">ฟีเจอร์ · {g}</h3>
            {head(PERM_ROLES.filter((r) => r.id !== 'player'))}
          </header>
          <ul className="divide-y divide-slate-100">
            {FEATURES.filter((f) => f.group === g).map((f) => (
              <li key={f.key} className="px-4 py-2 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm text-slate-800">{f.label}</div>
                  <div className="text-[11px] text-slate-500 leading-snug">{f.hint}</div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  {PERM_ROLES.filter((r) => r.id !== 'player').map((r) => (
                    <Toggle key={r.id} on={!!draft[`${f.key}|${r.id}`]} onChange={(v) => set(`${f.key}|${r.id}`, v)} label={`${f.label} - ${r.label}`} />
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}

      <div className="fixed left-0 right-0 bottom-[72px] lg:bottom-4 z-30 px-4 pointer-events-none">
        <div className="max-w-3xl mx-auto flex items-center gap-2 pointer-events-auto bg-white border border-slate-300 rounded-2xl shadow-lg p-2">
          <button type="button" onClick={reset} className="min-h-[42px] px-3 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5"><RotateCcw className="w-4 h-4" />ค่าเริ่มต้น</button>
          <button type="button" disabled={!dirty || saving} onClick={() => void save()} className="flex-1 min-h-[42px] rounded-xl bg-blue-600 disabled:bg-slate-300 text-white text-sm font-bold inline-flex items-center justify-center gap-2"><Save className="w-4 h-4" />{saving ? 'กำลังบันทึก...' : dirty ? 'บันทึกสิทธิ์' : 'ไม่มีการเปลี่ยนแปลง'}</button>
        </div>
      </div>
    </div>
  );
}
