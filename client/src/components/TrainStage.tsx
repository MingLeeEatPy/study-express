import React from 'react';
import {
  Dices,
  Flag,
  Play,
  Plus,
  RotateCcw,
  Square,
  Users,
  Volume2,
  VolumeX,
  Zap
} from 'lucide-react';
import { checkpointsOf, mmss, progressOf, type PhaseInfo } from '../lib/schedule';
import { kernelContent, kernelMinutes, kernelTime, pomoKernels } from '../lib/pomo';
import { DynamicScene, getThemeMeta, THEMES } from './DynamicScene';
import { UserAvatar } from './UserAvatar';
import type { CarriageSummary, DayData, Passenger, Settings, ThemeId } from '../types';

interface Props {
  phase: PhaseInfo;
  settings: Settings;
  todayData: DayData;
  currentIntent: string;
  activeGoSeq?: number | null;
  activeGoTime?: string;
  restActivity: string;
  selfMode: {
    running: boolean;
    kind: 'work' | 'rest';
    remaining: number;
    total: number;
  };
  activeCarriage: CarriageSummary | null;
  roster: Passenger[];
  onToggleFollow: (follow: boolean) => void;
  onChangeShift: (shift: 'day' | 'night') => void;
  onToggleSound: () => void;
  onChangeTheme: (theme: ThemeId) => void;
  onSelfStart: () => void;
  onSelfPause: () => void;
  onSelfReset: () => void;
  onOpenPomo: (type: 'go' | 'back' | 'stop') => void;
  onOpenNourish: () => void;
  onOpenCarriages: () => void;
}

