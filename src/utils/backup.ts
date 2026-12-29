import { sb } from '../lib/supabase';

export type Snapshot = { payload: string; digest: string };
export type BackupItem = {
  id: string; name: string; teams: number; matches: number; categories: number; live: boolean;
  snapshot?: Snapshot; legacy?: any;
};
type BackupFile = { exported_at: string; items: BackupItem[] };
const tables = ['categories', 'registrations', 'matches', 'courts', 'brackets', 'rules', 'referees'];
const limit = 64 * 1024 * 1024;
const invalid = () => { throw new Error('ข้อมูลสำรองไม่ครบหรือไม่ใช่ไฟล์ MatchON'); };

export async function buildBackup(tids: string[]) {
  const snapshots: Snapshot[] = [];
  for (const id of new Set(tids)) {
    const { data, error } = await sb.rpc('export_tournament_backup', { p_tid: id });
    if (error) throw error;
    if (!data?.payload || !data?.digest) invalid();
    snapshots.push(data);
  }
  if (!snapshots.length) invalid();
  return { app: 'MatchON', version: 2, exported_at: new Date().toISOString(), snapshots };
}

export async function backupBlob(bk: Awaited<ReturnType<typeof buildBackup>>) {
  const blob = new Blob([JSON.stringify(bk)], { type: 'application/json' });
  if (blob.size > limit) throw new Error('ไฟล์เกิน 64 MB กรุณาสำรองแยกรายการ');
  if (typeof CompressionStream === 'undefined' || typeof DecompressionStream === 'undefined') return blob;
  return new Response(blob.stream().pipeThrough(new CompressionStream('gzip'))).blob();
}

