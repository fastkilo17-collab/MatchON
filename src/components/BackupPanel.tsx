import React, { useState } from 'react';
import { Download, RotateCcw } from 'lucide-react';
import { useMatchON } from '../context/MatchONContext';
import { downloadBackup, readBackup } from '../utils/backup';

export function BackupPanel() {
  const { state, profile, isAdmin, activeTournament, isManagerOf, restoreBackup, toast } = useMatchON();
  const managed = state.tournaments.filter((t) => isManagerOf(t.id));
  const [tid, setTid] = useState(activeTournament?.id || '');
  const selected = managed.find((t) => t.id === tid) || managed[0];
  const [backup, setBackup] = useState<Awaited<ReturnType<typeof readBackup>> | null>(null);
  const [index, setIndex] = useState(0);
  const [expected, setExpected] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const item = backup?.items[index];
  const ex = state.tournaments.find((t) => t.id === item?.id);
  const blocked = !item ? '' : item.live || state.matches.some((m) => m.tournament_id === item.id && m.status === 'live')
    ? 'กู้คืนไม่ได้เมื่อข้อมูลปัจจุบันหรือไฟล์มีแมตช์สด'
    : !ex && item.legacy ? 'ไฟล์รุ่น 1 ต้องมีรายการเดิมในระบบ'
    : !isAdmin && (!ex || ex.organizer_id !== profile?.id) ? 'เฉพาะเจ้าของรายการหรือผู้ดูแลระบบเท่านั้น' : '';

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try { await fn(); }
    catch (e: any) { setError(e instanceof SyntaxError ? 'อ่านไฟล์ไม่ได้ กรุณาตรวจสอบไฟล์สำรอง' : e?.message || 'ทำรายการไม่สำเร็จ'); }
    finally { setBusy(false); }
  };
  const save = (all: boolean) => run(async () => {
    const bk = await downloadBackup(all ? managed.map((t) => t.id) : [selected.id], all ? 'all' : selected.name);
    toast(`เริ่มดาวน์โหลดแล้ว ${bk.snapshots.length} รายการ`, 'ok');
  });
  const restore = () => run(async () => {
    if (!item || blocked || (ex && !expected)) return;
    if (!window.confirm(`กู้คืน “${item.name}” จำนวน ${item.teams} ใบสมัคร และ ${item.matches} แมตช์?\n${ex ? 'ข้อมูลรหัสเดิมจะถูกเขียนทับ โปรดตรวจว่าเก็บไฟล์ปัจจุบันแล้ว' : 'สร้างรายการกลับมาในสถานะร่าง'}`)) return;
    const result = await restoreBackup(item, expected);
    setExpected(null);
    if (!result.ok) throw new Error(result.msg);
    setBackup(null);
    toast(result.msg, 'ok');
  });
  const btn = 'inline-flex items-center justify-center gap-2 px-4 min-h-11 rounded-xl text-sm font-bold disabled:opacity-50';
  const select = 'w-full rounded-xl border border-slate-300 bg-white p-3 text-sm';

  return (
    <fieldset disabled={busy} className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
      <h3 className="font-bold">สำรองและกู้คืนรายการ</h3>
      <p className="text-xs text-slate-600">ไฟล์มีข้อมูลส่วนบุคคลและไม่ได้เข้ารหัส เก็บไว้ในที่ปลอดภัย รูปและสลิปเก็บเฉพาะที่อยู่ไฟล์ ไฟล์ที่มีแมตช์สดใช้กู้คืนรายการนั้นไม่ได้</p>
      {selected && <>
        <select aria-label="รายการที่จะสำรอง" className={select} value={selected.id} onChange={(e) => setTid(e.target.value)}>
          {managed.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={btn + ' bg-blue-600 text-white'} onClick={() => save(false)}><Download size={16} /> สำรองรายการนี้</button>
          {managed.length > 1 && <button type="button" className={btn + ' bg-slate-100'} onClick={() => save(true)}>สำรองทั้งหมด ({managed.length})</button>}
        </div>
      </>}
      <label className="block border-t border-slate-200 pt-3 text-sm font-bold">เปิดไฟล์เพื่อตรวจสอบก่อนกู้คืน
        <input className="block w-full mt-2 text-xs file:bg-slate-100 file:p-3 file:rounded-xl" type="file" accept=".json,.gz,application/json,application/gzip" onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          setBackup(null);
          setIndex(0);
          setExpected(null);
          void run(async () => setBackup(await readBackup(file)));
        }} />
      </label>
      {backup && item && <div className="space-y-2 text-sm bg-slate-50 p-3 rounded-xl">
        <p>สำรองเมื่อ {new Date(backup.exported_at).toLocaleString('th-TH')}</p>
        <select aria-label="เลือกกู้คืนทีละรายการ" className={select} value={index} onChange={(e) => {
          setIndex(Number(e.target.value)); setExpected(null); setError('');
        }}>
          {backup.items.map((t, i) => <option key={t.id} value={i}>{t.name}</option>)}
        </select>
        <p>{item.categories} รุ่น · {item.teams} ใบสมัคร · {item.matches} แมตช์</p>
        {item.legacy && <p className="text-amber-800">ไฟล์รุ่น 1 ใช้ได้เฉพาะแถวเดิม หากเกิดข้อผิดพลาดอาจบันทึกได้เพียงบางส่วน</p>}
        {blocked ? <p className="text-red-700">{blocked}</p> : <>
          <p className="break-words">{ex ? `เขียนทับรหัสเดิมใน “${ex.name}” โดยไม่ลบแถวที่เพิ่มภายหลัง` : 'จะสร้างรายการกลับมาเป็นฉบับร่าง'}</p>
          {ex && !expected ? <button type="button" className={btn + ' bg-blue-600 text-white'} onClick={() => run(async () => {
            const bk = await downloadBackup([item.id], 'ก่อนกู้คืน-' + ex.name);
            setExpected(bk.snapshots[0].digest);
          })}>สำรองข้อมูลปัจจุบันก่อนกู้คืน</button> :
            <button type="button" className={btn + ' bg-red-600 text-white'} onClick={restore}><RotateCcw size={16} /> กู้คืนรายการนี้</button>}
        </>}
      </div>}
      {busy && <p role="status">กำลังดำเนินการ…</p>}
      {error && <p role="alert" className="text-sm text-red-700 break-words">{error}</p>}
    </fieldset>
  );
}
