import { sb } from './supabase';

// แยกรูปแสดงผลออกจากรูปใบสมัครเสมอ เพื่อไม่ให้บันทึกทับรูปต้นฉบับเมื่อแก้ข้อมูลอื่น
export async function athletePhotos(ids: string[], finishedOnly = false): Promise<Record<string, string>> {
  if (!ids.length) return {};
  const { data, error } = await sb.rpc('athlete_display_photos', {
    p_regs: [...new Set(ids)], p_finished_only: finishedOnly,
  });
  if (error) {
    console.warn('โหลดรูปนักกีฬาไม่สำเร็จ', error.code);
    return {};
  }
  return data || {};
}
