import React from 'react';
import { Minimize2, Users } from 'lucide-react';
import { checkpointsOf, mmss, progressOf, type PhaseInfo } from '../lib/schedule';
import { DynamicScene, getThemeMeta } from './DynamicScene';
import type { CarriageSummary, Passenger, ThemeId } from '../types';

interface Props {
  phase: PhaseInfo;
  todayDone: number;
  dailyGoal: number;
  northStar: string;
  currentIntent: string;
  restActivity: string;
  activeCarriage: CarriageSummary | null;
  roster: Passenger[];
  theme?: ThemeId;
  onExit: () => void;
}

export const LiveView: React.FC<Props> = ({
  phase,
  todayDone,
  dailyGoal,
  northStar,
  currentIntent,
  restActivity,
  activeCarriage,
  roster,
  theme = 'sunlit',
  onExit
}) => {
  const isRest = phase.kind === 'short' || phase.kind === 'long';
  const prog = progressOf(phase);
  const checkpoints = checkpointsOf(phase);
  const onlineCount = roster.filter((p) => p.online).length;
  const activeTheme = getThemeMeta(theme);

  return (
    <div className="fixed inset-0 z-50 bg-[#182429] text-white overflow-hidden flex flex-col justify-between p-6 sm:p-12">
      <DynamicScene theme={activeTheme.id} isRest={isRest} isWait={phase.wait} progress={prog} />

      {/* Top progress bar & exit */}
      <div className="relative z-10 max-w-5xl w-full mx-auto space-y-3">
        <div className="flex items-center justify-between text-sm font-semibold">
          <div className="flex items-center gap-3">
            <span className="px-3.5 py-1.5 rounded-full bg-black/35 backdrop-blur-md">
              🍅 番茄列车 · Study With Me
            </span>
            <span className="px-3.5 py-1.5 rounded-full bg-black/35 backdrop-blur-md tabular-nums">
              {phase.timeBand} · {phase.band}
            </span>
          </div>
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-black/35 hover:bg-black/55 backdrop-blur-md text-xs cursor-pointer"
          >
            <Minimize2 className="w-3.5 h-3.5" />
            退出直播画面
          </button>
        </div>

        <div className="relative pt-8">
          <div
            className="absolute top-0 -translate-x-1/2 text-3xl transition-all duration-700"
            style={{ left: `${Math.max(3, Math.min(97, prog * 100))}%` }}
          >
            <span className={!isRest && !phase.wait ? 'inline-block animate-train-bob' : ''}>🚂</span>
          </div>
          <div className="relative h-4 rounded-full bg-white/25 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                isRest ? 'bg-[#34B37E]' : 'bg-gradient-to-r from-[#EE5B47] via-[#F5B82E] to-[#EE5B47]'
              }`}
              style={{ width: `${Math.max(2, prog * 100)}%` }}
            />
            {checkpoints.map((ck) => (
              <div
                key={ck.name}
                className="absolute inset-y-0 w-1.5 bg-white/90 -skew-x-12"
                style={{ left: `${ck.at * 100}%` }}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Center giant timer */}
      <div className="relative z-10 text-center my-auto space-y-5">
        <div className="tabular-nums text-[7rem] sm:text-[10rem] font-black leading-none tracking-tight drop-shadow-[0_10px_30px_rgba(0,0,0,0.45)]">
          {mmss(phase.remaining)}
        </div>
        <div className="flex items-center justify-center gap-3">
          <span
            className={`px-6 py-2 rounded-full text-lg font-extrabold shadow-xl ${
              phase.color === 'alert'
                ? 'bg-[#EE5B47]'
                : phase.color === 'rest'
                  ? 'bg-[#2BB67D]'
                  : phase.color === 'work'
                    ? 'bg-[#F5B82E] text-[#1F2A2E]'
                    : 'bg-slate-500'
            }`}
          >
            {phase.sign}
          </span>
        </div>
        <p className="text-lg sm:text-xl font-semibold text-white/95 drop-shadow">
          {isRest
            ? restActivity
              ? `🎲 休息滋养 · ${restActivity}`
              : '到站休息 · 下车走走喝口水'
            : currentIntent || northStar || phase.label}
        </p>
      </div>

      {/* Bottom stats bar */}
      <div className="relative z-10 max-w-5xl w-full mx-auto flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-white/20 text-sm">
        <div className="flex items-center gap-3">
          <span className="px-4 py-2 rounded-2xl bg-black/35 backdrop-blur-md font-bold">
            今日番茄 🍅 {todayDone} / {dailyGoal}
          </span>
          {activeCarriage && (
            <span className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-black/35 backdrop-blur-md">
              <Users className="w-4 h-4 text-emerald-300" />
              {activeCarriage.name} · {onlineCount} 人同行中
            </span>
          )}
        </div>
        {northStar && (
          <div className="px-4 py-2 rounded-2xl bg-black/35 backdrop-blur-md text-xs text-amber-200 max-w-md truncate">
            北极星：{northStar}
          </div>
        )}
      </div>
    </div>
  );
};
