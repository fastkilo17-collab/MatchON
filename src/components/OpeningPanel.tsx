import React, { useEffect, useState } from 'react';
import { Bell, BellRing } from 'lucide-react';
import { useMatchON } from '../context/MatchONContext';
import { sb } from '../lib/supabase';
import type { Tournament } from '../types/matchon';
import { AuthDialog } from './AuthDialog';

export function InterestCount({ tid }: { tid: string }) {
  const [count, setCount] = useState<number>();
  useEffect(() => {
    let active = true;
    sb.rpc('opening_count', { p_tid: tid }).then(({ data, error }) => {
      if (active && !error) setCount(Number(data));
    });
    return () => { active = false; };
  }, [tid]);
  return <span>{count ?? '–'} คน</span>;
}

export function OpeningPanel({ t }: { t: Tournament }) {
  const { profile, toast, reload, route } = useMatchON();
  const [auth, setAuth] = useState(false);
  const [watch, setWatch] = useState(false);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now);
  const at = t.reg_opens_at ? Date.parse(t.reg_opens_at + ':00+07:00') : 0;
  useEffect(() => {
    if (!at) return;
    const tick = window.setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(tick);
  }, [at]);
  useEffect(() => {
    if (!at || at <= Date.now() || at - Date.now() > 2147480000) return;
    const timer = window.setTimeout(() => void reload(), Math.min(at - Date.now() + 1200, 2147483647));
    return () => clearTimeout(timer);
  }, [at, reload]);
  useEffect(() => {
    let active = true;
    setWatch(false);
    if (profile) {
      setBusy(true);
      sb.from('opening_watches').select('tournament_id').eq('tournament_id', t.id).maybeSingle().then(({ data }) => {
        if (active) { setWatch(!!data); setBusy(false); }
      });
    } else setBusy(false);
    return () => { active = false; };
  }, [profile?.id, t.id]);
  async function toggle() {
    if (!profile) return setAuth(true);
    setBusy(true);
    try {
      const table = sb.from('opening_watches');
      const { error } = watch ? await table.delete().eq('tournament_id', t.id)
        : await table.insert({ tournament_id: t.id });
      if (error && error.code !== '23505') return toast('บันทึกไม่สำเร็จ กรุณาโหลดรายการใหม่', 'err');
      setWatch(!watch);
      toast(watch ? 'ยกเลิกแจ้งเตือนแล้ว' : 'จะแจ้งผ่านกระดิ่งใน MatchON เมื่อเปิดรับสมัคร');
    } finally { setBusy(false); }
  }
  const sec = Math.max(0, Math.ceil((at - now) / 1000));
  const clock = [Math.floor(sec/3600)%24, Math.floor(sec/60)%60, sec%60].map(x => String(x).padStart(2,'0')).join(':');
  return <div className="rounded-2xl bg-orange-50 text-orange-950 p-3 text-center space-y-2">
    <div className="text-sm font-bold text-orange-800">{route === 'register' ? t.name : 'กำหนดเปิดรับสมัคร'}</div>
    {at ? <>
      <p className="text-xs">เปิดรับสมัคร {new Date(at).toLocaleString('th-TH',{ timeZone:'Asia/Bangkok', dateStyle:'medium', timeStyle:'short' })} น. (เวลาไทย)</p>
      <div className="text-xl font-bold tabular-nums">{sec ? Math.floor(sec/86400) + ' วัน ' + clock : 'กำลังตรวจสอบสถานะ'}</div>
    </> : <p className="text-sm">รอประกาศวันเปิดรับสมัคร</p>}
    <button type="button" disabled={busy} aria-pressed={watch} onClick={toggle} className="flex items-center justify-center gap-2 min-h-11 w-full bg-orange-700 text-white rounded-xl text-sm font-bold disabled:opacity-60">
      {watch ? <BellRing size={17}/> : <Bell size={17}/>}
      {watch ? 'ติดตามแล้ว · ยกเลิกแจ้งเตือน' : 'แจ้งเตือนเมื่อเปิดรับสมัคร'}
    </button>
    <AuthDialog open={auth} onClose={() => setAuth(false)} lineOnly />
  </div>;
}
