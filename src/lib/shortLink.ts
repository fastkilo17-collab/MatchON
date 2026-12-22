/** ลิงก์สั้นของรายการ เช่น matchon-a9p.pages.dev/khlung-open-3 (ใช้ได้เมื่อเว็บอยู่ที่รากโดเมน) */
export const SHORT_RESERVED = ['posters', 'board', 'courts', 'referee', 'v1', 'img', 'js', 'assets', 'favicon', 'index', 'api', 'admin', 'functions', 'login'];
export const SHORT_RE = /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/;

export const cleanShort = (s: string): string => s.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/-{2,}/g, '-').replace(/^-+/, '').slice(0, 40);
export const shortError = (s: string): string => {
  if (!s) return '';
  const v = s.replace(/-+$/, '');
  if (!SHORT_RE.test(v)) return 'ใช้ a-z 0-9 และขีด (-) ยาว 3–40 ตัว ขึ้นต้นและลงท้ายด้วยตัวอักษรหรือตัวเลข';
  if (SHORT_RESERVED.includes(v)) return 'ชื่อนี้สงวนไว้ เลือกชื่ออื่น';
  return '';
};

/** อ่านชื่อลิงก์สั้นจาก path (เช่น /khlung-open-3) คืนค่าว่างถ้าไม่ใช่ */
export function shortFromPath(pathname: string, base: string): string {
  if (base !== '/') return '';
  const seg = pathname.slice(1).split('/')[0].toLowerCase();
  if (!seg || SHORT_RESERVED.includes(seg) || seg.includes('.') || !SHORT_RE.test(seg)) return '';
  return seg;
}
