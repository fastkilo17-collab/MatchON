import { SUPABASE_URL, sb } from './supabase';

/** อัปโหลดโปสเตอร์ (data URL) ไป Storage แล้วคืน URL สาธารณะ — ถ้าเป็น URL อยู่แล้วคืนค่าเดิม */
export async function uploadTournamentPoster(tid: string, src: string): Promise<string> {
  if (!src.startsWith('data:')) return src;
  const blob = await (await fetch(src)).blob();
  const ext = blob.type === 'image/png' ? 'png' : 'jpg';
  const path = `${tid}/tposters/${crypto.randomUUID()}.${ext}`;
  const { error } = await sb.storage.from('posters').upload(path, blob, { contentType: blob.type || 'image/jpeg', upsert: false });
  if (error) throw new Error(error.message);
  return `${SUPABASE_URL}/storage/v1/object/public/posters/${path}`;
}

/** แปลงทุกรูปในลิสต์ ถ้ารูปไหนอัปโหลดไม่สำเร็จจะคงค่าเดิม (ไม่ทำให้รูปหาย) */
export async function offloadPosters(tid: string, list: string[]): Promise<{ list: string[]; failed: number }> {
  let failed = 0;
  const out: string[] = [];
  for (const u of list) {
    try { out.push(await uploadTournamentPoster(tid, u)); } catch { failed++; out.push(u); }
  }
  return { list: out, failed };
}

/** ย้ายโปสเตอร์เดิมที่เก็บเป็นข้อความในฐานข้อมูลไป Storage (ผู้ดูแลระบบ) คืนจำนวนรายการที่ย้าย */
export async function migrateTournamentPosters(): Promise<number> {
  const { data, error } = await sb.from('tournaments').select('id,poster,posters');
  if (error || !data) return 0;
  let moved = 0;
  for (const r of data as { id: string; poster: string | null; posters: string[] | null }[]) {
    const list = Array.isArray(r.posters) && r.posters.length ? r.posters : r.poster ? [r.poster] : [];
    const dirty = list.some((u) => u.startsWith('data:')) || (r.poster || '').startsWith('data:');
    if (!dirty) continue;
    const { list: next, failed } = await offloadPosters(r.id, list);
    if (failed || !next.length) continue; // มีรูปที่ย้ายไม่สำเร็จ -> ไม่แตะแถวนี้
    const { error: ue } = await sb.from('tournaments').update({ posters: next, poster: next[0] }).eq('id', r.id);
    if (!ue) moved++;
  }
  return moved;
}
