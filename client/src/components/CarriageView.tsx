import React, { useState } from 'react';
import {
  BellRing,
  Check,
  Copy,
  Flame,
  Globe,
  KeyRound,
  Lock,
  LogOut,
  Plus,
  Send,
  Shield,
  Sparkles,
  Star,
  TrainFront,
  Users
} from 'lucide-react';
import { api } from '../lib/api';
import { UserAvatar } from './UserAvatar';
import type { CarriageMessage, CarriageSummary, Passenger, User } from '../types';

const STATUS_META: Record<Passenger['status'], { label: string; cls: string }> = {
  focus: { label: '专注中', cls: 'bg-amber-100 text-amber-900 border-amber-200' },
  short: { label: '短休中', cls: 'bg-emerald-100 text-emerald-900 border-emerald-200' },
  long: { label: '长休回血', cls: 'bg-teal-100 text-teal-900 border-teal-200' },
  wait: { label: '候车中', cls: 'bg-slate-100 text-slate-700 border-slate-200' },
  self: { label: '自驾专注', cls: 'bg-orange-100 text-orange-900 border-orange-200' },
  offline: { label: '暂离车厢', cls: 'bg-stone-100 text-stone-500 border-stone-200' }
};

const QUICK_CHEERS = [
  '👏 一起加油，稳住这一颗！',
  '☕ 到站记得喝口水、远眺窗外',
  '🍅 番茄发车啦，专注冲刺！',
  '🎉 恭喜完成一颗番茄！'
];

interface Props {
  user: User;
  carriages: CarriageSummary[];
  activeCarriage: CarriageSummary | null;
  pinnedCarriageId: string | null;
  roster: Passenger[];
  messages: CarriageMessage[];
  isWorking: boolean;
  onPinCarriage: (carriageId: string | null) => void;
  onRefreshList: () => Promise<void>;
  onSelectCarriage: (carriageId: string) => Promise<void>;
  onLeaveCarriage: (carriageId: string) => Promise<void>;
  onNotify: (msg: string) => void;
}

