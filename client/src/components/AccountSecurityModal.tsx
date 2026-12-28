import React, { useEffect, useState } from 'react';
import {
  Camera,
  Check,
  Download,
  KeyRound,
  Laptop,
  LogOut,
  ShieldCheck,
  Smartphone,
  Trash2,
  Upload,
  Volume2,
  X
} from 'lucide-react';
import { api } from '../lib/api';
import { mergeBackup } from '../lib/pomo';
import { clearCustomSound, getCustomSounds, setCustomSound, SOUND_PACKS, TrainSound, type CueName } from '../lib/sound';
import { isSupabaseMode, supabaseApi } from '../lib/supabase';
import { compressAvatarFile, UserAvatar } from './UserAvatar';
import type { AppState, SessionInfo, SoundPack, User } from '../types';

const EMOJIS = ['🍅', '🚂', '🌻', '📚', '🦊', '🐱', '🌿', '☕', '⭐', '🎯'];
const COLORS = ['#E85D4A', '#F59E0B', '#10B981', '#3B82F6', '#8B5CF6', '#EC4899', '#14B8A6'];

interface Props {
  open: boolean;
  user: User;
  state: AppState;
  lanIps: string[];
  port: number;
  onUserUpdated: (user: User) => void;
  onStateUpdated: (next: AppState) => void;
  onLogout: () => void;
  onNotify: (msg: string) => void;
  onClose: () => void;
}

