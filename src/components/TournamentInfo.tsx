import { InterestCount } from './OpeningPanel';
import React, { useId, useState } from 'react';
import {
  ChevronDown, ChevronRight, ClipboardList, Copy, Edit3, FileText, Images, Link2,
  ListChecks, Plus, Settings, Trash2, Trophy, Users, type LucideIcon,
} from 'lucide-react';
import { useMatchON } from '../context/MatchONContext';
import { photoUrl } from '../lib/supabase';
import type { Tournament } from '../types/matchon';
import { fmtDate, fmtRange } from '../utils/bracket';
import { OrganizerLink } from './Organizer';
import { StageBadge } from './TourCard';
import { Linkify, PosterZoom } from './UiKit';

export type InfoSection = 'posters' | 'general' | 'registration' | 'details' | 'links';

function InfoCard({ icon: Icon, title, onEdit, children }: {
  icon: LucideIcon; title: string; onEdit?: () => void; children: React.ReactNode;
}) {
  const [open, setOpen] = useState(true);
  const id = useId();
  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center gap-1 bg-gray-100 px-3 py-1">
        <h3 className="min-w-0 flex-1">
          <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}
            className="flex w-full min-h-12 items-center gap-2 text-left text-sm font-bold text-slate-900">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-700"><Icon size={17} /></span>
            {title}
            <ChevronDown size={15} className={`shrink-0 text-slate-500 transition-transform ${open ? '' : '-rotate-90'}`} />
          </button>
        </h3>
        {onEdit && <button type="button" aria-label={`แก้ไข${title}`} onClick={onEdit}
          className="inline-flex min-h-11 shrink-0 items-center gap-1 text-xs font-semibold text-blue-700">
          <Edit3 size={14} /> แก้ไข
        </button>}
      </div>
      <div id={id} hidden={!open} className="mx-3 border-t border-slate-100 py-1">{children}</div>
    </section>
  );
}

function Detail({ title, text }: { title: string; text?: string }) {
  const [open, setOpen] = useState(false);
  const [long, setLong] = useState(false);
  const ref = React.useRef<HTMLDivElement>(null);
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el || open || !text) return;
    const check = () => { if (el.clientHeight) setLong(el.scrollHeight > el.clientHeight + 1); };
    check();
    const observer = new ResizeObserver(check);
    observer.observe(el);
    return () => observer.disconnect();
  }, [open, text]);
  return (
    <div className="py-2 text-sm">
      <div className="mb-1 text-xs text-slate-500">{title}</div>
      <div ref={ref} className={`whitespace-pre-line [overflow-wrap:anywhere] text-slate-900 ${open ? '' : 'line-clamp-2'}`}>
        {text ? <Linkify text={text} /> : <span className="text-slate-500">ยังไม่ระบุ</span>}
      </div>
      {long && <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}
        className="min-h-8 text-xs font-semibold text-blue-700">{open ? 'ย่อข้อความ' : 'อ่านเพิ่มเติม'}</button>}
    </div>
  );
}

function row(label: string, value?: React.ReactNode) {
  return (
    <div className="grid grid-cols-[34%_minmax(0,1fr)] items-baseline gap-2 py-2 text-sm">
      <div className="text-slate-500">{label}</div>
      <div className="min-w-0 text-slate-900 [overflow-wrap:anywhere]">{value || <span className="text-slate-500">ยังไม่ระบุ</span>}</div>
    </div>
  );
}

