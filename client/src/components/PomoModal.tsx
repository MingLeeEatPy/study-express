import React, { useEffect, useState } from 'react';
import { Check, Copy, X } from 'lucide-react';
import { pad } from '../lib/schedule';
import type { ActionItem } from '../types';

interface Props {
  open: boolean;
  initialType: 'go' | 'back' | 'stop';
  seqNumber: number;
  defaultIntent: string;
  actions: ActionItem[];
  onClose: () => void;
  onSubmit: (payload: {
    type: 'go' | 'back' | 'stop';
    time: string;
    intent: string;
    energy: number;
    mood: number;
    actionIndex: number;
    broadcastToCarriage: boolean;
    broadcastIntent: boolean;
    didCopy: boolean;
  }) => void;
}

export const PomoModal: React.FC<Props> = ({
  open,
  initialType,
  seqNumber,
  defaultIntent,
  actions,
  onClose,
  onSubmit
}) => {
  const [type, setType] = useState<'go' | 'back' | 'stop'>(initialType);
  const [time, setTime] = useState('');
  const [intent, setIntent] = useState('');
  const [energy, setEnergy] = useState(6);
  const [mood, setMood] = useState(6);
  const [actionIndex, setActionIndex] = useState(-1);
  const [broadcastToCarriage, setBroadcastToCarriage] = useState(() => localStorage.getItem('tt_pomo_broadcast') !== '0');
  const [broadcastIntent, setBroadcastIntent] = useState(() => localStorage.getItem('tt_pomo_broadcast_intent') !== '0');
  const [autoCopy, setAutoCopy] = useState(() => localStorage.getItem('tt_pomo_autocopy') !== '0');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    const now = new Date();
    setType(initialType);
    setTime(`${pad(now.getHours())}:${pad(now.getMinutes())}`);
    setIntent(initialType === 'back' ? defaultIntent : '');
    setEnergy(6);
    setMood(6);
    setActionIndex(-1);
    setCopied(false);
  }, [open, initialType, defaultIntent]);

  if (!open) return null;

  const copyPreview =
    type === 'stop'
      ? `⚡ 打断：${intent || '走神/外部打断'}`
      : `${seqNumber}-${type}，${intent || (type === 'go' ? '专注学习' : '完成')}`;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    let didCopy = false;
    if (autoCopy) {
      navigator.clipboard?.writeText(copyPreview).catch(() => {});
      setCopied(true);
      didCopy = true;
    }
    onSubmit({
      type,
      time,
      intent: intent.trim(),
      energy,
      mood,
      actionIndex,
      broadcastToCarriage,
      broadcastIntent,
      didCopy
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-3xl bg-[#FFFDF8] border border-[#E6DCCB] shadow-2xl overflow-hidden">
        <div className="px-6 py-4 bg-gradient-to-r from-amber-50 to-orange-50/70 border-b border-[#EFE6D8] flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-[#1F2A2E]">
              🍅 记一笔番茄 · 第 {seqNumber} 颗
            </h3>
            <p className="text-xs text-[#6B777D] mt-0.5">
              先觉察此刻身心状态，再带着清晰意图出发
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-black/5 text-[#6B777D] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Type selector */}
          <div className="grid grid-cols-3 gap-2 p-1 rounded-2xl bg-[#F3ECE0]">
            {[
              { id: 'go', label: '▶ 开始番茄', active: 'bg-[#2BB67D] text-white' },
              { id: 'back', label: '✓ 结束完成', active: 'bg-[#25363D] text-white' },
              { id: 'stop', label: '⚡ 被打断', active: 'bg-amber-500 text-white' }
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setType(item.id as 'go' | 'back' | 'stop')}
                className={`py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                  type === item.id ? `${item.active} shadow-sm` : 'text-[#5C6B70] hover:text-[#1F2A2E]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#5C6B70] mb-1">时间</label>
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white border border-[#E5DCCB] text-sm tabular-nums outline-none focus:border-amber-500"
              />
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-semibold text-[#5C6B70] mb-1">关联今日行动（可选）</label>
              <select
                value={actionIndex}
                onChange={(e) => {
                  const idx = Number(e.target.value);
                  setActionIndex(idx);
                  if (idx >= 0 && actions[idx] && !intent) {
                    setIntent(actions[idx].text);
                  }
                }}
                className="w-full px-3 py-2 rounded-xl bg-white border border-[#E5DCCB] text-sm outline-none focus:border-amber-500"
              >
                <option value={-1}>不关联特定行动</option>
                {actions.map((a, i) => (
                  <option key={i} value={i}>
                    {a.text || `行动 #${i + 1}`}（{a.actual}/{a.est || '?'}）
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#5C6B70] mb-1">
              {type === 'go' ? '这颗番茄打算做什么？（意图）' : type === 'back' ? '实际完成了什么？（留空自动继承 go 意图）' : '发生了什么打断？'}
            </label>
            <textarea
              rows={3}
              autoFocus
              value={intent}
              onChange={(e) => setIntent(e.target.value)}
              placeholder={
                type === 'go'
                  ? '例如：高数微分方程基础课 + 2 道讲义题'
                  : type === 'back'
                    ? '写一句小收获或停在哪里...'
                    : '例如：临时接电话 / 走神刷了手机'
              }
              className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E5DCCB] text-sm outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-100 resize-none"
            />
          </div>

          {/* Energy & Mood 1-10 mindful selectors with clear range guides */}
          {(() => {
            const energyMeta =
              energy <= 3
                ? { label: '很累 · 建议先休息', cls: 'text-rose-700 bg-rose-100', btn: 'bg-rose-500 text-white shadow-sm scale-105', fill: 'bg-rose-100 text-rose-800' }
                : energy <= 5
                  ? { label: '略疲惫 · 做轻量任务', cls: 'text-amber-800 bg-amber-100', btn: 'bg-amber-500 text-white shadow-sm scale-105', fill: 'bg-amber-100 text-amber-800' }
                  : energy <= 7
                    ? { label: '平稳 · 按部就班推进', cls: 'text-emerald-800 bg-emerald-100', btn: 'bg-emerald-500 text-white shadow-sm scale-105', fill: 'bg-emerald-100 text-emerald-800' }
                    : { label: '充沛 · 适合啃硬骨头', cls: 'text-teal-800 bg-teal-100', btn: 'bg-teal-600 text-white shadow-sm scale-105', fill: 'bg-teal-100 text-teal-800' };

            const moodMeta =
              mood <= 3
                ? { label: '低落/烦躁 · 温柔一点', cls: 'text-rose-700 bg-rose-100', btn: 'bg-rose-500 text-white shadow-sm scale-105', fill: 'bg-rose-100 text-rose-800' }
                : mood <= 5
                  ? { label: '平淡/抗拒 · 先启动5分钟', cls: 'text-amber-800 bg-amber-100', btn: 'bg-amber-500 text-white shadow-sm scale-105', fill: 'bg-amber-100 text-amber-800' }
                  : mood <= 7
                    ? { label: '舒适平静 · 稳定专注', cls: 'text-emerald-800 bg-emerald-100', btn: 'bg-emerald-500 text-white shadow-sm scale-105', fill: 'bg-emerald-100 text-emerald-800' }
                    : { label: '轻盈愉悦 · 状态超棒', cls: 'text-orange-800 bg-orange-100', btn: 'bg-orange-500 text-white shadow-sm scale-105', fill: 'bg-orange-100 text-orange-800' };

            return (
              <div className="space-y-3 p-3.5 rounded-2xl bg-[#FAF6EE] border border-[#EFE6D8]">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#5C6B70]">
                    <span>🔋 身心电量</span>
                    <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${energyMeta.cls}`}>
                      {energy} / 10 · {energyMeta.label}
                    </span>
                  </div>
                  <div className="grid grid-cols-10 gap-1">
                    {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setEnergy(n)}
                        className={`h-8 rounded-lg text-xs font-bold transition cursor-pointer ${
                          energy === n
                            ? energyMeta.btn
                            : n <= energy
                              ? energyMeta.fill
                              : 'bg-white text-[#8A969B] border border-[#EAE1D2]'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                  <div className="flex justify-between text-[10px] text-[#8A969B] px-0.5">
                    <span>1–3 很累/去休息</span>
                    <span>4–5 略累/轻量</span>
                    <span>6–7 平稳</span>
                    <span>8–10 充沛/攻坚</span>
                  </div>

                  {energy <= 3 && (
                    <div className="mt-2 p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-[11px] text-rose-900 flex flex-wrap items-center justify-between gap-2">
                      <span>🌿 此刻电量过低，硬撑容易低效烦躁，建议先歇一个番茄回血。</span>
                      {type === 'go' && (
                        <button
                          type="button"
                          onClick={() => setIntent('先休息一颗番茄回血（闭目/散步/喝水）')}
                          className="px-2.5 py-1 rounded-lg bg-rose-500 hover:bg-rose-600 text-white font-bold shrink-0 cursor-pointer"
                        >
                          设为休息番茄
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div className="space-y-1.5 pt-2 border-t border-[#EAE0CF]">
                  <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#5C6B70]">
                    <span>😊 愉悦值</span>
                    <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${moodMeta.cls}`}>
                      {mood} / 10 · {moodMeta.label}
                    </span>
                  </div>
                  <div className="grid grid-cols-10 gap-1">
                    {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setMood(n)}
                        className={`h-8 rounded-lg text-xs font-bold transition cursor-pointer ${
                          mood === n
                            ? moodMeta.btn
                            : n <= mood
                              ? moodMeta.fill
                              : 'bg-white text-[#8A969B] border border-[#EAE1D2]'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                  <div className="flex justify-between text-[10px] text-[#8A969B] px-0.5">
                    <span>1–3 低落/焦虑</span>
                    <span>4–5 平淡/抗拒</span>
                    <span>6–7 平静</span>
                    <span>8–10 愉悦享受</span>
                  </div>
                </div>
              </div>
            );
          })()}

          <div className="p-3 rounded-2xl bg-[#FAF6EE] border border-[#EFE6D8] space-y-2 text-xs text-[#5C6B70]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 cursor-pointer select-none font-medium">
                <input
                  type="checkbox"
                  checked={broadcastToCarriage}
                  onChange={(e) => {
                    const v = e.target.checked;
                    setBroadcastToCarriage(v);
                    localStorage.setItem('tt_pomo_broadcast', v ? '1' : '0');
                  }}
                  className="rounded accent-amber-500 w-4 h-4"
                />
                <span>发车时在车厢聊天区播报</span>
              </label>

              {broadcastToCarriage && (
                <label className="inline-flex items-center gap-1.5 cursor-pointer select-none text-[11px]">
                  <input
                    type="checkbox"
                    checked={broadcastIntent}
                    onChange={(e) => {
                      const v = e.target.checked;
                      setBroadcastIntent(v);
                      localStorage.setItem('tt_pomo_broadcast_intent', v ? '1' : '0');
                    }}
                    className="rounded accent-emerald-600 w-3.5 h-3.5"
                  />
                  <span>同时打出我的意图</span>
                </label>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-[#EAE0CF]">
              <label className="inline-flex items-center gap-1.5 cursor-pointer select-none text-[11px]">
                <input
                  type="checkbox"
                  checked={autoCopy}
                  onChange={(e) => {
                    const v = e.target.checked;
                    setAutoCopy(v);
                    localStorage.setItem('tt_pomo_autocopy', v ? '1' : '0');
                  }}
                  className="rounded accent-amber-500 w-3.5 h-3.5"
                />
                <span className="inline-flex items-center gap-1">
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  提交自动复制：
                </span>
              </label>
              <span className="text-[11px] font-mono text-[#7A878C] truncate max-w-[230px]" title={copyPreview}>
                “{copyPreview}”
              </span>
            </div>
          </div>

          <div className="flex gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-[#F3ECE0] hover:bg-[#E9DFCE] text-[#5C6B70] font-semibold text-sm cursor-pointer"
            >
              取消
            </button>
            <button
              type="submit"
              className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-[#E85D4A] to-[#F59E0B] hover:brightness-105 text-white font-bold text-sm shadow-md cursor-pointer"
            >
              {type === 'go' ? '确认开始' : type === 'back' ? '确认完成并记账' : '记录打断'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
