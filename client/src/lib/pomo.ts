import type { AppState, DayData, DayPlan, DayReview, PomoKernel, PomoRecord } from '../types';
import { pad } from './schedule';

export function asStr(v: unknown): string {
  if (typeof v === 'string') return v;
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>;
    const parts = [o.thing, o.where, o.text, o.title, o.content].filter((x) => typeof x === 'string' && x.trim());
    if (parts.length) return parts.join(' · ');
  }
  return '';
}

export function asStrList(v: unknown): string[] {
  if (Array.isArray(v)) {
    return v.map((item) => asStr(item)).filter((s) => s.length > 0);
  }
  if (typeof v === 'string') {
    return v
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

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

export function ensureDay(raw?: Partial<DayData> | null): DayData {
  const safeRaw = raw && typeof raw === 'object' ? raw : {};
  const rawPlan = safeRaw.plan && typeof safeRaw.plan === 'object' ? safeRaw.plan : ({} as Partial<DayPlan>);

  const goals = Array.isArray(rawPlan.goals) && rawPlan.goals.length
    ? rawPlan.goals.map((g) => ({
        title: asStr(g?.title),
        conservative: asStr(g?.conservative),
        aggressive: asStr(g?.aggressive)
      }))
    : [{ title: '', conservative: '', aggressive: '' }];

  const actions = Array.isArray(rawPlan.actions)
    ? rawPlan.actions.map((a) => ({
        text: asStr(a?.text),
        est: a?.est ?? '',
        done: Number(a?.done || 0),
        actual: Number(a?.actual || 0)
      }))
    : [];

  const coping = Array.isArray(rawPlan.coping) && rawPlan.coping.length
    ? rawPlan.coping.map((c) => ({
        if: asStr(c?.if),
        then: asStr(c?.then)
      }))
    : [{ if: '', then: '' }];

  const plan: DayPlan = {
    ...emptyPlan(),
    northStar: asStr(rawPlan.northStar),
    energy: asStr(rawPlan.energy),
    preSpent: asStr(rawPlan.preSpent),
    estimated: asStr(rawPlan.estimated || '23'),
    goals,
    actions,
    coping,
    nextStep: asStr(rawPlan.nextStep),
    cap: {
      busy: Array.isArray(rawPlan.cap?.busy) ? rawPlan.cap.busy.map(asStr).filter(Boolean) : [],
      autoEst: rawPlan.cap?.autoEst ?? 23
    }
  };

  const r = safeRaw.review && typeof safeRaw.review === 'object' ? safeRaw.review : ({} as Partial<DayReview>);
  const winsFromNew = asStrList(r.wins);
  const winsFromLegacy = asStrList(r.achieve);
  const diffsList = asStrList(r.diffs);

  const review: DayReview = {
    ...emptyReview(),
    wins: winsFromNew.length ? winsFromNew : winsFromLegacy,
    diffs: diffsList,
    good: {
      what: asStr(r.good?.what) || asStr(r.gain1),
      how: asStr(r.good?.how),
      reuse: asStr(r.good?.reuse) || asStr(r.gain3)
    },
    dev: {
      plan: asStr(r.dev?.plan) || asStr(r.exp1),
      actual: asStr(r.dev?.actual),
      process: asStr(r.dev?.process) || asStr(r.exp3),
      feeling: asStr(r.dev?.feeling)
    },
    pending: asStr(r.pending) || asStr(r.connect),
    celebrate2: {
      best: asStr(r.celebrate2?.best) || asStr(r.celebrate),
      intention: asStr(r.celebrate2?.intention)
    },
    savedAt: Number(r.savedAt || 0)
  };

  const pomodoros: PomoRecord[] = Array.isArray(safeRaw.pomodoros)
    ? safeRaw.pomodoros
        .filter((p): p is PomoRecord => Boolean(p && typeof p === 'object'))
        .map((p) => ({
          ...p,
          seq: Number(p.seq || 0),
          type: p.type === 'go' || p.type === 'back' || p.type === 'stop' ? p.type : 'go',
          intent: asStr(p.intent),
          backIntent: p.backIntent ? asStr(p.backIntent) : undefined,
          time: p.time ? asStr(p.time) : undefined,
          ts: Number(p.ts || p.t || 0)
        }))
    : [];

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

  for (const r of list || []) {
    if (!r || r.type === 'stop') continue;
    const seq = Number(r.seq || 0);
    const ts = Number(r.ts || r.t || 0);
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
  for (const r of list || []) {
    if (r && r.type !== 'stop' && Number(r.seq) > max) max = Number(r.seq);
  }
  return max + 1;
}

export function fmtTimeOf(r?: PomoRecord): string {
  if (!r) return '';
  if (r.time) return asStr(r.time);
  const ts = Number(r.ts || r.t || 0);
  if (!ts) return '';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '';
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function kernelTime(k: PomoKernel): string {
  const a = fmtTimeOf(k.go);
  const b = fmtTimeOf(k.back);
  if (a && b) return `${a}→${b}`;
  return a || b || '--:--';
}

export function kernelContent(k: PomoKernel): string {
  return (asStr(k.back?.intent) || asStr(k.go?.backIntent) || asStr(k.go?.intent)).trim();
}

export function kernelMinutes(k: PomoKernel, fallbackMin = 25): number {
  if (k.back?.len && Number(k.back.len) > 0) return Math.round(Number(k.back.len));
  if (k.go?.ts && k.back?.ts && k.back.ts > k.go.ts) {
    const mins = Math.round((k.back.ts - k.go.ts) / 60000);
    if (mins > 0 && mins <= 240) return mins;
  }
  return fallbackMin;
}

export function reviewFilledCount(r?: Partial<DayReview> | null): number {
  if (!r || typeof r !== 'object') return 0;
  let n = 0;
  if (asStrList(r.wins).some((x) => x.trim())) n++;
  if (asStr(r.good?.what).trim() || asStr(r.good?.how).trim() || asStr(r.good?.reuse).trim()) n++;
  if (asStrList(r.diffs).some((x) => x.trim())) n++;
  if (
    asStr(r.dev?.plan).trim() ||
    asStr(r.dev?.actual).trim() ||
    asStr(r.dev?.process).trim() ||
    asStr(r.dev?.feeling).trim()
  )
    n++;
  if (asStr(r.pending).trim()) n++;
  if (asStr(r.celebrate2?.best).trim() || asStr(r.celebrate2?.intention).trim()) n++;
  return n;
}

function pomoFp(r: PomoRecord): string {
  return `${r.type}|${r.seq}|${fmtTimeOf(r)}|${asStr(r.intent).slice(0, 30)}`;
}

// Merge legacy JSON backup without overwriting existing data
export function mergeBackup(current: AppState, incoming: Partial<AppState>): {
  state: AppState;
  newDays: number;
  addedPomos: number;
} {
  const next: AppState = JSON.parse(JSON.stringify(current));
  if (!next.days || typeof next.days !== 'object') next.days = {};
  let newDays = 0;
  let addedPomos = 0;

  if (incoming.days && typeof incoming.days === 'object') {
    for (const [k, incDay] of Object.entries(incoming.days)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(k)) continue;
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

  if (incoming.weeks && typeof incoming.weeks === 'object') {
    next.weeks = { ...incoming.weeks, ...(next.weeks || {}) };
  }
  if (incoming.months && typeof incoming.months === 'object') {
    next.months = { ...incoming.months, ...(next.months || {}) };
  }
  if (incoming.streak && typeof incoming.streak === 'object') {
    next.streak = {
      current: Math.max(next.streak?.current || 0, Number(incoming.streak.current || 0)),
      best: Math.max(next.streak?.best || 0, Number(incoming.streak.best || 0))
    };
  }

  return { state: next, newDays, addedPomos };
}
