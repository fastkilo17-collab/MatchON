import React from 'react';
import { ChevronRight, ClipboardCheck, Clock3, GitBranch, History, Images, Radio } from 'lucide-react';

const sections = {
  live: [Radio, 'กำลังแข่งขัน', 'text-red-600', 'bg-red-100 text-red-700', 'from-[#ffd6dc]'],
  posters: [Images, 'โปสเตอร์ทั่วประเทศ', 'text-[#155dfc]', 'bg-[#dbeafe] text-[#1447ce]', 'from-[#cce2ff]'],
  open: [ClipboardCheck, 'เปิดรับสมัคร', 'text-green-700', 'bg-green-100 text-green-800', 'from-[#c8f4d9]'],
  soon: [Clock3, 'เร็ว ๆ นี้', 'text-orange-600', 'bg-orange-100 text-orange-800', 'from-[#ffdfbc]'],
  closed: [GitBranch, 'ปิดรับสมัคร / ประกาศสาย', 'text-violet-600', 'bg-violet-100 text-violet-800', 'from-[#e4d6ff]'],
  finished: [History, 'รายการที่ผ่านมา', 'text-[#475569]', 'bg-[#f1f5f9] text-[#334155]', 'from-[#dce3ed]'],
} as const;

export function HomeSection({ kind, count, onAll, children }: {
  kind: keyof typeof sections; count: number; onAll: () => void; children: React.ReactNode;
}) {
  const [Icon, title, color, badge, tint] = sections[kind];
  return (
    <section aria-label={title} className="rounded-2xl bg-white px-2.5 pb-2.5 shadow-sm ring-1 ring-[#e2e8f0] sm:px-4 sm:pb-4">
      <div className={`-mx-2.5 mb-2 flex min-h-12 items-center justify-between gap-1 rounded-t-2xl bg-linear-to-r ${tint} to-white px-2.5 sm:-mx-4 sm:px-4`}>
        <h3 className={`flex items-center gap-1.5 sm:gap-2 ${color}`}>
          <span className="h-6 w-1 shrink-0 rounded-full bg-current" />
          <Icon size={20} className="shrink-0" aria-hidden />
          <span className="font-display text-[15px] min-[370px]:text-base sm:text-lg leading-tight font-bold text-[#071e39]">{title}</span>
          <span className={`rounded-lg px-1.5 text-xs leading-5 font-bold tabular-nums ${badge}`}>{count}</span>
        </h3>
        {count > 0 && <button type="button" aria-label={`ดูทั้งหมด ${title}`} onClick={onAll}
          className="flex min-h-11 shrink-0 items-center text-xs font-bold text-[#1447ce] hover:underline">
          ดูทั้งหมด<ChevronRight size={16} aria-hidden />
        </button>}
      </div>
      {children}
    </section>
  );
}
