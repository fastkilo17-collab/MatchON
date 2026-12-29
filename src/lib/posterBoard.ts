import React from 'react';
import { SUPABASE_URL, resizeImage, sb } from './supabase';
import type { Tournament } from '../types/matchon';

/** โปสเตอร์รายการแข่งแบดทั่วประเทศ: รวมรายการใน MatchON (อัตโนมัติ) + โปสเตอร์ที่ผู้ดูแลเว็บเพิ่มเอง */
export interface BoardRow {
  id: string;
  title: string;
  poster_url: string;
  posters?: string[] | null;
  event_date: string | null;
  end_date: string | null;
  venue: string | null;
  province: string | null;
  source_url: string | null;
  category?: string | null;
}

export interface BoardItem {
  key: string;
  kind: 'matchon' | 'board';
  id: string;
  title: string;
  poster: string;
  images: string[];
  start: string;
  end: string;
  venue: string;
  province: string;
  category: string;
  source?: string | null;
  row?: BoardRow;
}

export const todayTh = () => new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);

export async function listBoard(): Promise<BoardRow[]> {
  const { data, error } = await sb.from('poster_board').select('id,title,poster_url,posters,event_date,end_date,venue,province,source_url,category').order('event_date', { ascending: true, nullsFirst: false });
  if (error) throw new Error(error.message);
  return (data || []) as BoardRow[];
}

export async function addBoard(r: Omit<BoardRow, 'id'>): Promise<void> {
  const { error } = await sb.from('poster_board').insert(r);
  if (error) throw new Error(error.message);
  window.dispatchEvent(new Event('matchon:board'));
}

export async function updateBoard(id: string, r: Omit<BoardRow, 'id'>): Promise<void> {
  const { error } = await sb.from('poster_board').update(r).eq('id', id);
  if (error) throw new Error(error.message);
  window.dispatchEvent(new Event('matchon:board'));
}

export async function deleteBoard(id: string): Promise<void> {
  const { error } = await sb.from('poster_board').delete().eq('id', id);
  if (error) throw new Error(error.message);
  window.dispatchEvent(new Event('matchon:board'));
}

export async function uploadBoardImage(file: File): Promise<string> {
  const blob = await resizeImage(file, 1200);
  const path = `board/${crypto.randomUUID()}.jpg`;
  const { error } = await sb.storage.from('posters').upload(path, blob, { contentType: 'image/jpeg', upsert: false });
  if (error) throw new Error(error.message);
  return `${SUPABASE_URL}/storage/v1/object/public/posters/${path}`;
}

/** รวมรายการ MatchON ที่มีโปสเตอร์ + โปสเตอร์ที่เพิ่มเอง เฉพาะที่ยังไม่เลยวันแข่ง เรียงวันใกล้สุดก่อน */
export function mergeBoard(tours: Tournament[], rows: BoardRow[]): BoardItem[] {
  const today = todayTh();
  const a: BoardItem[] = tours
    .filter((t) => !t.archived_at && t.status !== 'draft' && (t.posters?.[0] || t.poster))
    .map((t) => ({
      key: `t:${t.id}`, kind: 'matchon' as const, id: t.id, title: t.name,
      poster: (t.posters?.[0] || t.poster) as string,
      images: t.posters && t.posters.length ? t.posters : [t.poster as string],
      start: t.start_date, end: t.end_date || t.start_date, venue: t.venue || '', province: t.province || '', category: 'MatchON',
    }));
  const b: BoardItem[] = rows.map((r) => ({
    key: `b:${r.id}`, kind: 'board' as const, id: r.id, title: r.title, poster: r.poster_url, images: r.posters && r.posters.length ? r.posters : [r.poster_url],
    start: r.event_date || '', end: r.end_date || r.event_date || '', venue: r.venue || '', province: r.province || '', category: r.category || '', source: r.source_url, row: r,
  }));
  return [...a, ...b].filter((x) => !x.start || (x.end || x.start) >= today)
    // ยังไม่ใส่วันที่ → อยู่ท้ายสุด
    .sort((x, y) => (x.start ? 0 : 1) - (y.start ? 0 : 1) || x.start.localeCompare(y.start));
}

export function useBoard() {
  const [rows, setRows] = React.useState<BoardRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const reload = React.useCallback(async () => {
    try { setRows(await listBoard()); } catch { setRows([]); }
    setLoading(false);
  }, []);
  React.useEffect(() => {
    void reload();
    const h = () => void reload();
    window.addEventListener('matchon:board', h);
    return () => window.removeEventListener('matchon:board', h);
  }, [reload]);
  return { rows, loading, reload };
}

