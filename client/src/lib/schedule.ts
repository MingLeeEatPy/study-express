export interface ScheduleSegment {
  s: number;
  c?: number;
  rest?: number;
}

export interface TimelineSlot {
  s: number;
  e: number;
  kind: 'work' | 'short' | 'long';
  seq: number;
  gi: number;
  idx: number;
}

export interface PhaseInfo {
  kind: 'work' | 'short' | 'long' | 'wait';
  wait: boolean;
  remaining: number;
  total: number;
  elapsed: number;
  seq: number;
  s: number;
  e: number;
  sign: string;
  color: 'work' | 'rest' | 'alert' | 'idle';
  label: string;
  band: string;
  key: string;
  timeBand: string;
  nextStart?: number;
  nextLabel?: string;
}

export interface Checkpoint {
  t: number;
  at: number;
  name: string;
}

// 8:30 departure -> 22:30 arrival, 23 sessions total (7 morning + 9 afternoon + 7 evening)
export const SEGS: ScheduleSegment[] = [
  { s: 8 * 60 + 30, c: 7 },
  { s: 12 * 60, rest: 60 },
  { s: 13 * 60, c: 4 },
  { s: 15 * 60, rest: 30 },
  { s: 15 * 60 + 30, c: 5 },
  { s: 18 * 60, rest: 30 },
  { s: 18 * 60 + 30, c: 3 },
  { s: 20 * 60, rest: 30 },
  { s: 20 * 60 + 30, c: 4 }
];

export type ShiftId = 'day' | 'night';

// Night Shift (期末通宵夜班车): 23:30 departure -> 07:30 arrival (13 focus sessions + 3 fixed 30m breaks)
// Expressed as minutes since 00:00 (values >= 1440 represent after midnight on the next calendar morning)
export const NIGHT_SEGS: ScheduleSegment[] = [
  { s: 23 * 60 + 30, c: 4 }, // 23:30 - 01:30
  { s: 25 * 60 + 30, rest: 30 }, // 01:30 - 02:00 长休
  { s: 26 * 60, c: 4 }, // 02:00 - 04:00
  { s: 28 * 60, rest: 30 }, // 04:00 - 04:30 长休
  { s: 28 * 60 + 30, c: 3 }, // 04:30 - 06:00
  { s: 30 * 60, rest: 30 }, // 06:00 - 06:30 长休
  { s: 30 * 60 + 30, c: 2 } // 06:30 - 07:30
];

export const CYCLE = 30;
export const FOCUS = 25;
export const SHORT = 5;
export const CHECK_LEAD = 120; // 2 minutes

export function pad(n: number): string {
  return String(Math.floor(n)).padStart(2, '0');
}

export function fmtMin(m: number): string {
  const v = ((Math.round(m) % 1440) + 1440) % 1440;
  return `${pad(Math.floor(v / 60))}:${pad(v % 60)}`;
}

export function mmss(s: number): string {
  const v = Math.max(0, Math.round(s));
  return `${pad(Math.floor(v / 60))}:${pad(v % 60)}`;
}

export function todayKey(d: Date = new Date()): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function offsetDayKey(baseKey: string, deltaDays: number): string {
  const [y, m, d] = baseKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d + deltaDays);
  return todayKey(dt);
}

