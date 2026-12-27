import React from 'react';
import { useMatchON } from '../context/MatchONContext';

/** ปุ่มสลับหน้า "รายการบน MatchON" กับ "โปสเตอร์ทั่วประเทศ" (อยู่บนสุดของทั้งสองหน้า) */
export function PageTabs({ active }: { active: 'tournaments' | 'posters' }) {
  const { navigate } = useMatchON();
  return (
    <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-slate-200">
      {([['tournaments', 'รายการบน MatchON'], ['posters', 'โปสเตอร์ทั่วประเทศ']] as const).map(([k, l]) => (
        <button key={k} type="button" aria-pressed={active === k} onClick={() => { if (active !== k) navigate(k, { replace: true }); }} className={`min-h-[44px] rounded-xl text-[13px] font-bold transition-colors ${active === k ? 'bg-blue-600 text-white shadow' : 'text-slate-700 hover:bg-white/60'}`}>{l}</button>
      ))}
    </div>
  );
}
