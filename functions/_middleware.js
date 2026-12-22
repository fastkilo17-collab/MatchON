// Cloudflare Pages Function: ทำให้การ์ดลิงก์ (LINE / Facebook) เป็นของแต่ละรายการ
// ตัวอ่านลิงก์ไม่รัน JavaScript จึงต้องใส่ meta tag ฝั่งเซิร์ฟเวอร์
const SB = 'https://atjxzczutrenphivihyd.supabase.co';
const KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImF0anh6Y3p1dHJlbnBoaXZpaHlkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQ1NTM0OTgsImV4cCI6MjExMDEyOTQ5OH0.vQxAZo82FeCMfvnsyykwIbr7oeZTT1DZS_GeZ26PQCE';
const MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function thDate(s) {
  if (!s) return '';
  const d = new Date(s);
  if (isNaN(+d)) return '';
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear() + 543}`;
}

async function loadTournament(filter) {
  try {
    const r = await fetch(`${SB}/rest/v1/tournaments?${filter}&select=name,venue,start_date,end_date,poster,posters,status`, {
      headers: { apikey: KEY, Authorization: `Bearer ${KEY}` },
      cf: { cacheTtl: 120, cacheEverything: true },
    });
    if (!r.ok) return null;
    const rows = await r.json();
    return rows[0] || null;
  } catch {
    return null;
  }
}

const RESERVED = new Set(['posters', 'board', 'courts', 'referee', 'v1', 'img', 'js', 'assets', 'favicon', 'index', 'api', 'admin', 'functions', 'login']);

function cardOf(row, origin) {
  const when = row.start_date ? thDate(row.start_date) + (row.end_date && row.end_date !== row.start_date ? ` – ${thDate(row.end_date)}` : '') : '';
  const list = Array.isArray(row.posters) && row.posters.length ? row.posters : row.poster ? [row.poster] : [];
  const first = list.find((u) => typeof u === 'string' && /^https?:\/\//.test(u));
  return {
    title: `${row.name} — MatchON`,
    desc: [when && `📅 ${when}`, row.venue && `📍 ${row.venue}`, 'สมัคร ดูสายการแข่งขัน ตารางแข่ง และคะแนนสด'].filter(Boolean).join(' · '),
    image: first || `${origin}/img/app-logo-share.jpg`,
  };
}

export async function onRequest(ctx) {
  const res = await ctx.next();
  const req = ctx.request;
  if (req.method !== 'GET' || !(res.headers.get('content-type') || '').includes('text/html')) return res;

  const url = new URL(req.url);
  const origin = url.origin;
  const path = url.pathname.replace(/\/+$/, '') || '/';
  let title = null;
  let desc = null;
  let image = null;
  let pageUrl = null;

  if (path === '/posters') {
    pageUrl = `${origin}/posters/`;
    image = `${origin}/img/posters-share.jpg`;
  } else if (path === '/') {
    const t = url.searchParams.get('t');
    pageUrl = url.toString();
    if (t && UUID.test(t)) {
      const row = await loadTournament(`id=eq.${t}`);
      if (row && row.status !== 'draft') ({ title, desc, image } = cardOf(row, origin));
    }
    if (!image) image = `${origin}/img/app-logo-share.jpg`;
  } else if (/^\/[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(path) && !RESERVED.has(path.slice(1))) {
    // ลิงก์สั้นของรายการ เช่น /khlung-open-3
    const row = await loadTournament(`short_link=eq.${path.slice(1)}`);
    if (!row || row.status === 'draft') return res;
    pageUrl = `${origin}${path}`;
    ({ title, desc, image } = cardOf(row, origin));
    if (!image) image = `${origin}/img/app-logo-share.jpg`;
  } else {
    return res;
  }

  const setContent = (v) => ({ element(e) { e.setAttribute('content', v); } });
  let rw = new HTMLRewriter();
  if (title) {
    rw = rw
      .on('title', { element(e) { e.setInnerContent(title); } })
      .on('meta[property="og:title"]', setContent(title));
  }
  if (desc) {
    rw = rw
      .on('meta[name="description"]', setContent(desc))
      .on('meta[property="og:description"]', setContent(desc));
  }
  rw = rw
    .on('meta[property="og:image"]', setContent(image))
    .on('meta[property="og:url"]', setContent(pageUrl))
    .on('head', {
      element(e) {
        e.append(`<meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${image.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')}">`, { html: true });
      },
    });
  const out = rw.transform(res);
  const h = new Headers(out.headers);
  h.set('cache-control', 'public, max-age=60');
  return new Response(out.body, { status: out.status, headers: h });
}