export const AccountSecurityModal: React.FC<Props> = ({
  open,
  user,
  state,
  lanIps,
  port,
  onUserUpdated,
  onStateUpdated,
  onLogout,
  onNotify,
  onClose
}) => {
  const [tab, setTab] = useState<'profile' | 'security' | 'data' | 'prefs'>('profile');
  const [displayName, setDisplayName] = useState(user.displayName);
  const [avatarEmoji, setAvatarEmoji] = useState(user.avatarEmoji);
  const [avatarColor, setAvatarColor] = useState(user.avatarColor);
  const [avatarUrl, setAvatarUrl] = useState(user.avatarUrl || '');
  const [shareIntent, setShareIntent] = useState(user.shareIntent);

  const [curPwd, setCurPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [sessions, setSessions] = useState<SessionInfo[]>([]);
  const [linkedProviders, setLinkedProviders] = useState<string[]>([]);
  const [customSounds, setCustomSoundsState] = useState(() => getCustomSounds());
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!open) return;
    setDisplayName(user.displayName);
    setAvatarEmoji(user.avatarEmoji);
    setAvatarColor(user.avatarColor);
    setAvatarUrl(user.avatarUrl || '');
    setShareIntent(user.shareIntent);
    setMsg('');
    setErr('');
    api.listSessions().then((r) => setSessions(r.sessions)).catch(() => {});
    if (isSupabaseMode) {
      supabaseApi.getLinkedProviders().then(setLinkedProviders).catch(() => {});
    }
  }, [open, user]);

  if (!open) return null;

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    try {
      const res = await api.updateProfile({ displayName, avatarEmoji, avatarColor, avatarUrl, shareIntent });
      onUserUpdated(res.user);
      setMsg('个人资料已更新并同步到车厢');
    } catch (e) {
      setErr(e instanceof Error ? e.message : '保存失败');
    }
  };

  const handleChangePwd = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    try {
      const res = await api.changePassword(curPwd, newPwd);
      setCurPwd('');
      setNewPwd('');
      setMsg(res.message);
      const s = await api.listSessions();
      setSessions(s.sessions);
    } catch (e) {
      setErr(e instanceof Error ? e.message : '修改密码失败');
    }
  };

  const revoke = async (id: string) => {
    await api.revokeSession(id);
    setSessions((prev) => prev.filter((s) => s.id !== id));
    onNotify('已安全下线该设备');
  };

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tomato-train-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('已导出完整 JSON 备份');
  };

  const importJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      let parsed = JSON.parse(text);
      // Support raw WorkBuddy preview storage wrapper too
      if (parsed?.entries?.tomato_tool_v2) {
        parsed = JSON.parse(parsed.entries.tomato_tool_v2);
      }
      const res = mergeBackup(state, parsed);
      onStateUpdated(res.state);
      setMsg(`合并导入成功：新增 ${res.newDays} 天，补充 ${res.addedPomos} 条记录（已有数据未覆盖）`);
      onNotify(`已合并导入 ${res.addedPomos} 条记录并同步到云端`);
    } catch {
      setErr('JSON 文件格式无法识别，请确认是从番茄工作台导出的备份文件');
    }
    e.target.value = '';
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-2xl rounded-3xl bg-[#FFFDF8] border border-[#E6DCCB] shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-6 py-4 bg-gradient-to-r from-amber-50 to-orange-50/70 border-b border-[#EFE6D8] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-emerald-600" />
            <div>
              <h3 className="text-base font-bold text-[#1F2A2E]">账号安全 · 多端同步与数据</h3>
              <p className="text-xs text-[#6B777D]">当前登录：{user.displayName} (@{user.username})</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-xl hover:bg-black/5 cursor-pointer">
            <X className="w-5 h-5 text-[#6B777D]" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-6 pt-3 flex flex-wrap gap-1.5 border-b border-[#EFE6D8]">
          {[
            { id: 'profile', label: '乘客资料与隐私' },
            { id: 'security', label: '密码与设备安全' },
            { id: 'data', label: '多端访问与导入导出' },
            { id: 'prefs', label: '计时与音效' }
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => { setTab(t.id as typeof tab); setMsg(''); setErr(''); }}
              className={`px-3.5 py-2 text-xs font-bold border-b-2 transition cursor-pointer ${
                tab === t.id
                  ? 'border-[#E85D4A] text-[#E85D4A]'
                  : 'border-transparent text-[#6B777D] hover:text-[#1F2A2E]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="p-6 overflow-y-auto space-y-4 text-xs">
          {msg && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-medium">{msg}</div>}
          {err && <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-medium">{err}</div>}

          {tab === 'profile' && (
            <form onSubmit={saveProfile} className="space-y-4">
              <div>
                <label className="block font-semibold text-[#5C6B70] mb-1">车厢内显示昵称</label>
                <input
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E5DCCB] text-sm outline-none focus:border-amber-500"
                />
              </div>
              <div className="p-4 rounded-2xl bg-[#FAF6EE] border border-[#EFE6D8] space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <UserAvatar
                      avatarUrl={avatarUrl}
                      avatarEmoji={avatarEmoji}
                      avatarColor={avatarColor}
                      name={displayName}
                      size="xl"
                    />
                    <div>
                      <div className="font-bold text-[#1F2A2E]">自定义头像（支持微信头像 / 本地照片）</div>
                      <div className="text-[11px] text-[#7A878C] mt-0.5">自动居中裁剪为高清正方形头像，全车厢实时可见</div>
                    </div>
                  </div>
                  <div className="flex flex-col gap-1.5 shrink-0">
                    <label className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-[#25363D] hover:bg-[#1A272C] text-white font-bold cursor-pointer">
                      <Camera className="w-3.5 h-3.5" />
                      上传头像
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          if (!f) return;
                          try {
                            const dataUrl = await compressAvatarFile(f);
                            setAvatarUrl(dataUrl);
                            setMsg('照片已裁剪好，点下方「保存资料」即可同步到车厢！');
                          } catch (err) {
                            setErr(err instanceof Error ? err.message : '图片处理失败');
                          }
                          e.target.value = '';
                        }}
                      />
                    </label>
                    {avatarUrl && (
                      <button
                        type="button"
                        onClick={() => setAvatarUrl('')}
                        className="text-[11px] text-rose-600 hover:underline cursor-pointer"
                      >
                        移除照片
                      </button>
                    )}
                  </div>
                </div>

                {!avatarUrl && (
                  <>
                    <div className="flex flex-wrap gap-1.5 pt-1 border-t border-[#EAE0CF]">
                      {EMOJIS.map((em) => (
                        <button
                          key={em}
                          type="button"
                          onClick={() => setAvatarEmoji(em)}
                          className={`w-8 h-8 rounded-xl text-base cursor-pointer ${
                            avatarEmoji === em ? 'bg-white ring-2 ring-amber-400' : 'hover:bg-white/70'
                          }`}
                        >
                          {em}
                        </button>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      {COLORS.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setAvatarColor(c)}
                          className={`w-6 h-6 rounded-full cursor-pointer ${
                            avatarColor === c ? 'ring-2 ring-offset-2 ring-[#1F2A2E]' : ''
                          }`}
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </div>
                  </>
                )}
              </div>

              <label className="flex items-center justify-between p-3.5 rounded-2xl bg-white border border-[#EAE1D2] cursor-pointer">
                <div>
                  <div className="font-bold text-[#1F2A2E]">向同车厢乘客展示我的当前番茄意图</div>
                  <div className="text-[11px] text-[#7A878C]">关闭后，他人只看到你的在线状态与今日颗数，看不到具体学习内容</div>
                </div>
                <input
                  type="checkbox"
                  checked={shareIntent}
                  onChange={(e) => setShareIntent(e.target.checked)}
                  className="w-4 h-4 accent-amber-500"
                />
              </label>

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={onLogout}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" /> 退出当前账号
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#25363D] hover:bg-[#1A272C] text-white font-bold cursor-pointer"
                >
                  <Check className="w-4 h-4" /> 保存资料
                </button>
              </div>
            </form>
          )}

          {tab === 'security' && (
            <div className="space-y-5">
              <form onSubmit={handleChangePwd} className="p-4 rounded-2xl bg-[#FAF6EE] border border-[#EFE6D8] space-y-3">
                <div className="font-bold text-[#1F2A2E] flex items-center gap-1.5">
                  <KeyRound className="w-4 h-4 text-amber-600" /> 修改登录密码
                </div>
                <div className="grid sm:grid-cols-2 gap-2.5">
                  <input
                    type="password"
                    required
                    value={curPwd}
                    onChange={(e) => setCurPwd(e.target.value)}
                    placeholder="当前密码"
                    className="px-3 py-2 rounded-xl bg-white border border-[#E5DCCB] outline-none"
                  />
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={newPwd}
                    onChange={(e) => setNewPwd(e.target.value)}
                    placeholder="新密码（至少 8 位）"
                    className="px-3 py-2 rounded-xl bg-white border border-[#E5DCCB] outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#E85D4A] text-white font-bold cursor-pointer"
                >
                  更新密码并踢出其他设备
                </button>
              </form>

              {isSupabaseMode && (
                <div className="p-4 rounded-2xl bg-white border border-[#EAE1D2] space-y-2.5">
                  <div className="font-bold text-[#1F2A2E]">第三方快捷登录绑定（绑定后可一键登录，不丢数据）</div>
                  <div className="space-y-2">
                    {(
                      [
                        { id: 'github', name: 'GitHub 账号' }
                      ] as const
                    ).map((p) => {
                      const bound = linkedProviders.includes(p.id);
                      return (
                        <div
                          key={p.id}
                          className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#FAF6EE] border border-[#EAE0CF]"
                        >
                          <span className="font-semibold text-[#1F2A2E]">{p.name}</span>
                          {bound ? (
                            <span className="text-[11px] font-bold text-emerald-700">✓ 已绑定</span>
                          ) : (
                            <button
                              type="button"
                              onClick={async () => {
                                setErr('');
                                try {
                                  await supabaseApi.linkOAuth(p.id);
                                } catch (e) {
                                  setErr(e instanceof Error ? e.message : '绑定失败，请确认已在 Supabase 开启该登录方式和 Manual Linking');
                                }
                              }}
                              className="px-3 py-1 rounded-lg bg-[#25363D] hover:bg-[#1A272C] text-white text-[11px] font-bold cursor-pointer"
                            >
                              去绑定
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <div className="font-bold text-[#1F2A2E]">已登录的设备会话（{sessions.length} 台）</div>
                {sessions.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-white border border-[#EAE1D2]"
                  >
                    <div className="flex items-center gap-2.5">
                      {s.deviceName.includes('iPad') || s.deviceName.includes('iPhone') ? (
                        <Smartphone className="w-4 h-4 text-sky-600" />
                      ) : (
                        <Laptop className="w-4 h-4 text-amber-600" />
                      )}
                      <div>
                        <div className="font-bold text-[#1F2A2E] flex items-center gap-1.5">
                          <span>{s.deviceName}</span>
                          {s.isCurrent && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">本机</span>
                          )}
                        </div>
                        <div className="text-[11px] text-[#7A878C]">
                          最近活跃：{new Date(s.lastSeenAt).toLocaleString('zh-CN')} · IP {s.ip || 'local'}
                        </div>
                      </div>
                    </div>
                    {!s.isCurrent && (
                      <button
                        type="button"
                        onClick={() => revoke(s.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> 下线
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'data' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-sky-50/90 border border-sky-200/80 space-y-2">
                <div className="font-bold text-sky-950">📱 iPad 与电脑同局域网实时同步地址</div>
                <p className="text-sky-900/80">
                  确保 iPad 与电脑连接同一个 Wi-Fi，在 iPad Safari 输入以下任意地址并用同一账号登录，即可双向毫秒级同步：
                </p>
                <div className="flex flex-wrap gap-2">
                  {(lanIps.length ? lanIps : ['127.0.0.1']).map((ip) => (
                    <code key={ip} className="px-3 py-1.5 rounded-xl bg-white border border-sky-200 font-mono font-bold text-sky-900">
                      http://{ip}:{port}
                    </code>
                  ))}
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div className="p-4 rounded-2xl bg-white border border-[#EAE1D2] space-y-2">
                  <div className="font-bold text-[#1F2A2E]">导出数据备份</div>
                  <p className="text-[#6B777D]">下载你的全部日计划、复盘、番茄记录为 JSON 文件。</p>
                  <button
                    type="button"
                    onClick={exportJson}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#25363D] text-white font-bold cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" /> 导出 JSON
                  </button>
                </div>

                <div className="p-4 rounded-2xl bg-white border border-[#EAE1D2] space-y-2">
                  <div className="font-bold text-[#1F2A2E]">合并导入旧版 JSON 备份</div>
                  <p className="text-[#6B777D]">支持旧版 WorkBuddy 导出的备份文件，自动去重合并、不覆盖现有数据。</p>
                  <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 text-white font-bold cursor-pointer">
                    <Upload className="w-3.5 h-3.5" /> 选择 JSON 文件
                    <input type="file" accept=".json" onChange={importJson} className="hidden" />
                  </label>
                </div>
              </div>
            </div>
          )}

          {tab === 'prefs' && (
            <div className="space-y-4">
              <div className="grid sm:grid-cols-3 gap-3">
                <label className="p-3.5 rounded-2xl bg-white border border-[#EAE1D2] block">
                  <span className="font-semibold text-[#5C6B70]">每日目标（颗）</span>
                  <input
                    type="number"
                    min={1}
                    max={23}
                    value={state.settings.dailyGoal}
                    onChange={(e) =>
                      onStateUpdated({
                        ...state,
                        settings: { ...state.settings, dailyGoal: Math.max(1, Number(e.target.value) || 12) }
                      })
                    }
                    className="mt-1.5 w-full px-3 py-1.5 rounded-lg bg-[#FAF6EE] border border-[#E5DCCB] font-bold"
                  />
                </label>
                <label className="p-3.5 rounded-2xl bg-white border border-[#EAE1D2] block">
                  <span className="font-semibold text-[#5C6B70]">自驾专注（分钟）</span>
                  <input
                    type="number"
                    min={5}
                    max={60}
                    value={state.settings.workMin}
                    onChange={(e) =>
                      onStateUpdated({
                        ...state,
                        settings: { ...state.settings, workMin: Math.max(5, Number(e.target.value) || 25) }
                      })
                    }
                    className="mt-1.5 w-full px-3 py-1.5 rounded-lg bg-[#FAF6EE] border border-[#E5DCCB] font-bold"
                  />
                </label>
                <label className="p-3.5 rounded-2xl bg-white border border-[#EAE1D2] block">
                  <span className="font-semibold text-[#5C6B70]">自驾休息（分钟）</span>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={state.settings.restMin}
                    onChange={(e) =>
                      onStateUpdated({
                        ...state,
                        settings: { ...state.settings, restMin: Math.max(1, Number(e.target.value) || 5) }
                      })
                    }
                    className="mt-1.5 w-full px-3 py-1.5 rounded-lg bg-[#FAF6EE] border border-[#E5DCCB] font-bold"
                  />
                </label>
              </div>

              <div className="p-4 rounded-2xl bg-[#FAF6EE] border border-[#EFE6D8] space-y-3.5">
                <div className="flex items-center justify-between">
                  <div className="font-bold text-[#1F2A2E] flex items-center gap-1.5">
                    <Volume2 className="w-4 h-4 text-amber-600" /> 提示音风格与节奏开关
                  </div>
                  <label className="inline-flex items-center gap-1.5 font-semibold text-[#5C6B70] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={state.settings.soundOn}
                      onChange={(e) =>
                        onStateUpdated({
                          ...state,
                          settings: { ...state.settings, soundOn: e.target.checked }
                        })
                      }
                      className="accent-amber-500 w-4 h-4"
                    />
                    总开关
                  </label>
                </div>

                {/* Sound Pack selector */}
                <div className="grid sm:grid-cols-2 gap-2">
                  {SOUND_PACKS.map((pk) => {
                    const active = (state.settings.soundPack || 'auto') === pk.id;
                    return (
                      <button
                        key={pk.id}
                        type="button"
                        onClick={() => {
                          onStateUpdated({
                            ...state,
                            settings: { ...state.settings, soundPack: pk.id as SoundPack }
                          });
                          TrainSound.depart(state.settings.volume, pk.id, state.settings.theme || 'sunlit');
                        }}
                        className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                          active
                            ? 'bg-white border-amber-400 ring-2 ring-amber-200/70 shadow-xs'
                            : 'bg-white/60 border-[#E5DCCB] hover:bg-white'
                        }`}
                      >
                        <div className="font-bold text-[#1F2A2E]">{pk.name}</div>
                        <div className="text-[11px] text-[#7A878C] mt-0.5">{pk.desc}</div>
                      </button>
                    );
                  })}
                </div>

                {/* Granular cue toggle: intermediate checkpoints */}
                <label className="flex items-center justify-between p-3 rounded-xl bg-white border border-[#EAE1D2] cursor-pointer">
                  <div>
                    <div className="font-bold text-[#1F2A2E]">开启中间三道检查点提示音</div>
                    <div className="text-[11px] text-[#7A878C]">
                      关闭后仅保留首尾上下课铃（发车 / 到站 / 长休 / 收车），专注过程完全零打断
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={state.settings.soundCheckpoints !== false}
                    onChange={(e) =>
                      onStateUpdated({
                        ...state,
                        settings: { ...state.settings, soundCheckpoints: e.target.checked }
                      })
                    }
                    className="w-4 h-4 accent-emerald-600"
                  />
                </label>

                {/* Human Voice Conductor Announcement (5+25 core!) */}
                <label className="flex items-center justify-between p-3 rounded-xl bg-emerald-50/75 border border-emerald-200/80 cursor-pointer">
                  <div>
                    <div className="font-bold text-emerald-950">🎙️ 人声报站提醒（强烈推荐）</div>
                    <div className="text-[11px] text-emerald-900/75">
                      到站/发车时用中文温柔播报「请放下笔去休息 5 分钟」，比纯铃声更难忽略
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={state.settings.voicePromptOn !== false}
                    onChange={(e) =>
                      onStateUpdated({
                        ...state,
                        settings: { ...state.settings, voicePromptOn: e.target.checked }
                      })
                    }
                    className="w-4 h-4 accent-emerald-600"
                  />
                </label>

                {/* Fullscreen Rest Takeover Reminder */}
                <label className="flex items-center justify-between p-3 rounded-xl bg-amber-50/75 border border-amber-200/80 cursor-pointer">
                  <div>
                    <div className="font-bold text-amber-950">☕ 到站自动弹出休息提醒卡</div>
                    <div className="text-[11px] text-amber-900/75">
                      番茄钟的核心是 5+25，到站时全屏提醒并自动抽一个图书馆安静滋养活动
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={state.settings.restOverlayOn !== false}
                    onChange={(e) =>
                      onStateUpdated({
                        ...state,
                        settings: { ...state.settings, restOverlayOn: e.target.checked }
                      })
                    }
                    className="w-4 h-4 accent-amber-500"
                  />
                </label>

                {/* Volume slider */}
                <div className="flex items-center gap-3">
                  <span className="text-[#5C6B70] font-semibold shrink-0">音量 {Math.round((state.settings.volume ?? 0.55) * 100)}%</span>
                  <input
                    type="range"
                    min={0.1}
                    max={1}
                    step={0.05}
                    value={state.settings.volume ?? 0.55}
                    onChange={(e) =>
                      onStateUpdated({
                        ...state,
                        settings: { ...state.settings, volume: Number(e.target.value) }
                      })
                    }
                    className="flex-1 accent-amber-500"
                  />
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  <button type="button" onClick={() => TrainSound.depart(state.settings.volume, state.settings.soundPack || 'auto', state.settings.theme || 'sunlit')} className="px-3 py-1.5 rounded-xl bg-white border border-[#E5DCCB] hover:border-amber-400 font-semibold cursor-pointer">
                    🚂 试听发车
                  </button>
                  <button type="button" onClick={() => TrainSound.checkpoint(state.settings.volume, state.settings.soundPack || 'auto', state.settings.theme || 'sunlit')} className="px-3 py-1.5 rounded-xl bg-white border border-[#E5DCCB] hover:border-amber-400 font-semibold cursor-pointer">
                    ✨ 试听检查点
                  </button>
                  <button type="button" onClick={() => TrainSound.arrive(state.settings.volume, state.settings.soundPack || 'auto', state.settings.theme || 'sunlit')} className="px-3 py-1.5 rounded-xl bg-white border border-[#E5DCCB] hover:border-amber-400 font-semibold cursor-pointer">
                    🦉 试听到站短休
                  </button>
                  <button type="button" onClick={() => TrainSound.longBreak(state.settings.volume, state.settings.soundPack || 'auto', state.settings.theme || 'sunlit')} className="px-3 py-1.5 rounded-xl bg-white border border-[#E5DCCB] hover:border-amber-400 font-semibold cursor-pointer">
                    🎐 试听长休
                  </button>
                  <button type="button" onClick={() => TrainSound.finishDay(state.settings.volume, state.settings.soundPack || 'auto', state.settings.theme || 'sunlit')} className="px-3 py-1.5 rounded-xl bg-white border border-[#E5DCCB] hover:border-amber-400 font-semibold cursor-pointer">
                    🎉 试听收车庆祝
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      TrainSound.speak(
                        '到站啦！请先放下笔，这五分钟的休息很重要，快喝口温水、远眺窗外吧。',
                        Math.min(1, (state.settings.volume ?? 0.6) + 0.25),
                        0
                      )
                    }
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer"
                  >
                    🎙️ 试听休息人声
                  </button>
                </div>

                {/* Custom MP3/WAV Upload (for real movie clips like Hagrid / Hedwig / custom BGM) */}
                <div className="pt-3 border-t border-[#EAE0CF] space-y-2">
                  <div className="font-bold text-[#1F2A2E]">🎵 自定义真实音频（上传你喜欢的 MP3 / WAV，如海格台词、海德薇音效）</div>
                  <div className="grid sm:grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'depart', label: '发车音频' },
                        { id: 'arrive', label: '到站音频' },
                        { id: 'checkpoint', label: '检查点音频' }
                      ] as Array<{ id: CueName; label: string }>
                    ).map((item) => {
                      const existing = customSounds[item.id];
                      return (
                        <div key={item.id} className="p-2.5 rounded-xl bg-white border border-[#EAE1D2] space-y-1.5">
                          <div className="font-semibold text-[#1F2A2E] flex items-center justify-between">
                            <span>{item.label}</span>
                            {existing && (
                              <button
                                type="button"
                                onClick={() => {
                                  clearCustomSound(item.id);
                                  setCustomSoundsState(getCustomSounds());
                                }}
                                className="text-[10px] text-rose-600 hover:underline cursor-pointer"
                              >
                                恢复默认
                              </button>
                            )}
                          </div>
                          <div className="text-[10px] text-[#7A878C] truncate">
                            {existing ? `已用：${existing.name}` : '当前：内置主题音景'}
                          </div>
                          <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 font-semibold cursor-pointer">
                            <Upload className="w-3 h-3" /> 上传 MP3/WAV
                            <input
                              type="file"
                              accept="audio/*"
                              className="hidden"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (!f) return;
                                if (f.size > 600 * 1024) {
                                  setErr('单个提示音文件请控制在 600KB 以内（建议 2–8 秒短音效）');
                                  return;
                                }
                                const reader = new FileReader();
                                reader.onload = () => {
                                  setCustomSound(item.id, f.name, String(reader.result));
                                  setCustomSoundsState(getCustomSounds());
                                  setMsg(`已设置自定义${item.label}：${f.name}`);
                                };
                                reader.readAsDataURL(f);
                                e.target.value = '';
                              }}
                            />
                          </label>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
