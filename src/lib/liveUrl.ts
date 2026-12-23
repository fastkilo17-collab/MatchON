/** ลิงก์ไลฟ์ (Facebook/YouTube): รับเฉพาะ https เท่านั้น */
export function cleanLiveUrl(v: string): string {
  const u = (v || '').trim().replace(/^http:\/\//i, 'https://');
  return /^https:\/\/[^\s]+$/i.test(u) && u.length <= 500 ? u : '';
}
