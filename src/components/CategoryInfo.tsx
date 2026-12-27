import React from 'react';
import type { Category, Tournament } from '../types/matchon';
import { useMatchON } from '../context/MatchONContext';
import { FORMAT_TH, GENDER_TH, KIND_TH, baht, prizeLines } from '../utils/bracket';
import { ResponsiveSheet } from './UiKit';

/** รายละเอียดรุ่น (ใช้ทั้งหน้าจัดการรุ่นของผู้จัด และหน้าดูอย่างเดียวของผู้ชม) */
export function CategoryInfo({ c, padRight, action }: { c: Category; padRight?: boolean; action?: React.ReactNode }) {
  const { state } = useMatchON();
  const describe = (r: { best_of: number; points: number; deuce: boolean; cap: number; play_two?: boolean }) =>
    `${r.best_of === 1 ? '1 เซต' : `${Math.ceil(r.best_of / 2)} ใน ${r.best_of} เซต`} · ${r.points} แต้ม${r.deuce ? ` · ดิวซ์ (สูงสุด ${r.cap})` : ' · ไม่มีดิวซ์'}`;
  const fmtC = state.brackets.find((b) => b.category_id === c.id)?.format || c.format;
  const pick = (id?: string | null) => state.rules.find((r) => r.id === id && r.tournament_id === c.tournament_id) || c;
  const hasGroup = fmtC !== 'knockout';
  const hasKo = fmtC === 'knockout' || fmtC === 'group_knockout';
  const lines: [string, string][] = [];
  if (hasGroup && hasKo) { lines.push(['รอบกลุ่ม', describe(pick(c.rule_group))]); lines.push(['น็อคเอาท์', describe(pick(c.rule_ko))]); }
  else if (hasKo) lines.push(['กติกา', describe(pick(c.rule_ko))]);
  else lines.push(['กติกา', describe(pick(c.rule_group))]);
  return (
    <div className="min-w-0 space-y-0.5">
      <div className={`space-y-0.5 ${padRight ? 'pr-24' : ''}`}>
        <div className="text-sm font-bold text-slate-900">{c.name} <span className="text-xs font-semibold text-blue-700">· รับ {c.max_teams} ทีม</span></div>
        <div className="text-xs text-slate-600">{KIND_TH[c.kind]} · {GENDER_TH[c.gender]}</div>
      </div>
      <div className="text-xs text-slate-600">ระบบสาย: {FORMAT_TH[c.format]}</div>
      {lines.map(([k, v]) => <div key={k} className="text-xs text-slate-600 tabular-nums">{k}: {v}</div>)}
      {action}
      <div className="text-xs text-slate-600 tabular-nums">
        ค่าสมัคร {c.fee ? baht(c.fee) : 'ฟรี'}
        {c.shuttle_fee ? ` · ค่าลูก ${baht(c.shuttle_fee)}` : ''}
        {c.shuttle_qty ? ` · ${c.shuttle_qty} ลูก` : ''}
      </div>
      {prizeLines(c).map((ln) => (
        <div key={ln} className="text-xs font-semibold text-amber-700 tabular-nums">🏆 {ln}</div>
      ))}
    </div>
  );
}

/** ป๊อปอัปรุ่นการแข่งขันแบบดูอย่างเดียว */
export function CategoryViewSheet({ t, open, onClose }: { t: Tournament; open: boolean; onClose: () => void }) {
  const { state } = useMatchON();
  const cats = state.categories.filter((c) => c.tournament_id === t.id);
  return (
    <ResponsiveSheet open={open} onClose={onClose} title="รุ่นการแข่งขัน" subtitle={t.name}>
      <div className="space-y-3">
        <div className="text-xs font-semibold text-slate-500">รุ่นที่เปิดแข่ง ({cats.length})</div>
        {cats.length ? (
          <div className="space-y-2.5">
            {cats.map((c) => (
              <div key={c.id} className="p-3.5 rounded-2xl border border-slate-200 bg-white"><CategoryInfo c={c} /></div>
            ))}
          </div>
        ) : (
          <div className="p-4 rounded-xl bg-slate-50 text-xs text-slate-500 text-center">ยังไม่มีรุ่นการแข่งขัน</div>
        )}
      </div>
    </ResponsiveSheet>
  );
}
