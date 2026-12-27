import type { AppState, DayData, DayPlan, DayReview, PomoKernel, PomoRecord } from '../types';
import { pad } from './schedule';

export function emptyPlan(): DayPlan {
  return {
    northStar: '',
    energy: '',
    preSpent: '',
    estimated: '23',
    goals: [{ title: '', conservative: '', aggressive: '' }],
    actions: [],
    coping: [{ if: '', then: '' }],
    nextStep: '',
    cap: { busy: [], autoEst: 23 }
  };
}

export function emptyReview(): DayReview {
  return {
    wins: [],
    diffs: [],
    good: { what: '', how: '', reuse: '' },
    dev: { plan: '', actual: '', process: '', feeling: '' },
    pending: '',
    celebrate2: { best: '', intention: '' },
    savedAt: 0
  };
}

export function ensureDay(raw?: Partial<DayData>): DayData {
  const plan: DayPlan = {
    ...emptyPlan(),
    ...(raw?.plan || {}),
    goals: raw?.plan?.goals?.length ? raw.plan.goals : [{ title: '', conservative: '', aggressive: '' }],
    actions: Array.isArray(raw?.plan?.actions) ? raw.plan.actions : [],
    coping: raw?.plan?.coping?.length ? raw.plan.coping : [{ if: '', then: '' }],
    cap: {
      busy: Array.isArray(raw?.plan?.cap?.busy) ? raw.plan.cap.busy : [],
      autoEst: raw?.plan?.cap?.autoEst ?? 23
    }
  };

  const r = raw?.review || ({} as Partial<DayReview>);
  const review: DayReview = {
    ...emptyReview(),
    ...r,
    wins: Array.isArray(r.wins) && r.wins.length
      ? r.wins
      : Array.isArray(r.achieve) && r.achieve.length
        ? r.achieve.map((a) => [a.thing, a.where].filter(Boolean).join(' · ')).filter(Boolean)
        : [],
    diffs: Array.isArray(r.diffs) ? r.diffs : [],
    good: {
      what: r.good?.what || r.gain1 || '',
      how: r.good?.how || '',
      reuse: r.good?.reuse || r.gain3 || ''
    },
    dev: {
      plan: r.dev?.plan || r.exp1 || '',
      actual: r.dev?.actual || '',
      process: r.dev?.process || r.exp3 || '',
      feeling: r.dev?.feeling || ''
    },
    pending: r.pending || r.connect || '',
    celebrate2: {
      best: r.celebrate2?.best || r.celebrate || '',
      intention: r.celebrate2?.intention || ''
    },
    savedAt: r.savedAt || 0
  };

  const pomodoros = Array.isArray(raw?.pomodoros) ? raw.pomodoros : [];
  return {
    plan,
    review,
    pomodoros,
    workDone: pomoCount(pomodoros)
  };
}

// Pair go + back records by seq into kernels (颗). Stop records do not count as kernels.
export function pomoKernels(list: PomoRecord[] = []): PomoKernel[] {
  const map = new Map<number, PomoKernel>();
  const orphan: PomoKernel[] = [];

  for (const r of list) {
    if (r.type === 'stop') continue;
    const seq = Number(r.seq || 0);
    const ts = r.ts || r.t || 0;
    if (!seq) {
      orphan.push({ seq: 0, [r.type]: r, ts });
      continue;
    }
    let k = map.get(seq);
    if (!k) {
      k = { seq, ts };
      map.set(seq, k);
    }
    if (r.type === 'go' && !k.go) k.go = r;
    else if (r.type === 'back') k.back = r;
    k.ts = Math.min(k.ts || ts, ts);
  }

  return [...Array.from(map.values()), ...orphan].sort((a, b) => a.seq - b.seq || a.ts - b.ts);
}

export function pomoCount(list: PomoRecord[] = []): number {
  return pomoKernels(list).length;
}

export function nextSeq(list: PomoRecord[] = []): number {
  let max = 0;
  for (const r of list) {
    if (r.type !== 'stop' && r.seq > max) max = r.seq;
  }
  return max + 1;
}

