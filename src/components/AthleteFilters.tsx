import React from 'react';
import { useMatchON } from '../context/MatchONContext';
import { catTotal as catTotalOf, eligibleForBracket, byRegTime } from '../utils/bracket';
import type { RegStatus } from '../types/matchon';
import { MatchFilters } from './MatchFilters';

export type AthleteFilter = 'all' | 'slip_sent' | 'unpaid' | 'paid' | RegStatus;

export function useFilteredRegistrations(query: string, catFilter: string, quickFilter: AthleteFilter, viewer = false) {
  const { tRegistrations, catMap } = useMatchON();
  return [...tRegistrations].sort(byRegTime).filter((r) => {
    if (catFilter && r.category_id !== catFilter) return false;
    if (quickFilter === 'slip_sent' && r.pay_status !== 'slip_sent') return false;
    if (quickFilter === 'unpaid' && !(r.pay_status === 'unpaid' && catMap[r.category_id] && catTotalOf(catMap[r.category_id]) > 0)) return false;
    if (quickFilter === 'paid' && r.pay_status !== 'paid') return false;
    if (quickFilter === 'pending' && r.status !== 'pending') return false;
    if (quickFilter === 'confirmed' && r.status !== 'confirmed') return false;
    if (quickFilter === 'waitlist' && r.status !== 'waitlist') return false;
    if (quickFilter === 'rejected' && r.status !== 'rejected') return false;
    if (quickFilter === 'cancelled' && r.status !== 'cancelled') return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return [r.p1_name, r.p1_nick, viewer ? undefined : r.p1_phone, r.p2_name, r.p2_nick, r.club].some((v) =>
      (v || '').toLowerCase().includes(q),
    );
  });
}

export function AthleteSummary({ catFilter }: { catFilter: string }) {
  const { tCategories, tRegistrations, catMap } = useMatchON();
  const sumCats = tCategories.filter((c) => !catFilter || c.id === catFilter);
  const sumRegs = tRegistrations.filter((r) => !catFilter || r.category_id === catFilter);
  const sumApplied = sumRegs.length;
  const sumConfirmed = sumRegs.filter((r) => r.status === 'confirmed').length;
  const sumPaid = sumRegs.filter((r) => r.pay_status === 'paid').length;
  const sumLeft = Math.max(0, sumCats.reduce((a, c) => a + c.max_teams, 0) - sumRegs.filter((r) => eligibleForBracket(r, catMap[r.category_id])).length);
  const sumMax = sumCats.reduce((a, c) => a + c.max_teams, 0);
  const sumItems: Array<[string, number, string]> = [
    ['สมัคร', sumApplied, 'text-white'],
    ['ผ่าน', sumConfirmed, 'text-[#f4cd75]'],
    ['ชำระ', sumPaid, 'text-white'],
    ['สิทธิ์เหลือ', sumLeft, 'text-white'],
  ];

  return (
    <div className="-mx-4 grid grid-cols-4 divide-x divide-white/40 bg-[#061d39] px-2.5 pb-4 pt-2 text-center text-white sm:-mx-6 md:mx-0 md:rounded-b-2xl print:bg-white print:text-black"
      aria-label={`สรุปจำนวน ${catFilter ? catMap[catFilter]?.name || '' : 'ทุกรุ่น'}`}>
      {sumItems.map(([l, v, c]) => (
        <div key={l} className="min-w-0">
          <div className={`font-display text-[21px] max-[360px]:text-lg font-bold leading-tight tabular-nums print:text-black ${c}`}>
            {v}{l === 'สมัคร' && <span className="text-xs max-[360px]:text-[10px] font-semibold text-white/80 print:text-black">/{sumMax}</span>}
          </div>
          <div className="text-[11px] font-medium">{l}</div>
        </div>
      ))}
    </div>
  );
}

export function AthleteFilters({ query, setQuery, catFilter, setCatFilter, quickFilter, setQuickFilter, viewer = false }: {
  query: string; setQuery: (v: string) => void;
  catFilter: string; setCatFilter: (v: string) => void;
  quickFilter: AthleteFilter; setQuickFilter: (v: AthleteFilter) => void;
  viewer?: boolean;
}) {
  const { tCategories, tRegistrations, catMap } = useMatchON();
  return (
    <MatchFilters query={query} setQuery={setQuery}
      placeholder={viewer ? "ค้นหาชื่อนักกีฬา ชื่อเล่น หรือก๊วน..." : "ค้นหาชื่อนักกีฬา ชื่อเล่น เบอร์โทร หรือก๊วน..."}
      active={!!catFilter || quickFilter !== 'all'}>
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar p-1 bg-slate-200/70 rounded-2xl" aria-label="กรองตามรุ่น">
        {[{ id: '', name: `ทุกรุ่น (${tCategories.length})` }, ...tCategories].map((c) => (
          <button
            key={c.id || 'all'}
            type="button"
            aria-pressed={catFilter === c.id}
            onClick={() => setCatFilter(c.id)}
            className={`min-h-[40px] px-4 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              catFilter === c.id ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {c.name}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar p-1 bg-slate-100 rounded-xl" aria-label="กรองตามสถานะ">
        {(
          [
            ['all', `ทั้งหมด (${tRegistrations.length})`],
            ['slip_sent', `รอตรวจสลิป (${tRegistrations.filter((r) => r.pay_status === 'slip_sent').length})`],
            ['unpaid', `รอชำระ (${tRegistrations.filter((r) => r.pay_status === 'unpaid' && catMap[r.category_id] && catTotalOf(catMap[r.category_id]) > 0).length})`],
            ['paid', `ชำระแล้ว (${tRegistrations.filter((r) => r.pay_status === 'paid').length})`],
            ['pending', `รอประเมิน (${tRegistrations.filter((r) => r.status === 'pending').length})`],
            ['confirmed', `ผ่าน (${tRegistrations.filter((r) => r.status === 'confirmed').length})`],
            ['waitlist', `สำรอง (${tRegistrations.filter((r) => r.status === 'waitlist').length})`],
            ...(viewer ? [
              ['rejected', `ไม่ผ่าน (${tRegistrations.filter((r) => r.status === 'rejected').length})`],
              ['cancelled', `ยกเลิก (${tRegistrations.filter((r) => r.status === 'cancelled').length})`],
            ] as const : []),
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={quickFilter === key}
            onClick={() => setQuickFilter(key)}
            className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              quickFilter === key ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {label}
          </button>
        ))}
      </div>
    </MatchFilters>
  );
}
