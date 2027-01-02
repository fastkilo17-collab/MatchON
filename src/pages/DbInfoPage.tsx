import { SectionLayout, bar, panel, searchBox, tabStyle } from '../components/SectionLayout';
import React from 'react';
import { AthletePhotoAdmin } from '../components/AthletePhotoAdmin';
import { Edit3, RefreshCw } from 'lucide-react';
import { useMatchON } from '../context/MatchONContext';
import { sb } from '../lib/supabase';
import { fmtRange, tourStage } from '../utils/bracket';
import { StageBadge } from '../components/TourCard';

interface Row {
  id: string; name: string; status: string; start_date: string | null; end_date: string | null;
  poster_bytes: number; poster_files: number; teams: number; athletes: number; athlete_file_bytes: number; athlete_row_bytes: number;
}
interface Report {
  tournaments: Row[]; db_bytes: number; storage_bytes: number; storage_files: number; board_bytes: number; board_count: number; players: number;
}

// แพ็กเกจ Supabase ปัจจุบัน (Free)
const DB_LIMIT = 500 * 1024 * 1024;
const STORAGE_LIMIT = 1024 * 1024 * 1024;

const size = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : n >= 1024 ? `${Math.round(n / 1024)} KB` : `${n} B`);

interface AuditRow {
  bucket_id: string; files: number; bytes: number; review_files: number; review_bytes: number;
  deferred: number; extra_files: number; extra_bytes: number;
}

function StorageAudit() {
  const [rows, setRows] = React.useState<AuditRow[] | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState('');
  const scan = async () => {
    setBusy(true);
    setError('');
    setRows(null);
    try {
      const { data, error: e } = await sb.rpc('admin_storage_audit');
      if (e) { setError(e.code === 'PGRST202' ? 'ยังไม่พบฟังก์ชันตรวจพื้นที่ กรุณาตรวจ migration 067' : e.message); return; }
      setRows(data as AuditRow[]);
    } catch { setError('ตรวจไม่สำเร็จ กรุณาลองอีกครั้ง'); }
    finally { setBusy(false); }
  };
  return (
    <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-bold text-sm">ตรวจไฟล์ใน Storage</h3>
        <button type="button" onClick={scan} disabled={busy} className="min-h-[40px] px-3 rounded-xl bg-blue-600 text-white text-xs font-bold disabled:opacity-50">{busy ? 'กำลังตรวจ…' : 'ตรวจโดยไม่ลบ'}</button>
      </div>
      <div aria-live="polite" className="text-xs space-y-2">
        {error && <p className="text-red-700">{error}</p>}
        {rows?.length === 0 && <p>ไม่พบไฟล์ในกลุ่มที่ตรวจ</p>}
        {rows?.map((r) => (
          <div key={r.bucket_id} className="border-t pt-2 space-y-1 text-slate-600 tabular-nums">
            <div className="font-bold text-slate-900">{r.bucket_id} · {r.files} ไฟล์ ({size(r.bytes)})</div>
            <div>ไฟล์อายุเกิน 7 วัน* ที่ไม่พบการอ้างอิง · {r.review_files} ไฟล์ ({size(r.review_bytes)})</div>
            <div>อาจซ้ำ (ส่วนเกิน) · {r.extra_files} ไฟล์ ({size(r.extra_bytes)})</div>
            <div>พักตรวจ (ไฟล์ใหม่หรือพาธพิเศษ) · {r.deferred} ไฟล์</div>
          </div>
        ))}
        {rows && <p className="text-slate-500">* นับจากวันที่สร้างหรือแก้ไขไฟล์ล่าสุด ตรวจเฉพาะแหล่งอ้างอิงที่รู้จัก ไฟล์ขนาดและ ETag เท่ากันอาจซ้ำกันได้ ทั้งสองกลุ่มอาจทับซ้อนกัน ต้องตรวจสอบก่อนลบ</p>}
      </div>
    </div>
  );
}

