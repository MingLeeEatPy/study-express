import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Cloud,
  CloudOff,
  Dices,
  HelpCircle,
  PictureInPicture2,
  Radio,
  ShieldCheck,
  TrainFront,
  Users
} from 'lucide-react';
import { api } from './lib/api';
import { enterVideoPiP } from './lib/pip';
import { ensureDay, nextSeq, pomoCount } from './lib/pomo';
import { checkpointsOf, mmss, phaseAt, todayKey, type PhaseInfo } from './lib/schedule';
import { TrainSound } from './lib/sound';
import { LIBRARY_NOURISH_LIST } from './lib/nourish';
import { isSupabaseMode, subscribeSupabaseCarriage, subscribeSupabaseState, type PresencePayload } from './lib/supabase';
import { AccountSecurityModal } from './components/AccountSecurityModal';
import { AuthScreen } from './components/AuthScreen';
import { CarriageView } from './components/CarriageView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LiveView } from './components/LiveView';
import { LogView } from './components/LogView';
import { NourishModal } from './components/NourishModal';
import { OnboardingModal } from './components/OnboardingModal';
import { PlanReviewPanel } from './components/PlanReviewPanel';
import { PomoModal } from './components/PomoModal';
import { TrainStage } from './components/TrainStage';
import { UserAvatar } from './components/UserAvatar';
import type { AppState, CarriageMessage, CarriageSummary, NourishItem, Passenger, User } from './types';

const CLIENT_ID = `cli_${Math.random().toString(36).slice(2, 10)}`;
const BOOT_CACHE_KEY = 'tt_boot_cache_v1';

function readBootCache(): { user: User; state: AppState } | null {
  try {
    const raw = localStorage.getItem(BOOT_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.user?.id && parsed?.state?.settings) return parsed;
  } catch {
    // ignore corrupt cache
  }
  return null;
}

function writeBootCache(user: User | null, state: AppState | null) {
  try {
    if (!user || !state) {
      localStorage.removeItem(BOOT_CACHE_KEY);
      return;
    }
    localStorage.setItem(BOOT_CACHE_KEY, JSON.stringify({ user, state }));
  } catch {
    // ignore quota error
  }
}

