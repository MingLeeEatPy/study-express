import { createClient, type RealtimeChannel, type SupabaseClient } from '@supabase/supabase-js';
import type { AppState, CarriageMessage, CarriageSummary, Passenger, SessionInfo, User } from '../types';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isSupabaseMode = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

export const supabase: SupabaseClient | null = isSupabaseMode
  ? createClient(SUPABASE_URL!, SUPABASE_ANON_KEY!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true
      }
    })
  : null;

function toEmail(usernameOrEmail: string): string {
  const s = usernameOrEmail.trim();
  return s.includes('@') ? s : `${s.toLowerCase()}@tomato-train.local`;
}

function generateInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

export function defaultClientState(): AppState {
  return {
    settings: {
      toolName: '自习专列',
      workMin: 25,
      restMin: 5,
      soundOn: true,
      soundPack: 'auto',
      soundCheckpoints: true,
      volume: 0.55,
      dailyGoal: 12,
      follow: true,
      theme: 'sunlit'
    },
    days: {},
    weeks: {},
    months: {},
    streak: { current: 0, best: 0 },
    nourish: {
      dur: '5',
      cat: 'all',
      off: [],
      list: [
        { id: 'r1', cat: 'rest', dur: '5', name: '远眺窗外', desc: '把视线放到最远的地方，让眼睛歇一会儿', tip: '1 分钟' },
        { id: 'r2', cat: 'rest', dur: '5', name: '闭眼听一首歌', desc: '不刷手机，只听完整的一首', tip: '1 首' },
        { id: 'r3', cat: 'rest', dur: '5', name: '慢慢喝杯温水', desc: '小口喝，感受水温，别急着回去', tip: '1 杯' },
        { id: 'r4', cat: 'rest', dur: '5', name: '揉揉肩颈', desc: '松开一直绷着的那块，左右各几下', tip: '8 次' },
        { id: 'r5', cat: 'rest', dur: '5', name: '闭目养神', desc: '什么都不做，只是坐着呼吸', tip: '2 分钟' },
        { id: 'm1', cat: 'move', dur: '5', name: '原地踏步', desc: '站起来走一走，让血液活动起来', tip: '30 步' },
        { id: 'm2', cat: 'move', dur: '5', name: '靠墙站直', desc: '后脑、肩、臀贴墙，把身子拉回来', tip: '1 分钟' },
        { id: 'm3', cat: 'move', dur: '5', name: '深蹲几个', desc: '不用多，够把身体叫醒就行', tip: '5 个' },
        { id: 'l1', cat: 'rest', dur: 'long', name: '下楼走一圈', desc: '离开座位，见点阳光和风', tip: '10 分钟' },
        { id: 'l2', cat: 'rest', dur: 'long', name: '小睡一会儿', desc: '定好闹钟，安心躺下', tip: '15 分钟' },
        { id: 'l3', cat: 'move', dur: 'long', name: '拉伸全身', desc: '从肩到腿，一处一处松开', tip: '8 分钟' }
      ]
    },
    _sync: { modifiedAt: Date.now(), device: 'cloud' }
  };
}

function mapProfile(p: Record<string, unknown>): User {
  return {
    id: String(p.id),
    username: String(p.username || ''),
    displayName: String(p.display_name || p.username || '乘客'),
    avatarEmoji: String(p.avatar_emoji || '🍅'),
    avatarColor: String(p.avatar_color || '#E85D4A'),
    avatarUrl: String(p.avatar_url || ''),
    role: 'user',
    shareIntent: Boolean(p.share_intent ?? true),
    createdAt: p.created_at ? new Date(String(p.created_at)).getTime() : Date.now()
  };
}

async function getCurrentUid(): Promise<string> {
  if (!supabase) throw new Error('Supabase 未配置');
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new Error('请先登录账号');
  return data.user.id;
}

