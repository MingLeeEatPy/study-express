import React, { useMemo, useState } from 'react';
import { Calendar, ChevronDown, Clock, Flame, PenLine } from 'lucide-react';
import { ensureDay, kernelContent, kernelMinutes, kernelTime, pomoKernels, reviewFilledCount } from '../lib/pomo';
import { pad, todayKey } from '../lib/schedule';
import type { AppState } from '../types';

interface Props {
  state: AppState;
  onJumpBackfill: (dateKey: string) => void;
}

export const LogView: React.FC<Props> = ({ state, onJumpBackfill }) => {
  const validDateKeys = useMemo(() => {
    return Object.keys(state.days || {}).filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k));
  }, [state.days]);

  const [selectedMonth, setSelectedMonth] = useState(() => {
    const keys = Object.keys(state.days || {})
      .filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k))
      .sort()
      .reverse();
    return keys[0] ? keys[0].slice(0, 7) : todayKey().slice(0, 7);
  });
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [expandedCards, setExpandedCards] = useState<Record<string, boolean>>({});

  const availableMonths = useMemo(() => {
    const set = new Set<string>([todayKey().slice(0, 7)]);
    for (const k of validDateKeys) set.add(k.slice(0, 7));
    return Array.from(set).sort().reverse();
  }, [validDateKeys]);

  const monthDays = useMemo(() => {
    const parts = /^\d{4}-\d{2}$/.test(selectedMonth) ? selectedMonth.split('-').map(Number) : todayKey().slice(0, 7).split('-').map(Number);
    const [y, m] = parts;
    const total = new Date(y, m, 0).getDate();
    const list: Array<{ key: string; day: number; count: number; minutes: number }> = [];
    for (let d = 1; d <= total; d++) {
      const key = `${y}-${pad(m)}-${pad(d)}`;
      const dd = state.days?.[key] ? ensureDay(state.days[key]) : null;
      const ks = dd ? pomoKernels(dd.pomodoros) : [];
      const mins = ks.reduce((acc, k) => acc + kernelMinutes(k, state.settings?.workMin || 25), 0);
      list.push({ key, day: d, count: ks.length, minutes: mins });
    }
    return list;
  }, [selectedMonth, state.days, state.settings?.workMin]);

  const summary = useMemo(() => {
    let totalCount = 0;
    let totalMinutes = 0;
    let activeDays = 0;
    for (const d of monthDays) {
      totalCount += d.count;
      totalMinutes += d.minutes;
      if (d.count > 0) activeDays++;
    }
    return { totalCount, totalMinutes, activeDays };
  }, [monthDays]);

  const diaryKeys = useMemo(() => {
    const all = validDateKeys
      .filter((k) => k.startsWith(selectedMonth))
      .filter((k) => {
        const d = ensureDay(state.days[k]);
        return d.pomodoros.length > 0 || d.plan.northStar.trim().length > 0 || reviewFilledCount(d.review) > 0;
      })
      .sort()
      .reverse();
    if (selectedDay) return all.filter((k) => k === selectedDay);
    return all;
  }, [validDateKeys, state.days, selectedMonth, selectedDay]);

  const toggleExpand = (id: string) => {
    setExpandedCards((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="space-y-5">
      {/* Header & Month selector */}
      <div className="glass-card rounded-3xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#1F2A2E] flex items-center gap-2">
            <Calendar className="w-5 h-5 text-[#E85D4A]" />
            乘车日志 · 番茄日记与热力图
          </h2>
          <p className="text-xs text-[#6B777D] mt-0.5">
            每天一张独立日记：包含日计划、六段式日复盘与按颗配对的番茄记录
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={selectedMonth}
            onChange={(e) => {
              setSelectedMonth(e.target.value);
              setSelectedDay(null);
            }}
            className="px-3.5 py-2 rounded-xl bg-white border border-[#E5DCCB] text-xs font-bold outline-none"
          >
            {availableMonths.map((m) => (
              <option key={m} value={m}>
                {m} 月
              </option>
            ))}
          </select>
          {selectedDay && (
            <button
              type="button"
              onClick={() => setSelectedDay(null)}
              className="px-3 py-2 rounded-xl bg-amber-100 text-amber-900 text-xs font-bold cursor-pointer"
            >
              显示全月
            </button>
          )}
        </div>
      </div>

      {/* 3 Summary Cards */}
      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        <div className="glass-card rounded-2xl p-4">
          <div className="text-xs text-[#6B777D] flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-amber-500" /> 本月专注时长
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-[#1F2A2E] mt-1 tabular-nums">
            {(summary.totalMinutes / 60).toFixed(1)} <span className="text-xs font-semibold text-[#7A878C]">小时</span>
          </div>
        </div>
        <div className="glass-card rounded-2xl p-4">
          <div className="text-xs text-[#6B777D] flex items-center gap-1.5">
            <Flame className="w-4 h-4 text-[#E85D4A]" /> 本月番茄数
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-[#E85D4A] mt-1 tabular-nums">
            {summary.totalCount} <span className="text-xs font-semibold text-[#7A878C]">颗</span>
          </div>
        </div>
        <div className="glass-card rounded-2xl p-4">
          <div className="text-xs text-[#6B777D]">活跃乘车天数</div>
          <div className="text-2xl sm:text-3xl font-extrabold text-emerald-700 mt-1 tabular-nums">
            {summary.activeDays} <span className="text-xs font-semibold text-[#7A878C]">天</span>
          </div>
        </div>
      </div>

      {/* Monthly Heatmap Grid */}
      <div className="glass-card rounded-3xl p-5">
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs font-bold text-[#1F2A2E]">月度日历热力（点击某天筛选日记）</span>
          <div className="flex items-center gap-1.5 text-[10px] text-[#7A878C]">
            <span>少</span>
            <span className="w-3 h-3 rounded bg-[#F1ECE2]" />
            <span className="w-3 h-3 rounded bg-emerald-100" />
            <span className="w-3 h-3 rounded bg-emerald-300" />
            <span className="w-3 h-3 rounded bg-emerald-500" />
            <span>多</span>
          </div>
        </div>
        <div className="grid grid-cols-7 sm:grid-cols-11 gap-2">
          {monthDays.map((d) => {
            const bg =
              d.count === 0
                ? 'bg-[#F3EDE2] text-[#8A969B]'
                : d.count <= 3
                  ? 'bg-emerald-100 text-emerald-900'
                  : d.count <= 7
                    ? 'bg-emerald-300 text-emerald-950'
                    : 'bg-emerald-500 text-white';
            const isSel = selectedDay === d.key;
            return (
              <button
                key={d.key}
                type="button"
                onClick={() => setSelectedDay(isSel ? null : d.key)}
                className={`p-2 rounded-xl text-center transition cursor-pointer ${bg} ${
                  isSel ? 'ring-2 ring-[#E85D4A] ring-offset-1' : 'hover:brightness-95'
                }`}
              >
                <div className="text-xs font-bold">{d.day}</div>
                <div className="text-[10px] opacity-85">{d.count > 0 ? `🍅${d.count}` : '·'}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Daily Diary Cards */}
      <div className="space-y-4">
        {diaryKeys.length === 0 ? (
          <div className="glass-card rounded-3xl p-10 text-center text-xs text-[#7A878C]">
            {selectedMonth} 暂无记录
          </div>
        ) : (
          diaryKeys.map((k) => {
            const d = ensureDay(state.days[k]);
            const ks = pomoKernels(d.pomodoros);
            const rvCount = reviewFilledCount(d.review);
            const planOpen = Boolean(expandedCards[`plan-${k}`]);
            const revOpen = Boolean(expandedCards[`rev-${k}`]);

            return (
              <div key={k} className="glass-card rounded-3xl p-5 space-y-3.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-base font-extrabold text-[#1F2A2E]">{k}</span>
                    {k === todayKey() && (
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-bold">今天</span>
                    )}
                  </div>
                  <span className="text-sm font-extrabold text-[#E85D4A]">🍅 {ks.length} 颗</span>
                </div>

                {/* Fixed Plan & Review summary cards */}
                <div className="grid sm:grid-cols-2 gap-2.5">
                  <div className="rounded-2xl bg-amber-50/75 border border-amber-200/70 p-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-xs font-bold text-amber-950">📋 日计划</div>
                        <div className="text-[11px] text-amber-900/75 truncate max-w-[200px]">
                          {d.plan.northStar || '未填写'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleExpand(`plan-${k}`)}
                        className="inline-flex items-center gap-0.5 px-2.5 py-1 rounded-lg bg-white text-amber-900 text-[11px] font-semibold border border-amber-200 cursor-pointer"
                      >
                        查看 <ChevronDown className={`w-3 h-3 transition ${planOpen ? 'rotate-180' : ''}`} />
                      </button>
                    </div>
                    {planOpen && (
                      <div className="mt-2.5 pt-2.5 border-t border-amber-200/60 text-xs text-[#2F3E44] space-y-1.5 whitespace-pre-wrap">
                        <div><b>北极星：</b>{d.plan.northStar || '未填'}</div>
                        {d.plan.goals.some((g) => g.title) && (
                          <div>
                            <b>主线目标：</b>
                            {d.plan.goals.filter((g) => g.title).map((g) => `${g.title}（${g.conservative}）`).join('；')}
                          </div>
                        )}
                        {d.plan.nextStep && <div><b>下一步：</b>{d.plan.nextStep}</div>}
                      </div>
                    )}
                  </div>

                  <div className="rounded-2xl bg-emerald-50/75 border border-emerald-200/70 p-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-xs font-bold text-emerald-950">🌿 日复盘</div>
                        <div className="text-[11px] text-emerald-900/75">
                          {rvCount > 0 ? `已写 ${rvCount} / 6 段` : '未填写'}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onJumpBackfill(k)}
                          className="inline-flex items-center gap-0.5 px-2 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-semibold cursor-pointer"
                        >
                          <PenLine className="w-3 h-3" /> 去写
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleExpand(`rev-${k}`)}
                          className="inline-flex items-center gap-0.5 px-2.5 py-1 rounded-lg bg-white text-emerald-900 text-[11px] font-semibold border border-emerald-200 cursor-pointer"
                        >
                          查看 <ChevronDown className={`w-3 h-3 transition ${revOpen ? 'rotate-180' : ''}`} />
                        </button>
                      </div>
                    </div>
                    {revOpen && (
                      <div className="mt-2.5 pt-2.5 border-t border-emerald-200/60 text-xs text-[#2F3E44] space-y-1.5 whitespace-pre-wrap">
                        {d.review.wins.filter(Boolean).length > 0 && (
                          <div><b>成就：</b>{d.review.wins.filter(Boolean).join('；')}</div>
                        )}
                        {d.review.good.what && <div><b>做得不错：</b>{d.review.good.what}</div>}
                        {d.review.pending && <div><b>未完成提醒：</b>{d.review.pending}</div>}
                        {d.review.celebrate2.best && <div><b>庆祝：</b>{d.review.celebrate2.best}</div>}
                        {rvCount === 0 && <div className="text-[#7A878C]">这一天还没有写复盘，点「去写」可随时补写。</div>}
                      </div>
                    )}
                  </div>
                </div>

                {/* Paired Kernels list */}
                {ks.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    {ks.map((ker) => (
                      <div
                        key={`${ker.seq}-${ker.ts}`}
                        className="px-3 py-2 rounded-xl bg-white/85 border border-[#EFE6D8] flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-bold text-[#E85D4A] shrink-0">#{ker.seq}</span>
                          <span className="tabular-nums text-[11px] text-[#7A878C] shrink-0">{kernelTime(ker)}</span>
                          <span className="text-[#1F2A2E] truncate">{kernelContent(ker) || '完成专注'}</span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0 text-[11px] text-[#6B777D]">
                          {ker.back && <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 font-semibold">{kernelMinutes(ker)}m</span>}
                          {(ker.back?.energy ?? ker.go?.energy) !== undefined && <span>🔋{ker.back?.energy ?? ker.go?.energy}</span>}
                          {(ker.back?.mood ?? ker.go?.mood) !== undefined && <span>😊{ker.back?.mood ?? ker.go?.mood}</span>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