export default function App() {
  const cachedBoot = useRef(readBootCache());
  const [booting, setBooting] = useState(!cachedBoot.current);
  const [user, setUser] = useState<User | null>(cachedBoot.current?.user || null);
  const [lanIps, setLanIps] = useState<string[]>([]);
  const [port, setPort] = useState(3800);

  const [state, setState] = useState<AppState | null>(cachedBoot.current?.state || null);
  const [syncStatus, setSyncStatus] = useState<'synced' | 'saving' | 'offline'>('synced');
  const [wsConnected, setWsConnected] = useState(false);

  const [activeNav, setActiveNav] = useState<'focus' | 'carriages' | 'log'>('focus');
  const [backfillDate, setBackfillDate] = useState<string | null>(null);

  const [phase, setPhase] = useState<PhaseInfo>(() => phaseAt(new Date()));
  const [selfMode, setSelfMode] = useState({ running: false, kind: 'work' as 'work' | 'rest', remaining: 25 * 60, total: 25 * 60 });

  const [pomoModal, setPomoModal] = useState<{ open: boolean; type: 'go' | 'back' | 'stop' }>({ open: false, type: 'go' });
  const [nourishOpen, setNourishOpen] = useState(false);
  const [pickedNourish, setPickedNourish] = useState<NourishItem | null>(null);
  const [liveOpen, setLiveOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [restOverlayOpen, setRestOverlayOpen] = useState(false);

  const [carriages, setCarriages] = useState<CarriageSummary[]>([]);
  const [activeCarriage, setActiveCarriage] = useState<CarriageSummary | null>(null);
  const [pinnedCarriageId, setPinnedCarriageId] = useState<string | null>(() => localStorage.getItem('tt_pinned_carriage'));
  const [roster, setRoster] = useState<Passenger[]>([]);
  const [messages, setMessages] = useState<CarriageMessage[]>([]);

  const [toast, setToast] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const supaCarriageRef = useRef<{ updatePresence: (p: PresencePayload) => void; unsubscribe: () => void } | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const suppressSaveUntilRef = useRef<number>(0);
  const lastStageKeyRef = useRef<string>(phase.key);
  const firedCheckpointsRef = useRef<Set<string>>(new Set());
  const activeCarriageIdRef = useRef<string | null>(null);
  const pipExtraRef = useRef<{ done: number; onlineCount: number; intent: string; shift: 'day' | 'night' }>({
    done: 0,
    onlineCount: 0,
    intent: '',
    shift: 'day'
  });

  const notify = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  const loadCarriages = useCallback(async () => {
    try {
      const res = await api.listCarriages();
      setCarriages(res.carriages);
      return res.carriages;
    } catch {
      return [];
    }
  }, []);

  const selectCarriage = useCallback(async (carriageId: string) => {
    const res = await api.getCarriage(carriageId);
    setActiveCarriage(res.carriage);
    setRoster(res.roster);
    setMessages(res.messages);
    activeCarriageIdRef.current = carriageId;
    localStorage.setItem('tt_last_carriage', carriageId);

    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'board_carriage',
          carriageId,
          status: 'focus',
          mode: 'follow'
        })
      );
    }
  }, []);

  const leaveCarriage = useCallback(
    async (carriageId: string) => {
      await api.leaveCarriage(carriageId);
      if (activeCarriageIdRef.current === carriageId) {
        activeCarriageIdRef.current = null;
        setActiveCarriage(null);
        setRoster([]);
        setMessages([]);
        localStorage.removeItem('tt_last_carriage');
        if (wsRef.current?.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({ type: 'board_carriage', carriageId: '' }));
        }
      }
      await loadCarriages();
      notify('已离开该车厢');
    },
    [loadCarriages, notify]
  );

  // Fast parallel boot + background carriage hydration (eliminates 3-4s waterfall!)
  useEffect(() => {
    (async () => {
      try {
        const [me, st] = await Promise.all([api.me(), api.getState()]);
        setUser(me.user);
        setLanIps(me.lanIps || []);
        setPort(me.port || 3800);
        setState(st.state);
        writeBootCache(me.user, st.state);
        setBooting(false);

        const seenKey = `tt_onboarding_v1_${me.user.id}`;
        if (!localStorage.getItem(seenKey)) {
          setGuideOpen(true);
        }

        // Hydrate carriages asynchronously without blocking initial paint
        loadCarriages()
          .then((list) => {
            const pinnedId = localStorage.getItem('tt_pinned_carriage');
            const savedId = localStorage.getItem('tt_last_carriage');
            const target =
              list.find((c) => c.id === pinnedId && c.isMember) ||
              list.find((c) => c.id === savedId && c.isMember) ||
              list.find((c) => c.isMember);
            if (target) {
              selectCarriage(target.id).catch(() => {});
            }
          })
          .catch(() => {});
      } catch {
        writeBootCache(null, null);
        setUser(null);
        setState(null);
        setBooting(false);
      }
    })();
  }, [loadCarriages, selectCarriage]);

  // Debounced save to server
  const scheduleSave = useCallback((next: AppState) => {
    if (Date.now() < suppressSaveUntilRef.current) return;
    setSyncStatus('saving');
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(async () => {
      try {
        await api.saveState(next, CLIENT_ID);
        setSyncStatus('synced');
      } catch {
        setSyncStatus('offline');
      }
    }, 650);
  }, []);

  const updateState = useCallback(
    (updater: (prev: AppState) => AppState) => {
      setState((prev) => {
        if (!prev) return prev;
        const next = updater(prev);
        scheduleSave(next);
        return next;
      });
    },
    [scheduleSave]
  );

  // Real-time sync (Supabase Realtime in Cloud mode, WebSocket in Local mode)
  useEffect(() => {
    if (!user) return;
    if (isSupabaseMode) {
      setWsConnected(true);
      const unsub = subscribeSupabaseState(user.id, CLIENT_ID, (remoteState) => {
        suppressSaveUntilRef.current = Date.now() + 1400;
        setState(remoteState);
        setSyncStatus('synced');
      });
      return () => {
        unsub();
        setWsConnected(false);
      };
    }

    let alive = true;
    let reconnectTimer: number | null = null;

    const connect = () => {
      if (!alive) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        setWsConnected(true);
        if (activeCarriageIdRef.current) {
          ws.send(
            JSON.stringify({
              type: 'board_carriage',
              carriageId: activeCarriageIdRef.current,
              status: 'focus',
              mode: 'follow'
            })
          );
        }
      };

      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          if (msg.type === 'state_updated' && msg.clientId !== CLIENT_ID && msg.state) {
            suppressSaveUntilRef.current = Date.now() + 1400;
            setState(msg.state);
            setSyncStatus('synced');
          } else if (msg.type === 'carriage_roster' && msg.carriageId === activeCarriageIdRef.current) {
            setRoster(msg.roster || []);
          } else if (msg.type === 'carriage_message' && msg.carriageId === activeCarriageIdRef.current && msg.message) {
            setMessages((prev) => [...prev.slice(-49), msg.message]);
          }
        } catch {
          // ignore malformed frames
        }
      };

      ws.onclose = () => {
        setWsConnected(false);
        if (alive) {
          reconnectTimer = window.setTimeout(connect, 2500);
        }
      };
    };

    connect();
    return () => {
      alive = false;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, [user]);

  // Supabase Realtime Carriage Presence & Messages subscription
  useEffect(() => {
    if (!isSupabaseMode || !user || !activeCarriage) return;
    const sub = subscribeSupabaseCarriage(
      activeCarriage.id,
      {
        userId: user.id,
        status: 'focus',
        mode: state?.settings?.follow ? 'follow' : 'self',
        intent: '',
        todayDone: 0
      },
      {
        onPresenceSync: (onlineMap) => {
          setRoster((prev) =>
            prev.map((p) => {
              const live = onlineMap.get(p.userId);
              return live
                ? {
                    ...p,
                    online: true,
                    status: live.status,
                    mode: live.mode,
                    intent: live.intent,
                    todayDone: live.todayDone
                  }
                : { ...p, online: false, status: 'offline' };
            })
          );
        },
        onNewMessage: (msg) => {
          setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev.slice(-49), msg]));
        },
        onMembersChanged: () => {
          api.getCarriage(activeCarriage.id).then((r) => setRoster(r.roster)).catch(() => {});
        }
      }
    );
    supaCarriageRef.current = sub;
    return () => {
      sub.unsubscribe();
      supaCarriageRef.current = null;
    };
  }, [user, activeCarriage?.id]);

  // Real-clock schedule ticker + sounds + 3 checkpoints
  useEffect(() => {
    const timer = window.setInterval(() => {
      const now = new Date();
      const ph = phaseAt(now, state?.settings?.shift || 'day');
      setPhase(ph);

      // Keep browser tab title reflecting live phase so breaks are hard to miss
      if (state?.settings?.follow) {
        if (ph.kind === 'short' || ph.kind === 'long') {
          document.title = `☕ 到站休息 ${mmss(ph.remaining)} · 自习专列`;
        } else if (ph.kind === 'work') {
          document.title = `🚂 ${mmss(ph.remaining)} 专注中 · 自习专列`;
        } else {
          document.title = '自习专列 · Study Express';
        }
      }

      if (state?.settings?.follow) {
        // Stage transition cues
        if (ph.key !== lastStageKeyRef.current) {
          lastStageKeyRef.current = ph.key;
          const vol = state.settings.volume ?? 0.55;
          const pack = state.settings.soundPack || 'auto';
          const th = state.settings.theme || 'sunlit';
          const voiceOn = state.settings.voicePromptOn !== false;
          const overlayOn = state.settings.restOverlayOn !== false;

          const autoPickNourish = (dur: '5' | 'long') => {
            const off = new Set(state.nourish?.off || []);
            const src = state.nourish?.list?.length ? state.nourish.list : LIBRARY_NOURISH_LIST;
            const pool = src.filter((x) => x.dur === dur && !off.has(x.id));
            if (pool.length) {
              setPickedNourish(pool[Math.floor(Math.random() * pool.length)]);
            }
          };

          if (ph.kind === 'work') {
            setRestOverlayOpen(false);
            if (state.settings.soundOn) TrainSound.depart(vol, pack, th);
            if (voiceOn) {
              TrainSound.speak('休息结束，列车准备发车，带着觉察开启下一颗番茄吧。', Math.min(1, vol + 0.25), 900);
            }
            notify(`🚂 ${ph.label}发车啦！`);
          } else if (ph.kind === 'short') {
            autoPickNourish('5');
            if (overlayOn) setRestOverlayOpen(true);
            if (state.settings.soundOn) TrainSound.arrive(vol, pack, th);
            if (voiceOn) {
              TrainSound.speak('到站啦！请先放下笔，这五分钟的休息很重要，快起身喝口温水、远眺窗外吧。', Math.min(1, vol + 0.25), 650);
            }
            notify('☕ 到站短休 5 分钟 · 先放下笔好好回血');
          } else if (ph.kind === 'long') {
            autoPickNourish('long');
            if (overlayOn) setRestOverlayOpen(true);
            if (state.settings.soundOn) TrainSound.longBreak(vol, pack, th);
            if (voiceOn) {
              TrainSound.speak('辛苦啦！现在进入长休时段，请彻底离开屏幕，去散步或小睡回血吧。', Math.min(1, vol + 0.25), 750);
            }
            notify('🎐 进入长休时段，彻底离开屏幕回血吧');
          } else if (ph.kind === 'wait' && !ph.nextLabel) {
            setRestOverlayOpen(false);
            if (state.settings.soundOn) TrainSound.finishDay(vol, pack, th);
            if (voiceOn) {
              TrainSound.speak('今日自习专列全线收车，辛苦啦，别忘了写一下今天的复盘。', Math.min(1, vol + 0.25), 900);
            }
            notify('🎉 今日列车全线收车，辛苦啦！');
          }
        }

        // 3 Checkpoints during work (optional via soundCheckpoints toggle)
        if (ph.kind === 'work' && state.settings.soundOn && state.settings.soundCheckpoints !== false) {
          const dayStr = todayKey(now);
          for (const ck of checkpointsOf(ph)) {
            const ckId = `${dayStr}|${ph.key}|${ck.t}`;
            if (ph.elapsed >= ck.t && ph.elapsed < ck.t + 3 && !firedCheckpointsRef.current.has(ckId)) {
              firedCheckpointsRef.current.add(ckId);
              TrainSound.checkpoint(state.settings.volume ?? 0.55, state.settings.soundPack || 'auto', state.settings.theme || 'sunlit');
            }
          }
        }
      }
    }, 500);

    return () => clearInterval(timer);
  }, [state?.settings?.follow, state?.settings?.shift, state?.settings?.soundOn, state?.settings?.soundPack, state?.settings?.soundCheckpoints, state?.settings?.voicePromptOn, state?.settings?.restOverlayOn, state?.settings?.theme, state?.settings?.volume, state?.nourish, notify]);

  // Self-drive countdown ticker
  useEffect(() => {
    if (!selfMode.running || state?.settings?.follow) return;
    const id = window.setInterval(() => {
      setSelfMode((prev) => {
        if (!prev.running) return prev;
        if (prev.remaining <= 1) {
          const nextKind = prev.kind === 'work' ? 'rest' : 'work';
          const nextSec = (nextKind === 'work' ? state?.settings?.workMin || 25 : state?.settings?.restMin || 5) * 60;
          if (state?.settings?.soundOn) {
            if (nextKind === 'rest') TrainSound.arrive(state.settings.volume);
            else TrainSound.depart(state.settings.volume);
          }
          return { running: true, kind: nextKind, remaining: nextSec, total: nextSec };
        }
        return { ...prev, remaining: prev.remaining - 1 };
      });
    }, 1000);
    return () => clearInterval(id);
  }, [selfMode.running, state?.settings?.follow, state?.settings?.workMin, state?.settings?.restMin, state?.settings?.soundOn, state?.settings?.volume]);

  // Broadcast live presence to active carriage
  const today = todayKey();
  const todayData = state ? ensureDay(state.days[today]) : ensureDay();
  const todayDone = pomoCount(todayData.pomodoros);
  const lastUnmatchedGo = [...todayData.pomodoros].reverse().find((p) => p.type === 'go' && !p.matched);
  const currentIntent = lastUnmatchedGo?.intent || '';

  // Keep PiP window reading fresh live state on every tick (fixes frozen first-tomato intent!)
  pipExtraRef.current = {
    done: todayDone,
    onlineCount: roster.filter((p) => p.online).length,
    intent: currentIntent,
    shift: state?.settings?.shift || 'day'
  };

  useEffect(() => {
    if (!activeCarriage) return;
    const status = !state?.settings?.follow
      ? 'self'
      : phase.kind === 'work'
        ? 'focus'
        : phase.kind === 'short'
          ? 'short'
          : phase.kind === 'long'
            ? 'long'
            : 'wait';

    if (isSupabaseMode && user && supaCarriageRef.current) {
      supaCarriageRef.current.updatePresence({
        userId: user.id,
        status,
        mode: state?.settings?.follow ? 'follow' : 'self',
        intent: user.shareIntent ? currentIntent : '',
        todayDone
      });
      return;
    }

    if (!wsConnected || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;

    wsRef.current.send(
      JSON.stringify({
        type: 'presence_update',
        status,
        mode: state?.settings?.follow ? 'follow' : 'self',
        intent: currentIntent,
        todayDone
      })
    );
  }, [wsConnected, user, activeCarriage, phase.kind, state?.settings?.follow, currentIntent, todayDone]);

  // Sync daily progress to group progress wall whenever todayDone / dailyGoal changes
  useEffect(() => {
    if (!activeCarriage || !user || !state) return;
    api
      .syncGroupProgress(activeCarriage.id, {
        todayDone,
        dailyGoal: state.settings.dailyGoal || 12,
        streak: state.streak?.current || 0,
        progressDate: today
      })
      .catch(() => {});
  }, [activeCarriage?.id, user?.id, todayDone, state?.settings?.dailyGoal, state?.streak?.current, today]);

  // Submit pomodoro (v2.1 + v2.3 paired kernel logic)
  const handlePomoSubmit = async (payload: {
    type: 'go' | 'back' | 'stop';
    time: string;
    intent: string;
    energy: number;
    mood: number;
    actionIndex: number;
    broadcastToCarriage: boolean;
    broadcastIntent: boolean;
    didCopy: boolean;
  }) => {
    if (!state) return;
    const nowTs = Date.now();
    const dKey = todayKey();
    let seqUsed = nextSeq(todayData.pomodoros);
    let finalIntent = payload.intent;

    updateState((prev) => {
      const curDay = ensureDay(prev.days[dKey]);
      const pomos = [...curDay.pomodoros];
      const actions = [...curDay.plan.actions];

      if (payload.type === 'go') {
        const seq = nextSeq(pomos);
        seqUsed = seq;
        pomos.push({
          seq,
          type: 'go',
          intent: payload.intent,
          time: payload.time,
          energy: payload.energy,
          mood: payload.mood,
          ts: nowTs,
          actionIndex: payload.actionIndex
        });
      } else if (payload.type === 'back') {
        // Pair with latest unmatched go
        let pairIdx = -1;
        for (let i = pomos.length - 1; i >= 0; i--) {
          if (pomos[i].type === 'go' && !pomos[i].matched) {
            pairIdx = i;
            break;
          }
        }
        let seq = nextSeq(pomos);
        let len = prev.settings.follow ? 25 : prev.settings.workMin || 25;
        let actIdx = payload.actionIndex;

        if (pairIdx >= 0) {
          const goRec = pomos[pairIdx];
          seq = goRec.seq;
          seqUsed = seq;
          if (!finalIntent && goRec.intent) finalIntent = goRec.intent;
          if (actIdx < 0 && goRec.actionIndex !== undefined && goRec.actionIndex >= 0) actIdx = goRec.actionIndex;
          // Prefer exact edited HH:MM difference when both times are present
          const parseMin = (t?: string) => {
            if (!t || !/^\d{1,2}:\d{2}$/.test(t)) return null;
            const [hh, mm] = t.split(':').map(Number);
            return hh * 60 + mm;
          };
          const gm = parseMin(goRec.time);
          const bm = parseMin(payload.time);
          if (gm !== null && bm !== null && bm > gm && bm - gm <= 480) {
            len = bm - gm;
          } else {
            const diffMin = Math.round((nowTs - (goRec.ts || nowTs)) / 60000);
            if (diffMin >= 1 && diffMin <= 480) len = diffMin;
          }
          pomos[pairIdx] = { ...goRec, matched: true, backIntent: finalIntent };
        } else {
          seqUsed = seq;
        }

        pomos.push({
          seq,
          type: 'back',
          intent: finalIntent,
          time: payload.time,
          energy: payload.energy,
          mood: payload.mood,
          ts: nowTs,
          len,
          actionIndex: actIdx
        });

        if (actIdx >= 0 && actions[actIdx]) {
          actions[actIdx] = { ...actions[actIdx], actual: (actions[actIdx].actual || 0) + 1 };
        }
      } else {
        // stop / interrupt
        const lastSeq = pomos.length ? pomos[pomos.length - 1].seq : 1;
        seqUsed = lastSeq;
        pomos.push({
          seq: lastSeq,
          type: 'stop',
          intent: payload.intent || '被打断',
          time: payload.time,
          energy: payload.energy,
          mood: payload.mood,
          ts: nowTs
        });
      }

      return {
        ...prev,
        days: {
          ...prev.days,
          [dKey]: {
            ...curDay,
            plan: { ...curDay.plan, actions },
            pomodoros: pomos,
            workDone: pomoCount(pomos)
          }
        }
      };
    });

    if (payload.broadcastToCarriage && activeCarriage) {
      const showIntentText = payload.broadcastIntent && Boolean(finalIntent);
      const text =
        payload.type === 'go'
          ? `上车开启第 #${seqUsed} 颗番茄${showIntentText ? `：${finalIntent}` : ''}`
          : payload.type === 'back'
            ? `完成了第 #${seqUsed} 颗番茄 🍅${showIntentText ? `（${finalIntent}）` : ''}`
            : `记录了一次中断，调整后继续出发`;
      api.sendCarriageMessage(activeCarriage.id, 'pomo_event', text).catch(() => {});
    }

    const copyNote = payload.didCopy ? ' · 已复制' : '';
    notify(
      payload.type === 'back'
        ? `🍅 第 #${seqUsed} 颗番茄已到站记账${copyNote}`
        : payload.type === 'go'
          ? `▶ 第 #${seqUsed} 颗番茄已开始${copyNote}`
          : `⚡ 已记录打断${copyNote}`
    );
  };

  const handleOpenPiP = async () => {
    const res = await enterVideoPiP(() => pipExtraRef.current);
    if (!res.ok && res.reason) {
      notify(res.reason);
    } else {
      notify('已开启系统画中画小窗（可切到 Notability / B站 等 App）');
    }
  };

  const handleLoginSuccess = async (loggedUser: User) => {
    setUser(loggedUser);
    const [me, st, list] = await Promise.all([api.me(), api.getState(), loadCarriages()]);
    setLanIps(me.lanIps || []);
    setPort(me.port || 3800);
    setState(st.state);
    const first = list.find((c) => c.isMember);
    if (first) await selectCarriage(first.id);
    const seenKey = `tt_onboarding_v1_${loggedUser.id}`;
    if (!localStorage.getItem(seenKey)) {
      setGuideOpen(true);
    }
    notify(`欢迎回到自习专列，${loggedUser.displayName}！`);
  };

  const handleLogout = async () => {
    await api.logout().catch(() => {});
    wsRef.current?.close();
    writeBootCache(null, null);
    setUser(null);
    setState(null);
    setActiveCarriage(null);
    setAccountOpen(false);
  };

  if (booting) {
    return (
      <div className="min-h-dvh flex items-center justify-center text-sm text-[#5C6B70]">
        🚂 正在连接自习专列...
      </div>
    );
  }

  if (!user || !state) {
    return <AuthScreen onSuccess={handleLoginSuccess} />;
  }

  const onlineCount = roster.filter((p) => p.online).length;

  return (
    <div className="min-h-dvh pb-12">
      {/* Top Navigation Bar (iPad & PC responsive) */}
      <header className="sticky top-0 z-30 bg-[#FAF6EE]/85 backdrop-blur-md border-b border-[#E7DEC9]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          {/* Brand */}
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-[#E85D4A] to-[#F59E0B] text-white flex items-center justify-center shadow-sm">
              <TrainFront className="w-5 h-5" />
            </div>
            <div className="hidden sm:block">
              <div className="text-sm font-extrabold text-[#1F2A2E] leading-tight">自习专列 <span className="text-[10px] font-semibold text-[#8A969B]">Study Express</span></div>
              <div className="text-[10px] text-[#7A878C] flex items-center gap-1">
                {syncStatus === 'offline' ? (
                  <><CloudOff className="w-3 h-3 text-rose-500" /> 离线</>
                ) : (
                  <><Cloud className="w-3 h-3 text-emerald-600" /> {syncStatus === 'saving' ? '同步中...' : '多端已实时同步'}</>
                )}
              </div>
            </div>
          </div>

          {/* Primary Nav */}
          <nav className="flex items-center gap-1 p-1 rounded-2xl bg-[#F0E8DA]/90">
            {[
              { id: 'focus', label: '专注工作台', icon: TrainFront },
              { id: 'carriages', label: `列车车厢${onlineCount ? ` (${onlineCount})` : ''}`, icon: Users },
              { id: 'log', label: '乘车日志', icon: BookOpen }
            ].map((item) => {
              const Icon = item.icon;
              const active = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveNav(item.id as typeof activeNav)}
                  className={`inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                    active ? 'bg-white text-[#1F2A2E] shadow-sm' : 'text-[#5C6B70] hover:text-[#1F2A2E]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right Quick Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              className="p-2 sm:px-3 sm:py-2 rounded-xl bg-white/80 hover:bg-white border border-[#E6DCCB] text-xs font-semibold text-[#1F2A2E] inline-flex items-center gap-1.5 cursor-pointer"
              title="新手玩法指南"
            >
              <HelpCircle className="w-4 h-4 text-amber-600" />
              <span className="hidden lg:inline">指南</span>
            </button>

            <button
              type="button"
              onClick={() => setNourishOpen(true)}
              className="p-2 sm:px-3 sm:py-2 rounded-xl bg-white/80 hover:bg-white border border-[#E6DCCB] text-xs font-semibold text-[#1F2A2E] inline-flex items-center gap-1.5 cursor-pointer"
              title="休息滋养站"
            >
              <Dices className="w-4 h-4 text-emerald-600" />
              <span className="hidden md:inline">滋养站</span>
            </button>

            <button
              type="button"
              onClick={handleOpenPiP}
              className="p-2 sm:px-3 sm:py-2 rounded-xl bg-white/80 hover:bg-white border border-[#E6DCCB] text-xs font-semibold text-[#1F2A2E] inline-flex items-center gap-1.5 cursor-pointer"
              title="开启悬浮小窗（支持 iPad Safari 画中画与桌面端）"
            >
              <PictureInPicture2 className="w-4 h-4 text-sky-600" />
              <span className="hidden md:inline">小窗</span>
            </button>

            <button
              type="button"
              onClick={() => setLiveOpen(true)}
              className="p-2 sm:px-3 sm:py-2 rounded-xl bg-white/80 hover:bg-white border border-[#E6DCCB] text-xs font-semibold text-[#1F2A2E] inline-flex items-center gap-1.5 cursor-pointer"
              title="Study With Me 直播画面"
            >
              <Radio className="w-4 h-4 text-[#E85D4A]" />
              <span className="hidden lg:inline">直播</span>
            </button>

            <button
              type="button"
              onClick={() => setAccountOpen(true)}
              className="inline-flex items-center gap-2 pl-1.5 pr-2.5 py-1.5 rounded-2xl bg-white/90 hover:bg-white border border-[#E6DCCB] shadow-xs cursor-pointer"
              title="账号安全与多端设置"
            >
              <UserAvatar
                avatarUrl={user.avatarUrl}
                avatarEmoji={user.avatarEmoji}
                avatarColor={user.avatarColor}
                name={user.displayName}
                size="md"
              />
              <span className="hidden sm:inline text-xs font-bold text-[#1F2A2E] max-w-[80px] truncate">
                {user.displayName}
              </span>
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-5">
        <ErrorBoundary onReset={() => setActiveNav('focus')}>
        {activeNav === 'focus' && (
          <div className="grid lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-7 lg:sticky lg:top-20">
              <TrainStage
                phase={phase}
                settings={state.settings}
                todayData={todayData}
                currentIntent={currentIntent}
                activeGoSeq={lastUnmatchedGo?.seq || null}
                activeGoTime={lastUnmatchedGo?.time || ''}
                restActivity={pickedNourish?.name || ''}
                selfMode={selfMode}
                activeCarriage={activeCarriage}
                roster={roster}
                onToggleFollow={(follow) =>
                  updateState((prev) => ({ ...prev, settings: { ...prev.settings, follow } }))
                }
                onChangeShift={(shift) => {
                  updateState((prev) => ({ ...prev, settings: { ...prev.settings, shift } }));
                  setPhase(phaseAt(new Date(), shift));
                  if (shift === 'night') {
                    notify('🌙 已切换到期末夜班车（23:30–07:30），每段长休务必小睡回血！');
                  } else {
                    notify('☀️ 已切回白昼班次（08:30–22:30）');
                  }
                }}
                onToggleSound={() =>
                  updateState((prev) => ({
                    ...prev,
                    settings: { ...prev.settings, soundOn: !prev.settings.soundOn }
                  }))
                }
                onChangeTheme={(theme) => {
                  updateState((prev) => ({
                    ...prev,
                    settings: { ...prev.settings, theme }
                  }));
                  if (state.settings.soundOn) {
                    TrainSound.depart(state.settings.volume ?? 0.6, state.settings.soundPack || 'auto', theme);
                  }
                }}
                onSelfStart={() => setSelfMode((p) => ({ ...p, running: true }))}
                onSelfPause={() => setSelfMode((p) => ({ ...p, running: false }))}
                onSelfReset={() => {
                  const sec = (state.settings.workMin || 25) * 60;
                  setSelfMode({ running: false, kind: 'work', remaining: sec, total: sec });
                }}
                onOpenPomo={(type) => setPomoModal({ open: true, type })}
                onOpenNourish={() => setNourishOpen(true)}
                onOpenCarriages={() => setActiveNav('carriages')}
              />
            </div>

            <div className="lg:col-span-5">
              <PlanReviewPanel
                state={state}
                backfillDate={backfillDate}
                onExitBackfill={() => setBackfillDate(null)}
                onUpdateState={updateState}
                onNotify={notify}
              />
            </div>
          </div>
        )}

        {activeNav === 'carriages' && (
          <CarriageView
            user={user}
            carriages={carriages}
            activeCarriage={activeCarriage}
            pinnedCarriageId={pinnedCarriageId}
            roster={roster}
            messages={messages}
            isWorking={Boolean(state.settings.follow && phase.kind === 'work')}
            onPinCarriage={(id) => {
              setPinnedCarriageId(id);
              if (id) {
                localStorage.setItem('tt_pinned_carriage', id);
                notify('⭐ 已设为常驻学习小组，下次打开自动登车！');
              } else {
                localStorage.removeItem('tt_pinned_carriage');
                notify('已取消常驻设置');
              }
            }}
            onRefreshList={async () => {
              await loadCarriages();
            }}
            onSelectCarriage={selectCarriage}
            onLeaveCarriage={leaveCarriage}
            onNotify={notify}
          />
        )}

        {activeNav === 'log' && (
          <LogView
            state={state}
            onJumpBackfill={(dateKey) => {
              setBackfillDate(dateKey);
              setActiveNav('focus');
              notify(`已切换到 ${dateKey} 的日复盘补写模式`);
            }}
          />
        )}
        </ErrorBoundary>
      </main>

      {/* Modals */}
      <PomoModal
        open={pomoModal.open}
        initialType={pomoModal.type}
        seqNumber={pomoModal.type === 'back' && lastUnmatchedGo ? lastUnmatchedGo.seq : nextSeq(todayData.pomodoros)}
        defaultIntent={currentIntent}
        actions={todayData.plan.actions}
        onClose={() => setPomoModal((p) => ({ ...p, open: false }))}
        onSubmit={handlePomoSubmit}
      />

      <NourishModal
        open={nourishOpen}
        state={state}
        picked={pickedNourish}
        onPick={(item) => setPickedNourish(item)}
        onUpdateNourish={(nourish) => updateState((prev) => ({ ...prev, nourish }))}
        onClose={() => setNourishOpen(false)}
      />

      {liveOpen && (
        <LiveView
          phase={phase}
          todayDone={todayDone}
          dailyGoal={state.settings.dailyGoal}
          northStar={todayData.plan.northStar}
          currentIntent={currentIntent}
          restActivity={pickedNourish?.name || ''}
          activeCarriage={activeCarriage}
          roster={roster}
          theme={state.settings.theme}
          onExit={() => setLiveOpen(false)}
        />
      )}

      <AccountSecurityModal
        open={accountOpen}
        user={user}
        state={state}
        lanIps={lanIps}
        port={port}
        onUserUpdated={(nextUser) => {
          setUser(nextUser);
          writeBootCache(nextUser, state);
        }}
        onStateUpdated={(next) => {
          setState(next);
          scheduleSave(next);
        }}
        onLogout={handleLogout}
        onNotify={notify}
        onClose={() => setAccountOpen(false)}
      />

      <OnboardingModal
        open={guideOpen}
        onClose={(markSeen) => {
          setGuideOpen(false);
          if (markSeen && user) {
            localStorage.setItem(`tt_onboarding_v1_${user.id}`, '1');
          }
        }}
        onGoCarriages={() => setActiveNav('carriages')}
      />

      {/* Hard-to-ignore Fullscreen Rest Takeover Card (5+25 core!) */}
      {restOverlayOpen && (phase.kind === 'short' || phase.kind === 'long') && (
        <div className="fixed inset-0 z-50 bg-[#153027]/90 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-[#FFFDF8] text-[#1F2A2E] p-7 text-center shadow-2xl space-y-5 border border-emerald-200/80">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-900 text-xs font-bold">
              {phase.kind === 'long' ? '🎐 进入长休回血' : '☕ 到站短休 · 请先放下笔'}
            </div>

            <div className="tabular-nums text-6xl font-black text-emerald-700 tracking-tight leading-none">
              {mmss(phase.remaining)}
            </div>

            <p className="text-xs text-[#5C6B70] leading-relaxed">
              番茄钟的核心是 <b>5 + 25</b>，而不是 25 + 5。<br />
              这 {phase.kind === 'long' ? '段长休' : ' 5 分钟'}的真正离屏休息，决定了下一颗的专注质量。
            </p>

            {pickedNourish && (
              <div className="p-4 rounded-2xl bg-[#FAF6EE] border border-[#EAE0CF] space-y-1">
                <div className="text-2xl">{pickedNourish.cat === 'move' ? '💪' : '☕'}</div>
                <div className="text-base font-extrabold text-[#1F2A2E]">{pickedNourish.name}</div>
                <div className="text-xs text-[#6B777D]">{pickedNourish.desc}</div>
                <div className="text-[11px] font-bold text-emerald-700 pt-0.5">建议：{pickedNourish.tip}</div>
              </div>
            )}

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => {
                  const dur = phase.kind === 'long' ? 'long' : '5';
                  const off = new Set(state.nourish?.off || []);
                  const src = state.nourish?.list?.length ? state.nourish.list : LIBRARY_NOURISH_LIST;
                  const pool = src.filter((x) => x.dur === dur && !off.has(x.id) && x.id !== pickedNourish?.id);
                  if (pool.length) setPickedNourish(pool[Math.floor(Math.random() * pool.length)]);
                }}
                className="px-4 py-3 rounded-xl bg-[#F3ECE0] hover:bg-[#E8DEC9] text-[#1F2A2E] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Dices className="w-4 h-4 text-emerald-700" /> 换一个
              </button>
              <button
                type="button"
                onClick={() => setRestOverlayOpen(false)}
                className="flex-1 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md cursor-pointer"
              >
                我知道了，先去休息 ☕
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 rounded-2xl bg-[#1F2A2E] text-white text-xs font-semibold shadow-xl border border-white/10">
          {toast}
        </div>
      )}
    </div>
  );
}
