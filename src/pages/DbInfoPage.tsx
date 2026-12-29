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
    try { sessionStorage.setItem('matchon.editTid', id); } catch { /* ignore */ }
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
        <div className="text-xs font-semibold text-slate-500">{label}</div>
        <div className="text-lg font-extrabold text-slate-900 tabular-nums">{size(used)} <span className="text-xs font-semibold text-slate-400">/ {size(limit)}</span></div>
        <div className="h-2 rounded-full bg-slate-100 overflow-hidden"><div className={`h-full rounded-full ${pct > 80 ? 'bg-red-500' : 'bg-blue-600'}`} style={{ width: `${Math.max(1, pct)}%` }} /></div>
        <div className="text-[11px] text-slate-500">{sub}</div>
      </div>
    );
  };
  const stat = (label: string, value: React.ReactNode, sub?: string) => (
    <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-1">
      <div className="text-xs font-semibold text-slate-500">{label}</div>
      <div className="text-lg font-extrabold text-slate-900 tabular-nums">{value}</div>
      {sub && <div className="text-[11px] text-slate-500">{sub}</div>}
    </div>
  );
  const th = 'px-3 py-2.5 text-left font-semibold whitespace-nowrap';
  const td = 'px-3 py-2.5 align-middle';

  return (
    <div className="space-y-4 pb-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-xl font-bold text-slate-900">ข้อมูลDB</h2>
        <button type="button" onClick={load} disabled={busy} className="min-h-[40px] px-3.5 rounded-xl bg-white border border-slate-300 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 disabled:opacity-50"><RefreshCw className={`w-4 h-4 ${busy ? 'animate-spin' : ''}`} /> โหลดใหม่</button>
      </div>
      {error && <div className="rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm p-3">โหลดไม่สำเร็จ: {error}</div>}
      {!data ? (!error && <div className="p-10 text-center text-sm text-slate-500">กำลังโหลด…</div>) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {meter('พื้นที่ไฟล์ (Storage)', data.storage_bytes, STORAGE_LIMIT, `${data.storage_files} ไฟล์`)}
            {meter('ฐานข้อมูล (Database)', data.db_bytes, DB_LIMIT, 'ตารางข้อมูลทั้งหมด')}
            {stat('รายการแข่งขัน', `${rows.length} รายการ`, `โปสเตอร์รวม ${size(sum((r) => r.poster_bytes))}`)}
            {stat('นักกีฬาสมัคร', `${sum((r) => r.athletes)} คน`, `${sum((r) => r.teams)} ใบสมัคร · ${size(sum(athleteBytes))} · ทะเบียน ${data.players} คน`)}
          </div>
          <section className="rounded-2xl bg-white border border-slate-200 p-4 space-y-2 text-xs">
            <h3 className="font-bold text-sm">คลังย้อนหลัง · {state.tournaments.filter((t) => t.archived_at).length} รายการ</h3>
            <p className="text-slate-600">ตรวจทุกวันเวลา 03:15 น. เฉพาะรายการจริงที่ปิดรับและแข่งครบแล้ว เมื่อพ้น 7 วันหลังวันสิ้นสุดและการแก้แมตช์ครั้งล่าสุด ผลแข่งและไฟล์เดิมยังอยู่ครบ</p>
            {rows.map((r) => {
              const t = state.tournaments.find((x) => x.id === r.id);
              if (!t || t.is_test || t.status === 'draft') return null;
              return (
                <div key={r.id} className="flex items-center justify-between gap-2 border-t pt-2">
                  <div className="min-w-0 break-words">{r.name}<div className="text-slate-500">{t.archived_at ? 'เข้าคลังแล้ว' : t.archive_hold ? 'พักการเข้าคลัง' : 'อัตโนมัติ'}</div></div>
                  <button type="button" disabled={saving} onClick={() => hold(r, !t.archive_hold)} className="shrink-0 rounded-xl bg-blue-50 px-3 min-h-[40px] font-bold text-blue-700 disabled:opacity-50">{t.archived_at ? 'นำกลับหน้ารวม' : t.archive_hold ? 'เปิดอัตโนมัติ' : 'พักการเข้าคลัง'}</button>
                </div>
              );
            })}
          </section>
          <StorageAudit />
          <AthletePhotoAdmin />
          <div className="text-xs text-slate-500">กระดานโปสเตอร์ทั่วประเทศ: {data.board_count} รายการ · {size(data.board_bytes)}</div>
          <div className="rounded-2xl bg-white border border-slate-200 overflow-x-auto">
            <table className="w-full min-w-[640px] text-xs text-slate-700">
              <thead className="bg-slate-100 text-slate-600">
                <tr>
                  <th className={th}>ชื่อรายการ</th>
                  <th className={`${th} text-right`}>โปสเตอร์</th>
                  <th className={`${th} text-right`}>นักกีฬาสมัคร</th>
                  <th className={`${th} text-right`}>พื้นที่นักกีฬา</th>
                  <th className={th}>สถานะ</th>
                  <th className={`${th} text-center`}>แก้ไข</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => {
                  const t = state.tournaments.find((x) => x.id === r.id);
                  return (
                    <tr key={r.id}>
                      <td className={`${td} sticky left-0 bg-white w-40 min-w-[10rem] max-w-[12rem]`}>
                        <div className="font-bold text-slate-900 line-clamp-2">{r.name}</div>
                        <div className="text-[11px] text-slate-400 tabular-nums">{fmtRange(r.start_date || '', r.end_date || '')}</div>
                      </td>
                      <td className={`${td} text-right tabular-nums whitespace-nowrap`}>{size(r.poster_bytes)}<div className="text-[11px] text-slate-400">{r.poster_files} รูป</div></td>
                      <td className={`${td} text-right tabular-nums whitespace-nowrap`}>{r.athletes} คน<div className="text-[11px] text-slate-400">{r.teams} ใบสมัคร</div></td>
                      <td className={`${td} text-right tabular-nums whitespace-nowrap`}>{size(athleteBytes(r))}</td>
                      <td className={`${td} whitespace-nowrap`}>{t ? <StageBadge t={t} /> : tourStage(r as never, state.matches)}</td>
                      <td className={`${td} text-center`}>
                        <button type="button" onClick={() => edit(r.id)} aria-label={`แก้ไข ${r.name}`} className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600"><Edit3 className="w-4 h-4" /></button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
