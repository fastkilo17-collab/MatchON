import type { Match } from '../types/matchon';

// คิวรวมของรายการ เรียงแบบเดียวกับหน้าต่างเรียกแมตช์ลงสนาม
export function matchQueue(tMatches: Match[]) {
  const liveMatches = tMatches.filter((m) => m.status === 'live');
  // ทีมที่กำลังแข่งอยู่ในสนาม -> สนามที่ลง
  const busyAt = new Map<string, number>();
  liveMatches.forEach((m) => {
    [m.reg_a, m.reg_b].forEach((r) => { if (r) busyAt.set(r, m.court || 0); });
  });
  const busyOf = (m: Match) => {
    const hit = [m.reg_a, m.reg_b].find((r) => r && busyAt.has(r));
    return hit ? busyAt.get(hit)! : null;
  };

  const readyQueue = tMatches
    .filter((m) => m.status === 'scheduled' && m.reg_a && m.reg_b)
    .sort((a, b) => {
      const ta = a.scheduled_at ? +new Date(a.scheduled_at) : Number.MAX_SAFE_INTEGER;
      const tb = b.scheduled_at ? +new Date(b.scheduled_at) : Number.MAX_SAFE_INTEGER;
      return ta - tb || (a.match_no || 9999) - (b.match_no || 9999) || a.round - b.round;
    });

  const nextMatch = readyQueue.find((m) => busyOf(m) == null);
  return { liveMatches, readyQueue, busyOf, nextMatch };
}