export const TrainStage: React.FC<Props> = ({
  phase,
  settings,
  todayData,
  currentIntent,
  activeGoSeq,
  activeGoTime,
  restActivity,
  selfMode,
  activeCarriage,
  roster,
  onToggleFollow,
  onChangeShift,
  onToggleSound,
  onChangeTheme,
  onSelfStart,
  onSelfPause,
  onSelfReset,
  onOpenPomo,
  onOpenNourish,
  onOpenCarriages
}) => {
  const isFollow = settings.follow;
  const activeKind = isFollow ? phase.kind : selfMode.kind === 'work' ? 'work' : 'short';
  const isRest = activeKind === 'short' || activeKind === 'long';
  const remaining = isFollow ? phase.remaining : selfMode.remaining;
  const total = isFollow ? phase.total : selfMode.total;
  const prog = isFollow
    ? progressOf(phase)
    : total > 0
      ? Math.max(0, Math.min(1, (total - remaining) / total))
      : 0;

  const signText = isFollow
    ? phase.sign
    : !selfMode.running
      ? '待发'
      : selfMode.kind === 'work'
        ? '自驾专注'
        : '自驾休息';

  const signClass =
    (isFollow ? phase.color : selfMode.kind === 'work' ? 'work' : 'rest') === 'alert'
      ? 'bg-[#EE5B47] text-white shadow-rose-500/35'
      : (isFollow ? phase.color : selfMode.kind === 'work' ? 'work' : 'rest') === 'rest'
        ? 'bg-[#2BB67D] text-white shadow-emerald-500/35'
        : (isFollow ? phase.color : selfMode.kind === 'work' ? 'work' : 'rest') === 'work'
          ? 'bg-[#F5B82E] text-[#1F2A2E] shadow-amber-500/35'
          : 'bg-[#6F8890] text-white';

  const checkpoints = isFollow ? checkpointsOf(phase) : [];
  const kernels = pomoKernels(todayData.pomodoros);
  const recentKernels = kernels.slice(-5).reverse();
  const onlinePassengers = roster.filter((p) => p.online);
  const activeTheme = getThemeMeta(settings.theme);
  const hasActiveGo = Boolean(activeGoSeq);
  const northStarShort = (todayData.plan.northStar || '').trim();

  return (
    <div className="space-y-4">
      {/* Theme Switcher Pill Bar */}
      <div className="flex items-center justify-between gap-2 overflow-x-auto pb-0.5">
        <div className="inline-flex items-center gap-1 p-1 rounded-2xl glass-card">
          {THEMES.map((th) => {
            const active = activeTheme.id === th.id;
            return (
              <button
                key={th.id}
                type="button"
                onClick={() => onChangeTheme(th.id)}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                  active
                    ? 'bg-[#1F2A2E] text-white shadow-sm'
                    : 'text-[#5C6B70] hover:bg-white/70 hover:text-[#1F2A2E]'
                }`}
              >
                <span>{th.emoji}</span>
                <span>{th.shortName}</span>
              </button>
            );
          })}
        </div>
        <span className="hidden sm:inline text-[11px] font-medium text-[#7A878C] shrink-0">
          {isRest ? activeTheme.restTag : activeTheme.workTag}
        </span>
      </div>

      {/* Main Visual Stage Card */}
      <div className="relative rounded-3xl overflow-hidden shadow-2xl border border-[#DFD4C0]/80 bg-[#1F2A2E]">
        {/* Animated Multi-Theme Dynamic Canvas Scene */}
        <DynamicScene
          theme={activeTheme.id}
          isRest={isRest}
          isWait={isFollow && phase.wait}
          progress={prog}
        />

        <div className="relative z-10 p-5 sm:p-7 flex flex-col justify-between min-h-[360px] sm:min-h-[410px]">
          {/* Top row: Track Progress Bar with 3 checkpoints + moving train */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs font-semibold text-white/95 drop-shadow">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/25 backdrop-blur-sm">
                {isFollow ? phase.timeBand : `自驾 · ${settings.workMin}/${settings.restMin}分`}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onToggleSound}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/25 hover:bg-black/40 backdrop-blur-sm transition cursor-pointer"
                  title={settings.soundOn ? '提示音已开' : '提示音已关'}
                >
                  {settings.soundOn ? <Volume2 className="w-3.5 h-3.5 text-amber-300" /> : <VolumeX className="w-3.5 h-3.5 text-white/60" />}
                  <span>{settings.soundOn ? '铃声开' : '静音'}</span>
                </button>
                <span className="px-2.5 py-1 rounded-full bg-black/25 backdrop-blur-sm">
                  {isFollow ? phase.band : selfMode.kind === 'work' ? '自驾专注中' : '自驾休息中'}
                </span>
              </div>
            </div>

            {/* Train + Progress Track */}
            <div className="relative pt-7 pb-1">
              {/* Moving Locomotive */}
              <div
                className="absolute top-0 -translate-x-1/2 transition-all duration-700 ease-out pointer-events-none select-none"
                style={{ left: `${Math.max(4, Math.min(96, prog * 100))}%` }}
              >
                <div className={`relative text-2xl drop-shadow-md ${!isRest && !phase.wait ? 'animate-train-bob' : ''}`}>
                  {isRest ? activeTheme.restEmoji : activeTheme.trainEmoji}
                  {isRest && (
                    <span className="absolute -top-2 -left-1 text-xs animate-steam opacity-80">💨</span>
                  )}
                </div>
              </div>

              {/* Track bar with head/tail red 3min zones when working */}
              <div className="relative h-3.5 rounded-full bg-white/25 backdrop-blur-sm overflow-hidden shadow-inner">
                {activeKind === 'work' && total >= 600 && (
                  <>
                    <div
                      className="absolute inset-y-0 left-0 bg-[#EE5B47]/55"
                      style={{ width: `${(180 / total) * 100}%` }}
                    />
                    <div
                      className="absolute inset-y-0 right-0 bg-[#EE5B47]/55"
                      style={{ width: `${(180 / total) * 100}%` }}
                    />
                  </>
                )}

                {/* Active fill */}
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    isRest ? activeTheme.accentBarRest : `bg-gradient-to-r ${activeTheme.accentBarWork}`
                  }`}
                  style={{ width: `${Math.max(2, prog * 100)}%` }}
                />

                {/* 3 checkpoint slashes */}
                {checkpoints.map((ck) => (
                  <div
                    key={ck.name}
                    title={ck.name}
                    className="absolute top-0 bottom-0 w-1 bg-white/90 -skew-x-12 shadow-sm"
                    style={{ left: `${ck.at * 100}%` }}
                  />
                ))}
              </div>

              <div className="flex justify-between text-[11px] font-medium text-white/85 mt-1 drop-shadow">
                <span>发车站</span>
                <span>{isRest ? '到站回血中' : activeKind === 'work' ? '头尾 3 分标红 · 三道检查点' : '等待发车'}</span>
                <span>终点站</span>
              </div>
            </div>
          </div>

          {/* Center Big Timer + Stage Sign */}
          <div className="my-auto py-4 text-center">
            <div
              className="tabular-nums text-7xl sm:text-8xl font-extrabold tracking-tight text-white drop-shadow-[0_6px_22px_rgba(0,0,0,0.42)] select-none leading-none"
            >
              {mmss(remaining)}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
              <span className={`px-4 py-1.5 rounded-full text-sm font-bold shadow-lg ${signClass}`}>
                {signText}
              </span>
              {isRest && (
                <button
                  type="button"
                  onClick={onOpenNourish}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/90 hover:bg-white text-[#1B4332] text-xs font-bold shadow-md animate-soft-pulse transition cursor-pointer"
                >
                  <Dices className="w-3.5 h-3.5" />
                  {restActivity ? `休息活动：${restActivity}` : '抽一个 5 分钟滋养活动'}
                </button>
              )}
            </div>

            <p className="mt-3 text-xs sm:text-sm text-white/95 font-medium drop-shadow max-w-lg mx-auto">
              {isRest
                ? restActivity
                  ? `🎲 本次休息抽签：${restActivity}`
                  : '到站啦，离开屏幕歇一会儿，点上方骰子抽个滋养活动'
                : currentIntent
                  ? `🎯 当前专注：#${activeGoSeq} ${currentIntent}`
                  : northStarShort
                    ? `🧭 今日北极星：${northStarShort.slice(0, 42)}${northStarShort.length > 42 ? '…' : ''}`
                    : isFollow
                      ? '节拍自动推进 · 坐下来做事时点下方「开始一颗番茄」'
                      : '自驾模式 · 点击下方开始按钮自由发车'}
            </p>
          </div>

          {/* Bottom live carriage companion strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-white/15">
            <button
              type="button"
              onClick={onOpenCarriages}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full glass-dark text-white text-xs hover:bg-black/45 transition cursor-pointer"
            >
              <Users className="w-3.5 h-3.5 text-amber-300" />
              {activeCarriage ? (
                <>
                  <span className="font-semibold">{activeCarriage.name}</span>
                  <span className="text-emerald-300 font-bold">· {onlinePassengers.length} 人在车上</span>
                  <span className="flex -space-x-1 ml-1">
                    {onlinePassengers.slice(0, 5).map((p) => (
                      <span key={p.userId} title={`${p.displayName}${p.intent ? `：${p.intent}` : ''}`}>
                        <UserAvatar
                          avatarUrl={p.avatarUrl}
                          avatarEmoji={p.avatarEmoji}
                          avatarColor={p.avatarColor}
                          name={p.displayName}
                          size="xs"
                          className="ring-1 ring-white/70"
                        />
                      </span>
                    ))}
                  </span>
                </>
              ) : (
                <span>未进入车厢 · 点此加入多人自习车厢</span>
              )}
            </button>

            <span className="text-xs font-semibold text-amber-200 drop-shadow">
              今日已种 🍅 {kernels.length} / {settings.dailyGoal} 颗
            </span>
          </div>
        </div>
      </div>

      {/* Action Controls Bar */}
      <div className="glass-card rounded-2xl p-4 space-y-3.5">
        <div className="flex flex-wrap items-center gap-2.5">
          {!isFollow && (
            <div className="flex items-center gap-1.5 mr-1">
              {!selfMode.running ? (
                <button
                  type="button"
                  onClick={onSelfStart}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#2BB67D] hover:brightness-105 text-white font-semibold text-sm shadow-sm cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  开始自驾
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onSelfPause}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-500 hover:brightness-105 text-white font-semibold text-sm shadow-sm cursor-pointer"
                >
                  <Square className="w-4 h-4 fill-current" />
                  暂停
                </button>
              )}
              <button
                type="button"
                onClick={onSelfReset}
                className="p-2.5 rounded-xl bg-[#F2EBE0] hover:bg-[#E8DEC9] text-[#5C6B70] cursor-pointer"
                title="重置计时"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Smart State-Driven Primary Action Button (no more confusing go/back/record buttons!) */}
          {hasActiveGo ? (
            <>
              <button
                type="button"
                onClick={() => onOpenPomo('back')}
                className="flex-1 min-w-[200px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-[#25363D] to-[#E85D4A] hover:brightness-105 text-white font-bold text-sm shadow-md transition cursor-pointer"
              >
                <Flag className="w-4 h-4 shrink-0" />
                <span className="truncate">
                  结束当前 #{activeGoSeq} 番茄{activeGoTime ? `（${activeGoTime} 开始）` : ''}
                </span>
              </button>
              <button
                type="button"
                onClick={() => onOpenPomo('stop')}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl bg-amber-100 hover:bg-amber-200/80 text-amber-900 font-semibold text-sm transition cursor-pointer"
                title="中途被打断，记录原因"
              >
                <Zap className="w-4 h-4 text-amber-600" />
                被打断
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onOpenPomo('go')}
                className="flex-1 min-w-[180px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#2BB67D] hover:bg-[#249E6C] text-white font-bold text-sm shadow-md transition cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current shrink-0" />
                开始一颗番茄
              </button>
              <button
                type="button"
                onClick={() => onOpenPomo('back')}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl bg-[#F3ECE0] hover:bg-[#E7DCC9] text-[#1F2A2E] font-semibold text-sm transition cursor-pointer"
                title="刚才忘记点开始？点这里直接补记一颗已完成的番茄"
              >
                <Plus className="w-4 h-4 text-[#E85D4A]" />
                直接补记一颗
              </button>
              <button
                type="button"
                onClick={() => onOpenPomo('stop')}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-3 rounded-xl bg-amber-100 hover:bg-amber-200/80 text-amber-900 font-semibold text-sm transition cursor-pointer"
                title="记录一次打断"
              >
                <Zap className="w-4 h-4 text-amber-600" />
                打断
              </button>
            </>
          )}
        </div>

        {/* Mode & Shift Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-[#ECE4D6]">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex p-1 rounded-xl bg-[#F3ECE0]">
              <button
                type="button"
                onClick={() => onToggleFollow(true)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  isFollow ? 'bg-white text-[#1F2A2E] shadow-sm' : 'text-[#6B777D]'
                }`}
              >
                固定时刻表
              </button>
              <button
                type="button"
                onClick={() => onToggleFollow(false)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  !isFollow ? 'bg-white text-[#1F2A2E] shadow-sm' : 'text-[#6B777D]'
                }`}
              >
                自驾番茄
              </button>
            </div>

            {isFollow && (
              <div className="inline-flex p-1 rounded-xl bg-[#F3ECE0]">
                <button
                  type="button"
                  onClick={() => onChangeShift('day')}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    (settings.shift || 'day') === 'day' ? 'bg-white text-amber-900 shadow-sm' : 'text-[#6B777D]'
                  }`}
                >
                  ☀️ 白昼 8:30–22:30
                </button>
                <button
                  type="button"
                  onClick={() => onChangeShift('night')}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    settings.shift === 'night' ? 'bg-[#1E293B] text-amber-200 shadow-sm' : 'text-[#6B777D]'
                  }`}
                >
                  🌙 夜班 23:30–7:30
                </button>
              </div>
            )}
          </div>
          <span className="text-[11px] text-[#7A878C]">
            {isFollow
              ? settings.shift === 'night'
                ? '期末通宵夜班车（13节+3段长休），保护身体别硬撑'
                : '发车/休息由外部节拍自动推进，记录权归你亲手确认'
              : `自驾每颗 ${settings.workMin} 分 · 休息 ${settings.restMin} 分`}
          </span>
        </div>

        {/* Mini recent kernels strip (always visible above the fold!) */}
        {recentKernels.length > 0 && (
          <div className="pt-2.5 border-t border-[#ECE4D6]">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-semibold text-[#5C6B70]">最近番茄（共 {kernels.length} 颗）</span>
              <span className="text-[11px] text-[#8A969B]">一 go 一 back 配对计为 1 颗</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {recentKernels.map((k) => {
                const done = Boolean(k.back);
                const content = kernelContent(k);
                return (
                  <div
                    key={`${k.seq}-${k.ts}`}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs border ${
                      done
                        ? 'bg-emerald-50/90 border-emerald-200/80 text-emerald-950'
                        : 'bg-amber-50/90 border-amber-200/80 text-amber-950'
                    }`}
                  >
                    <span className="font-bold">#{k.seq}</span>
                    <span className="text-[11px] opacity-75 tabular-nums">{kernelTime(k)}</span>
                    <span className="max-w-[160px] truncate">{content || (done ? '已完成' : '进行中...')}</span>
                    {done && <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-200/60 font-semibold">{kernelMinutes(k)}m</span>}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