export const supabaseApi = {
  async me(): Promise<{ user: User; sessionId: string; deviceName: string; lanIps: string[]; port: number }> {
    const uid = await getCurrentUid();
    const { data: prof, error } = await supabase!.from('profiles').select('*').eq('id', uid).maybeSingle();
    if (error) throw new Error(error.message);
    if (!prof) {
      const { data: authData } = await supabase!.auth.getUser();
      const meta = (authData.user?.user_metadata || {}) as Record<string, string>;
      const rawName = meta.username || meta.user_name || (authData.user?.email || 'user').split('@')[0];
      const uname = `${rawName.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 18) || 'user'}_${uid.slice(0, 4)}`;
      const oauthAvatar = meta.avatarUrl || meta.avatar_url || meta.picture || '';
      const oauthDisplay = meta.displayName || meta.full_name || meta.name || meta.user_name || rawName;
      const { data: inserted, error: insErr } = await supabase!
        .from('profiles')
        .insert({
          id: uid,
          username: uname,
          display_name: oauthDisplay.slice(0, 24),
          avatar_emoji: meta.avatarEmoji || '🍅',
          avatar_color: meta.avatarColor || '#E85D4A',
          ...(oauthAvatar ? { avatar_url: oauthAvatar } : {})
        })
        .select('*')
        .single();
      if (insErr) throw new Error(insErr.message);
      await supabase!.from('user_states').upsert({
        user_id: uid,
        payload: defaultClientState(),
        version: 1
      });
      return { user: mapProfile(inserted), sessionId: uid, deviceName: '云端多端会话', lanIps: [], port: 443 };
    }
    return { user: mapProfile(prof), sessionId: uid, deviceName: '云端多端会话', lanIps: [], port: 443 };
  },

  async login(username: string, password: string): Promise<{ user: User; deviceName: string }> {
    const { data, error } = await supabase!.auth.signInWithPassword({
      email: toEmail(username),
      password
    });
    if (error || !data.user) throw new Error('用户名或密码错误');
    const meRes = await this.me();
    return { user: meRes.user, deviceName: '云端多端会话' };
  },

  async register(payload: {
    username: string;
    password: string;
    displayName: string;
    avatarEmoji: string;
    avatarColor: string;
    avatarUrl?: string;
  }): Promise<{ user: User | null; deviceName: string; needsEmailConfirm?: boolean }> {
    const email = toEmail(payload.username);
    const uname = payload.username.includes('@') ? payload.username.split('@')[0] : payload.username.trim();
    const { data, error } = await supabase!.auth.signUp({
      email,
      password: payload.password,
      options: {
        emailRedirectTo: `${window.location.origin}${window.location.pathname}`,
        data: {
          username: uname,
          displayName: (payload.displayName || uname).trim(),
          avatarEmoji: payload.avatarEmoji || '🍅',
          avatarColor: payload.avatarColor || '#E85D4A',
          avatarUrl: payload.avatarUrl || ''
        }
      }
    });
    if (error) throw new Error(error.message);
    if (!data.user) throw new Error('注册失败，请稍后重试');

    // When Supabase Confirm Email is ON, session is null until user clicks the email link
    if (!data.session) {
      return { user: null, deviceName: '云端多端会话', needsEmailConfirm: true };
    }

    const { data: prof, error: profErr } = await supabase!
      .from('profiles')
      .upsert({
        id: data.user.id,
        username: uname,
        display_name: (payload.displayName || uname).trim(),
        avatar_emoji: payload.avatarEmoji || '🍅',
        avatar_color: payload.avatarColor || '#E85D4A',
        ...(payload.avatarUrl ? { avatar_url: payload.avatarUrl } : {}),
        share_intent: true
      })
      .select('*')
      .single();
    if (profErr) throw new Error(profErr.message);

    await supabase!.from('user_states').upsert({
      user_id: data.user.id,
      payload: defaultClientState(),
      version: 1
    });

    return { user: mapProfile(prof), deviceName: '云端多端会话' };
  },

  async loginWithOAuth(provider: 'github' | 'google'): Promise<void> {
    const { error } = await supabase!.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: `${window.location.origin}${window.location.pathname}`
      }
    });
    if (error) throw new Error(error.message);
  },

  async linkOAuth(provider: 'github' | 'google'): Promise<void> {
    const { error } = await supabase!.auth.linkIdentity({
      provider,
      options: {
        redirectTo: `${window.location.origin}${window.location.pathname}`
      }
    });
    if (error) throw new Error(error.message);
  },

  async getLinkedProviders(): Promise<string[]> {
    const { data, error } = await supabase!.auth.getUser();
    if (error || !data.user) return [];
    const ids = data.user.identities || [];
    return ids.map((i) => i.provider);
  },

  async logout(): Promise<{ ok: boolean }> {
    await supabase!.auth.signOut();
    return { ok: true };
  },

  async updateProfile(payload: Partial<Pick<User, 'displayName' | 'avatarEmoji' | 'avatarColor' | 'avatarUrl' | 'shareIntent'>>): Promise<{ user: User }> {
    const uid = await getCurrentUid();
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (payload.displayName !== undefined) patch.display_name = payload.displayName;
    if (payload.avatarEmoji !== undefined) patch.avatar_emoji = payload.avatarEmoji;
    if (payload.avatarColor !== undefined) patch.avatar_color = payload.avatarColor;
    if (payload.avatarUrl !== undefined) patch.avatar_url = payload.avatarUrl;
    if (payload.shareIntent !== undefined) patch.share_intent = payload.shareIntent;

    const { data, error } = await supabase!.from('profiles').update(patch).eq('id', uid).select('*').single();
    if (error) throw new Error(error.message);
    return { user: mapProfile(data) };
  },

  async changePassword(_currentPassword: string, newPassword: string): Promise<{ ok: boolean; message: string }> {
    const { error } = await supabase!.auth.updateUser({ password: newPassword });
    if (error) throw new Error(error.message);
    return { ok: true, message: '云端密码已更新' };
  },

  async listSessions(): Promise<{ sessions: SessionInfo[] }> {
    const uid = await getCurrentUid();
    return {
      sessions: [
        {
          id: uid,
          deviceName: '当前浏览器（Supabase 云端加密会话）',
          ip: 'HTTPS',
          createdAt: Date.now(),
          lastSeenAt: Date.now(),
          expiresAt: Date.now() + 30 * 86400 * 1000,
          isCurrent: true
        }
      ]
    };
  },

  async revokeSession(_sessionId: string): Promise<{ ok: boolean }> {
    await supabase!.auth.signOut({ scope: 'others' });
    return { ok: true };
  },

  async getState(): Promise<{ state: AppState; version: number; updatedAt: number }> {
    const uid = await getCurrentUid();
    const { data, error } = await supabase!.from('user_states').select('*').eq('user_id', uid).maybeSingle();
    if (error) throw new Error(error.message);
    if (!data || !data.payload || Object.keys(data.payload).length === 0) {
      const initial = defaultClientState();
      await supabase!.from('user_states').upsert({ user_id: uid, payload: initial, version: 1 });
      return { state: initial, version: 1, updatedAt: Date.now() };
    }
    return {
      state: data.payload as AppState,
      version: data.version || 1,
      updatedAt: new Date(data.updated_at).getTime()
    };
  },

  async saveState(state: AppState, clientId: string): Promise<{ ok: boolean; version: number; updatedAt: number }> {
    const uid = await getCurrentUid();
    const now = Date.now();
    const payload = { ...state, _sync: { modifiedAt: now, device: clientId } };
    const { error } = await supabase!.from('user_states').upsert({
      user_id: uid,
      payload,
      updated_at: new Date(now).toISOString()
    });
    if (error) throw new Error(error.message);
    return { ok: true, version: now, updatedAt: now };
  },

  async listCarriages(): Promise<{ carriages: CarriageSummary[] }> {
    const uid = await getCurrentUid();
    const { data: rooms, error } = await supabase!
      .from('carriages')
      .select('id, code, name, description, theme, host_user_id, is_public, max_seats, created_at, host:profiles!carriages_host_user_id_fkey(display_name, avatar_emoji), members:carriage_members(user_id)')
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);

    const list: CarriageSummary[] = (rooms || [])
      .map((c: Record<string, unknown>) => {
        const members = (c.members as Array<{ user_id: string }>) || [];
        const isMember = members.some((m) => m.user_id === uid);
        const host = (c.host as { display_name?: string; avatar_emoji?: string }) || {};
        return {
          id: String(c.id),
          code: String(c.code),
          name: String(c.name),
          description: String(c.description || ''),
          theme: String(c.theme || 'sunlit'),
          hostUserId: String(c.host_user_id),
          hostName: host.display_name || '车长',
          hostEmoji: host.avatar_emoji || '🚂',
          isPublic: Boolean(c.is_public),
          hasPasscode: Boolean(c.passcode && String(c.passcode).trim()),
          maxSeats: Number(c.max_seats || 24),
          memberCount: members.length,
          onlineCount: 0,
          isMember,
          createdAt: new Date(String(c.created_at)).getTime()
        };
      })
      .filter((c) => c.isPublic || c.isMember);

    return { carriages: list };
  },

  async createCarriage(payload: { name: string; description: string; isPublic: boolean; passcode?: string; maxSeats?: number }): Promise<{ carriage: CarriageSummary }> {
    const uid = await getCurrentUid();
    const code = generateInviteCode();
    const passcode = payload.isPublic ? '' : String(payload.passcode || '').trim().slice(0, 32);
    if (!payload.isPublic && !passcode) {
      throw new Error('私密固定小组请设置一个入组暗号/密码');
    }
    const insertRow: Record<string, unknown> = {
      code,
      name: payload.name.trim(),
      description: payload.description.trim(),
      host_user_id: uid,
      is_public: payload.isPublic,
      max_seats: payload.maxSeats || 24
    };
    const { data, error } = await supabase!
      .from('carriages')
      .insert(insertRow)
      .select('*')
      .single();
    if (error) throw new Error(error.message);

    // Store private group passcode in write-only carriage_secrets vault (never readable via API!)
    if (passcode) {
      const { error: secErr } = await supabase!.from('carriage_secrets').insert({
        carriage_id: data.id,
        passcode
      });
      if (secErr) {
        // Fallback if user hasn't run v3.2 SQL yet
        await supabase!.from('carriages').update({ passcode }).eq('id', data.id);
      }
    }

    await supabase!.from('carriage_members').insert({ carriage_id: data.id, user_id: uid, seat_no: 1 });
    await supabase!.from('carriage_messages').insert({
      carriage_id: data.id,
      user_id: uid,
      type: 'system',
      content: payload.isPublic
        ? `创建了公开车厢「${data.name}」，欢迎上车！邀请码：${code}`
        : `创建了私密固定学习小组「${data.name}」（需凭邀请码 ${code} + 暗号入组）`
    });

    const list = await this.listCarriages();
    const created = list.carriages.find((c) => c.id === data.id)!;
    return { carriage: created };
  },

  async joinCarriage(payload: { code?: string; carriageId?: string; passcode?: string }): Promise<{ ok: boolean; carriageId: string; code: string }> {
    const uid = await getCurrentUid();

    // Prefer server-side SECURITY DEFINER RPC when joining by invite code (never exposes passcode to client!)
    if (payload.code && !payload.carriageId) {
      const { data: rpcData, error: rpcErr } = await supabase!.rpc('join_carriage_secure', {
        p_code: payload.code.trim().toUpperCase(),
        p_passcode: (payload.passcode || '').trim()
      });
      if (!rpcErr && rpcData?.carriageId) {
        return { ok: true, carriageId: String(rpcData.carriageId), code: String(rpcData.code) };
      }
      if (rpcErr && !rpcErr.message.includes('Could not find the function')) {
        throw new Error(rpcErr.message);
      }
    }

    const q = payload.carriageId
      ? supabase!.from('carriages').select('id, code, is_public, passcode, max_seats').eq('id', payload.carriageId).maybeSingle()
      : supabase!.from('carriages').select('id, code, is_public, passcode, max_seats').eq('code', (payload.code || '').trim().toUpperCase()).maybeSingle();
    const { data: room, error } = await q;
    if (error || !room) throw new Error('未找到该车厢/小组，请检查 6 位邀请码');

    const { data: existing } = await supabase!
      .from('carriage_members')
      .select('seat_no')
      .eq('carriage_id', room.id)
      .eq('user_id', uid)
      .maybeSingle();

    if (!existing) {
      // Enforce passcode for private study groups
      const requiredCode = String(room.passcode || '').trim();
      if (!room.is_public && requiredCode) {
        const provided = String(payload.passcode || '').trim();
        if (provided !== requiredCode) {
          throw new Error('暗号/密码不正确！该小组为私密固定小组，请输入正确的入组暗号');
        }
      }
      const { data: taken } = await supabase!.from('carriage_members').select('seat_no').eq('carriage_id', room.id);
      const used = new Set((taken || []).map((t) => t.seat_no));
      let seatNo = 1;
      while (used.has(seatNo)) seatNo++;
      const { error: joinErr } = await supabase!.from('carriage_members').insert({
        carriage_id: room.id,
        user_id: uid,
        seat_no: seatNo
      });
      if (joinErr) throw new Error(joinErr.message);

      await supabase!.from('carriage_messages').insert({
        carriage_id: room.id,
        user_id: uid,
        type: 'system',
        content: `登上了 ${seatNo} 号座位`
      });
    }

    return { ok: true, carriageId: room.id, code: room.code };
  },

  async leaveCarriage(id: string): Promise<{ ok: boolean }> {
    const uid = await getCurrentUid();
    await supabase!.from('carriage_members').delete().eq('carriage_id', id).eq('user_id', uid);
    return { ok: true };
  },

  async getCarriage(id: string): Promise<{ carriage: CarriageSummary; roster: Passenger[]; messages: CarriageMessage[] }> {
    const uid = await getCurrentUid();
    const { data: room, error } = await supabase!
      .from('carriages')
      .select('*, host:profiles!carriages_host_user_id_fkey(display_name, avatar_emoji)')
      .eq('id', id)
      .single();
    if (error || !room) throw new Error('车厢不存在');

    const { data: mems } = await supabase!
      .from('carriage_members')
      .select('*, profile:profiles(username, display_name, avatar_emoji, avatar_color, avatar_url, share_intent)')
      .eq('carriage_id', id)
      .order('seat_no', { ascending: true });

    const { data: msgs } = await supabase!
      .from('carriage_messages')
      .select('id, user_id, type, content, created_at, profile:profiles(display_name, avatar_emoji, avatar_color, avatar_url)')
      .eq('carriage_id', id)
      .order('created_at', { ascending: false })
      .limit(40);

    const todayStr = new Date().toISOString().slice(0, 10);
    const roster: Passenger[] = (mems || []).map((m: Record<string, unknown>) => {
      const p = (m.profile as Record<string, unknown>) || {};
      const sameDay = String(m.progress_date || '') === todayStr;
      return {
        userId: String(m.user_id),
        username: String(p.username || ''),
        displayName: String(p.display_name || '乘客'),
        avatarEmoji: String(p.avatar_emoji || '🍅'),
        avatarColor: String(p.avatar_color || '#E85D4A'),
        avatarUrl: String(p.avatar_url || ''),
        seatNo: Number(m.seat_no || 1),
        online: m.user_id === uid,
        status: m.user_id === uid ? 'focus' : 'offline',
        mode: 'follow',
        intent: '',
        todayDone: sameDay ? Number(m.today_done || 0) : 0,
        dailyGoal: Number(m.daily_goal || 12),
        streak: Number(m.streak || 0),
        energy: null,
        mood: null,
        updatedAt: new Date(String(m.joined_at)).getTime()
      };
    });

    const messages: CarriageMessage[] = (msgs || []).reverse().map((m: Record<string, unknown>) => {
      const p = (m.profile as Record<string, unknown>) || {};
      return {
        id: String(m.id),
        userId: String(m.user_id),
        displayName: String(p.display_name || '乘客'),
        avatarEmoji: String(p.avatar_emoji || '🍅'),
        avatarColor: String(p.avatar_color || '#E85D4A'),
        avatarUrl: String(p.avatar_url || ''),
        type: m.type as CarriageMessage['type'],
        content: String(m.content),
        createdAt: new Date(String(m.created_at)).getTime()
      };
    });

    const host = (room.host as { display_name?: string; avatar_emoji?: string }) || {};
    const myMem = (mems || []).find((m) => m.user_id === uid);

    return {
      carriage: {
        id: room.id,
        code: room.code,
        name: room.name,
        description: room.description || '',
        theme: room.theme || 'sunlit',
        hostUserId: room.host_user_id,
        hostName: host.display_name || '车长',
        hostEmoji: host.avatar_emoji || '🚂',
        isPublic: Boolean(room.is_public),
        maxSeats: room.max_seats || 24,
        memberCount: roster.length,
        onlineCount: roster.filter((r) => r.online).length,
        isMember: Boolean(myMem),
        mySeatNo: myMem?.seat_no || null,
        createdAt: new Date(room.created_at).getTime()
      },
      roster,
      messages
    };
  },

  async syncGroupProgress(id: string, payload: { todayDone: number; dailyGoal: number; streak: number; progressDate: string }): Promise<{ ok: boolean }> {
    const uid = await getCurrentUid();
    await supabase!
      .from('carriage_members')
      .update({
        today_done: payload.todayDone,
        daily_goal: payload.dailyGoal,
        streak: payload.streak,
        progress_date: payload.progressDate
      })
      .eq('carriage_id', id)
      .eq('user_id', uid);
    return { ok: true };
  },

  async sendCarriageMessage(id: string, type: 'chat' | 'cheer' | 'pomo_event' | 'nudge', content: string): Promise<{ message: CarriageMessage }> {
    const uid = await getCurrentUid();
    const { data, error } = await supabase!
      .from('carriage_messages')
      .insert({ carriage_id: id, user_id: uid, type, content: content.trim().slice(0, 200) })
      .select('id, user_id, type, content, created_at, profile:profiles(display_name, avatar_emoji, avatar_color, avatar_url)')
      .single();
    if (error) throw new Error(error.message);

    const p = (data.profile as unknown as Record<string, unknown>) || {};
    return {
      message: {
        id: data.id,
        userId: data.user_id,
        displayName: String(p.display_name || '乘客'),
        avatarEmoji: String(p.avatar_emoji || '🍅'),
        avatarColor: String(p.avatar_color || '#E85D4A'),
        avatarUrl: String(p.avatar_url || ''),
        type: data.type as CarriageMessage['type'],
        content: data.content,
        createdAt: new Date(data.created_at).getTime()
      }
    };
  }
};

