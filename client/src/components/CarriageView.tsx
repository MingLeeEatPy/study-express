import React, { useState } from 'react';
import {
  Check,
  Copy,
  KeyRound,
  LogOut,
  Plus,
  Send,
  Sparkles,
  TrainFront,
  Users
} from 'lucide-react';
import { api } from '../lib/api';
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
  roster: Passenger[];
  messages: CarriageMessage[];
  onRefreshList: () => Promise<void>;
  onSelectCarriage: (carriageId: string) => Promise<void>;
  onLeaveCarriage: (carriageId: string) => Promise<void>;
}

export const CarriageView: React.FC<Props> = ({
  user,
  carriages,
  activeCarriage,
  roster,
  messages,
  onRefreshList,
  onSelectCarriage,
  onLeaveCarriage
}) => {
  const [joinCode, setJoinCode] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newPublic, setNewPublic] = useState(true);
  const [chatText, setChatText] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleJoinByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    setError('');
    setBusy(true);
    try {
      const res = await api.joinCarriage({ code: joinCode.trim() });
      setJoinCode('');
      await onRefreshList();
      await onSelectCarriage(res.carriageId);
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
    setError('');
    setBusy(true);
    try {
      const res = await api.createCarriage({
        name: newName.trim(),
        description: newDesc.trim(),
        isPublic: newPublic
      });
      setShowCreate(false);
      setNewName('');
      setNewDesc('');
      await onRefreshList();
      await onSelectCarriage(res.carriage.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : '创建失败');
    } finally {
      setBusy(false);
    }
  };

  const sendMsg = async (type: 'chat' | 'cheer', content: string) => {
    if (!activeCarriage || !content.trim()) return;
    try {
      await api.sendCarriageMessage(activeCarriage.id, type, content.trim());
      if (type === 'chat') setChatText('');
    } catch (err) {
      setError(err instanceof Error ? err.message : '发送失败');
    }
  };

  const copyCode = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  const onlineCount = roster.filter((p) => p.online).length;

  return (
    <div className="grid lg:grid-cols-12 gap-5">
      {/* Left column: Carriage lobby + create/join */}
      <div className="lg:col-span-4 space-y-4">
        <div className="glass-card rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#1F2A2E] flex items-center gap-2">
              <TrainFront className="w-5 h-5 text-[#E85D4A]" />
              列车车厢大厅
            </h2>
            <button
              type="button"
              onClick={() => setShowCreate((v) => !v)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#E85D4A] hover:bg-[#D44E3C] text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              新建车厢
            </button>
          </div>

          {/* Join by invite code */}
          <form onSubmit={handleJoinByCode} className="flex gap-2">
            <div className="relative flex-1">
              <KeyRound className="w-4 h-4 text-[#8C989D] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="输入 6 位邀请码（如 SUNLIT）"
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-white border border-[#E5DCCB] text-xs font-mono uppercase outline-none focus:border-amber-500"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="px-3.5 py-2 rounded-xl bg-[#25363D] hover:bg-[#1A272C] text-white text-xs font-semibold cursor-pointer"
            >
              上车
            </button>
          </form>

          {showCreate && (
            <form onSubmit={handleCreate} className="p-3.5 rounded-2xl bg-[#FAF6EE] border border-[#EAE0CF] space-y-2.5">
              <div className="text-xs font-bold text-[#1F2A2E]">挂一节新自习车厢</div>
              <input
                type="text"
                required
                maxLength={30}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="车厢名，例如：期末高数冲刺 2 号厢"
                className="w-full px-3 py-2 rounded-xl bg-white border border-[#E5DCCB] text-xs outline-none focus:border-amber-500"
              />
              <input
                type="text"
                maxLength={120}
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="车厢公告（可选）"
                className="w-full px-3 py-2 rounded-xl bg-white border border-[#E5DCCB] text-xs outline-none focus:border-amber-500"
              />
              <label className="flex items-center gap-2 text-xs text-[#5C6B70] cursor-pointer">
                <input
                  type="checkbox"
                  checked={newPublic}
                  onChange={(e) => setNewPublic(e.target.checked)}
                  className="accent-amber-500"
                />
                <span>公开车厢（在大厅可见；取消勾选则仅凭邀请码加入）</span>
              </label>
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
                  className="px-3.5 py-1.5 rounded-lg bg-amber-500 text-white text-xs font-semibold cursor-pointer"
                >
                  确认发车
                </button>
              </div>
            </form>
          )}

          {error && (
            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">{error}</div>
          )}

          {/* Carriage list */}
          <div className="space-y-2 max-h-[460px] overflow-y-auto pr-1">
            {carriages.map((c) => {
              const selected = activeCarriage?.id === c.id;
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
                    <div>
                      <div className="font-bold text-sm text-[#1F2A2E] flex items-center gap-1.5">
                        <span>{c.name}</span>
                        {!c.isPublic && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">私密</span>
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
                    <span>车长：{c.hostEmoji} {c.hostName}</span>
                    <span>乘客 {c.memberCount}/{c.maxSeats} · 码 {c.code}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right column: Active Carriage Interior (Passengers + Feed) */}
      <div className="lg:col-span-8 space-y-4">
        {activeCarriage ? (
          <>
            {/* Carriage Header */}
            <div className="glass-card rounded-3xl p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-xl font-bold text-[#1F2A2E]">{activeCarriage.name}</h2>
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
                      {onlineCount} 人正在车上
                    </span>
                  </div>
                  <p className="text-xs text-[#6B777D] mt-1">
                    {activeCarriage.description || '大家一起按节拍专注，互不打扰、彼此陪伴'}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => copyCode(activeCarriage.code)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-xs font-mono font-bold cursor-pointer"
                  >
                    {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    邀请码：{activeCarriage.code}
                  </button>
                  <button
                    type="button"
                    onClick={() => onLeaveCarriage(activeCarriage.id)}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#F3ECE0] hover:bg-rose-50 hover:text-rose-700 text-[#5C6B70] text-xs font-semibold cursor-pointer"
                    title="下车离开该车厢"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    下车
                  </button>
                </div>
              </div>

              {/* Passenger Seats Grid */}
              <div className="mt-5">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#6B777D] flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-amber-600" />
                    车厢座位表（共 {roster.length} 位乘客）
                  </h3>
                  <span className="text-[11px] text-[#8A969B]">
                    可在「账号安全」中控制是否向车厢展示当前意图
                  </span>
                </div>

                <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
                  {roster.map((p) => {
                    const st = STATUS_META[p.status] || STATUS_META.offline;
                    const isMe = p.userId === user.id;
                    return (
                      <div
                        key={p.userId}
                        className={`p-3.5 rounded-2xl border transition ${
                          p.online
                            ? 'bg-white border-[#E4D9C6] shadow-sm'
                            : 'bg-[#F8F4EC]/70 border-[#ECE4D6] opacity-70'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div className="relative">
                            <div
                              className="w-11 h-11 rounded-2xl flex items-center justify-center text-xl shadow-sm"
                              style={{ backgroundColor: p.avatarColor }}
                            >
                              {p.avatarEmoji}
                            </div>
                            <span
                              className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-white ${
                                p.online ? 'bg-emerald-500' : 'bg-stone-300'
                              }`}
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="font-bold text-sm text-[#1F2A2E] truncate">
                                {p.displayName}
                              </span>
                              {isMe && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold">
                                  我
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
                        </div>

                        <div className="mt-2.5 pt-2 border-t border-[#F1EAE0] flex items-center justify-between gap-2 text-xs">
                          <span className="text-[#5C6B70] truncate" title={p.intent || '安静专注中'}>
                            {p.intent ? `🎯 ${p.intent}` : p.online ? '安静专注中...' : '等待下次上车'}
                          </span>
                          <span className="shrink-0 font-bold text-[#E85D4A]">🍅 {p.todayDone}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Silent Cheers + Carriage Live Feed */}
            <div className="glass-card rounded-3xl p-5 space-y-3.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#1F2A2E] flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-amber-500" />
                  车厢轻量互动 · 同行动态
                </h3>
                <span className="text-[11px] text-[#8A969B]">安静陪伴，一键互相打气</span>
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
                    车厢很安静，发一句加油或记一颗番茄就会出现在这里
                  </div>
                ) : (
                  messages.map((m) => (
                    <div key={m.id} className="flex items-start gap-2 text-xs">
                      <span
                        className="w-6 h-6 rounded-full shrink-0 flex items-center justify-center text-xs mt-0.5"
                        style={{ backgroundColor: m.avatarColor }}
                      >
                        {m.avatarEmoji}
                      </span>
                      <div className="min-w-0 flex-1">
                        <span className="font-bold text-[#1F2A2E] mr-1.5">{m.displayName}</span>
                        <span
                          className={
                            m.type === 'system'
                              ? 'text-[#7A878C]'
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
                  placeholder="在休息间隙和车厢伙伴说句话..."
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
            </div>
          </>
        ) : (
          <div className="glass-card rounded-3xl p-12 text-center space-y-3">
            <div className="text-4xl">🚂</div>
            <h3 className="text-base font-bold text-[#1F2A2E]">选择或新建一节自习车厢</h3>
            <p className="text-xs text-[#6B777D] max-w-sm mx-auto">
              点击左侧大厅中的车厢即可上车，或者输入朋友分享的 6 位邀请码，一起按时刻表专注。
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