const TH_MON = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
export function fmtRange(start: string, end: string): string {
  const p = (s: string) => { const [y, m, d] = s.split('-').map(Number); return { y: y + 543, m: m - 1, d }; };
  if (!start) return '';
  const a = p(start);
  if (!end || end === start) return `${a.d} ${TH_MON[a.m]} ${String(a.y).slice(2)}`;
  const b = p(end);
  return a.m === b.m && a.y === b.y ? `${a.d}–${b.d} ${TH_MON[a.m]} ${String(a.y).slice(2)}` : `${a.d} ${TH_MON[a.m]} – ${b.d} ${TH_MON[b.m]} ${String(b.y).slice(2)}`;
}
export const monthKey = (d: string) => d.slice(0, 7);
export const monthLabel = (k: string) => { const [y, m] = k.split('-').map(Number); return `${TH_MON[m - 1]} ${String(y + 543).slice(2)}`; };

export const TH_PROVINCES = ['กรุงเทพมหานคร','กระบี่','กาญจนบุรี','กาฬสินธุ์','กำแพงเพชร','ขอนแก่น','จันทบุรี','ฉะเชิงเทรา','ชลบุรี','ชัยนาท','ชัยภูมิ','ชุมพร','เชียงราย','เชียงใหม่','ตรัง','ตราด','ตาก','นครนายก','นครปฐม','นครพนม','นครราชสีมา','นครศรีธรรมราช','นครสวรรค์','นนทบุรี','นราธิวาส','น่าน','บึงกาฬ','บุรีรัมย์','ปทุมธานี','ประจวบคีรีขันธ์','ปราจีนบุรี','ปัตตานี','พระนครศรีอยุธยา','พะเยา','พังงา','พัทลุง','พิจิตร','พิษณุโลก','เพชรบุรี','เพชรบูรณ์','แพร่','ภูเก็ต','มหาสารคาม','มุกดาหาร','แม่ฮ่องสอน','ยโสธร','ยะลา','ร้อยเอ็ด','ระนอง','ระยอง','ราชบุรี','ลพบุรี','ลำปาง','ลำพูน','เลย','ศรีสะเกษ','สกลนคร','สงขลา','สตูล','สมุทรปราการ','สมุทรสงคราม','สมุทรสาคร','สระแก้ว','สระบุรี','สิงห์บุรี','สุโขทัย','สุพรรณบุรี','สุราษฎร์ธานี','สุรินทร์','หนองคาย','หนองบัวลำภู','อ่างทอง','อำนาจเจริญ','อุดรธานี','อุตรดิตถ์','อุทัยธานี','อุบลราชธานี'];

/** ประเภทรายการ: แบดเวป / สมาคม / กกท (เพิ่มประเภทอื่นได้โดยพิมพ์ในฟอร์ม) พร้อมสัญลักษณ์และสี */
export const CATEGORY_PRESETS = ['แบดเวป', 'สมาคม', 'กกท'];
const CAT_STYLE: Record<string, { icon: string; cls: string }> = {
  'แบดเวป': { icon: '🏸', cls: 'bg-sky-100 text-sky-900 border-sky-300' },
  'สมาคม': { icon: '🏛️', cls: 'bg-violet-100 text-violet-900 border-violet-300' },
  'กกท': { icon: '🏅', cls: 'bg-emerald-100 text-emerald-900 border-emerald-300' },
  MatchON: { icon: '⚡', cls: 'bg-amber-100 text-amber-900 border-amber-300' },
};
const CAT_OTHER = ['bg-rose-100 text-rose-900 border-rose-300', 'bg-teal-100 text-teal-900 border-teal-300', 'bg-orange-100 text-orange-900 border-orange-300', 'bg-indigo-100 text-indigo-900 border-indigo-300'];
export function catStyle(name: string): { icon: string; cls: string } {
  if (CAT_STYLE[name]) return CAT_STYLE[name];
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return { icon: '🔖', cls: CAT_OTHER[h % CAT_OTHER.length] };
}

const PROV_SHORT: Record<string, string> = { 'กรุงเทพมหานคร': 'กทม', 'กรุงเทพฯ': 'กทม', 'กรุงเทพ': 'กทม', 'พระนครศรีอยุธยา': 'อยุธยา' };
/** บรรทัดสนาม + จังหวัด เช่น "CC badminton rama2 | กทม" */
export function venueLine(venue: string, province: string): string {
  const pv = PROV_SHORT[province.trim()] || province.trim();
  return [venue.trim(), pv].filter(Boolean).join(' | ');
}
