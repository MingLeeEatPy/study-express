import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Dices,
  HelpCircle,
  Lock,
  Sparkles,
  TrainFront,
  X
} from 'lucide-react';

interface Props {
  open: boolean;
  onClose: (markSeen?: boolean) => void;
  onGoCarriages: () => void;
}

const STEPS = [
  {
    badge: '第 1 步 · 核心节奏',
    icon: TrainFront,
    iconBg: 'from-[#E85D4A] to-[#F59E0B]',
    title: '欢迎登上自习专列！',
    subtitle: '外部固定时刻表帮你按点发车，不用靠意志力硬启动',
    points: [
      '默认开启「跟随固定时刻表」（8:30–22:30，每节 25 分钟专注 + 5 分钟短休，午休/段间长休写死不挤占）。',
      '打开网页发现还有 5 分钟发车？静静等上课铃响就行，软件当列车长，你只管安心当乘客。',
      '想自己控制时长（如周末/熬夜），随时在舞台下方切换为「自驾番茄」。'
    ],
    tip: '进度条头尾 3 分钟标红（进入状态 / 收尾冲刺），中间三道斜线是轻提示检查点（可在账号设置里单独关闭）。'
  },
  {
    badge: '第 2 步 · 记一颗真番茄',
    icon: CheckCircle2,
    iconBg: 'from-[#2BB67D] to-[#10B981]',
    title: '节拍自动走，但记录由你亲手按',
    subtitle: '拒绝「挂机虚假繁荣」，每颗番茄先写意图再出发',
    points: [
      '真正坐下来做事时，点「▶ 上车 / go」，写一句这颗打算做什么（例如：高数第四章例题）。',
      '铃响到站后，点「◀ 到站 / back」，顺手记录完成情况、身心电量🔋与愉悦值😊。',
      '一 go 一 back 自动配对算作 1 颗完整番茄；如果中途被外界打断，点「⚡ 打断」如实记下即可。'
    ],
    tip: '到站留空会自动继承上车时写的意图，不用重复打字！'
  },
  {
    badge: '第 3 步 · 计划与复盘',
    icon: BookOpen,
    iconBg: 'from-[#3B82F6] to-[#6366F1]',
    title: '计划只写一遍，全天自动复用',
    subtitle: '右侧工作台集合了日计划、六段复盘与周/月规划',
    points: [
      '早上花 2 分钟写下今天的「北极星」，再点「今日专列时刻表」划掉有课/开会的格子，自动算出今天能种几颗。',
      '晚上打开「六段式日复盘」，点一下「带入今天完成的番茄」，轻松收尾不费力。',
      '所有历史记录自动沉淀在顶部「📖 乘车日志」，按月查看日历热力图和每天的番茄日记。'
    ],
    tip: '写完立刻云端同步：电脑上写计划，去图书馆打开 iPad 直接接力！'
  },
  {
    badge: '第 4 步 · 固定学习小组',
    icon: Lock,
    iconBg: 'from-[#F59E0B] to-[#D97706]',
    title: '和固定搭子一起上车互相督促',
    subtitle: '私密小组暗号防护，专注期静音防分心',
    points: [
      '点顶部「列车车厢」，在左侧输入朋友发你的「6 位邀请码 + 入组暗号」即可进入私人固定小组。',
      '进组后强烈建议点一下「⭐ 设为常驻」，以后每次打开网页默认自动登车！',
      '小组进度墙能看到大家今天各自完成了几颗番茄；看到搭子还没来，点「📣 喊上车」催学。'
    ],
    tip: '专注时段聊天框会自动开启静音护盾防分心，到站休息时自动解锁聊天！'
  },
  {
    badge: '第 5 步 · 隐藏彩蛋',
    icon: Sparkles,
    iconBg: 'from-[#8B5CF6] to-[#EC4899]',
    title: '5 套动态主题、滋养骰子与 iPad 小窗',
    subtitle: '让学习过程明亮、好玩、有仪式感',
    points: [
      '动态主题与专属音景：主舞台上方一键切换 晨光山谷 / 霍格沃茨 / 圣诞限定 / 练习室🏀 / 青绿山水，音效自动跟随切换（还支持上传自定义 MP3）。',
      '休息滋养站：到站短休不知道干嘛？点顶部「🎲 滋养站」投骰子，抽一个 5 分钟离屏回血小活动。',
      'iPad / 电脑悬浮小窗：用 iPad Safari 打开网址，点顶部「小窗」即可悬浮在 Notability / B 站网课上方！'
    ],
    tip: '随时可以点击顶部栏的「？指南」重新查看本说明。'
  }
];

