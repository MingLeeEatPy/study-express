import type { AppState, CarriageMessage, CarriageSummary, Passenger, SessionInfo, User } from '../types';
import { isSupabaseMode, supabaseApi } from './supabase';

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
    ...init
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `请求失败 (${res.status})`);
  }
  return data as T;
}

const localApi = {
  me: () => request<{ user: User; sessionId: string; deviceName: string; lanIps: string[]; port: number }>('/api/auth/me'),

  login: (username: string, password: string) =>
    request<{ user: User; deviceName: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password })
    }),

  register: (payload: { username: string; password: string; displayName: string; avatarEmoji: string; avatarColor: string; avatarUrl?: string }) =>
    request<{ user: User; deviceName: string }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),

  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  updateProfile: (payload: Partial<Pick<User, 'displayName' | 'avatarEmoji' | 'avatarColor' | 'avatarUrl' | 'shareIntent'>>) =>
    request<{ user: User }>('/api/account/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload)
    }),

  changePassword: (currentPassword: string, newPassword: string) =>
    request<{ ok: boolean; message: string }>('/api/account/password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword })
    }),

  listSessions: () => request<{ sessions: SessionInfo[] }>('/api/account/sessions'),

  revokeSession: (sessionId: string) =>
    request<{ ok: boolean }>(`/api/account/sessions/${sessionId}`, { method: 'DELETE' }),

  getState: () => request<{ state: AppState; version: number; updatedAt: number }>('/api/state'),

  saveState: (state: AppState, clientId: string) =>
    request<{ ok: boolean; version: number; updatedAt: number }>('/api/state', {
      method: 'PUT',
      body: JSON.stringify({ state, clientId })
    }),

  listCarriages: () => request<{ carriages: CarriageSummary[] }>('/api/carriages'),

  createCarriage: (payload: { name: string; description: string; isPublic: boolean; passcode?: string; maxSeats?: number }) =>
    request<{ carriage: CarriageSummary }>('/api/carriages', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),

  joinCarriage: (payload: { code?: string; carriageId?: string; passcode?: string }) =>
    request<{ ok: boolean; carriageId: string; code: string }>('/api/carriages/join', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),

  leaveCarriage: (id: string) =>
    request<{ ok: boolean }>(`/api/carriages/${id}/leave`, { method: 'POST' }),

  getCarriage: (id: string) =>
    request<{ carriage: CarriageSummary; roster: Passenger[]; messages: CarriageMessage[] }>(`/api/carriages/${id}`),

  syncGroupProgress: (id: string, payload: { todayDone: number; dailyGoal: number; streak: number; progressDate: string }) =>
    request<{ ok: boolean }>(`/api/carriages/${id}/progress`, {
      method: 'POST',
      body: JSON.stringify(payload)
    }),

  sendCarriageMessage: (id: string, type: 'chat' | 'cheer' | 'pomo_event' | 'nudge', content: string) =>
    request<{ message: CarriageMessage }>(`/api/carriages/${id}/messages`, {
      method: 'POST',
      body: JSON.stringify({ type, content })
    })
};

export const api = isSupabaseMode ? supabaseApi : localApi;