export const CarriageView: React.FC<Props> = ({
  user,
  carriages,
  activeCarriage,
  pinnedCarriageId,
  roster,
  messages,
  isWorking,
  onPinCarriage,
  onRefreshList,
  onSelectCarriage,
  onLeaveCarriage,
  onNotify
}) => {
  const [lobbyTab, setLobbyTab] = useState<'private' | 'public'>('private');
  const [joinCode, setJoinCode] = useState('');
  const [joinPasscode, setJoinPasscode] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newPublic, setNewPublic] = useState(false);
  const [newPasscode, setNewPasscode] = useState('');
  const [chatText, setChatText] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const privateGroups = carriages.filter((c) => !c.isPublic);
  const publicRooms = carriages.filter((c) => c.isPublic);
  const displayedList = lobbyTab === 'private' ? privateGroups : publicRooms;

  const handleJoinByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    setError('');
    setBusy(true);
    try {
      const res = await api.joinCarriage({ code: joinCode.trim(), passcode: joinPasscode.trim() });
      setJoinCode('');
      setJoinPasscode('');
      await onRefreshList();
      await onSelectCarriage(res.carriageId);
      onNotify('🚂 已成功登车入座！');
    } catch (err) {
      setError(err instanceof Error ? err.message : '加入失败');
    } finally {
      setBusy(false);
    }
  };

  const handleJoinRoom = async (carriageId: string) => {
    setError('');
    setBusy(true);
    try {
      await api.joinCarriage({ carriageId });
      await onRefreshList();
      await onSelectCarriage(carriageId);
    } catch (err) {
      setError(err instanceof Error ? err.message : '上车失败');
    } finally {
      setBusy(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    if (!newPublic && !newPasscode.trim()) {
      setError('私人固定小组请设置一个入组暗号（防止陌生人误入）');
      return;
    }
    setError('');
    setBusy(true);
    try {
      const res = await api.createCarriage({
        name: newName.trim(),
        description: newDesc.trim(),
        isPublic: newPublic,
        passcode: newPublic ? '' : newPasscode.trim()
      });
      setShowCreate(false);
      setNewName('');
      setNewDesc('');
      setNewPasscode('');
      setLobbyTab(newPublic ? 'public' : 'private');
      await onRefreshList();
      await onSelectCarriage(res.carriage.id);
      if (!newPublic) onPinCarriage(res.carriage.id);
      onNotify(newPublic ? '公开车厢已发车！' : '🔒 私密固定学习小组已建立并设为常驻！');
    } catch (err) {
      setError(err instanceof Error ? err.message : '创建失败');
    } finally {
      setBusy(false);
    }
  };

  const sendMsg = async (type: 'chat' | 'cheer' | 'nudge', content: string) => {
    if (!activeCarriage || !content.trim()) return;
    try {
      await api.sendCarriageMessage(activeCarriage.id, type, content.trim());
      if (type === 'chat') setChatText('');
    } catch (err) {
      setError(err instanceof Error ? err.message : '发送失败');
    }
  };

  const handleNudge = async (target: Passenger) => {
    if (!activeCarriage) return;
    await sendMsg('nudge', `📣 喊 @${target.displayName} 上车啦！自习专列已经发车，快来一起专注～`);
    const url = `${window.location.origin}${window.location.pathname}`;
    const wechatText = `🚂 自习专列发车啦！我在「${activeCarriage.name}」等你上车一起种番茄 👉 ${url}`;
    navigator.clipboard?.writeText(wechatText).catch(() => {});
    onNotify(`📣 已向 ${target.displayName} 发送催上车提醒，并已复制微信催学文案！`);
  };

  const handleCheerBuddy = async (target: Passenger) => {
    if (!activeCarriage) return;
    await sendMsg('cheer', `👏 给 ${target.displayName} 鼓掌加油！（今日已完成 ${target.todayDone} 颗 🍅）`);
    onNotify(`已给 ${target.displayName} 点赞加油！`);
  };

  const copyInvite = (c: CarriageSummary) => {
    const url = `${window.location.origin}${window.location.pathname}`;
    const text = c.isPublic
      ? `🚂 来「${c.name}」一起番茄自习吧！\n网址：${url}\n邀请码：${c.code}`
      : `🔒 邀请你加入我们的私密固定学习小组「${c.name}」！\n网址：${url}\n6位邀请码：${c.code}\n（入组暗号请私聊找我拿）`;
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedCode(true);
    onNotify('已复制邀请信息，可直接粘贴发给朋友！');
    setTimeout(() => setCopiedCode(false), 1800);
  };

  const onlineCount = roster.filter((p) => p.online).length;
  const isPinned = Boolean(activeCarriage && pinnedCarriageId === activeCarriage.id);
  const sortedByProgress = [...roster].sort((a, b) => b.todayDone - a.todayDone || (b.online ? 1 : 0) - (a.online ? 1 : 0));

  return (
    <div className="grid lg:grid-cols-12 gap-5">
      {/* Left column: Private Study Groups vs Public Carriages */}
      <div className="lg:col-span-4 space-y-4">
        <div className="glass-card rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#1F2A2E] flex items-center gap-2">
              <TrainFront className="w-5 h-5 text-[#E85D4A]" />
              车厢与学习小组
            </h2>
            <button
              type="button"
              onClick={() => setShowCreate((v) => !v)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#E85D4A] hover:bg-[#D44E3C] text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              新建
            </button>
          </div>

          {/* Join by invite code + optional private passcode */}
          <form onSubmit={handleJoinByCode} className="p-3 rounded-2xl bg-[#FAF6EE] border border-[#EAE0CF] space-y-2">
            <div className="text-[11px] font-bold text-[#5C6B70]">凭邀请码加入小组 / 车厢</div>
            <div className="flex gap-1.5">
              <div className="relative flex-1">
                <KeyRound className="w-3.5 h-3.5 text-[#8C989D] absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="6位码"
                  className="w-full pl-8 pr-2 py-2 rounded-xl bg-white border border-[#E5DCCB] text-xs font-mono uppercase outline-none focus:border-amber-500"
                />
              </div>
              <div className="relative flex-1">
                <Lock className="w-3.5 h-3.5 text-[#8C989D] absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={joinPasscode}
                  onChange={(e) => setJoinPasscode(e.target.value)}
                  placeholder="暗号(私密必填)"
                  className="w-full pl-8 pr-2 py-2 rounded-xl bg-white border border-[#E5DCCB] text-xs outline-none focus:border-amber-500"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2 rounded-xl bg-[#25363D] hover:bg-[#1A272C] text-white text-xs font-semibold cursor-pointer"
            >
              验证并上车
            </button>
          </form>

          {showCreate && (
            <form onSubmit={handleCreate} className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200/80 space-y-2.5">
              <div className="text-xs font-bold text-[#1F2A2E]">新建学习小组 / 车厢</div>
              {/* Type toggle */}
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-white border border-[#E5DCCB]">
                <button
                  type="button"
                  onClick={() => setNewPublic(false)}
                  className={`py-1.5 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer ${
                    !newPublic ? 'bg-[#1F2A2E] text-white' : 'text-[#5C6B70]'
                  }`}
                >
                  <Lock className="w-3 h-3" /> 私人固定小组
                </button>
                <button
                  type="button"
                  onClick={() => setNewPublic(true)}
                  className={`py-1.5 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer ${
                    newPublic ? 'bg-[#2BB67D] text-white' : 'text-[#5C6B70]'
                  }`}
                >
                  <Globe className="w-3 h-3" /> 公开自习车厢
                </button>
              </div>

              <input
                type="text"
                required
                maxLength={30}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder={!newPublic ? '小组名，例如：转专业冲刺 4 人小队' : '车厢名，例如：晨光 1 号自习车厢'}
                className="w-full px-3 py-2 rounded-xl bg-white border border-[#E5DCCB] text-xs outline-none focus:border-amber-500"
              />
              {!newPublic && (
                <input
                  type="text"
                  required
                  maxLength={32}
                  value={newPasscode}
                  onChange={(e) => setNewPasscode(e.target.value)}
                  placeholder="设置入组暗号/密码（如：2027必上岸，防陌生人）"
                  className="w-full px-3 py-2 rounded-xl bg-white border border-amber-300 text-xs outline-none focus:border-amber-500"
                />
              )}
              <input
                type="text"
                maxLength={120}
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="小组公约或公告（可选）"
                className="w-full px-3 py-2 rounded-xl bg-white border border-[#E5DCCB] text-xs outline-none focus:border-amber-500"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="px-3 py-1.5 rounded-lg text-xs text-[#6B777D] hover:bg-black/5 cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-1.5 rounded-lg bg-[#E85D4A] text-white text-xs font-bold cursor-pointer"
                >
                  确认创建
                </button>
              </div>
            </form>
          )}

          {error && (
            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">{error}</div>
          )}

          {/* Split tabs: Private Study Groups vs Public Carriages */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-[#F3ECE0]">
            <button
              type="button"
              onClick={() => setLobbyTab('private')}
              className={`py-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer ${
                lobbyTab === 'private' ? 'bg-white text-[#1F2A2E] shadow-xs' : 'text-[#6B777D]'
              }`}
            >
              <Lock className="w-3.5 h-3.5 text-amber-600" />
              固定小组 ({privateGroups.length})
            </button>
            <button
              type="button"
              onClick={() => setLobbyTab('public')}
              className={`py-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer ${
                lobbyTab === 'public' ? 'bg-white text-[#1F2A2E] shadow-xs' : 'text-[#6B777D]'
              }`}
            >
              <Globe className="w-3.5 h-3.5 text-emerald-600" />
              公开车厢 ({publicRooms.length})
            </button>
          </div>

          {/* Carriage list */}
          <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
            {displayedList.length === 0 ? (
              <div className="p-5 rounded-2xl bg-[#FAF6EE] border border-dashed border-[#E2D8C7] text-center text-xs text-[#7A878C] space-y-1">
                {lobbyTab === 'private' ? (
                  <>
                    <div className="font-bold text-[#5C6B70]">还没有私人固定学习小组</div>
                    <p>点右上角「新建 → 私人固定小组」，设置暗号，只邀熟人搭子上车！</p>
                  </>
                ) : (
                  <div>暂无公开车厢，点右上角新建一个吧</div>
                )}
              </div>
            ) : (
              displayedList.map((c) => {
                const selected = activeCarriage?.id === c.id;
                const pinned = pinnedCarriageId === c.id;
                return (
                  <div
                    key={c.id}
                    onClick={() => (c.isMember ? onSelectCarriage(c.id) : handleJoinRoom(c.id))}
                    className={`p-3.5 rounded-2xl border transition cursor-pointer ${
                      selected
                        ? 'bg-amber-50/90 border-amber-400 shadow-sm'
                        : 'bg-white/80 border-[#EAE1D2] hover:border-amber-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-[#1F2A2E] flex items-center gap-1.5 flex-wrap">
                          {!c.isPublic && <Lock className="w-3.5 h-3.5 text-amber-600 shrink-0" />}
                          <span className="truncate">{c.name}</span>
                          {pinned && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-200/80 text-amber-950 font-bold">
                              常驻
                            </span>
                          )}
                        </div>
                        {c.description && <p className="text-xs text-[#6B777D] mt-0.5 line-clamp-2">{c.description}</p>}
                      </div>
                      <span className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                        {c.onlineCount} 在线
                      </span>
                    </div>
                    <div className="mt-2.5 flex items-center justify-between text-[11px] text-[#7A878C]">
                      <span>发起：{c.hostEmoji} {c.hostName}</span>
                      <span>{c.memberCount} 人 · 码 {c.code}</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Right column: Active Group Progress Wall + Seats + Focus-Shielded Feed */}
      <div className="lg:col-span-8 space-y-4">
        {activeCarriage ? (
          <>
            {/* Header + Pin + Invite */}
            <div className="glass-card rounded-3xl p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    {!activeCarriage.isPublic ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[11px] font-bold">
                        <Lock className="w-3 h-3" /> 私密固定小组
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-100 text-sky-900 text-[11px] font-bold">
                        <Globe className="w-3 h-3" /> 公开车厢
                      </span>
                    )}
                    <h2 className="text-xl font-bold text-[#1F2A2E]">{activeCarriage.name}</h2>
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
                      {onlineCount} 人在线
                    </span>
                  </div>
                  <p className="text-xs text-[#6B777D] mt-1">
                    {activeCarriage.description || '固定搭子互相督促，专注时零打扰，休息时互相打气'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onPinCarriage(isPinned ? null : activeCarriage.id)}
                    className={`inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                      isPinned
                        ? 'bg-amber-400/90 border-amber-500 text-[#1F2A2E]'
                        : 'bg-white border-[#E5DCCB] text-[#5C6B70] hover:border-amber-400'
                    }`}
                    title="设为常驻后，每次打开网页默认自动上这趟车"
                  >
                    <Star className={`w-3.5 h-3.5 ${isPinned ? 'fill-current' : ''}`} />
                    {isPinned ? '已设为常驻' : '设为常驻'}
                  </button>

                  <button
                    type="button"
                    onClick={() => copyInvite(activeCarriage)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-xs font-mono font-bold cursor-pointer"
                  >
                    {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    邀请码 {activeCarriage.code}
                  </button>

                  <button
                    type="button"
                    onClick={() => onLeaveCarriage(activeCarriage.id)}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#F3ECE0] hover:bg-rose-50 hover:text-rose-700 text-[#5C6B70] text-xs font-semibold cursor-pointer"
                    title="退出该小组/车厢"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    退出
                  </button>
                </div>
              </div>

              {/* Study Group Daily Progress Wall & Buddy Accountability */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#5C6B70] flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-amber-600" />
                    小组今日进度墙与搭子督学（共 {roster.length} 人）
                  </h3>
                  <span className="text-[11px] text-[#8A969B]">按今日完成颗数排序 · 离座也可喊上车</span>
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  {sortedByProgress.map((p) => {
                    const st = STATUS_META[p.status] || STATUS_META.offline;
                    const isMe = p.userId === user.id;
                    const goal = p.dailyGoal || 12;
                    const pct = Math.min(100, Math.round((p.todayDone / Math.max(1, goal)) * 100));
                    const reached = p.todayDone >= goal;

                    return (
                      <div
                        key={p.userId}
                        className={`p-4 rounded-2xl border transition space-y-2.5 ${
                          p.online
                            ? 'bg-white border-[#E4D9C6] shadow-sm'
                            : 'bg-[#F8F4EC]/75 border-[#ECE4D6]'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div className="relative">
                            <UserAvatar
                              avatarUrl={p.avatarUrl}
                              avatarEmoji={p.avatarEmoji}
                              avatarColor={p.avatarColor}
                              name={p.displayName}
                              size="lg"
                            />
                            <span
                              className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-white ${
                                p.online ? 'bg-emerald-500' : 'bg-stone-300'
                              }`}
                            />
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-bold text-sm text-[#1F2A2E] truncate">{p.displayName}</span>
                              {isMe && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold">我</span>
                              )}
                              {(p.streak || 0) > 0 && (
                                <span className="inline-flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded bg-orange-50 text-orange-700 font-bold">
                                  <Flame className="w-2.5 h-2.5" /> {p.streak}天
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5 mt-1">
                              <span className="text-[11px] text-[#8A969B]">#{p.seatNo} 座</span>
                              <span className={`text-[10px] px-1.5 py-0.5 rounded-full border font-semibold ${st.cls}`}>
                                {st.label}
                              </span>
                            </div>
                          </div>

                          {/* Quick Accountability Action */}
                          {!isMe && (
                            <div>
                              {!p.online || p.todayDone === 0 ? (
                                <button
                                  type="button"
                                  onClick={() => handleNudge(p)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 text-[11px] font-bold transition cursor-pointer"
                                  title="发送催上车提醒并复制微信催学文案"
                                >
                                  <BellRing className="w-3.5 h-3.5" /> 喊上车
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleCheerBuddy(p)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[11px] font-bold border border-emerald-200 transition cursor-pointer"
                                  title="无声鼓掌加油"
                                >
                                  👏 加油
                                </button>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Daily Goal Progress Bar */}
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-[#5C6B70] truncate max-w-[190px]" title={p.intent || ''}>
                              {p.intent ? `🎯 ${p.intent}` : p.online ? '安静专注中...' : '今天还没发车'}
                            </span>
                            <span className={`font-extrabold tabular-nums ${reached ? 'text-emerald-700' : 'text-[#E85D4A]'}`}>
                              🍅 {p.todayDone} / {goal} {reached ? '✓' : ''}
                            </span>
                          </div>
                          <div className="h-2 rounded-full bg-[#EFE7DA] overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-500 ${
                                reached ? 'bg-emerald-500' : 'bg-gradient-to-r from-amber-400 to-[#E85D4A]'
                              }`}
                              style={{ width: `${Math.max(p.todayDone > 0 ? 6 : 0, pct)}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Silent Cheers + Focus-Time Shielded Carriage Feed */}
            <div className="glass-card rounded-3xl p-5 space-y-3.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#1F2A2E] flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-amber-500" />
                  小组同行动态 · 轻量督学
                </h3>
                {isWorking ? (
                  <span className="inline-flex items-center gap-1 text-[11px] px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-900 font-semibold">
                    <Shield className="w-3 h-3" /> 专注期静音护盾已开
                  </span>
                ) : (
                  <span className="text-[11px] text-emerald-700 font-semibold">☕ 休息时段 · 可自由交流</span>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                {QUICK_CHEERS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => sendMsg('cheer', c)}
                    className="px-3 py-1.5 rounded-full bg-amber-50 hover:bg-amber-100 border border-amber-200/80 text-amber-900 text-xs font-medium transition cursor-pointer"
                  >
                    {c}
                  </button>
                ))}
              </div>

              <div className="h-52 overflow-y-auto rounded-2xl bg-[#FAF6EE] border border-[#EFE6D8] p-3.5 space-y-2">
                {messages.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs text-[#8A969B]">
                    小组很安静，记一颗番茄或给搭子发句加油就会出现在这里
                  </div>
                ) : (
                  messages.map((m) => (
                    <div
                      key={m.id}
                      className={`flex items-start gap-2 text-xs px-2 py-1 rounded-xl ${
                        m.type === 'nudge' ? 'bg-amber-100/75 border border-amber-200/80' : ''
                      }`}
                    >
                      <UserAvatar
                        avatarUrl={m.avatarUrl}
                        avatarEmoji={m.avatarEmoji}
                        avatarColor={m.avatarColor}
                        name={m.displayName}
                        size="sm"
                        className="mt-0.5"
                      />
                      <div className="min-w-0 flex-1">
                        <span className="font-bold text-[#1F2A2E] mr-1.5">{m.displayName}</span>
                        <span
                          className={
                            m.type === 'system'
                              ? 'text-[#7A878C]'
                              : m.type === 'nudge'
                                ? 'text-amber-950 font-semibold'
                                : m.type === 'pomo_event'
                                  ? 'text-emerald-800 font-medium'
                                  : 'text-[#2F3E44]'
                          }
                        >
                          {m.content}
                        </span>
                      </div>
                      <span className="text-[10px] text-[#9BA6AB] shrink-0 tabular-nums">
                        {new Date(m.createdAt).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  ))
                )}
              </div>

              {isWorking ? (
                <div className="px-4 py-3 rounded-xl bg-amber-50/80 border border-amber-200/80 text-xs text-amber-900 flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5">
                    <Shield className="w-4 h-4 text-amber-600 shrink-0" />
                    当前正处于专注时段，已隐藏聊天输入框防止分心；到站休息时自动解锁（仍可点上方无声加油）。
                  </span>
                </div>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    sendMsg('chat', chatText);
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="text"
                    maxLength={200}
                    value={chatText}
                    onChange={(e) => setChatText(e.target.value)}
                    placeholder="在休息间隙和固定搭子聊两句..."
                    className="flex-1 px-3.5 py-2.5 rounded-xl bg-white border border-[#E5DCCB] text-xs outline-none focus:border-amber-500"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#25363D] hover:bg-[#1A272C] text-white text-xs font-semibold cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    发送
                  </button>
                </form>
              )}
            </div>
          </>
        ) : (
          <div className="glass-card rounded-3xl p-12 text-center space-y-3">
            <div className="text-4xl">🔒</div>
            <h3 className="text-base font-bold text-[#1F2A2E]">建一个专属固定学习小组，或加入公开车厢</h3>
            <p className="text-xs text-[#6B777D] max-w-sm mx-auto leading-relaxed">
              私人固定小组需要「6 位邀请码 + 暗号」才能加入，陌生人看不见也进不来；设为常驻后每次打开自动上车！
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