export interface PresencePayload {
  userId: string;
  status: Passenger['status'];
  mode: 'follow' | 'self';
  intent: string;
  todayDone: number;
}

// Subscribe to personal state sync across devices (iPad <-> PC) via Supabase Realtime
export function subscribeSupabaseState(
  userId: string,
  clientId: string,
  onRemoteState: (state: AppState) => void
): () => void {
  if (!supabase) return () => {};
  const channel = supabase
    .channel(`state:${userId}`)
    .on(
      'postgres_changes',
      { event: 'UPDATE', schema: 'public', table: 'user_states', filter: `user_id=eq.${userId}` },
      (payload) => {
        const next = payload.new?.payload as AppState | undefined;
        if (next && next._sync?.device !== clientId) {
          onRemoteState(next);
        }
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}

// Subscribe to a Train Carriage's live Presence + Messages via Supabase Realtime
export function subscribeSupabaseCarriage(
  carriageId: string,
  myPresence: PresencePayload,
  callbacks: {
    onPresenceSync: (onlineMap: Map<string, PresencePayload>) => void;
    onNewMessage: (msg: CarriageMessage) => void;
    onMembersChanged: () => void;
  }
): { updatePresence: (next: PresencePayload) => void; unsubscribe: () => void } {
  if (!supabase) return { updatePresence: () => {}, unsubscribe: () => {} };

  let currentPresence = myPresence;
  const channel: RealtimeChannel = supabase
    .channel(`carriage:${carriageId}`, { config: { presence: { key: myPresence.userId } } })
    .on('presence', { event: 'sync' }, () => {
      const state = channel.presenceState<PresencePayload>();
      const map = new Map<string, PresencePayload>();
      for (const [uid, metas] of Object.entries(state)) {
        if (metas && metas.length > 0) {
          map.set(uid, metas[metas.length - 1]);
        }
      }
      callbacks.onPresenceSync(map);
    })
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'carriage_messages', filter: `carriage_id=eq.${carriageId}` },
      async (payload) => {
        const row = payload.new as Record<string, unknown>;
        const { data: prof } = await supabase
          .from('profiles')
          .select('display_name, avatar_emoji, avatar_color, avatar_url')
          .eq('id', row.user_id)
          .maybeSingle();
        callbacks.onNewMessage({
          id: String(row.id),
          userId: String(row.user_id),
          displayName: prof?.display_name || '乘客',
          avatarEmoji: prof?.avatar_emoji || '🍅',
          avatarColor: prof?.avatar_color || '#E85D4A',
          avatarUrl: String(prof?.avatar_url || ''),
          type: row.type as CarriageMessage['type'],
          content: String(row.content),
          createdAt: new Date(String(row.created_at)).getTime()
        });
      }
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'carriage_members', filter: `carriage_id=eq.${carriageId}` },
      () => {
        callbacks.onMembersChanged();
      }
    )
    .subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        await channel.track(currentPresence);
      }
    });

  return {
    updatePresence(next: PresencePayload) {
      currentPresence = next;
      channel.track(next).catch(() => {});
    },
    unsubscribe() {
      supabase.removeChannel(channel);
    }
  };
}
