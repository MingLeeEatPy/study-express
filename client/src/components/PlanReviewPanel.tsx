import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Download,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  X
} from 'lucide-react';
import { CAPACITY_SLOTS, monthKey, offsetDayKey, todayKey, weekKey } from '../lib/schedule';
import { ensureDay, fmtTimeOf, kernelContent, kernelMinutes, kernelTime, pomoKernels, reviewFilledCount } from '../lib/pomo';
import type { AppState, DayData, MonthData, WeekData } from '../types';

interface Props {
  state: AppState;
  backfillDate: string | null;
  onExitBackfill: () => void;
  onUpdateState: (updater: (prev: AppState) => AppState) => void;
  onNotify: (msg: string) => void;
}

export const PlanReviewPanel: React.FC<Props> = ({
  state,
  backfillDate,
  onExitBackfill,
  onUpdateState,
  onNotify
}) => {
  const [tab, setTab] = useState<'today' | 'week' | 'month'>('today');
  const [planForTomorrow, setPlanForTomorrow] = useState(false);
  const [editingSeq, setEditingSeq] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState({
    intent: '',
    goTime: '',
    backTime: '',
    energy: '6',
    mood: '6'
  });

  const today = todayKey();
  const activeDayKey = backfillDate || (planForTomorrow ? offsetDayKey(today, 1) : today);
  const todayData = ensureDay(state.days[today]);
  const activeData = ensureDay(state.days[activeDayKey]);
  const kernels = pomoKernels(todayData.pomodoros);

  const wkKey = weekKey();
  const wkData: WeekData = state.weeks?.[wkKey] || {
    wish: '',
    focus: [{ title: '', why: '', conservative: '', aggressive: '' }],
    actions: [{ text: '', est: '' }],
    coping: '',
    review: { wins: '', progress: '', missed: '', lesson: '', next: '' }
  };

  const moKey = monthKey();
  const moData: MonthData = state.months?.[moKey] || {
    care: '',
    focus: [{ thing: '', start: '', goal: '', weeks: '' }],
    hope: '',
    review: { moment: '', close: '', grow: [], miss: [], celebrate: '', because: '' }
  };

  const updateDay = (key: string, fn: (d: DayData) => DayData) => {
    onUpdateState((prev) => ({
      ...prev,
      days: {
        ...prev.days,
        [key]: fn(ensureDay(prev.days[key]))
      }
    }));
  };

  const toggleSlot = (slotId: string) => {
    updateDay(activeDayKey, (d) => {
      const busy = new Set(d.plan.cap.busy || []);
      if (busy.has(slotId)) busy.delete(slotId);
      else busy.add(slotId);
      const nextBusy = Array.from(busy);
      const avail = CAPACITY_SLOTS.length - nextBusy.length;
      const autoEst = d.plan.cap.autoEst === 'manual' ? 'manual' : avail;
      return {
        ...d,
        plan: {
          ...d.plan,
          estimated: autoEst === 'manual' ? d.plan.estimated : String(avail),
          cap: { busy: nextBusy, autoEst }
        }
      };
    });
  };

  const availSlots = CAPACITY_SLOTS.length - (activeData.plan.cap.busy?.length || 0);
  const rvFilled = reviewFilledCount(activeData.review);

  // Auto-fill helpers for 6-stage review
  const fillWinsFromPomos = () => {
    const doneIntents = Array.from(
      new Set(
        pomoKernels(activeData.pomodoros)
          .filter((k) => k.back)
          .map((k) => kernelContent(k))
          .filter(Boolean)
      )
    );
    if (!doneIntents.length) {
      onNotify('这一天还没有带内容的完成番茄');
      return;
    }
    updateDay(activeDayKey, (d) => ({
      ...d,
      review: {
        ...d.review,
        wins: Array.from(new Set([...d.review.wins.filter(Boolean), ...doneIntents]))
      }
    }));
    onNotify(`已带入 ${doneIntents.length} 条今日完成番茄`);
  };

  const fillDiffsFromActions = () => {
    const drifted = activeData.plan.actions
      .filter((a) => a.text && Number(a.est || 0) !== Number(a.actual || 0))
      .map((a) => `${a.text}（预计 ${a.est || 0} 颗，实际 ${a.actual || 0} 颗）`);
    if (!drifted.length) {
      onNotify('行动清单里暂无预估误差项');
      return;
    }
    updateDay(activeDayKey, (d) => ({
      ...d,
      review: {
        ...d.review,
        diffs: Array.from(new Set([...d.review.diffs.filter(Boolean), ...drifted]))
      }
    }));
    onNotify(`已带入 ${drifted.length} 条预估误差`);
  };

  const fillBiggestDeviation = () => {
    const sorted = [...activeData.plan.actions]
      .filter((a) => a.text)
      .sort((a, b) => Math.abs(Number(b.est || 0) - b.actual) - Math.abs(Number(a.est || 0) - a.actual));
    const top = sorted[0];
    if (!top) {
      onNotify('行动清单为空，可手动填写');
      return;
    }
    updateDay(activeDayKey, (d) => ({
      ...d,
      review: {
        ...d.review,
        dev: {
          ...d.review.dev,
          plan: `${top.text}（预计 ${top.est || 0} 颗）`,
          actual: `实际投入 ${top.actual || 0} 颗`
        }
      }
    }));
    onNotify('已带入误差最大的一条行动');
  };

  const saveReviewStamp = () => {
    updateDay(activeDayKey, (d) => ({
      ...d,
      review: { ...d.review, savedAt: Date.now() }
    }));
    onNotify('✅ 已保存到番茄日记');
  };

  const deleteKernel = (seq: number) => {
    updateDay(today, (d) => {
      const filtered = d.pomodoros.filter((p) => Number(p.seq) !== Number(seq));
      return {
        ...d,
        pomodoros: filtered,
        workDone: pomoKernels(filtered).length
      };
    });
    if (editingSeq === seq) setEditingSeq(null);
    onNotify(`已删除第 #${seq} 颗番茄记录`);
  };

  const startEditKernel = (k: ReturnType<typeof pomoKernels>[number]) => {
    setEditingSeq(k.seq);
    setEditDraft({
      intent: kernelContent(k),
      goTime: fmtTimeOf(k.go),
      backTime: fmtTimeOf(k.back),
      energy: String(k.back?.energy ?? k.go?.energy ?? 6),
      mood: String(k.back?.mood ?? k.go?.mood ?? 6)
    });
  };

  const saveEditKernel = (seq: number) => {
    const parseMin = (t: string) => {
      if (!t || !/^\d{1,2}:\d{2}$/.test(t)) return null;
      const [hh, mm] = t.split(':').map(Number);
      return hh * 60 + mm;
    };
    const gm = parseMin(editDraft.goTime);
    const bm = parseMin(editDraft.backTime);
    const newLen = gm !== null && bm !== null && bm > gm && bm - gm <= 480 ? bm - gm : undefined;
    const eVal = Math.max(1, Math.min(10, Number(editDraft.energy) || 6));
    const mVal = Math.max(1, Math.min(10, Number(editDraft.mood) || 6));

    updateDay(today, (d) => ({
      ...d,
      pomodoros: d.pomodoros.map((p) => {
        if (Number(p.seq) !== Number(seq)) return p;
        if (p.type === 'go') {
          return {
            ...p,
            intent: editDraft.intent.trim(),
            backIntent: editDraft.intent.trim(),
            time: editDraft.goTime || p.time,
            energy: eVal,
            mood: mVal
          };
        }
        if (p.type === 'back') {
          return {
            ...p,
            intent: editDraft.intent.trim(),
            time: editDraft.backTime || p.time,
            len: newLen ?? p.len,
            energy: eVal,
            mood: mVal
          };
        }
        return p;
      })
    }));
    setEditingSeq(null);
    onNotify(`✅ 已更新第 #${seq} 颗番茄记录`);
  };

  const hasPlanSummary =
    Boolean(todayData.plan.northStar.trim()) ||
    todayData.plan.goals.some((g) => g.title.trim()) ||
    todayData.plan.actions.some((a) => a.text.trim());

  return (
    <div className="space-y-4">
      {/* PINNED TOP: Today's North Star & Goals (always unmistakable at the very top!) */}
      <div className="rounded-3xl p-4 sm:p-5 bg-gradient-to-br from-amber-50/95 via-[#FFFDF8] to-orange-50/80 border-2 border-amber-300/70 shadow-md space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span className="text-base">🧭</span>
            <h3 className="text-sm font-extrabold text-amber-950">今日北极星与核心目标</h3>
          </div>
          <a
            href="#plan-editor-section"
            onClick={(e) => {
              e.preventDefault();
              setTab('today');
              document.getElementById('plan-editor-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
            className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-amber-200/70 hover:bg-amber-300/70 text-amber-950 transition"
          >
            {hasPlanSummary ? '✎ 修改计划' : '+ 去写计划'}
          </a>
        </div>

        {hasPlanSummary ? (
          <div className="space-y-2">
            {todayData.plan.northStar.trim() && (
              <div className="text-xs sm:text-sm font-bold text-[#1F2A2E] leading-relaxed bg-white/85 px-3 py-2 rounded-2xl border border-amber-200/70">
                {todayData.plan.northStar}
              </div>
            )}
            {todayData.plan.goals.some((g) => g.title.trim()) && (
              <div className="flex flex-wrap gap-1.5">
                {todayData.plan.goals
                  .filter((g) => g.title.trim())
                  .map((g, i) => (
                    <span
                      key={i}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white/90 border border-amber-200/80 text-[11px] text-[#25363D]"
                    >
                      <b className="text-amber-900">{g.title}</b>
                      {g.conservative && <span className="text-[#6B777D]">· {g.conservative}</span>}
                    </span>
                  ))}
              </div>
            )}
            {todayData.plan.actions.some((a) => a.text.trim()) && (
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {todayData.plan.actions
                  .filter((a) => a.text.trim())
                  .map((a, i) => (
                    <span
                      key={i}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-50 border border-emerald-200/80 text-[11px] font-semibold text-emerald-900"
                    >
                      {a.text}
                      <span className="tabular-nums opacity-80">
                        {a.actual || 0}/{a.est || '?'}
                      </span>
                    </span>
                  ))}
              </div>
            )}
          </div>
        ) : (
          <p className="text-xs text-amber-900/75 leading-relaxed">
            还没定下今天的方向？花 1 分钟在下方「一、北极星」写下今天最想照顾的事，这里会一直置顶提醒你，避免学偏！
          </p>
        )}
      </div>

      {/* Today's Tomato Kernels Card */}
      <div className="glass-card rounded-3xl p-4 sm:p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-bold text-[#1F2A2E]">🍅 今日番茄记录</h3>
          <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900">
            {kernels.length} 颗
          </span>
        </div>

        {kernels.length === 0 ? (
          <p className="text-xs text-[#7A878C] py-3 text-center bg-[#FAF6EE] rounded-2xl border border-dashed border-[#E2D8C7]">
            真正开始做事时点左侧「开始一颗番茄」，每一颗都会实时记在这里
          </p>
        ) : (
          <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
            {[...kernels].reverse().map((k) => {
              const done = Boolean(k.back);
              const mins = kernelMinutes(k);
              const e = k.back?.energy ?? k.go?.energy;
              const m = k.back?.mood ?? k.go?.mood;
              const isEditing = editingSeq === k.seq;
              return (
                <div
                  key={`${k.seq}-${k.ts}`}
                  className={`p-2.5 rounded-2xl border text-xs transition ${
                    isEditing ? 'bg-amber-50/90 border-amber-300' : 'bg-white/90 border-[#ECE3D4]'
                  }`}
                >
                  {isEditing ? (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-extrabold text-[#E85D4A]">修改 #{k.seq}</span>
                        <button
                          type="button"
                          onClick={() => setEditingSeq(null)}
                          className="p-1 rounded-lg hover:bg-black/5 text-[#6B777D] cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <input
                        value={editDraft.intent}
                        onChange={(ev) => setEditDraft((d) => ({ ...d, intent: ev.target.value }))}
                        placeholder="修改这颗番茄的内容/意图"
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#E5DCCB] outline-none focus:border-amber-500"
                      />
                      <div className="grid grid-cols-4 gap-1.5">
                        <label className="text-[10px] text-[#6B777D]">
                          开始
                          <input
                            type="time"
                            value={editDraft.goTime}
                            onChange={(ev) => setEditDraft((d) => ({ ...d, goTime: ev.target.value }))}
                            className="mt-0.5 w-full px-1.5 py-1 rounded bg-white border border-[#E5DCCB] text-[11px]"
                          />
                        </label>
                        <label className="text-[10px] text-[#6B777D]">
                          结束
                          <input
                            type="time"
                            value={editDraft.backTime}
                            onChange={(ev) => setEditDraft((d) => ({ ...d, backTime: ev.target.value }))}
                            className="mt-0.5 w-full px-1.5 py-1 rounded bg-white border border-[#E5DCCB] text-[11px]"
                          />
                        </label>
                        <label className="text-[10px] text-[#6B777D]">
                          电量
                          <input
                            type="number"
                            min={1}
                            max={10}
                            value={editDraft.energy}
                            onChange={(ev) => setEditDraft((d) => ({ ...d, energy: ev.target.value }))}
                            className="mt-0.5 w-full px-1.5 py-1 rounded bg-white border border-[#E5DCCB] text-[11px]"
                          />
                        </label>
                        <label className="text-[10px] text-[#6B777D]">
                          愉悦
                          <input
                            type="number"
                            min={1}
                            max={10}
                            value={editDraft.mood}
                            onChange={(ev) => setEditDraft((d) => ({ ...d, mood: ev.target.value }))}
                            className="mt-0.5 w-full px-1.5 py-1 rounded bg-white border border-[#E5DCCB] text-[11px]"
                          />
                        </label>
                      </div>
                      <div className="flex justify-end gap-1.5 pt-0.5">
                        <button
                          type="button"
                          onClick={() => setEditingSeq(null)}
                          className="px-2.5 py-1 rounded-lg bg-white border border-[#E5DCCB] text-[#5C6B70] font-semibold cursor-pointer"
                        >
                          取消
                        </button>
                        <button
                          type="button"
                          onClick={() => saveEditKernel(k.seq)}
                          className="px-3 py-1 rounded-lg bg-[#2BB67D] text-white font-bold cursor-pointer"
                        >
                          保存修改
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-extrabold text-[#E85D4A]">#{k.seq}</span>
                          <span className="tabular-nums text-[11px] text-[#7A878C]">{kernelTime(k)}</span>
                          <span
                            className={`text-[10px] px-1.5 py-0.5 rounded-full font-semibold ${
                              done ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {done ? `完成 · ${mins}m` : '进行中'}
                          </span>
                          {e !== undefined && <span className="text-[10px] text-[#6B777D]">🔋{e}</span>}
                          {m !== undefined && <span className="text-[10px] text-[#6B777D]">😊{m}</span>}
                        </div>
                        <p className="mt-1 text-[#25363D] break-words">
                          {kernelContent(k) || '（未填意图）'}
                        </p>
                      </div>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEditKernel(k)}
                          className="p-1.5 rounded-lg text-[#B5C0C4] hover:text-amber-700 hover:bg-amber-50 transition cursor-pointer"
                          title="修改这颗番茄的内容/时间/状态"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteKernel(k.seq)}
                          className="p-1.5 rounded-lg text-[#B5C0C4] hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                          title="误点了？删除这颗记录"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Plan & Review Main Card */}
      <div id="plan-editor-section" className="glass-card rounded-3xl p-4 sm:p-5 space-y-4 scroll-mt-20">
        {/* Tabs */}
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex p-1 rounded-2xl bg-[#F3ECE0]">
            {[
              { id: 'today', label: '今日计划与复盘' },
              { id: 'week', label: '周计划' },
              { id: 'month', label: '月计划' }
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as 'today' | 'week' | 'month')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  tab === t.id ? 'bg-white text-[#1F2A2E] shadow-sm' : 'text-[#6B777D]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* TODAY TAB */}
        {tab === 'today' && (
          <div className="space-y-4">
            {/* Date banner */}
            <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-sky-50/90 border border-sky-200/70 text-xs">
              {backfillDate ? (
                <>
                  <span className="font-bold text-sky-900">📝 补写日复盘 · {backfillDate}</span>
                  <button
                    type="button"
                    onClick={onExitBackfill}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white text-sky-800 font-semibold border border-sky-200 cursor-pointer"
                  >
                    <ArrowLeft className="w-3 h-3" />
                    返回今天
                  </button>
                </>
              ) : (
                <>
                  <span className="font-bold text-sky-900">
                    {activeDayKey} · {planForTomorrow ? '正在写明天的计划' : '今天的计划与复盘'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPlanForTomorrow((v) => !v)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white text-sky-800 font-semibold border border-sky-200 cursor-pointer"
                  >
                    {planForTomorrow ? (
                      <>
                        <ArrowLeft className="w-3 h-3" /> 回今天
                      </>
                    ) : (
                      <>
                        写明天 <ArrowRight className="w-3 h-3" />
                      </>
                    )}
                  </button>
                </>
              )}
            </div>

            {/* DAILY PLAN (hidden when backfilling a past review) */}
            {!backfillDate && (
              <div className="space-y-4">
                {/* 1. North Star */}
                <div className="p-3.5 rounded-2xl bg-white/85 border border-[#ECE3D4] space-y-2.5">
                  <div className="text-xs font-bold text-[#1F2A2E]">一、北极星（今天最想照顾的是）</div>
                  <textarea
                    rows={2}
                    value={activeData.plan.northStar}
                    onChange={(e) =>
                      updateDay(activeDayKey, (d) => ({ ...d, plan: { ...d.plan, northStar: e.target.value } }))
                    }
                    placeholder="今天最想留时间给谁/什么？为什么在意？"
                    className="w-full px-3 py-2 rounded-xl bg-[#FAF6EE]/70 border border-[#E5DCCB] text-xs outline-none focus:border-amber-500 resize-none"
                  />
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-[#6B777D]">此刻精力 /10：</span>
                    <input
                      type="text"
                      value={activeData.plan.energy}
                      onChange={(e) =>
                        updateDay(activeDayKey, (d) => ({ ...d, plan: { ...d.plan, energy: e.target.value } }))
                      }
                      placeholder="1–10"
                      className="w-16 px-2.5 py-1 rounded-lg bg-white border border-[#E5DCCB] text-xs text-center outline-none focus:border-amber-500"
                    />
                  </div>
                </div>

                {/* 2. Main Goals */}
                <div className="p-3.5 rounded-2xl bg-white/85 border border-[#ECE3D4] space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#1F2A2E]">二、主线目标（保守 / 进取）</span>
                    <button
                      type="button"
                      onClick={() =>
                        updateDay(activeDayKey, (d) => ({
                          ...d,
                          plan: {
                            ...d.plan,
                            goals: [...d.plan.goals, { title: '', conservative: '', aggressive: '' }]
                          }
                        }))
                      }
                      className="text-[11px] font-semibold text-amber-700 hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" /> 加一件
                    </button>
                  </div>
                  <div className="space-y-2">
                    {activeData.plan.goals.map((g, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                        <input
                          value={g.title}
                          onChange={(e) =>
                            updateDay(activeDayKey, (d) => {
                              const goals = [...d.plan.goals];
                              goals[idx] = { ...goals[idx], title: e.target.value };
                              return { ...d, plan: { ...d.plan, goals } };
                            })
                          }
                          placeholder="事情"
                          className="col-span-3 px-2 py-1.5 rounded-lg bg-[#FAF6EE]/70 border border-[#E5DCCB] text-xs outline-none"
                        />
                        <input
                          value={g.conservative}
                          onChange={(e) =>
                            updateDay(activeDayKey, (d) => {
                              const goals = [...d.plan.goals];
                              goals[idx] = { ...goals[idx], conservative: e.target.value };
                              return { ...d, plan: { ...d.plan, goals } };
                            })
                          }
                          placeholder="保守版"
                          className="col-span-4 px-2 py-1.5 rounded-lg bg-[#FAF6EE]/70 border border-[#E5DCCB] text-xs outline-none"
                        />
                        <input
                          value={g.aggressive}
                          onChange={(e) =>
                            updateDay(activeDayKey, (d) => {
                              const goals = [...d.plan.goals];
                              goals[idx] = { ...goals[idx], aggressive: e.target.value };
                              return { ...d, plan: { ...d.plan, goals } };
                            })
                          }
                          placeholder="进取版"
                          className="col-span-4 px-2 py-1.5 rounded-lg bg-[#FAF6EE]/70 border border-[#E5DCCB] text-xs outline-none"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateDay(activeDayKey, (d) => ({
                              ...d,
                              plan: { ...d.plan, goals: d.plan.goals.filter((_, i) => i !== idx) }
                            }))
                          }
                          className="col-span-1 text-[#A4B0B5] hover:text-rose-500 flex justify-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 3. Action List */}
                <div className="p-3.5 rounded-2xl bg-white/85 border border-[#ECE3D4] space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#1F2A2E]">三、行动清单（预估 vs 实际）</span>
                    <button
                      type="button"
                      onClick={() =>
                        updateDay(activeDayKey, (d) => ({
                          ...d,
                          plan: {
                            ...d.plan,
                            actions: [...d.plan.actions, { text: '', est: '2', done: 0, actual: 0 }]
                          }
                        }))
                      }
                      className="text-[11px] font-semibold text-amber-700 hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" /> 加行动
                    </button>
                  </div>
                  {activeData.plan.actions.length === 0 ? (
                    <p className="text-[11px] text-[#8A969B]">把主线拆成 1–5 颗番茄的具体行动，记番茄时可关联累加</p>
                  ) : (
                    <div className="space-y-1.5">
                      {activeData.plan.actions.map((a, idx) => {
                        const diff = (a.actual || 0) - Number(a.est || 0);
                        return (
                          <div key={idx} className="grid grid-cols-12 gap-1.5 items-center text-xs">
                            <input
                              value={a.text}
                              onChange={(e) =>
                                updateDay(activeDayKey, (d) => {
                                  const actions = [...d.plan.actions];
                                  actions[idx] = { ...actions[idx], text: e.target.value };
                                  return { ...d, plan: { ...d.plan, actions } };
                                })
                              }
                              placeholder="具体行动"
                              className="col-span-6 px-2.5 py-1.5 rounded-lg bg-[#FAF6EE]/70 border border-[#E5DCCB] outline-none"
                            />
                            <input
                              type="number"
                              min={0}
                              value={a.est}
                              onChange={(e) =>
                                updateDay(activeDayKey, (d) => {
                                  const actions = [...d.plan.actions];
                                  actions[idx] = { ...actions[idx], est: e.target.value };
                                  return { ...d, plan: { ...d.plan, actions } };
                                })
                              }
                              title="预估颗数"
                              className="col-span-2 px-1.5 py-1.5 rounded-lg bg-white border border-[#E5DCCB] text-center outline-none"
                            />
                            <div className="col-span-3 text-center text-[11px] text-[#5C6B70]">
                              实 <b>{a.actual}</b>
                              {a.est !== '' && (
                                <span className={`ml-1 ${diff > 0 ? 'text-rose-600' : diff < 0 ? 'text-emerald-600' : 'text-[#8A969B]'}`}>
                                  ({diff > 0 ? `+${diff}` : diff})
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                updateDay(activeDayKey, (d) => ({
                                  ...d,
                                  plan: { ...d.plan, actions: d.plan.actions.filter((_, i) => i !== idx) }
                                }))
                              }
                              className="col-span-1 text-[#A4B0B5] hover:text-rose-500 flex justify-center cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* 4. Interactive 23-slot Train Capacity Table */}
                <div className="p-3.5 rounded-2xl bg-white/85 border border-[#ECE3D4] space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#1F2A2E]">四、今日专列时刻表（点格子划掉占用）</span>
                    <span className="text-xs font-bold text-emerald-700">
                      可用 {availSlots} / {CAPACITY_SLOTS.length} 颗
                    </span>
                  </div>

                  {(['morning', 'afternoon', 'evening'] as const).map((grp) => {
                    const label = grp === 'morning' ? '上午' : grp === 'afternoon' ? '下午' : '晚上';
                    const items = CAPACITY_SLOTS.filter((s) => s.group === grp);
                    return (
                      <div key={grp} className="flex items-center gap-2">
                        <span className="text-[11px] font-semibold text-[#6B777D] w-8 shrink-0">{label}</span>
                        <div className="flex flex-wrap gap-1.5">
                          {items.map((slot) => {
                            const isBusy = activeData.plan.cap.busy?.includes(slot.id);
                            return (
                              <button
                                key={slot.id}
                                type="button"
                                title={`${slot.time}（点击切换可用/占用）`}
                                onClick={() => toggleSlot(slot.id)}
                                className={`w-7 h-7 rounded-full text-[11px] font-bold transition cursor-pointer ${
                                  isBusy
                                    ? 'bg-stone-200 text-stone-500 line-through'
                                    : 'bg-emerald-100 hover:bg-emerald-200 text-emerald-800 border border-emerald-300/70'
                                }`}
                              >
                                {isBusy ? '×' : slot.seq}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}

                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#F0E8DA] text-xs">
                    <label className="flex items-center justify-between gap-2 bg-[#FAF6EE] px-2.5 py-1.5 rounded-xl">
                      <span className="text-[#6B777D]">已有安排预支</span>
                      <input
                        value={activeData.plan.preSpent}
                        onChange={(e) =>
                          updateDay(activeDayKey, (d) => ({ ...d, plan: { ...d.plan, preSpent: e.target.value } }))
                        }
                        placeholder="0"
                        className="w-12 text-right bg-white px-1.5 py-0.5 rounded border border-[#E5DCCB] outline-none"
                      />
                    </label>
                    <label className="flex items-center justify-between gap-2 bg-[#FAF6EE] px-2.5 py-1.5 rounded-xl">
                      <span className="text-[#6B777D]">预计可投入</span>
                      <input
                        value={activeData.plan.estimated}
                        onChange={(e) => {
                          const v = e.target.value;
                          updateDay(activeDayKey, (d) => ({
                            ...d,
                            plan: {
                              ...d.plan,
                              estimated: v === '' ? String(availSlots) : v,
                              cap: { ...d.plan.cap, autoEst: v === '' ? availSlots : 'manual' }
                            }
                          }));
                        }}
                        className="w-12 text-right bg-white px-1.5 py-0.5 rounded border border-[#E5DCCB] outline-none font-bold text-emerald-700"
                      />
                    </label>
                  </div>
                </div>

                {/* 5. Coping If-Then + Next Step */}
                <div className="p-3.5 rounded-2xl bg-white/85 border border-[#ECE3D4] space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#1F2A2E] flex items-center gap-1.5">
                      五、应对锦囊
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800">关键技巧</span>
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        updateDay(activeDayKey, (d) => ({
                          ...d,
                          plan: { ...d.plan, coping: [...d.plan.coping, { if: '', then: '' }] }
                        }))
                      }
                      className="text-[11px] font-semibold text-amber-700 hover:underline cursor-pointer"
                    >
                      + 加一条
                    </button>
                  </div>
                  {activeData.plan.coping.map((c, idx) => (
                    <div key={idx} className="grid grid-cols-2 gap-1.5">
                      <input
                        value={c.if}
                        onChange={(e) =>
                          updateDay(activeDayKey, (d) => {
                            const coping = [...d.plan.coping];
                            coping[idx] = { ...coping[idx], if: e.target.value };
                            return { ...d, plan: { ...d.plan, coping } };
                          })
                        }
                        placeholder="如果…（出现分心/阻碍）"
                        className="px-2.5 py-1.5 rounded-lg bg-[#FAF6EE]/70 border border-[#E5DCCB] text-xs outline-none"
                      />
                      <input
                        value={c.then}
                        onChange={(e) =>
                          updateDay(activeDayKey, (d) => {
                            const coping = [...d.plan.coping];
                            coping[idx] = { ...coping[idx], then: e.target.value };
                            return { ...d, plan: { ...d.plan, coping } };
                          })
                        }
                        placeholder="那么…（具体应对）"
                        className="px-2.5 py-1.5 rounded-lg bg-[#FAF6EE]/70 border border-[#E5DCCB] text-xs outline-none"
                      />
                    </div>
                  ))}
                  <input
                    value={activeData.plan.nextStep}
                    onChange={(e) =>
                      updateDay(activeDayKey, (d) => ({ ...d, plan: { ...d.plan, nextStep: e.target.value } }))
                    }
                    placeholder="下一个番茄的一小步：打开什么、先写哪一行..."
                    className="w-full px-3 py-2 rounded-xl bg-amber-50/70 border border-amber-200/80 text-xs outline-none"
                  />
                </div>
              </div>
            )}

            {/* 6-STAGE DAILY REVIEW */}
            <div className="pt-2 border-t border-[#E8DEC9] space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#1F2A2E] flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-emerald-600" />
                  日复盘 · 六段式叙事链
                </span>
                <span className="text-[11px] font-bold text-emerald-700">已写 {rvFilled} / 6</span>
              </div>

              {/* Stage 1 */}
              <details open className="group rounded-2xl bg-white/85 border border-[#ECE3D4] p-3">
                <summary className="flex items-center justify-between text-xs font-bold text-[#1F2A2E] cursor-pointer list-none">
                  <span>① 今天的成就清单（做完的/推进的/及时休息都算）</span>
                  <ChevronDown className="w-4 h-4 text-[#7A878C] group-open:rotate-180 transition" />
                </summary>
                <div className="mt-2.5 space-y-2">
                  <button
                    type="button"
                    onClick={fillWinsFromPomos}
                    className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold cursor-pointer"
                  >
                    <Download className="w-3 h-3" /> 带入今天完成的番茄
                  </button>
                  <textarea
                    rows={3}
                    value={activeData.review.wins.join('\n')}
                    onChange={(e) =>
                      updateDay(activeDayKey, (d) => ({
                        ...d,
                        review: { ...d.review, wins: e.target.value.split('\n') }
                      }))
                    }
                    placeholder="每行一件，想到一件记一件..."
                    className="w-full px-3 py-2 rounded-xl bg-[#FAF6EE]/70 border border-[#E5DCCB] text-xs outline-none resize-none"
                  />
                </div>
              </details>

              {/* Stage 2 */}
              <details className="group rounded-2xl bg-white/85 border border-[#ECE3D4] p-3">
                <summary className="flex items-center justify-between text-xs font-bold text-[#1F2A2E] cursor-pointer list-none">
                  <span>② 回顾做得不错的事（把偶然变可复用）</span>
                  <ChevronDown className="w-4 h-4 text-[#7A878C] group-open:rotate-180 transition" />
                </summary>
                <div className="mt-2.5 space-y-2">
                  <textarea
                    rows={2}
                    value={activeData.review.good.what}
                    onChange={(e) =>
                      updateDay(activeDayKey, (d) => ({
                        ...d,
                        review: { ...d.review, good: { ...d.review.good, what: e.target.value } }
                      }))
                    }
                    placeholder="挑一件做得不错的事..."
                    className="w-full px-3 py-2 rounded-xl bg-[#FAF6EE]/70 border border-[#E5DCCB] text-xs outline-none resize-none"
                  />
                  <textarea
                    rows={2}
                    value={activeData.review.good.reuse}
                    onChange={(e) =>
                      updateDay(activeDayKey, (d) => ({
                        ...d,
                        review: { ...d.review, good: { ...d.review.good, reuse: e.target.value } }
                      }))
                    }
                    placeholder="怎么做到的？下次还想沿用什么做法？"
                    className="w-full px-3 py-2 rounded-xl bg-[#FAF6EE]/70 border border-[#E5DCCB] text-xs outline-none resize-none"
                  />
                </div>
              </details>

              {/* Stage 3 */}
              <details className="group rounded-2xl bg-white/85 border border-[#ECE3D4] p-3">
                <summary className="flex items-center justify-between text-xs font-bold text-[#1F2A2E] cursor-pointer list-none">
                  <span>③ 和预想不一样的事（只列出，不解释）</span>
                  <ChevronDown className="w-4 h-4 text-[#7A878C] group-open:rotate-180 transition" />
                </summary>
                <div className="mt-2.5 space-y-2">
                  <button
                    type="button"
                    onClick={fillDiffsFromActions}
                    className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 font-semibold cursor-pointer"
                  >
                    <Download className="w-3 h-3" /> 带入预估有误差的行动
                  </button>
                  <textarea
                    rows={2}
                    value={activeData.review.diffs.join('\n')}
                    onChange={(e) =>
                      updateDay(activeDayKey, (d) => ({
                        ...d,
                        review: { ...d.review, diffs: e.target.value.split('\n') }
                      }))
                    }
                    placeholder="客观列出事实，不责备自己..."
                    className="w-full px-3 py-2 rounded-xl bg-[#FAF6EE]/70 border border-[#E5DCCB] text-xs outline-none resize-none"
                  />
                </div>
              </details>

              {/* Stage 4 */}
              <details className="group rounded-2xl bg-white/85 border border-[#ECE3D4] p-3">
                <summary className="flex items-center justify-between text-xs font-bold text-[#1F2A2E] cursor-pointer list-none">
                  <span>④ 理解偏离：当时发生了什么</span>
                  <ChevronDown className="w-4 h-4 text-[#7A878C] group-open:rotate-180 transition" />
                </summary>
                <div className="mt-2.5 space-y-2">
                  {activeData.plan.northStar && (
                    <div className="text-[11px] px-2.5 py-1.5 rounded-lg bg-sky-50 text-sky-900">
                      参照北极星：{activeData.plan.northStar}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={fillBiggestDeviation}
                    className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 font-semibold cursor-pointer"
                  >
                    <Download className="w-3 h-3" /> 带入误差最大的一条行动
                  </button>
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      value={activeData.review.dev.plan}
                      onChange={(e) =>
                        updateDay(activeDayKey, (d) => ({
                          ...d,
                          review: { ...d.review, dev: { ...d.review.dev, plan: e.target.value } }
                        }))
                      }
                      placeholder="原本打算 / 预计几颗"
                      className="px-2.5 py-1.5 rounded-lg bg-[#FAF6EE]/70 border border-[#E5DCCB] text-xs outline-none"
                    />
                    <input
                      value={activeData.review.dev.actual}
                      onChange={(e) =>
                        updateDay(activeDayKey, (d) => ({
                          ...d,
                          review: { ...d.review, dev: { ...d.review.dev, actual: e.target.value } }
                        }))
                      }
                      placeholder="实际做了 / 用了几颗"
                      className="px-2.5 py-1.5 rounded-lg bg-[#FAF6EE]/70 border border-[#E5DCCB] text-xs outline-none"
                    />
                  </div>
                  <textarea
                    rows={2}
                    value={activeData.review.dev.process}
                    onChange={(e) =>
                      updateDay(activeDayKey, (d) => ({
                        ...d,
                        review: { ...d.review, dev: { ...d.review.dev, process: e.target.value } }
                      }))
                    }
                    placeholder="经过与当时的感受..."
                    className="w-full px-3 py-2 rounded-xl bg-[#FAF6EE]/70 border border-[#E5DCCB] text-xs outline-none resize-none"
                  />
                </div>
              </details>

              {/* Stage 5 */}
              <details className="group rounded-2xl bg-white/85 border border-[#ECE3D4] p-3">
                <summary className="flex items-center justify-between text-xs font-bold text-[#1F2A2E] cursor-pointer list-none">
                  <span>⑤ 给未完成的事留个提醒（明早从哪接上）</span>
                  <ChevronDown className="w-4 h-4 text-[#7A878C] group-open:rotate-180 transition" />
                </summary>
                <textarea
                  rows={2}
                  value={activeData.review.pending}
                  onChange={(e) =>
                    updateDay(activeDayKey, (d) => ({
                      ...d,
                      review: { ...d.review, pending: e.target.value }
                    }))
                  }
                  placeholder="停在哪里？明早打开哪一页直接接上？"
                  className="mt-2.5 w-full px-3 py-2 rounded-xl bg-[#FAF6EE]/70 border border-[#E5DCCB] text-xs outline-none resize-none"
                />
              </details>

              {/* Stage 6 */}
              <details className="group rounded-2xl bg-white/85 border border-[#ECE3D4] p-3">
                <summary className="flex items-center justify-between text-xs font-bold text-[#1F2A2E] cursor-pointer list-none">
                  <span>⑥ 为今天庆祝 · 回到意图</span>
                  <ChevronDown className="w-4 h-4 text-[#7A878C] group-open:rotate-180 transition" />
                </summary>
                <div className="mt-2.5 space-y-2">
                  <textarea
                    rows={2}
                    value={activeData.review.celebrate2.best}
                    onChange={(e) =>
                      updateDay(activeDayKey, (d) => ({
                        ...d,
                        review: { ...d.review, celebrate2: { ...d.review.celebrate2, best: e.target.value } }
                      }))
                    }
                    placeholder="今天最值得肯定的一步是什么？"
                    className="w-full px-3 py-2 rounded-xl bg-[#FAF6EE]/70 border border-[#E5DCCB] text-xs outline-none resize-none"
                  />
                </div>
              </details>

              <button
                type="button"
                onClick={saveReviewStamp}
                className="w-full py-2.5 rounded-xl bg-[#2BB67D] hover:bg-[#249E6C] text-white font-bold text-xs shadow-sm inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                保存到番茄日记 {activeData.review.savedAt ? '（已保存）' : ''}
              </button>
            </div>
          </div>
        )}

        {/* WEEK TAB */}
        {tab === 'week' && (
          <div className="space-y-3 text-xs">
            <div className="font-bold text-[#1F2A2E]">本周计划与复盘 · {wkKey}</div>
            <div>
              <label className="block font-semibold text-[#5C6B70] mb-1">① 为新的一周许愿（想为谁/什么留时间）</label>
              <textarea
                rows={2}
                value={wkData.wish}
                onChange={(e) =>
                  onUpdateState((prev) => ({
                    ...prev,
                    weeks: { ...prev.weeks, [wkKey]: { ...wkData, wish: e.target.value } }
                  }))
                }
                placeholder="这周最在意什么..."
                className="w-full px-3 py-2 rounded-xl bg-white border border-[#E5DCCB] outline-none resize-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#5C6B70] mb-1">② 本周应对锦囊（如果…那么…）</label>
              <textarea
                rows={2}
                value={wkData.coping}
                onChange={(e) =>
                  onUpdateState((prev) => ({
                    ...prev,
                    weeks: { ...prev.weeks, [wkKey]: { ...wkData, coping: e.target.value } }
                  }))
                }
                placeholder="提前想好本周可能的干扰与对策..."
                className="w-full px-3 py-2 rounded-xl bg-white border border-[#E5DCCB] outline-none resize-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#5C6B70] mb-1">③ 周复盘 · 成就与经验</label>
              <textarea
                rows={3}
                value={wkData.review?.wins || ''}
                onChange={(e) =>
                  onUpdateState((prev) => ({
                    ...prev,
                    weeks: {
                      ...prev.weeks,
                      [wkKey]: { ...wkData, review: { ...wkData.review, wins: e.target.value } }
                    }
                  }))
                }
                placeholder="本周推进了哪些重点？下周想沿用什么做法？"
                className="w-full px-3 py-2 rounded-xl bg-white border border-[#E5DCCB] outline-none resize-none"
              />
            </div>
          </div>
        )}

        {/* MONTH TAB */}
        {tab === 'month' && (
          <div className="space-y-3 text-xs">
            <div className="font-bold text-[#1F2A2E]">本月计划与复盘 · {moKey}</div>
            <div>
              <label className="block font-semibold text-[#5C6B70] mb-1">① 这个月想把时间留给什么</label>
              <textarea
                rows={4}
                value={moData.care}
                onChange={(e) =>
                  onUpdateState((prev) => ({
                    ...prev,
                    months: { ...prev.months, [moKey]: { ...moData, care: e.target.value } }
                  }))
                }
                placeholder="想照顾/守护的事，以及关键考试/里程碑日期..."
                className="w-full px-3 py-2 rounded-xl bg-white border border-[#E5DCCB] outline-none resize-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#5C6B70] mb-1">② 给这个月留一句期待</label>
              <input
                value={moData.hope}
                onChange={(e) =>
                  onUpdateState((prev) => ({
                    ...prev,
                    months: { ...prev.months, [moKey]: { ...moData, hope: e.target.value } }
                  }))
                }
                placeholder="一句给自己的祝福或锚点..."
                className="w-full px-3 py-2 rounded-xl bg-white border border-[#E5DCCB] outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#5C6B70] mb-1">③ 月复盘 · 留住美好瞬间</label>
              <textarea
                rows={3}
                value={moData.review?.moment || ''}
                onChange={(e) =>
                  onUpdateState((prev) => ({
                    ...prev,
                    months: {
                      ...prev.months,
                      [moKey]: { ...moData, review: { ...moData.review, moment: e.target.value } }
                    }
                  }))
                }
                placeholder="这个月让你靠近目标的闪光时刻..."
                className="w-full px-3 py-2 rounded-xl bg-white border border-[#E5DCCB] outline-none resize-none"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
