/** ข้อมูลสำหรับตรวจสลิปซ้ำ: ลายนิ้วมือไฟล์ (SHA-256) และข้อความใน mini-QR ของสลิป */

const JSQR_URL = 'https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js';
type JsQr = (data: Uint8ClampedArray, w: number, h: number) => { data: string } | null;

let jsqr: Promise<JsQr | null> | null = null;
function loadJsQr(): Promise<JsQr | null> {
  if (!jsqr) {
    jsqr = new Promise((resolve) => {
      const s = document.createElement('script');
      s.src = JSQR_URL;
      s.onload = () => resolve((window as unknown as { jsQR?: JsQr }).jsQR || null);
      s.onerror = () => { jsqr = null; resolve(null); };
      document.head.appendChild(s);
    });
  }
  return jsqr;
}

async function sha256(file: File): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
  return Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, '0')).join('');
}

async function readQr(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  try {
    const Detector = (window as any).BarcodeDetector;
    if (Detector) {
      try {
        const found = await new Detector({ formats: ['qr_code'] }).detect(bmp);
        if (found[0]?.rawValue) return String(found[0].rawValue);
      } catch { /* ใช้ jsQR ต่อ */ }
    }
    const qr = await loadJsQr();
    if (!qr) return '';
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    // ลองทั้งรูป แล้วลองครึ่งล่าง (QR ของสลิปมักอยู่ด้านล่าง)
    for (const [top, size] of [[0, 1200], [0, 2000], [0.5, 1400]]) {
      const sy = Math.floor(bmp.height * top), sh = bmp.height - sy;
      const k = Math.min(1, size / Math.max(bmp.width, sh));
      canvas.width = Math.max(1, Math.round(bmp.width * k));
      canvas.height = Math.max(1, Math.round(sh * k));
      ctx.drawImage(bmp, 0, sy, bmp.width, sh, 0, 0, canvas.width, canvas.height);
      const hit = qr(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height);
      if (hit?.data) return hit.data;
    }
    return '';
  } finally {
    bmp.close();
  }
}

export async function slipFingerprint(file: File): Promise<{ hash: string; qr: string }> {
  const [hash, qr] = await Promise.all([sha256(file).catch(() => ''), readQr(file).catch(() => '')]);
  return { hash, qr };
}