export function weekKey(d: Date = new Date()): string {
  const dt = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = dt.getUTCDay() || 7;
  dt.setUTCDate(dt.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
  const wk = Math.ceil(((dt.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${dt.getUTCFullYear()}-W${pad(wk)}`;
}

export function monthKey(d: Date = new Date()): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

export function buildTimeline(segs: ScheduleSegment[] = SEGS): TimelineSlot[] {
  const out: TimelineSlot[] = [];
  let seq = 0;
  segs.forEach((seg, gi) => {
    if (seg.c) {
      for (let i = 0; i < seg.c; i++) {
        const s = seg.s + i * CYCLE;
        seq++;
        out.push({ s, e: s + FOCUS, kind: 'work', seq, gi, idx: i });
        out.push({ s: s + FOCUS, e: s + CYCLE, kind: 'short', seq, gi, idx: i });
      }
    } else if (seg.rest) {
      out.push({ s: seg.s, e: seg.s + seg.rest, kind: 'long', seq: 0, gi, idx: 0 });
    }
  });
  out.sort((a, b) => a.s - b.s);
  return out;
}

export const TL = buildTimeline(SEGS);
export const NIGHT_TL = buildTimeline(NIGHT_SEGS);
export const FIRST_MIN = TL[0].s;
export const LAST_MIN = TL[TL.length - 1].e;

export interface CapacitySlot {
  id: string;
  group: 'morning' | 'afternoon' | 'evening';
  seq: number;
  time: string;
}

export const CAPACITY_SLOTS: CapacitySlot[] = (() => {
  const slots: CapacitySlot[] = [];
  let mIdx = 0;
  let aIdx = 0;
  let eIdx = 0;
  for (const s of TL) {
    if (s.kind !== 'work') continue;
    if (s.s < 12 * 60) {
      mIdx++;
      slots.push({ id: `m${mIdx}`, group: 'morning', seq: s.seq, time: `${fmtMin(s.s)}–${fmtMin(s.e)}` });
    } else if (s.s < 18 * 60) {
      aIdx++;
      slots.push({ id: `a${aIdx}`, group: 'afternoon', seq: s.seq, time: `${fmtMin(s.s)}–${fmtMin(s.e)}` });
    } else {
      eIdx++;
      slots.push({ id: `e${eIdx}`, group: 'evening', seq: s.seq, time: `${fmtMin(s.s)}–${fmtMin(s.e)}` });
    }
  }
  return slots;
})();

export function phaseAt(now: Date = new Date(), shift: ShiftId = 'day'): PhaseInfo {
  const isNight = shift === 'night';
  const activeTL = isNight ? NIGHT_TL : TL;
  const firstMin = activeTL[0].s;
  let cur = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60 + now.getMilliseconds() / 60000;
  // For night shift, map morning hours (00:00–11:59) onto 24:00–35:59 so timeline compares continuously
  if (isNight && cur < 12 * 60) {
    cur += 24 * 60;
  }

  let hit: TimelineSlot | null = null;
  let next: TimelineSlot | null = null;

  for (let i = 0; i < activeTL.length; i++) {
    if (cur >= activeTL[i].s && cur < activeTL[i].e) {
      hit = activeTL[i];
      break;
    }
    if (activeTL[i].s > cur && !next) next = activeTL[i];
  }

  if (hit) {
    const total = (hit.e - hit.s) * 60;
    const remaining = Math.max(0, Math.round((hit.e - cur) * 60));
    const elapsed = total - remaining;
    let sign: string;
    let color: PhaseInfo['color'];
    let label: string;
    let band: string;
    const prefix = isNight ? '夜班 ' : '';

    if (hit.kind === 'work') {
      band = `${prefix}第 ${hit.seq} 节 · 工作 ${FOCUS} 分钟`;
      if (elapsed < 180) {
        sign = '走起';
        color = 'rest';
      } else if (total - elapsed <= 180) {
        sign = '冲刺';
        color = 'alert';
      } else {
        sign = '行动';
        color = 'work';
      }
      label = `${prefix}第 ${hit.seq} 节 · 专注`;
    } else if (hit.kind === 'short') {
      sign = '到站休息';
      color = 'rest';
      label = `短休 ${SHORT} 分钟 · 下车走走`;
      band = `短休 ${SHORT} 分钟`;
    } else {
      sign = '长休';
      color = 'rest';
      label = isNight ? `深夜长休 ${hit.e - hit.s} 分钟 · 小睡回血` : `长休 ${hit.e - hit.s} 分钟 · 深度回血`;
      band = `长休 ${hit.e - hit.s} 分钟`;
    }

    return {
      kind: hit.kind,
      wait: false,
      remaining,
      total,
      elapsed,
      seq: hit.seq,
      s: hit.s,
      e: hit.e,
      sign,
      color,
      label,
      band,
      key: `${shift}-${hit.kind}-${hit.gi}-${hit.idx}`,
      timeBand: `${fmtMin(hit.s)}–${fmtMin(hit.e)}`
    };
  }

  const waitSec = next ? Math.max(0, Math.round((next.s - cur) * 60)) : 0;
  return {
    kind: 'wait',
    wait: true,
    remaining: waitSec,
    total: waitSec,
    elapsed: 0,
    seq: 0,
    s: next ? next.s : 0,
    e: 0,
    sign: '候车',
    color: 'idle',
    label: next ? `候车 · 距离 ${fmtMin(next.s)} 发车` : `本趟${isNight ? '夜班车' : '班次'}已收车 · 下班 ${fmtMin(firstMin)} 见`,
    band: next ? `候车 → ${fmtMin(next.s)} 发车` : '已收车',
    key: `${shift}-wait-${next ? `${next.gi}-${next.idx}` : 'end'}`,
    nextStart: next ? next.s : 0,
    nextLabel: next ? fmtMin(next.s) : '',
    timeBand: next ? `${fmtMin(next.s)} 发车` : `下班 ${fmtMin(firstMin)}`
  };
}

export function progressOf(ph: PhaseInfo | null): number {
  if (!ph || ph.wait || ph.total <= 0) return 0;
  return Math.max(0, Math.min(1, ph.elapsed / ph.total));
}

export function checkpointsOf(ph: PhaseInfo | null): Checkpoint[] {
  if (!ph || ph.kind !== 'work' || ph.total < CHECK_LEAD * 2 + 60) return [];
  return [
    { t: CHECK_LEAD, at: CHECK_LEAD / ph.total, name: '开始 2 分钟 · 进入状态了吗' },
    { t: ph.total / 2, at: 0.5, name: '过半 · 还在这一颗上吗' },
    { t: ph.total - CHECK_LEAD, at: (ph.total - CHECK_LEAD) / ph.total, name: '结束前 2 分钟 · 收个尾' }
  ];
}