export async function downloadBackup(tids: string[], label: string) {
  const bk = await buildBackup(tids);
  const blob = await backupBlob(bk);
  const stamp = bk.exported_at.replace(/[:.]/g, '-');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `MatchON-backup-${label.replace(/[^\wก-๙-]+/g, '_').slice(0, 40)}-${stamp}.json${blob.type === 'application/json' ? '' : '.gz'}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  return bk;
}

function preview(doc: any, snapshot?: Snapshot): BackupItem[] {
  if (!Array.isArray(doc?.tournaments) || !doc.tournaments.length || (snapshot && doc.tournaments.length !== 1)) invalid();
  const ids = new Set(doc.tournaments.map((t: any) => t.id));
  const keys = snapshot ? tables.map((k) => k === 'rules' ? 'tournament_rules' : k) : tables;
  for (const k of keys) {
    const rows = doc[k];
    if (!Array.isArray(rows)) invalid();
    const seen = new Set<string>();
    for (const r of rows) {
      const id = k === 'brackets' ? r.category_id : r.id;
      if (!ids.has(r.tournament_id) || typeof id !== 'string' || !id || seen.has(id)) invalid();
      seen.add(id);
    }
  }
  return doc.tournaments.map((t: any) => {
    if (typeof t.id !== 'string' || !t.id || typeof t.name !== 'string' || !t.name.trim()) invalid();
    const rows = (k: string) => doc[k].filter((r: any) => r.tournament_id === t.id);
    const legacy = snapshot ? undefined : { app: 'MatchON', version: 1, tournaments: [t], ...Object.fromEntries(tables.map((k) => [k, rows(k)])) };
    return { id: t.id, name: t.name, teams: rows('registrations').length, categories: rows('categories').length,
      matches: rows('matches').length, live: rows('matches').some((m: any) => m.status === 'live'), snapshot, legacy };
  });
}

export async function readBackup(file: Blob): Promise<BackupFile> {
  if (!file.size || file.size > limit) throw new Error('ไฟล์ว่างหรือเกิน 64 MB');
  const bytes = new Uint8Array(await file.slice(0, 2).arrayBuffer());
  let stream = file.stream();
  if (bytes[0] === 31 && bytes[1] === 139) {
    if (typeof DecompressionStream === 'undefined') throw new Error('กรุณาแตกไฟล์ gzip แล้วเลือกไฟล์ JSON');
    stream = stream.pipeThrough(new DecompressionStream('gzip'));
  }
  let length = 0;
  const reader = stream.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let text = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    length += value.length;
    if (length > limit) { await reader.cancel(); throw new Error('ไฟล์หลังแตกเกิน 64 MB'); }
    text += decoder.decode(value, { stream: true });
  }
  const bk = JSON.parse(text + decoder.decode());
  if (bk?.app !== 'MatchON' || ![1, 2].includes(bk.version) || !Number.isFinite(Date.parse(bk.exported_at))) invalid();
  const items: BackupItem[] = [];
  if (bk.version === 1) items.push(...preview(bk));
  else {
    if (!Array.isArray(bk.snapshots) || !bk.snapshots.length) invalid();
    for (const snapshot of bk.snapshots) {
      if (typeof snapshot.payload !== 'string' || !/^[a-f0-9]{64}$/.test(snapshot.digest)) invalid();
      const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(snapshot.payload));
      const digest = Array.from(new Uint8Array(hash), (v) => v.toString(16).padStart(2, '0')).join('');
      if (digest !== snapshot.digest) throw new Error('ไฟล์ถูกแก้ไขหรือเสียหาย');
      items.push(...preview(JSON.parse(snapshot.payload), snapshot));
    }
  }
  if (new Set(items.map((t) => t.id)).size !== items.length) invalid();
  return { exported_at: bk.exported_at, items };
}

// v1 มีเฉพาะข้อมูลบนหน้าจอ จึงใช้แก้แถวเดิมเท่านั้น ไม่สร้างใบสมัครหรือผูกบัญชีจากไฟล์
export function mergeLegacy(current: import('../lib/db').Data, bk: any) {
  const t = bk.tournaments[0];
  const id = t.id;
  const old = current.tournaments.find((r) => r.id === id);
  if (!old) throw new Error('ไฟล์รุ่น 1 ต้องมีรายการเดิมอยู่ในระบบ');
  const next = { ...current };
  next.tournaments = current.tournaments.map((r) => r.id !== id ? r : {
    ...r, ...t, organizer_id: r.organizer_id, live_id: r.live_id, short_link: r.short_link, slug: r.slug,
    is_test: r.is_test, featured: r.featured, archived_at: r.archived_at, archive_hold: r.archive_hold, summary: r.summary,
  });
  for (const key of tables) {
    const field = key === 'brackets' ? 'category_id' : 'id';
    const entries = new Map<string, any>(bk[key].map((r: any) => [r[field], r]));
    const rows = current[key as keyof typeof current] as any[];
    const merged = rows.map((r) => {
      if (r.tournament_id !== id || !entries.has(r[field])) return r;
      const incoming = entries.get(r[field]);
      if (incoming.tournament_id !== id || (r.category_id && r.category_id !== incoming.category_id)) invalid();
      entries.delete(r[field]);
      const row = { ...r, ...incoming };
      if (key === 'registrations') {
        for (const k of ['edit_token','is_mine','reg_no','p1_display_photo','p2_display_photo','slip_path']) row[k] = r[k];
      }
      return row;
    });
    if (entries.size) throw new Error('ไฟล์รุ่น 1 มีแถวที่ไม่พบในรายการเดิม กรุณาใช้ไฟล์รุ่น 2');
    Object.assign(next, { [key]: merged });
  }
  const regs = new Map(next.registrations.filter((r) => r.tournament_id === id).map((r) => [r.id, r.category_id]));
  const matches = new Map(next.matches.filter((r) => r.tournament_id === id).map((r) => [r.id, r.category_id]));
  const rules = new Set(next.rules.filter((r) => r.tournament_id === id).map((r) => r.id));
  for (const m of bk.matches) {
    if ([m.reg_a, m.reg_b, m.winner].some((v) => v && regs.get(v) !== m.category_id) ||
      (m.next_match && matches.get(m.next_match) !== m.category_id) || !Array.isArray(m.sets)) invalid();
  }
  for (const c of bk.categories) if ([c.rule_group,c.rule_ko].some((v) => v && !rules.has(v))) invalid();
  for (const c of bk.courts) if (c.queue?.some((v: string) => !matches.has(v))) invalid();
  return next;
}