export function DbInfoPage() {
  const { state, isAdmin, setActiveTid, navigate, toast, reload } = useMatchON();
  const [query, setQuery] = React.useState('');
  const [tab, setTab] = React.useState(0);
  const [saving, setSaving] = React.useState(false);
  const hold = async (r: Row, value: boolean) => {
    if (!window.confirm((value ? 'นำกลับหน้ารวมและพักการเข้าคลังอัตโนมัติ' : 'เปิดการเข้าคลังอัตโนมัติรอบถัดไป') + ' สำหรับ ' + r.name + '?')) return;
    setSaving(true);
    try {
      const { error } = await sb.rpc('admin_archive_hold', { p_tournament: r.id, p_hold: value });
      if (error) { toast(error.message, 'err'); return; }
      await reload();
      toast(value ? 'พักการเข้าคลังแล้ว' : 'เปิดการเข้าคลังอัตโนมัติแล้ว');
    } finally { setSaving(false); }
  };
  const [data, setData] = React.useState<Report | null>(null);
  const [error, setError] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const load = React.useCallback(async () => {
    setBusy(true);
    const { data: d, error: e } = await sb.rpc('admin_db_report');
    setBusy(false);
    if (e) { setError(e.message); return; }
    setError('');
    setData(d as Report);
  }, []);
  React.useEffect(() => { if (isAdmin) load(); }, [isAdmin, load]);

  if (!isAdmin) return <div className="p-8 text-center text-sm text-slate-500">หน้านี้สำหรับผู้ดูแลระบบ</div>;

  const edit = (id: string) => {
    if (!state.tournaments.some((t) => t.id === id)) { toast('ไม่พบรายการ ลองรีเฟรช'); return; }
    setActiveTid(id);
    navigate('info');
  };

  const rows = data?.tournaments || [];
  const sum = (f: (r: Row) => number) => rows.reduce((a, r) => a + f(r), 0);
  const athleteBytes = (r: Row) => r.athlete_file_bytes + r.athlete_row_bytes;
  const meter = (label: string, used: number, limit: number, sub: string) => {
    const pct = Math.min(100, (used / limit) * 100);
    return (
      <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-1.5">
        <div className="flex justify-between text-xs font-semibold text-slate-600">{label}<b>{(used * 100 / limit).toFixed(1)}%</b></div>
        <div className="text-lg font-extrabold text-slate-900 tabular-nums">{size(used)} <span className="text-xs font-semibold text-slate-400">/ {size(limit)}</span></div>
        <div className="h-2 rounded-full bg-slate-100 overflow-hidden"><div className={`h-full rounded-full ${pct > 80 ? 'bg-red-500' : 'bg-blue-600'}`} style={{ width: `${pct}%` }} /></div>
        <div className="text-[11px] text-slate-500">{sub}</div>
      </div>
    );
  };
  const visible = rows.filter(r => r.name.toLowerCase().includes(query.trim().toLowerCase()));
  const sections = ['พื้นที่', 'คลังย้อนหลัง', 'ไฟล์และรูป'];
  const archived = state.tournaments.filter(t => t.archived_at).length;
  const eligible = rows.filter(r => state.tournaments.some(t => t.id === r.id && !t.is_test && t.status !== 'draft'));
  return (
    <SectionLayout title="ข้อมูล DB" subtitle="พื้นที่และข้อมูลระบบ"
      action={<button type="button" disabled={busy} onClick={load} className="flex h-[30px] shrink-0 items-center gap-1 rounded-lg border border-white/60 px-2 text-[11px] font-bold disabled:opacity-60">
        <RefreshCw size={13} className={busy ? 'animate-spin' : ''} />โหลดใหม่</button>}
      stats={data ? [['รายการ',rows.length],['ใบสมัคร',sum(r => r.teams)],['นักกีฬาสมัคร',sum(r => r.athletes)],['ทะเบียน',data.players]] : undefined}>
      {error && <div role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">โหลดไม่สำเร็จ {error}</div>}
      {!data ? !error && <p role="status" className="p-8 text-center text-sm">กำลังโหลด…</p> : <>
        <div className="flex gap-1 rounded-2xl bg-white p-1 shadow-sm">
          {sections.map((label,i) => <button key={label} aria-pressed={tab === i} className={tabStyle(tab === i)} onClick={() => setTab(i)}>{label}</button>)}
        </div>
        <div hidden={tab !== 0}>
          <div className="grid gap-2 sm:grid-cols-2">
            {meter('พื้นที่ไฟล์', data.storage_bytes, STORAGE_LIMIT, data.storage_files + ' ไฟล์')}
            {meter('ฐานข้อมูล', data.db_bytes, DB_LIMIT, 'ตารางข้อมูลทั้งหมด')}
          </div>
          <section className={panel + ' mt-3'}>
            <h3 className={bar}>พื้นที่แยกตามรายการ <span className="text-xs text-[#f4cd75]">{visible.length} รายการ</span></h3>
            <div className="space-y-2 p-3 text-xs text-slate-600">
              <p>โปสเตอร์รวม {size(sum(r => r.poster_bytes))} · ข้อมูลนักกีฬา {size(sum(athleteBytes))}</p>
              <p>กระดานโปสเตอร์ทั่วประเทศ {data.board_count} รายการ · {size(data.board_bytes)}</p>
              <input type="search" value={query} onChange={e => setQuery(e.target.value)} aria-label="ค้นหารายการ" placeholder="ค้นหาชื่อรายการ" className={searchBox} />
            </div>
            {!visible.length && <p className="p-4 text-center text-sm">ไม่พบรายการ</p>}
            <div className="grid lg:grid-cols-2">
              {visible.map(r => {
                const t = state.tournaments.find(x => x.id === r.id);
                return <article key={r.id} className="min-w-0 border-t border-slate-200 p-3 text-xs lg:border-r">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <h4 className="break-words text-sm font-bold">{r.name}</h4>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                        {fmtRange(r.start_date || '', r.end_date || '')}
                        {t ? <StageBadge t={t} /> : tourStage(r as never, state.matches)}
                      </div>
                    </div>
                    <button onClick={() => edit(r.id)} aria-label={`แก้ไข ${r.name}`} className="grid size-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-700"><Edit3 size={16} /></button>
                  </div>
                  <div className="mt-2 grid grid-cols-3 divide-x divide-slate-200 rounded-xl bg-slate-50 py-2 text-center text-[11px] text-slate-600">
                    <span>โปสเตอร์ {r.poster_files} รูป<b className="block text-slate-900">{size(r.poster_bytes)}</b></span>
                    <span>สมัคร {r.teams} ทีม<b className="block text-slate-900">{r.athletes} คน</b></span>
                    <span>พื้นที่นักกีฬา<b className="block text-slate-900">{size(athleteBytes(r))}</b></span>
                  </div>
                </article>;
              })}
            </div>
          </section>
        </div>
        <section hidden={tab !== 1} className={panel}>
          <h3 className={bar}>คลังย้อนหลัง <span className="text-[#f4cd75]">{archived} รายการ</span></h3>
          <p className="bg-blue-50 p-3 text-xs leading-relaxed text-slate-600">ตรวจทุกวันเวลา 03:15 น. เฉพาะรายการจริงที่ปิดรับและแข่งครบแล้ว เมื่อพ้น 7 วันหลังวันสิ้นสุดและการแก้แมตช์ครั้งล่าสุด ผลแข่งและไฟล์เดิมยังอยู่ครบ</p>
          {!eligible.length && <p className="p-4 text-center text-sm">ยังไม่มีรายการที่จัดการได้</p>}
          {eligible.map(r => {
            const t = state.tournaments.find(x => x.id === r.id)!;
            return <div key={r.id} className="flex items-center justify-between gap-2 border-t border-slate-100 p-3 text-xs">
              <div className="min-w-0 break-words font-semibold">{r.name}<div className="font-normal text-slate-500">{t.archived_at ? 'เข้าคลังแล้ว' : t.archive_hold ? 'พักการเข้าคลัง' : 'อัตโนมัติ'}</div></div>
              <button disabled={saving} onClick={() => hold(r, !t.archive_hold)} className="min-h-10 shrink-0 rounded-xl bg-blue-50 px-3 font-bold text-blue-700 disabled:opacity-50">{t.archived_at ? 'นำกลับหน้ารวม' : t.archive_hold ? 'เปิดอัตโนมัติ' : 'พักการเข้าคลัง'}</button>
            </div>;
          })}
        </section>
        <div hidden={tab !== 2} className="space-y-3">
          <StorageAudit />
          <AthletePhotoAdmin />
        </div>
      </>}
    </SectionLayout>
  );
}
