import React from 'react';
import { sb } from '../lib/supabase';
import { useMatchON } from '../context/MatchONContext';

type Link = { account: string; player: string; display: string; event: string; name: string; slot: number; approved: boolean };

export function AthletePhotoAdmin() {
  const { reload, toast } = useMatchON();
  const [links, setLinks] = React.useState<Link[]>([]);
  const [count, setCount] = React.useState<number | null>(null);
  const [busy, setBusy] = React.useState(false);
  const scan = async () => {
    setBusy(true);
    setCount(null);
    const [requests, preview] = await Promise.all([
      sb.rpc('admin_photo_links'), sb.rpc('compact_athlete_photos', { p_apply: false }),
    ]);
    setBusy(false);
    const error = requests.error || preview.error;
    if (error) { toast(error.message, 'err'); return; }
    setLinks(requests.data || []);
    setCount(preview.data);
  };
  const review = async (link: Link, approve: boolean) => {
    const action = approve ? 'ยืนยันการผูก' : link.approved ? 'ยกเลิกการผูก' : 'ปฏิเสธคำขอ';
    if (!window.confirm(action + 'บัญชี ' + link.display + ' กับ ' + link.name + '?')) return;
    setBusy(true);
    const { error } = await sb.rpc('review_photo_link', { p_account: link.account, p_player: link.player, p_approve: approve });
    if (error) toast(error.message, 'err');
    else await reload();
    await scan();
  };
  const compact = async () => {
    if (!window.confirm('รวมรูปรองของรายการที่แข่งจบแล้วตามข้อมูลล่าสุด? ใบสมัครเก่าจะเปลี่ยนไปใช้ไฟล์ร่วมกัน ย้อนกลับอัตโนมัติไม่ได้ แต่จะไม่ลบไฟล์')) return;
    setBusy(true);
    const { data, error } = await sb.rpc('compact_athlete_photos', { p_apply: true });
    if (error) toast(error.message, 'err');
    else { toast('รวมรูปรองแล้ว ' + data + ' ตำแหน่ง'); await reload(); }
    await scan();
  };
  const btn = 'min-h-[40px] px-3 rounded-xl bg-blue-50 text-blue-700 text-xs font-bold disabled:opacity-50';
  return (
    <section className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3 text-xs">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-bold text-sm">รูปนักกีฬา</h3>
        <button type="button" className={btn} disabled={busy} onClick={scan}>{busy ? 'กำลังตรวจ…' : 'ตรวจรูปและคำขอ'}</button>
      </div>
      <p className="text-slate-500">เฉพาะใบสมัครที่ยืนยันแล้วในรายการจริงที่แข่งครบทุกแมตช์ ใช้รูปรองล่าสุดร่วมกัน เก็บรูปหลักแยกไว้ ไม่มีการลบไฟล์</p>
      {count !== null && (
        <>
          <div>เปลี่ยนรูปอ้างอิงได้ {count} ตำแหน่ง · คำขอรอยืนยัน {links.filter((l) => !l.approved).length}</div>
          {count > 0 && <button type="button" className={btn} disabled={busy} onClick={compact}>รวมรูปรอง</button>}
          {links.map((l) => (
            <div key={l.account} className="border-t pt-2 space-y-1">
              <p className="font-semibold">{l.display || 'บัญชีไม่มีชื่อ'} → {l.name} {l.approved && '· ยืนยันแล้ว'}</p>
              <p className="text-slate-500 break-all">{l.event} · คนที่ {l.slot} · บัญชี {l.account}</p>
              {!l.approved && <button type="button" className={btn} disabled={busy} onClick={() => review(l, true)}>ตรวจเจ้าของแล้ว ยืนยัน</button>}
              <button type="button" className="min-h-[40px] px-3 font-bold text-red-700" disabled={busy} onClick={() => review(l, false)}>{l.approved ? 'ยกเลิกการผูก' : 'ปฏิเสธ'}</button>
            </div>
          ))}
        </>
      )}
    </section>
  );
}
