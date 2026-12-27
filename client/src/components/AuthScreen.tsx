import React, { useState } from 'react';
import { Camera, Lock, ShieldCheck, Sparkles, TrainFront, User as UserIcon } from 'lucide-react';
import { api } from '../lib/api';
import { isSupabaseMode, supabaseApi } from '../lib/supabase';
import { compressAvatarFile, UserAvatar } from './UserAvatar';
import type { User } from '../types';

const EMOJIS = ['🍅', '🚂', '🌻', '📚', '🦊', '🐱', '🌿', '☕', '⭐', '🎯'];
const COLORS = ['#E85D4A', '#F59E0B', '#10B981', '#3B82F6', '#8B5CF6', '#EC4899', '#14B8A6'];

interface Props {
  onSuccess: (user: User, deviceName: string) => void;
}

export const AuthScreen: React.FC<Props> = ({ onSuccess }) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [avatarEmoji, setAvatarEmoji] = useState('🍅');
  const [avatarColor, setAvatarColor] = useState('#E85D4A');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoMsg('');
    setLoading(true);
    try {
      if (mode === 'login') {
        const res = await api.login(username, password);
        onSuccess(res.user, res.deviceName);
      } else {
        const res = await api.register({
          username,
          password,
          displayName: displayName || username.split('@')[0],
          avatarEmoji,
          avatarColor,
          avatarUrl
        });
        if ('needsEmailConfirm' in res && res.needsEmailConfirm) {
          setInfoMsg('✅ 验证邮件已发送到你的邮箱！请前往收件箱（或垃圾箱）点击确认链接，完成后即可回来登录。');
          setMode('login');
        } else if (res.user) {
          onSuccess(res.user, res.deviceName);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '登录失败');
    } finally {
      setLoading(false);
    }
  };

  const handleOAuth = async (provider: 'github' | 'google') => {
    setError('');
    setLoading(true);
    try {
      await supabaseApi.loginWithOAuth(provider);
    } catch (err) {
      setError(err instanceof Error ? err.message : `${provider} 登录启动失败，请确认已在 Supabase 后台开启该登录方式`);
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh flex items-center justify-center p-4 sm:p-6 relative overflow-hidden">
      {/* Decorative background illustration */}
      <div
        className="fixed inset-0 bg-cover bg-center opacity-25 pointer-events-none scale-105"
        style={{ backgroundImage: `url(${import.meta.env.BASE_URL}assets/bg-work.png)` }}
      />
      <div className="fixed inset-0 bg-gradient-to-b from-[#FAF6EE]/70 via-[#FAF6EE]/80 to-[#FAF6EE]/95 pointer-events-none" />

      <div className="relative w-full max-w-4xl grid md:grid-cols-12 rounded-3xl overflow-hidden glass-card shadow-2xl">
        {/* Left hero panel */}
        <div className="md:col-span-5 relative p-7 sm:p-8 flex flex-col justify-between text-white overflow-hidden min-h-[220px]">
          <div
            className="absolute inset-0 bg-cover bg-center"
            style={{ backgroundImage: `url(${import.meta.env.BASE_URL}assets/bg-work.png)` }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#19282F]/85 via-[#19282F]/45 to-[#19282F]/30" />

          <div className="relative z-10 flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-amber-400/95 text-[#1F2A2E] flex items-center justify-center shadow-lg">
              <TrainFront className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight">自习专列</h1>
              <p className="text-xs text-white/80">Study Express · 多端同频自习</p>
            </div>
          </div>

          <div className="relative z-10 mt-8 space-y-3">
            <h2 className="text-2xl font-bold leading-snug">
              按点发车，<br />和同路人一起专注。
            </h2>
            <p className="text-xs sm:text-sm text-white/85 leading-relaxed">
              iPad 与电脑实时同步，独立账号隔离保护你的日计划、复盘与番茄日记，随时加入多人自习车厢。
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <span className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-full bg-white/15 backdrop-blur-sm">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-300" />
                scrypt 加密与设备会话管理
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-full bg-white/15 backdrop-blur-sm">
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                实时多人自习车厢
              </span>
            </div>
          </div>
        </div>

        {/* Right form panel */}
        <div className="md:col-span-7 p-7 sm:p-9 bg-[#FFFDF8]/95">
          <div className="flex items-center gap-2 p-1 rounded-2xl bg-[#F3ECE0] mb-6">
            <button
              type="button"
              onClick={() => { setMode('login'); setError(''); }}
              className={`flex-1 py-2.5 text-sm font-semibold rounded-xl transition cursor-pointer ${
                mode === 'login' ? 'bg-white text-[#1F2A2E] shadow-sm' : 'text-[#6B777D] hover:text-[#1F2A2E]'
              }`}
            >
              登录账号
            </button>
            <button
              type="button"
              onClick={() => { setMode('register'); setError(''); }}
              className={`flex-1 py-2.5 text-sm font-semibold rounded-xl transition cursor-pointer ${
                mode === 'register' ? 'bg-white text-[#1F2A2E] shadow-sm' : 'text-[#6B777D] hover:text-[#1F2A2E]'
              }`}
            >
              注册新乘客
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#5C6B70] mb-1.5">
                {isSupabaseMode ? '邮箱账号' : '用户名'}
              </label>
              <div className="relative">
                <UserIcon className="w-4 h-4 text-[#8C989D] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={isSupabaseMode ? 'email' : 'text'}
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder={isSupabaseMode ? '例如 you@qq.com（用于防刷邮箱验证）' : '例如 raymond（3–24 位字母/数字）'}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-[#E5DCCB] focus:border-amber-500 focus:ring-2 focus:ring-amber-200 outline-none text-sm"
                />
              </div>
            </div>

            {mode === 'register' && (
              <div>
                <label className="block text-xs font-semibold text-[#5C6B70] mb-1.5">车厢内显示昵称</label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="在列车车厢里展示给大家的名字"
                  className="w-full px-4 py-2.5 rounded-xl bg-white border border-[#E5DCCB] focus:border-amber-500 focus:ring-2 focus:ring-amber-200 outline-none text-sm"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#5C6B70] mb-1.5">
                密码 {mode === 'register' && <span className="font-normal text-[#8C989D]">（至少 8 位）</span>}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#8C989D] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  minLength={mode === 'register' ? 8 : 1}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'login' ? '输入登录密码' : '请设置至少 8 位安全密码'}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-[#E5DCCB] focus:border-amber-500 focus:ring-2 focus:ring-amber-200 outline-none text-sm"
                />
              </div>
            </div>

            {mode === 'register' && (
              <div className="p-3.5 rounded-2xl bg-[#FAF6EE] border border-[#EDE5D6] space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <UserAvatar
                      avatarUrl={avatarUrl}
                      avatarEmoji={avatarEmoji}
                      avatarColor={avatarColor}
                      name={displayName || username}
                      size="lg"
                    />
                    <div>
                      <div className="text-xs font-bold text-[#1F2A2E]">设置你的头像</div>
                      <div className="text-[11px] text-[#7A878C]">支持直接上传微信头像或相册图片</div>
                    </div>
                  </div>
                  <label className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#25363D] hover:bg-[#1A272C] text-white text-xs font-semibold cursor-pointer shrink-0">
                    <Camera className="w-3.5 h-3.5" />
                    上传照片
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
                        } catch (err) {
                          setError(err instanceof Error ? err.message : '图片处理失败');
                        }
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
                {avatarUrl ? (
                  <button
                    type="button"
                    onClick={() => setAvatarUrl('')}
                    className="text-[11px] text-[#7A878C] hover:text-rose-600 underline cursor-pointer"
                  >
                    清除照片，改用表情徽章
                  </button>
                ) : (
                  <>
                    <div className="flex flex-wrap gap-1.5">
                      {EMOJIS.map((em) => (
                        <button
                          key={em}
                          type="button"
                          onClick={() => setAvatarEmoji(em)}
                          className={`w-7 h-7 rounded-lg flex items-center justify-center text-sm transition cursor-pointer ${
                            avatarEmoji === em ? 'bg-white ring-2 ring-amber-400 shadow-sm' : 'hover:bg-white/70'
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
                          className={`w-5 h-5 rounded-full transition cursor-pointer ${
                            avatarColor === c ? 'ring-2 ring-offset-2 ring-[#1F2A2E] scale-110' : ''
                          }`}
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}

            {infoMsg && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium leading-relaxed">
                {infoMsg}
              </div>
            )}

            {error && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-[#E85D4A] to-[#F59E0B] hover:brightness-105 text-white font-semibold text-sm shadow-md shadow-amber-500/20 transition disabled:opacity-60 cursor-pointer"
            >
              {loading ? '正在连接列车...' : mode === 'login' ? '登车 · 进入工作台' : '创建账号并登车'}
            </button>
          </form>

          {isSupabaseMode && (
            <div className="mt-5 space-y-3">
              <div className="relative flex items-center justify-center">
                <div className="border-t border-[#EAE0CF] w-full" />
                <span className="px-3 bg-[#FFFDF8] text-[11px] text-[#8A969B] whitespace-nowrap">
                  或使用第三方账号一键登车
                </span>
                <div className="border-t border-[#EAE0CF] w-full" />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleOAuth('github')}
                  className="inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-[#1F2328] hover:bg-[#111316] text-white text-xs font-bold shadow-xs transition disabled:opacity-60 cursor-pointer"
                >
                  <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
                  </svg>
                  GitHub 登录
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleOAuth('google')}
                  className="inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-white hover:bg-[#F7F3EB] border border-[#DFD5C3] text-[#1F2A2E] text-xs font-bold shadow-xs transition disabled:opacity-60 cursor-pointer"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                    <path fill="#4285F4" d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
                    <path fill="#34A853" d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z" />
                    <path fill="#FBBC05" d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z" />
                    <path fill="#EA4335" d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
                  </svg>
                  Google 登录
                </button>
              </div>
            </div>
          )}

          {mode === 'login' && !isSupabaseMode && (
            <div className="mt-5 p-3.5 rounded-xl bg-amber-50/80 border border-amber-200/70 text-xs text-amber-900/85 leading-relaxed">
              <strong>老数据已导入：</strong>Raymond 账号（用户名 <code className="px-1.5 py-0.5 bg-white rounded font-mono">raymond</code>）已导入 12/07–12/15 历史记录与 12 月计划，登录后建议在「账号安全」中修改初始密码。
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
