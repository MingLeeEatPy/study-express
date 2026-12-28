export interface User {
  id: string;
  username: string;
  displayName: string;
  avatarEmoji: string;
  avatarColor: string;
  avatarUrl?: string;
  role: string;
  shareIntent: boolean;
  createdAt: number;
}

export interface SessionInfo {
  id: string;
  deviceName: string;
  ip: string;
  createdAt: number;
  lastSeenAt: number;
  expiresAt: number;
  isCurrent: boolean;
}

export type ThemeId = 'sunlit' | 'hogwarts' | 'christmas' | 'kunkun' | 'guofeng';
export type SoundPack = 'auto' | 'sunlit' | 'hogwarts' | 'christmas' | 'kunkun' | 'guofeng';

export interface Settings {
  toolName: string;
  workMin: number;
  restMin: number;
  soundOn: boolean;
  soundPack?: SoundPack;
  soundCheckpoints?: boolean;
  voicePromptOn?: boolean;
  restOverlayOn?: boolean;
  volume: number;
  dailyGoal: number;
  follow: boolean;
  shift?: 'day' | 'night';
  theme?: ThemeId;
}

export interface GoalItem {
  title: string;
  conservative: string;
  aggressive: string;
}

export interface ActionItem {
  text: string;
  est: string | number;
  done: number;
  actual: number;
}

export interface CopingItem {
  if: string;
  then: string;
}

export interface DayPlan {
  northStar: string;
  energy: string;
  preSpent: string;
  estimated: string;
  goals: GoalItem[];
  actions: ActionItem[];
  coping: CopingItem[];
  nextStep: string;
  cap: {
    busy: string[];
    autoEst: number | 'manual' | null;
  };
}

export interface DayReview {
  wins: string[];
  diffs: string[];
  good: { what: string; how: string; reuse: string };
  dev: { plan: string; actual: string; process: string; feeling: string };
  pending: string;
  celebrate2: { best: string; intention: string };
  savedAt: number;
  // Legacy fields preserved for backward compatibility
  achieve?: Array<{ thing: string; where: string }>;
  gain1?: string;
  gain3?: string;
  exp1?: string;
  exp3?: string;
  celebrate?: string;
  connect?: string;
}

export interface PomoRecord {
  seq: number;
  type: 'go' | 'back' | 'stop';
  intent: string;
  time?: string;
  energy?: number;
  mood?: number;
  ts: number;
  t?: number;
  len?: number;
  actionIndex?: number;
  matched?: boolean;
  migrated?: boolean;
  auto?: boolean;
  backIntent?: string;
}

export interface PomoKernel {
  seq: number;
  go?: PomoRecord;
  back?: PomoRecord;
  ts: number;
}

export interface DayData {
  plan: DayPlan;
  review: DayReview;
  pomodoros: PomoRecord[];
  workDone: number;
}

export interface WeekData {
  wish: string;
  focus: Array<{ title: string; why: string; conservative: string; aggressive: string }>;
  actions: Array<{ text: string; est: string }>;
  coping: string;
  review: { wins: string; progress: string; missed: string; lesson: string; next: string };
}

export interface MonthData {
  care: string;
  focus: Array<{ thing: string; start: string; goal: string; weeks: string }>;
  hope: string;
  review: {
    moment: string;
    close: string;
    grow: Array<{ thing: string; start: string; now: string; support: string; lesson: string }>;
    miss: Array<{ expect: string; actual: string; why: string; lesson: string; ifthen: string; choice: string; place: string }>;
    celebrate: string;
    because: string;
  };
}

export interface NourishItem {
  id: string;
  cat: 'rest' | 'move';
  dur: '5' | 'long';
  name: string;
  desc: string;
  tip: string;
  custom?: boolean;
}

export interface AppState {
  settings: Settings;
  days: Record<string, DayData>;
  weeks: Record<string, WeekData>;
  months: Record<string, MonthData>;
  streak: { current: number; best: number };
  nourish: {
    dur: '5' | 'long';
    cat: 'all' | 'rest' | 'move';
    off: string[];
    list: NourishItem[];
  };
  _sync?: { modifiedAt: number; device: string };
}

export interface CarriageSummary {
  id: string;
  code: string;
  name: string;
  description: string;
  theme: string;
  hostUserId: string;
  hostName: string;
  hostEmoji: string;
  isPublic: boolean;
  hasPasscode?: boolean;
  maxSeats: number;
  memberCount: number;
  onlineCount: number;
  isMember: boolean;
  mySeatNo?: number | null;
  createdAt: number;
}

export interface Passenger {
  userId: string;
  username: string;
  displayName: string;
  avatarEmoji: string;
  avatarColor: string;
  avatarUrl?: string;
  seatNo: number;
  online: boolean;
  status: 'focus' | 'short' | 'long' | 'wait' | 'self' | 'offline';
  mode: 'follow' | 'self';
  intent: string;
  todayDone: number;
  dailyGoal?: number;
  streak?: number;
  energy: number | null;
  mood: number | null;
  updatedAt: number;
}

export interface CarriageMessage {
  id: string;
  userId: string;
  displayName: string;
  avatarEmoji: string;
  avatarColor: string;
  avatarUrl?: string;
  type: 'chat' | 'cheer' | 'system' | 'pomo_event' | 'nudge';
  content: string;
  createdAt: number;
}