export const OnboardingModal: React.FC<Props> = ({ open, onClose, onGoCarriages }) => {
  const [step, setStep] = useState(0);

  if (!open) return null;

  const current = STEPS[step];
  const Icon = current.icon;
  const isLast = step === STEPS.length - 1;

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-xl rounded-3xl bg-[#FFFDF8] border border-[#E6DCCB] shadow-2xl overflow-hidden">
        {/* Top Banner */}
        <div className={`px-6 py-5 bg-gradient-to-r ${current.iconBg} text-white relative`}>
          <button
            type="button"
            onClick={() => onClose(true)}
            className="absolute top-4 right-4 p-1.5 rounded-xl bg-black/15 hover:bg-black/25 text-white transition cursor-pointer"
            title="跳过引导"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-white/20 backdrop-blur-sm flex items-center justify-center shadow-inner">
              <Icon className="w-6 h-6 text-white" />
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-white/85">{current.badge}</div>
              <h3 className="text-lg sm:text-xl font-extrabold leading-tight mt-0.5">{current.title}</h3>
            </div>
          </div>
          <p className="text-xs sm:text-sm text-white/90 mt-2.5">{current.subtitle}</p>
        </div>

        {/* Body */}
        <div className="p-6 space-y-4">
          <ul className="space-y-3">
            {current.points.map((pt, i) => (
              <li key={i} className="flex items-start gap-2.5 text-xs sm:text-sm text-[#25363D] leading-relaxed">
                <span className="w-5 h-5 rounded-full bg-amber-100 text-amber-900 font-extrabold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                  {i + 1}
                </span>
                <span>{pt}</span>
              </li>
            ))}
          </ul>

          <div className="p-3.5 rounded-2xl bg-[#FAF6EE] border border-[#EAE0CF] text-xs text-[#5C6B70] flex items-start gap-2 leading-relaxed">
            <Dices className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <span>{current.tip}</span>
          </div>

          {step === 3 && (
            <button
              type="button"
              onClick={() => {
                onClose(true);
                onGoCarriages();
              }}
              className="w-full py-2.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 font-bold text-xs transition cursor-pointer"
            >
              🔒 先去「列车车厢」输入邀请码和暗号加入小组 →
            </button>
          )}
        </div>

        {/* Footer Controls */}
        <div className="px-6 py-4 bg-[#FAF6EE]/80 border-t border-[#EFE6D8] flex items-center justify-between gap-3">
          {/* Progress dots */}
          <div className="flex items-center gap-1.5">
            {STEPS.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setStep(idx)}
                className={`h-2 rounded-full transition-all cursor-pointer ${
                  idx === step ? 'w-6 bg-[#E85D4A]' : 'w-2 bg-[#D7CCBA] hover:bg-[#BFB29C]'
                }`}
                aria-label={`第 ${idx + 1} 步`}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            {step > 0 ? (
              <button
                type="button"
                onClick={() => setStep((s) => s - 1)}
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-white border border-[#E5DCCB] text-[#5C6B70] text-xs font-bold hover:bg-[#F3ECE0] cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> 上一步
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onClose(true)}
                className="px-3 py-2 rounded-xl text-xs font-semibold text-[#7A878C] hover:text-[#1F2A2E] cursor-pointer"
              >
                跳过
              </button>
            )}

            {!isLast ? (
              <button
                type="button"
                onClick={() => setStep((s) => s + 1)}
                className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-[#25363D] hover:bg-[#1A272C] text-white text-xs font-bold cursor-pointer"
              >
                下一步 <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onClose(true)}
                className="inline-flex items-center gap-1 px-5 py-2 rounded-xl bg-gradient-to-r from-[#E85D4A] to-[#F59E0B] hover:brightness-105 text-white text-xs font-bold shadow-sm cursor-pointer"
              >
                <HelpCircle className="w-3.5 h-3.5" /> 明白了，开始发车！
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
