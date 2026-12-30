import { ScrollLock } from '../lib/scrollLock';
import { createPortal } from 'react-dom';
import React, { useEffect, useMemo } from 'react';
import { ArrowLeft, Radio, Share2, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import QRCode from 'qrcode';
import { photoUrl } from '../lib/supabase';
import PlayerProfile, { type ProfileRef } from './PlayerProfile';
import type { Match, Registration } from '../types/matchon';
import { cleanLiveUrl } from '../lib/liveUrl';

/**
 * Mobile-first Bottom Sheet on small screens, clean centered Modal on desktop.
 */
export function ResponsiveSheet({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  inline,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  /** แสดงเป็นหน้า (ไม่ใช่ popup) */
  inline?: boolean;
}) {
  useEffect(() => {
    if (!open || inline) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose, inline]);

  if (inline) {
    if (!open) return null;
    return (
      <div className="bg-white rounded-2xl border border-slate-300 shadow-sm overflow-hidden">
        <div className="flex items-center gap-3 px-4 sm:px-5 py-3.5 border-b border-slate-200">
          <button
            type="button"
            onClick={onClose}
            aria-label="ย้อนกลับ"
            className="min-h-[40px] min-w-[40px] -ml-2 flex items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <h3 className="text-lg font-bold text-slate-900 truncate">{title}</h3>
            {subtitle && <p className="text-xs text-slate-500 mt-0.5 truncate">{subtitle}</p>}
          </div>
        </div>
        <div className="min-w-0 px-4 sm:px-5 py-4 space-y-4 break-words">{children}</div>
        {footer && <div className="px-4 sm:px-5 py-3.5 border-t border-slate-200 bg-slate-50/70">{footer}</div>}
      </div>
    );
  }

  const node = (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center overscroll-contain">
          <ScrollLock />
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-900/35 backdrop-blur-[2px]"
          />
          <motion.div
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 28 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className="relative z-10 w-full sm:max-w-lg max-h-[90dvh] flex flex-col bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200/80 overflow-hidden"
          >
            {/* Mobile drag affordance */}
            <div className="sm:hidden pt-2.5 pb-1 flex justify-center shrink-0">
              <div className="w-10 h-1.5 rounded-full bg-slate-300" />
            </div>

            <div className="flex items-start justify-between gap-4 px-5 py-3.5 border-b border-slate-100 shrink-0">
              <div className="min-w-0">
                <h3 className="text-base font-bold text-slate-900 truncate">{title}</h3>
                {subtitle && <p className="text-xs text-slate-500 mt-0.5 truncate">{subtitle}</p>}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="ปิดหน้าต่าง"
                className="min-h-[44px] min-w-[44px] -mr-2 -my-2 flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 min-w-0 overflow-y-auto overscroll-contain overflow-x-hidden px-5 py-4 space-y-4 break-words">{children}</div>

            {footer && (
              <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50/70 pb-safe shrink-0">
                {footer}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
  // แสดงนอกโครงหน้า (portal) กันหลุดจอ/ค้างเมื่อถูกเรียกจากภายใน header ที่มี blur/transform
  return typeof document !== 'undefined' ? createPortal(node, document.body) : node;
}

export function QrCodeSvg({ value, size = 160 }: { value: string; size?: number }) {
  const { n, data } = useMemo(() => {
    try {
      const q = QRCode.create(value, { errorCorrectionLevel: 'M' });
      return { n: q.modules.size as number, data: q.modules.data as Uint8Array };
    } catch {
      return { n: 0, data: new Uint8Array() };
    }
  }, [value]);
  const quiet = 3;
  const total = n + quiet * 2;
  const path: string[] = [];
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (data[r * n + c]) path.push(`M${c + quiet} ${r + quiet}h1v1h-1z`);
    }
  }
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${total} ${total}`}
      className="bg-white rounded-xl border border-slate-200"
      role="img"
      aria-label="QR Code"
      shapeRendering="crispEdges"
    >
      <rect width={total} height={total} fill="#FFFFFF" />
      <path d={path.join('')} fill="#0F172A" />
    </svg>
  );
}

export function ToastStack({
  toasts,
}: {
  toasts: Array<{ id: string; text: string; tone: 'ok' | 'err' | 'info' }>;
}) {
  return (
    <div
      aria-live="polite"
      className="fixed top-16 sm:top-5 right-4 left-4 sm:left-auto z-[60] flex flex-col gap-2 pointer-events-none sm:w-80"
    >
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }}
            transition={{ duration: 0.18 }}
            className={`px-4 py-3 rounded-xl shadow-lg border text-sm font-medium pointer-events-auto ${
              t.tone === 'err'
                ? 'bg-red-50 border-red-200 text-red-800'
                : t.tone === 'info'
                  ? 'bg-blue-50 border-blue-200 text-blue-900'
                  : 'bg-white border-emerald-200 text-slate-900'
            }`}
          >
            {t.text}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

/** Tap-to-view photo lightbox (portal-free fixed overlay) */
export function PhotoLightbox({ src, caption, onClose, onProfile }: { src: string | null; caption?: string; onClose: () => void; onProfile?: () => void }) {
  if (!src) return null;
  return createPortal(
    <div
      role="dialog"
      aria-label="ดูรูป"
      onClick={(e) => { e.stopPropagation(); onClose(); }}
      className="fixed inset-0 z-[200] bg-black/85 flex flex-col items-center justify-center p-4 gap-3"
    >
      <ScrollLock />
      <button type="button" aria-label="ปิด" onClick={(e) => { e.stopPropagation(); onClose(); }} className="absolute top-3 right-3 w-11 h-11 rounded-full bg-white/15 text-white text-xl">✕</button>
      <img src={src} alt={caption || ''} className="max-w-[90vw] max-h-[80vh] w-auto h-auto min-w-[160px] object-contain rounded-xl bg-white/5" />
      {caption && <div className="text-white text-sm font-semibold">{caption}</div>}
      {onProfile && (
        <button type="button" onClick={(e) => { e.stopPropagation(); onProfile(); }} className="min-h-[44px] px-5 rounded-xl bg-white text-slate-800 text-sm font-semibold">ดูโปรไฟล์</button>
      )}
    </div>,
    document.body,
  );
}

/** แปลงลิงก์คลิปเป็น URL ที่ฝังได้ (YouTube / Facebook / TikTok / ไฟล์วิดีโอตรง) */
export function clipEmbed(url: string): { kind: 'iframe' | 'video' | 'none'; src: string; ratio: string } {
  const u = (url || '').trim();
  let m = u.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([\w-]{6,})/i);
  if (m) {
    const vertical = /\/shorts\//i.test(u);
    return { kind: 'iframe', src: `https://www.youtube-nocookie.com/embed/${m[1]}?autoplay=1&rel=0`, ratio: vertical ? '9/16' : '16/9' };
  }
  if (/(?:facebook\.com|fb\.watch|fb\.com)/i.test(u)) {
    const vertical = /\/reel\//i.test(u);
    return { kind: 'iframe', src: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(u)}&show_text=false&autoplay=true`, ratio: vertical ? '9/16' : '16/9' };
  }
  m = u.match(/tiktok\.com\/.*\/video\/(\d+)/i);
  if (m) return { kind: 'iframe', src: `https://www.tiktok.com/embed/v2/${m[1]}`, ratio: '9/16' };
  if (/\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(u)) return { kind: 'video', src: u, ratio: '16/9' };
  return { kind: 'none', src: u, ratio: '16/9' };
}

/** ปุ่ม "ดูไลฟ์": ไม่มีลิงก์ = ไม่แสดง, โหลดวิดีโอเมื่อกดเท่านั้น */
export function LiveButton({ url, title, label = 'ดูไลฟ์', className = '', icon: Icon = Radio }: { icon?: typeof Radio; url?: string | null; title?: string; label?: string; className?: string }) {
  const [open, setOpen] = React.useState(false);
  const u = cleanLiveUrl(url || '');
  if (!u) return null;
  return (
    <>
      <button type="button" onClick={(e) => { e.stopPropagation(); setOpen(true); }} className={`inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3.5 rounded-xl bg-red-600 text-white text-xs font-bold shrink-0 ${className}`}>
        <Icon className="w-4 h-4" /> {label}
      </button>
      <ClipModal url={open ? u : null} title={title || 'ไลฟ์สด'} onClose={() => setOpen(false)} />
    </>
  );
}

/** Popup เล่นคลิปในหน้าเว็บ */
export function ClipModal({ url, title, onClose }: { url: string | null; title?: string; onClose: () => void }) {
  if (!url) return null;
  const e = clipEmbed(url);
  const vertical = e.ratio === '9/16';
  return createPortal(
    <div role="dialog" aria-label="ดูคลิป" onClick={(ev) => { ev.stopPropagation(); onClose(); }} className="fixed inset-0 z-[210] bg-black/85 flex items-center justify-center p-3">
      <ScrollLock />
      <div onClick={(ev) => ev.stopPropagation()} className="w-full max-w-[560px] max-h-[94vh] flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2 text-white">
          <div className="text-sm font-bold truncate">{title || 'คลิปการแข่ง'}</div>
          <button type="button" aria-label="ปิด" onClick={onClose} className="w-10 h-10 shrink-0 rounded-full bg-white/15 text-lg">✕</button>
        </div>
        {e.kind === 'iframe' && (
          <div className="mx-auto bg-black rounded-xl overflow-hidden w-full" style={vertical ? { maxWidth: 'min(100%, 56vh)', aspectRatio: '9/16' } : { aspectRatio: '16/9' }}>
            <iframe src={e.src} title="คลิป" className="w-full h-full border-0" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
          </div>
        )}
        {e.kind === 'video' && <video src={e.src} controls autoPlay playsInline className="w-full max-h-[70vh] rounded-xl bg-black" />}
        {e.kind === 'none' && <div className="rounded-xl bg-white/10 text-white text-sm p-4 text-center">ลิงก์นี้เล่นในหน้าเว็บไม่ได้ กดปุ่มด้านล่างเพื่อเปิดดู</div>}
        <a href={url} target="_blank" rel="noopener noreferrer" className="min-h-[44px] rounded-xl bg-white text-slate-800 text-sm font-semibold grid place-items-center">
          เปิดในแท็บใหม่ (ถ้าวิดีโอไม่ขึ้น)
        </a>
      </div>
    </div>,
    document.body,
  );
}

/** Round avatar that opens the lightbox when tapped */
export function PhotoThumb({ photo, name, nick, size = 44, className = '', prof }: { photo?: string | null; name?: string; nick?: string; size?: number; className?: string; prof?: ProfileRef }) {
  const [showProf, setShowProf] = React.useState(false);
  const profile = prof && showProf ? <PlayerProfile target={prof} onClose={() => setShowProf(false)} /> : null;
  const [open, setOpen] = React.useState(false);
  const src = photo ? photoUrl(photo) : '';
  const full = nick && nick.trim() && nick.trim() !== (name || '').trim() ? `${name || ''} (${nick.trim()})` : name || '';
  if (!src) {
    const cls = `rounded-full ring-2 ring-white bg-slate-200 text-slate-500 grid place-items-center text-xs font-bold shrink-0 ${className}`;
    const initial = [...(name || '?')][0];
    if (!prof) return <span style={{ width: size, height: size }} className={cls}>{initial}</span>;
    return (
      <>
        <button type="button" onClick={(e) => { e.stopPropagation(); setShowProf(true); }} aria-label={`ดูโปรไฟล์ ${full}`} style={{ width: size, height: size }} className={cls}>{initial}</button>
        {profile}
      </>
    );
  }
  return (
    <>
      <button type="button" onClick={(e) => { e.stopPropagation(); setOpen(true); }} aria-label={`ดูรูป ${full}`} className="shrink-0 rounded-full">
        <img src={src} alt={full} style={{ width: size, height: size }} className={`rounded-full object-cover ring-2 ring-white bg-slate-100 ${className}`} />
      </button>
      <PhotoLightbox src={open ? src : null} caption={full} onClose={() => setOpen(false)} onProfile={prof ? () => { setOpen(false); setShowProf(true); } : undefined} />
      {profile}
    </>
  );
}

export function TeamAvatars({ reg, size = 36, flat = false }: { reg?: Registration | null; size?: number; flat?: boolean }) {
  if (!reg) return null;
  const people = [
    { n: reg.p1_name, k: reg.p1_nick, ph: reg.p1_display_photo || reg.p1_photo },
    ...(reg.p2_name ? [{ n: reg.p2_name, k: reg.p2_nick, ph: reg.p2_display_photo || reg.p2_photo }] : []),
  ];
  return (
    <span className={`inline-flex shrink-0 align-middle ${flat ? "gap-1" : "-space-x-2"}`}>
      {people.map((p, i) => (
        <PhotoThumb key={i} photo={p.ph} name={p.n} nick={p.k} size={size} prof={{ reg: reg.id, slot: i ? 2 : 1 }} />
      ))}
    </span>
  );
}

/** สไลด์โปสเตอร์หลายรูป (เลื่อนซ้าย-ขวา) แตะเพื่อขยาย */
export function PosterSlider({ images, onZoom, maxH = 420 }: { images: string[]; onZoom?: (i: number) => void; maxH?: number }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [idx, setIdx] = React.useState(0);
  if (!images.length) return null;
  return (
    <div className="relative bg-slate-100">
      <div
        ref={ref}
        onScroll={(e) => {
          const el = e.currentTarget;
          setIdx(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
        }}
        className="flex overflow-x-auto snap-x snap-mandatory no-scrollbar"
      >
        {images.map((src, i) => (
          <button key={i} type="button" onClick={() => onZoom?.(i)} className="snap-center shrink-0 w-full grid place-items-center" aria-label={`โปสเตอร์ ${i + 1}`}>
            <img src={src} alt={`โปสเตอร์ ${i + 1}`} style={{ maxHeight: maxH }} className="w-full object-contain" />
          </button>
        ))}
      </div>
      {images.length > 1 && (
        <div className="absolute bottom-3 left-0 right-0 flex justify-center pointer-events-none">
          <div className="flex items-center gap-1.5 rounded-full bg-black/60 backdrop-blur-sm px-2.5 py-1.5 shadow-md">
            {images.map((_, i) => (
              <span key={i} className={`h-2 rounded-full transition-all ${i === idx ? 'w-5 bg-white' : 'w-2 bg-white/50'}`} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function NextMatch({ match }: { match?: Match }) {
  return (
    <p role="status" className="flex flex-wrap items-center gap-x-2 text-xs font-bold">
      แมตช์ถัดไป <span className={`font-display font-extrabold tabular-nums ${match?.match_no ? 'text-[22px]' : 'text-xs'}`}>{match ? (match.match_no ? `#${match.match_no}` : 'ยังไม่กำหนดเลข') : '—'}</span>
    </p>
  );
}

/** เลขแมตช์ — ป้ายเด่น ใช้ทุกที่ที่แสดงเลขแมตช์ */
export function MatchNo({ n, className = '' }: { n?: number | null; className?: string }) {
  if (!n) return null;
  return (
    <span className={`inline-flex items-center text-sm font-extrabold text-slate-900 tabular-nums leading-none shrink-0 ${className}`}>
      แมตช์ #{n}
    </span>
  );
}

/** ปุ่มแชร์รายการแข่ง: เปิดหน้าต่างแชร์ของเครื่อง (LINE/Facebook ฯลฯ) ถ้าไม่รองรับให้คัดลอกลิงก์ */
export function ShareButton({ tid, name, page, short, label = 'แชร์', compact = false, iconOnly = false, onDone }: { tid: string; name: string; page?: string; short?: string; label?: string; compact?: boolean; iconOnly?: boolean; onDone?: (msg: string) => void }) {
  const go = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const url = short && import.meta.env.BASE_URL === '/'
      ? `${window.location.origin}/${short}${page && page !== 'home' ? `?p=${page}` : ''}`
      : `${window.location.origin}${import.meta.env.BASE_URL}?t=${encodeURIComponent(tid)}&p=${page || 'home'}`;
    const text = `ร่วมแข่งขัน/ติดตามผล "${name}" บน MatchON`;
    try {
      if (navigator.share) {
        await navigator.share({ title: name, text, url });
        return;
      }
    } catch (err: any) {
      if (err?.name === 'AbortError') return;
    }
    try {
      await navigator.clipboard.writeText(url);
      onDone?.('คัดลอกลิงก์แล้ว');
    } catch {
      window.prompt('คัดลอกลิงก์นี้', url);
    }
  };
  return (
    <button
      type="button"
      onClick={go}
      aria-label={`แชร์ ${name}`}
      className={`inline-flex items-center justify-center gap-1.5 rounded-xl bg-white border border-slate-200 hover:border-blue-300 hover:text-blue-700 text-slate-700 text-xs font-semibold ${iconOnly ? 'w-8 h-8' : compact ? 'min-h-[36px] px-3' : 'min-h-[42px] px-4'}`}
    >
      <Share2 className="w-4 h-4" />
      {iconOnly ? null : label}
    </button>
  );
}

/** แปลงลิงก์เว็บและเบอร์โทรในข้อความให้กดได้ (เว็บเปิดแท็บใหม่ เบอร์โทรกดโทรออก) */
const LINK_RE = /(https?:\/\/[^\s<>"']+|www\.[^\s<>"']+|(?<![\d])(?:\+66|0)\d{1,2}[- ]?\d{3}[- ]?\d{3,4}(?![\d]))/g;
export function Linkify({ text }: { text: string }) {
  const parts = String(text).split(LINK_RE);
  return (
    <>
      {parts.map((p, i) => {
        if (i % 2 === 0) return <React.Fragment key={i}>{p}</React.Fragment>;
        if (/^(https?:\/\/|www\.)/i.test(p)) {
          const m = p.match(/^(.*?)([).,;:!?]*)$/)!;
          const url = m[1];
          return (
            <React.Fragment key={i}>
              <a href={/^www\./i.test(url) ? `https://${url}` : url} target="_blank" rel="noopener noreferrer" className="text-blue-700 underline underline-offset-2 break-all" onClick={(e) => e.stopPropagation()}>{url}</a>
              {m[2]}
            </React.Fragment>
          );
        }
        const tel = p.replace(/[^\d+]/g, '');
        return <a key={i} href={`tel:${tel}`} className="text-blue-700 underline underline-offset-2 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>{p}</a>;
      })}
    </>
  );
}

/** ดูโปสเตอร์เต็มจอ: ปัดซ้าย-ขวาเพื่อเปลี่ยนรูป (start = ลำดับรูปที่กด, null = ปิด) */
export function PosterZoom({ images, start, caption, onClose }: { images: string[]; start: number | null; caption?: string; onClose: () => void }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [idx, setIdx] = React.useState(0);
  React.useLayoutEffect(() => {
    if (start == null) return;
    setIdx(start);
    const el = ref.current;
    if (el) el.scrollLeft = start * el.clientWidth;
  }, [start]);
  if (start == null || !images.length) return null;
  const go = (e: React.MouseEvent, n: number) => {
    e.stopPropagation();
    const el = ref.current;
    if (el) el.scrollTo({ left: n * el.clientWidth, behavior: 'smooth' });
  };
  const arrow = 'absolute top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-black/55 text-white text-2xl';
  return createPortal(
    <div role="dialog" aria-label="ดูรูป" onClick={(e) => { e.stopPropagation(); onClose(); }} className="fixed inset-0 z-[220] bg-black/90 flex flex-col overscroll-contain">
      <ScrollLock />
      <div
        ref={ref}
        onScroll={(e) => setIdx(Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))}
        className="flex-1 min-h-0 flex overflow-x-auto overflow-y-hidden overscroll-contain snap-x snap-mandatory no-scrollbar"
      >
        {images.map((src, i) => (
          <div key={i} className="snap-center snap-always shrink-0 w-full h-full flex items-center justify-center p-3">
            <img src={src} alt={`โปสเตอร์ ${i + 1}`} className="max-w-full max-h-full object-contain rounded-xl" />
          </div>
        ))}
      </div>
      <div className="shrink-0 px-4 pb-5 pt-2 text-center text-white text-sm font-semibold">
        {images.length > 1 && <div className="text-xs text-white/70 tabular-nums">{idx + 1} / {images.length}</div>}
        {caption}
      </div>
      <button type="button" aria-label="ปิด" onClick={(e) => { e.stopPropagation(); onClose(); }} className="absolute top-3 right-3 w-11 h-11 rounded-full bg-black/55 text-white text-xl">✕</button>
      {idx > 0 && <button type="button" aria-label="รูปก่อนหน้า" onClick={(e) => go(e, idx - 1)} className={`${arrow} left-2`}>‹</button>}
      {idx < images.length - 1 && <button type="button" aria-label="รูปถัดไป" onClick={(e) => go(e, idx + 1)} className={`${arrow} right-2`}>›</button>}
    </div>,
    document.body,
  );
}
