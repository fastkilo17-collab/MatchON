import React, { useState } from 'react';
import { Camera } from 'lucide-react';
import { useMatchON } from '../context/MatchONContext';
import { sb, uploadPhoto } from '../lib/supabase';
import { ResponsiveSheet } from './UiKit';

export function ProfilePhoto({ large = false }: { large?: boolean }) {
  const { profile, reload, toast } = useMatchON();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const [error, setError] = useState('');
  const input = React.useRef<HTMLInputElement>(null);
  React.useEffect(() => {
    if (!file) { setPreview(''); return; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const close = () => {
    setOpen(false);
    setFile(null);
    setError('');
  };
  const save = async (photo: File | null) => {
    if (!profile || busy) return;
    setBusy(true);
    setError('');
    try {
      const path = photo ? await uploadPhoto('photos', 'avatars', photo) : null;
      const { error } = await sb.rpc('set_my_avatar', { p_path: path });
      if (error) throw error;
      await reload();
      close();
      toast(photo ? 'บันทึกรูปหลักแล้ว' : 'นำรูปหลักออกแล้ว');
    } catch (err: any) {
      setError(err?.code === 'PGRST202' ? 'ระบบเปลี่ยนรูปยังไม่พร้อมใช้งาน' : 'บันทึกรูปไม่สำเร็จ กรุณาลองอีกครั้ง');
    } finally {
      setBusy(false);
    }
  };
  const avatar = (src?: string | null) => src
    ? <img src={src} alt="" referrerPolicy="no-referrer" className="w-full h-full rounded-full object-cover bg-slate-100" />
    : <span className="w-full h-full rounded-full bg-gradient-to-br from-[#eef6ff] to-[#bed9ff] grid place-items-center font-bold text-[#19458a]">{[...(profile?.display_name || profile?.email || '?')][0]}</span>;
  const size = large ? 'w-20 h-20 text-2xl' : 'w-16 h-16 text-xl';
  if (!profile) return <div className={`shrink-0 ${size}`}>{avatar()}</div>;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label="แก้ไขรูปโปรไฟล์" className={`relative shrink-0 rounded-full ${size}`}>
        {avatar(profile.avatar_url)}
        <span className="absolute bottom-0 right-0 rounded-full bg-blue-600 p-1.5 text-white ring-2 ring-white"><Camera className="w-3.5 h-3.5" /></span>
      </button>
      <ResponsiveSheet open={open} onClose={() => { if (!busy) close(); }} title="รูปโปรไฟล์">
        <div className="space-y-3 text-center">
          <div className="mx-auto w-32 h-32 text-3xl">{avatar(preview || profile.avatar_url)}</div>
          <p className="text-sm font-semibold text-slate-800">{file ? 'ตัวอย่างรูปใหม่' : profile.primary_photo ? 'รูปหลักของคุณ' : profile.secondary_photo ? 'กำลังใช้รูปจากรายการล่าสุดที่แข่งจบแล้ว' : 'ยังไม่ได้ตั้งรูปหลัก'}</p>
          <p className="text-xs text-slate-500">รูปโปรไฟล์เป็นรูปสาธารณะ ถ้าไม่มีรูปหลัก ระบบจะใช้รูปจากรายการที่แข่งจบล่าสุดเท่าที่มี</p>
          <input ref={input} type="file" accept="image/*" className="hidden" onChange={(e) => {
            const next = e.target.files?.[0];
            e.target.value = '';
            if (next) { setFile(next); setError(''); }
          }} />
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          <button type="button" disabled={busy} onClick={() => input.current?.click()} className="w-full min-h-[44px] rounded-xl bg-slate-100 text-slate-800 text-sm font-semibold disabled:opacity-50">
            {file || profile.primary_photo ? 'เลือกรูปใหม่' : 'เลือกรูปหลัก'}
          </button>
          {file ? (
            <button type="button" disabled={busy} onClick={() => void save(file)} className="w-full min-h-[44px] rounded-xl bg-blue-600 text-white text-sm font-semibold disabled:opacity-50">{busy ? 'กำลังบันทึก…' : 'บันทึกเป็นรูปหลัก'}</button>
          ) : profile.primary_photo && (
            <button type="button" disabled={busy} onClick={() => { if (window.confirm('นำรูปหลักออกจากโปรไฟล์หรือไม่?')) void save(null); }} className="w-full min-h-[44px] rounded-xl bg-red-50 text-red-700 text-sm font-semibold disabled:opacity-50">{busy ? 'กำลังบันทึก…' : 'นำรูปหลักออก'}</button>
          )}
        </div>
      </ResponsiveSheet>
    </>
  );
}
