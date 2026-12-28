import type { NourishItem } from '../types';

// Library-friendly, silent, zero-awkwardness rest & micro-movement list (28 items)
export const LIBRARY_NOURISH_LIST: NourishItem[] = [
  // 5 分钟短休 · 安静放松（坐着就能做，完全不打扰旁人）
  { id: 'r1', cat: 'rest', dur: '5', name: '远眺窗外', desc: '把视线放到最远的树梢或天空，让眼睛歇一会儿', tip: '1 分钟' },
  { id: 'r2', cat: 'rest', dur: '5', name: '戴耳机听一首纯音乐', desc: '不刷手机，闭上眼完整听完一首轻音乐', tip: '1 首' },
  { id: 'r3', cat: 'rest', dur: '5', name: '慢慢喝几口温水', desc: '小口慢饮，感受水温，给大脑补点水', tip: '3–5 口' },
  { id: 'r4', cat: 'rest', dur: '5', name: '掌心搓热敷眼睛', desc: '双手搓热轻轻盖住双眼，放松眼周肌肉', tip: '3 次' },
  { id: 'r5', cat: 'rest', dur: '5', name: '轻揉太阳穴和眉骨', desc: '顺时针慢慢按压，释放紧绷感', tip: '30 秒' },
  { id: 'r6', cat: 'rest', dur: '5', name: '静静深呼吸 4-7-8', desc: '鼻吸 4 秒、屏息 7 秒、缓缓呼出 8 秒', tip: '3 轮' },
  { id: 'r7', cat: 'rest', dur: '5', name: '闭目养神什么也不想', desc: '把笔放下，背靠椅背放空自己', tip: '2 分钟' },
  { id: 'r8', cat: 'rest', dur: '5', name: '涂一点润唇膏或护手霜', desc: '照顾一下干燥的手和嘴唇，换个小节奏', tip: '1 次' },
  { id: 'r9', cat: 'rest', dur: '5', name: '看两页纸质闲书', desc: '不为了学习或考试，随手翻两页喜欢的书', tip: '2 页' },
  { id: 'r10', cat: 'rest', dur: '5', name: '悄悄把桌面摆整齐', desc: '理顺书本和笔袋，下一颗番茄启动更清爽', tip: '1 分钟' },
  { id: 'r11', cat: 'rest', dur: '5', name: '看看远处的绿植', desc: '把视线交给叶子或窗外绿意，缓解视觉疲劳', tip: '1 分钟' },
  { id: 'r12', cat: 'rest', dur: '5', name: '轻揉耳垂与耳廓', desc: '轻轻按揉耳朵，提神又完全没有动作幅度', tip: '30 秒' },

  // 5 分钟短休 · 图书馆微活动（坐姿或走廊，零尴尬）
  { id: 'm1', cat: 'move', dur: '5', name: '桌下悄悄转脚踝', desc: '久坐促进下肢血液循环，别人完全看不见', tip: '左右各 10 圈' },
  { id: 'm2', cat: 'move', dur: '5', name: '轻轻转手腕放松手指', desc: '写字敲键盘久了，把指尖和手腕松开', tip: '各 10 圈' },
  { id: 'm3', cat: 'move', dur: '5', name: '坐姿耸肩再沉肩', desc: '吸气抬肩、呼气猛然放下，松开僵硬斜方肌', tip: '5 次' },
  { id: 'm4', cat: 'move', dur: '5', name: '缓慢低头/左右侧颈', desc: '动作放慢、不甩头，轻轻拉长颈侧肌肉', tip: '各 15 秒' },
  { id: 'm5', cat: 'move', dur: '5', name: '坐姿无声踮脚尖', desc: '脚尖轻落地面、抬高脚跟，悄悄激活小腿', tip: '15 次' },
  { id: 'm6', cat: 'move', dur: '5', name: '双手交叉掌心反推', desc: '坐直往前轻轻推直手臂，拉伸上背部', tip: '15 秒' },
  { id: 'm7', cat: 'move', dur: '5', name: '起身去接杯温水', desc: '借着接水顺便走动一趟，重启身体状态', tip: '1 趟' },
  { id: 'm8', cat: 'move', dur: '5', name: '去洗手间洗把凉水脸', desc: '瞬间清醒，把脑子里的困意冲掉', tip: '1 次' },
  { id: 'm9', cat: 'move', dur: '5', name: '去走廊安静伸个懒腰', desc: '离开座位 2 分钟，舒展一下腰背', tip: '2–3 次' },

  // 30 分钟长休 · 彻底离屏回血
  { id: 'l1', cat: 'rest', dur: 'long', name: '下楼绕教学楼散步', desc: '离开图书馆，见点自然光和风，彻底换个脑子', tip: '15 分钟' },
  { id: 'l2', cat: 'rest', dur: 'long', name: '定闹钟趴桌小睡', desc: '只睡 15 分钟左右，醒来精神最好不头昏', tip: '15 分钟' },
  { id: 'l3', cat: 'rest', dur: 'long', name: '去买杯热饮慢慢喝', desc: '不边走边刷手机，专心享受一杯热饮', tip: '10 分钟' },
  { id: 'l4', cat: 'rest', dur: 'long', name: '在阳台/楼梯间晒太阳', desc: '站着吹吹风、眯会儿眼，很治愈', tip: '8 分钟' },
  { id: 'l5', cat: 'move', dur: 'long', name: '去空旷走廊舒展拉伸', desc: '拉一拉肩背、大腿后侧和小腿，释放久坐酸胀', tip: '8 分钟' },
  { id: 'l6', cat: 'rest', dur: 'long', name: '认真吃点小零食补能量', desc: '坚果、水果或面包，平稳补充精力', tip: '10 分钟' },
  { id: 'l7', cat: 'rest', dur: 'long', name: '看一章纸质闲书', desc: '给眼睛和注意力一个没有蓝光的假期', tip: '15 分钟' }
];