export function TournamentInfo({ it, onEdit, onDelete }: {
  it: Tournament; onEdit: (part: InfoSection) => void; onDelete: () => void;
}) {
  const { can, menuAllowed, navigate, setActiveTid, toast } = useMatchON();
  const [zoom, setZoom] = useState<number | null>(null);
  const editable = can('tour_edit', it.id);
  const edit = (part: InfoSection) => editable && (part !== 'posters' || can('poster', it.id)) ? () => onEdit(part) : undefined;
  const posters = it.posters?.length ? it.posters : it.poster ? [it.poster] : [];
  const add = edit('posters');
  const url = it.short_link && import.meta.env.BASE_URL === '/'
    ? `${window.location.origin}/${it.short_link}`
    : `${window.location.origin}${import.meta.env.BASE_URL}?t=${encodeURIComponent(it.id)}&p=home`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast('คัดลอกลิงก์แล้ว');
    } catch {
      window.prompt('คัดลอกลิงก์นี้', url);
    }
  };
  const checks = [
    ['ชื่อรายการ', it.name.trim()], ['วันแข่งขัน', it.start_date], ['สถานที่', it.venue.trim()], ['จำนวนสนาม', it.courts],
    ['โปสเตอร์', posters.length], ['ช่องทางติดต่อ', it.contact?.trim()], ['วันปิดรับสมัคร', it.reg_deadline], ['กติกา', it.rules_text?.trim()],
  ];
  const missing = checks.filter(([, value]) => !value).map(([label]) => label);
  const percent = Math.round(100 * (checks.length - missing.length) / checks.length);
  const staff = menuAllowed('staff', true, false) && (can('staff_add', it.id) || can('staff_remove', it.id));
  const cats = menuAllowed('cats', true, false) && can('cat_manage', it.id);
  const remove = can('tour_delete', it.id);
  const action = 'flex w-full min-h-12 items-center gap-2 text-sm font-semibold text-slate-800';

  return (
    <div className="min-w-0 space-y-3">
      <div className="rounded-2xl bg-blue-50 p-3 text-blue-900">
        <div className="flex items-center justify-between gap-2 text-sm font-semibold">
          ความสมบูรณ์ของข้อมูล <span className="text-lg font-bold tabular-nums">{percent}%</span>
        </div>
        <div className="my-2 h-2 rounded-full bg-blue-100">
          <div className="h-full rounded-full bg-blue-600" style={{ width: percent + '%' }} />
        </div>
        <div className="text-xs leading-relaxed">{missing.length ? 'แนะนำให้เพิ่ม ' + missing.join(' · ') : 'ครบทั้ง 8 หัวข้อที่แนะนำแล้ว'}</div>
      </div>

      <InfoCard title="โปสเตอร์การแข่งขัน" icon={Images} onEdit={add}>
        <div className="flex snap-x gap-2 overflow-x-auto py-2">
          {posters.map((src, i) => (
            <button type="button" key={i} onClick={() => add ? add() : setZoom(i)} aria-label={`โปสเตอร์รูปที่ ${i + 1}`}
              className="relative aspect-[3/4] w-24 shrink-0 snap-start overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
              <img src={photoUrl(src)} alt="" className="h-full w-full object-contain" />
              {!i && <span className="absolute bottom-1 left-1 rounded-md bg-slate-900/85 px-2 py-1 text-[10px] font-bold text-white">รูปหลัก</span>}
            </button>
          ))}
          {add && posters.length < 8 && <button type="button" onClick={add}
            className="flex aspect-[3/4] w-24 shrink-0 snap-start flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-blue-300 bg-blue-50 text-xs font-semibold text-blue-700">
            <Plus size={24} /> เพิ่มโปสเตอร์
          </button>}
          {!add && !posters.length && <span className="text-sm text-slate-500">ยังไม่มีโปสเตอร์</span>}
        </div>
        <div className="pb-2 text-xs text-slate-500">{posters.length} / 8 รูป</div>
        {zoom !== null && <PosterZoom images={posters.map(photoUrl)} start={zoom} onClose={() => setZoom(null)} />}
      </InfoCard>

      <InfoCard title="ข้อมูลทั่วไป" icon={Trophy} onEdit={edit('general')}>
        {row('ชื่อรายการ', it.name)}
        {row('ผู้จัด', it.organizer_name && <OrganizerLink t={it} label={false} />)}
        {row('จังหวัด', it.province)}
        {row('สถานที่', it.venue)}
        {row('วันที่แข่ง', fmtRange(it.start_date, it.end_date))}
        {row('จำนวนสนาม', `${it.courts} สนาม`)}
      </InfoCard>

      <InfoCard title="การเปิดรับสมัคร" icon={ClipboardList} onEdit={edit('registration')}>
        {row('สถานะ', <StageBadge t={it} />)}
        {it.status === 'soon' && row('เปิดรับสมัคร', it.reg_opens_at ? fmtDate(it.reg_opens_at) + ' ' + it.reg_opens_at.slice(11,16) + ' น. (ไทย)' : 'เปิดเองภายหลัง')}
        {can('tour_edit', it.id) && it.status !== 'draft' && row('ผู้สนใจ', <InterestCount tid={it.id} />)}
        {row('ปิดรับสมัคร', it.reg_deadline && [fmtDate(it.reg_deadline), it.reg_deadline.slice(11, 16)].join(' '))}
        {row('PromptPay', it.promptpay_id)}
        {row('ติดต่อ', it.contact && <Linkify text={it.contact} />)}
      </InfoCard>

      <InfoCard title="รายละเอียดและกติกา" icon={FileText} onEdit={edit('details')}>
        <div className="divide-y divide-slate-100">
          {row('ลูกแบดที่ใช้', it.shuttle)}
          <Detail title="รายละเอียดการแข่งขัน" text={it.description} />
          <Detail title="รูปแบบการแข่งขัน" text={it.format_text} />
          <Detail title="กฎและกติกา" text={it.rules_text} />
          <Detail title="ประกาศเพิ่มเติม" text={it.notice} />
        </div>
      </InfoCard>

      <InfoCard title="ลิงก์และการถ่ายทอดสด" icon={Link2} onEdit={edit('links')}>
        {row('ลิงก์รายการ', <button type="button" onClick={copy} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-blue-50 px-3 text-xs font-bold text-blue-700"><Copy size={14} /> คัดลอกลิงก์</button>)}
        {it.status === 'draft' && <p className="pb-2 text-xs text-slate-500">ผู้ชมจะเปิดลิงก์ได้เมื่อเผยแพร่รายการแล้ว</p>}
        {row('ลิงก์สั้น', it.short_link)}
        {row('ถ่ายทอดสด', it.live_url && <Linkify text={it.live_url} />)}
      </InfoCard>

      {(staff || cats || remove) && <InfoCard title="การจัดการรายการ" icon={Settings}>
        <div className="divide-y divide-slate-100">
          {staff && <button type="button" className={action} onClick={() => { setActiveTid(it.id); navigate('staff'); }}>
            <Users size={16} /> จัดการทีมงาน <ChevronRight className="ml-auto" size={16} />
          </button>}
          {cats && <button type="button" className={action} onClick={() => { setActiveTid(it.id); navigate('cats'); }}>
            <ListChecks size={16} /> จัดการรุ่นการแข่งขัน <ChevronRight className="ml-auto" size={16} />
          </button>}
          {remove && <button type="button" className="flex min-h-12 w-full items-center gap-2 text-sm font-semibold text-red-600" onClick={onDelete}>
            <Trash2 size={16} /> ลบรายการ
          </button>}
        </div>
      </InfoCard>}
    </div>
  );
}