export function fmtTimeOf(r?: PomoRecord): string {
  if (!r) return '';
  if (r.time) return r.time;
  const ts = r.ts || r.t;
  if (!ts) return '';
  const d = new Date(ts);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function kernelTime(k: PomoKernel): string {
  const a = fmtTimeOf(k.go);
  const b = fmtTimeOf(k.back);
  if (a && b) return `${a}→${b}`;
  return a || b || '--:--';
}

export function kernelContent(k: PomoKernel): string {
  return (k.back?.intent || k.go?.backIntent || k.go?.intent || '').trim();
}

export function kernelMinutes(k: PomoKernel, fallbackMin = 25): number {
  if (k.back?.len && k.back.len > 0) return Math.round(k.back.len);
  if (k.go?.ts && k.back?.ts && k.back.ts > k.go.ts) {
    const mins = Math.round((k.back.ts - k.go.ts) / 60000);
    if (mins > 0 && mins <= 240) return mins;
  }
  return fallbackMin;
}

export function reviewFilledCount(r: DayReview): number {
  let n = 0;
  if (r.wins.some((x) => x.trim())) n++;
  if (r.good.what.trim() || r.good.how.trim() || r.good.reuse.trim()) n++;
  if (r.diffs.some((x) => x.trim())) n++;
  if (r.dev.plan.trim() || r.dev.actual.trim() || r.dev.process.trim() || r.dev.feeling.trim()) n++;
  if (r.pending.trim()) n++;
  if (r.celebrate2.best.trim() || r.celebrate2.intention.trim()) n++;
  return n;
}

function pomoFp(r: PomoRecord): string {
  return `${r.type}|${r.seq}|${fmtTimeOf(r)}|${(r.intent || '').slice(0, 30)}`;
}

// Merge legacy JSON backup without overwriting existing data
export function mergeBackup(current: AppState, incoming: Partial<AppState>): {
  state: AppState;
  newDays: number;
  addedPomos: number;
} {
  const next: AppState = JSON.parse(JSON.stringify(current));
  let newDays = 0;
  let addedPomos = 0;

  if (incoming.days && typeof incoming.days === 'object') {
    for (const [k, incDay] of Object.entries(incoming.days)) {
      if (!next.days[k]) {
        next.days[k] = ensureDay(incDay);
        newDays++;
        addedPomos += next.days[k].pomodoros.length;
        continue;
      }
      const cur = ensureDay(next.days[k]);
      const inc = ensureDay(incDay);
      const existingFps = new Set(cur.pomodoros.map(pomoFp));
      for (const p of inc.pomodoros) {
        const fp = pomoFp(p);
        if (!existingFps.has(fp)) {
          cur.pomodoros.push(p);
          existingFps.add(fp);
          addedPomos++;
        }
      }
      cur.pomodoros.sort((a, b) => (a.ts || a.t || 0) - (b.ts || b.t || 0));
      cur.workDone = pomoCount(cur.pomodoros);

      // Fill blank plan fields only
      if (!cur.plan.northStar && inc.plan.northStar) cur.plan.northStar = inc.plan.northStar;
      if (!cur.plan.nextStep && inc.plan.nextStep) cur.plan.nextStep = inc.plan.nextStep;
      if (!cur.plan.actions.length && inc.plan.actions.length) cur.plan.actions = inc.plan.actions;

      // Fill blank review fields only
      if (!cur.review.wins.length && inc.review.wins.length) cur.review.wins = inc.review.wins;
      if (!cur.review.good.what && inc.review.good.what) cur.review.good.what = inc.review.good.what;
      if (!cur.review.pending && inc.review.pending) cur.review.pending = inc.review.pending;
      if (!cur.review.celebrate2.best && inc.review.celebrate2.best) cur.review.celebrate2.best = inc.review.celebrate2.best;

      next.days[k] = cur;
    }
  }

  if (incoming.weeks) {
    next.weeks = { ...incoming.weeks, ...next.weeks };
  }
  if (incoming.months) {
    next.months = { ...incoming.months, ...next.months };
  }
  if (incoming.streak) {
    next.streak = {
      current: Math.max(next.streak?.current || 0, incoming.streak.current || 0),
      best: Math.max(next.streak?.best || 0, incoming.streak.best || 0)
    };
  }

  return { state: next, newDays, addedPomos };
}
