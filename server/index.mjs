import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cookieParser from 'cookie-parser';
import { WebSocketServer } from 'ws';
import { db, getOrCreateUserState } from './db.mjs';
import {
  SESSION_COOKIE,
  authenticateToken,
  checkRateLimit,
  clearSessionCookie,
  createSession,
  hashPassword,
  parseCookieHeader,
  requireAuth,
  setSessionCookie,
  verifyPassword
} from './auth.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3800);
const CLIENT_DIST = path.resolve(__dirname, '../dist/client');

const app = express();
app.disable('x-powered-by');
app.use(cookieParser());
app.use(express.json({ limit: '5mb' }));

// Security headers
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// ========================
// WebSocket Presence & Sync
// ========================
// userId -> Set<ws>
const userSockets = new Map();
// carriageId -> Map<userId, PresenceInfo>
const carriagePresence = new Map();
// ws -> { userId, sessionId, user, carriageId }
const socketMeta = new Map();

function addUserSocket(userId, ws) {
  if (!userSockets.has(userId)) userSockets.set(userId, new Set());
  userSockets.get(userId).add(ws);
}

function removeUserSocket(userId, ws) {
  const set = userSockets.get(userId);
  if (set) {
    set.delete(ws);
    if (set.size === 0) userSockets.delete(userId);
  }
}

function sendJson(ws, data) {
  if (ws.readyState === 1) {
    ws.send(JSON.stringify(data));
  }
}

function broadcastToUser(userId, data, excludeWs = null) {
  const set = userSockets.get(userId);
  if (!set) return;
  for (const ws of set) {
    if (ws !== excludeWs) sendJson(ws, data);
  }
}

function getCarriageRoster(carriageId) {
  const members = db.prepare(`
    SELECT m.user_id, m.seat_no, m.joined_at, m.today_done, m.daily_goal, m.streak, m.progress_date,
           u.username, u.display_name, u.avatar_emoji, u.avatar_color, u.avatar_url, u.share_intent
    FROM carriage_members m
    JOIN users u ON u.id = m.user_id
    WHERE m.carriage_id = ?
    ORDER BY m.seat_no ASC
  `).all(carriageId);

  const onlineMap = carriagePresence.get(carriageId) || new Map();
  const todayStr = new Date().toISOString().slice(0, 10);

  return members.map((m) => {
    const live = onlineMap.get(m.user_id);
    const savedDone = m.progress_date === todayStr ? Number(m.today_done || 0) : 0;
    return {
      userId: m.user_id,
      username: m.username,
      displayName: m.display_name,
      avatarEmoji: m.avatar_emoji,
      avatarColor: m.avatar_color,
      avatarUrl: m.avatar_url || '',
      seatNo: m.seat_no,
      online: Boolean(live),
      status: live?.status || 'offline',
      mode: live?.mode || 'follow',
      intent: m.share_intent ? (live?.intent || '') : '',
      todayDone: live?.todayDone ?? savedDone,
      dailyGoal: Number(m.daily_goal || 12),
      streak: Number(m.streak || 0),
      energy: live?.energy ?? null,
      mood: live?.mood ?? null,
      updatedAt: live?.updatedAt || m.joined_at
    };
  });
}

function broadcastCarriage(carriageId, data) {
  for (const [ws, meta] of socketMeta.entries()) {
    if (meta.carriageId === carriageId) {
      sendJson(ws, data);
    }
  }
}

function broadcastCarriageRoster(carriageId) {
  const roster = getCarriageRoster(carriageId);
  broadcastCarriage(carriageId, { type: 'carriage_roster', carriageId, roster });
}

function generateInviteCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  const bytes = crypto.randomBytes(6);
  for (let i = 0; i < 6; i++) code += chars[bytes[i] % chars.length];
  return code;
}

function getLanIps() {
  const nets = os.networkInterfaces();
  const ips = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) ips.push(net.address);
    }
  }
  return ips;
}

// ========================
// Auth & Account Security APIs
// ========================
app.get('/api/health', (req, res) => {
  res.json({ ok: true, time: Date.now(), lanIps: getLanIps(), port: PORT });
});

app.post('/api/auth/register', (req, res) => {
  const ip = req.socket?.remoteAddress || '';
  if (!checkRateLimit(`reg:${ip}`, 10, 15 * 60 * 1000)) {
    return res.status(429).json({ error: '操作过于频繁，请稍后再试' });
  }

  const username = String(req.body?.username || '').trim();
  const password = String(req.body?.password || '');
  const displayName = String(req.body?.displayName || username).trim();
  const avatarEmoji = String(req.body?.avatarEmoji || '🍅').slice(0, 4);
  const avatarColor = String(req.body?.avatarColor || '#E85D4A').slice(0, 16);
  const avatarUrl = String(req.body?.avatarUrl || '').slice(0, 120000);

  if (!/^[a-zA-Z0-9_\-]{3,24}$/.test(username)) {
    return res.status(400).json({ error: '用户名需为 3–24 位字母、数字、下划线或连字符' });
  }
  if (password.length < 8) {
    return res.status(400).json({ error: '为了账号安全，密码至少需要 8 位字符' });
  }
  if (!displayName || displayName.length > 24) {
    return res.status(400).json({ error: '昵称需在 1–24 字之间' });
  }

  const exists = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
  if (exists) {
    return res.status(409).json({ error: '该用户名已被注册，请换一个' });
  }

  const userId = crypto.randomUUID();
  const now = Date.now();
  const passwordHash = hashPassword(password);

  db.prepare(`
    INSERT INTO users (id, username, display_name, avatar_emoji, avatar_color, avatar_url, password_hash, role, share_intent, created_at, updated_at, last_login_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'user', 1, ?, ?, ?)
  `).run(userId, username, displayName, avatarEmoji, avatarColor, avatarUrl, passwordHash, now, now, now);

  getOrCreateUserState(userId);
  const session = createSession(userId, req);
  setSessionCookie(res, session.rawToken, req);

  res.status(201).json({
    user: {
      id: userId,
      username,
      displayName,
      avatarEmoji,
      avatarColor,
      avatarUrl,
      role: 'user',
      shareIntent: true,
      createdAt: now
    },
    deviceName: session.deviceName
  });
});

app.post('/api/auth/login', (req, res) => {
  const ip = req.socket?.remoteAddress || '';
  if (!checkRateLimit(`login:${ip}`, 20, 15 * 60 * 1000)) {
    return res.status(429).json({ error: '登录尝试次数过多，请 15 分钟后再试' });
  }

  const username = String(req.body?.username || '').trim();
  const password = String(req.body?.password || '');

  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
  if (!user || !verifyPassword(password, user.password_hash)) {
    return res.status(401).json({ error: '用户名或密码错误' });
  }

  const session = createSession(user.id, req);
  setSessionCookie(res, session.rawToken, req);

  res.json({
    user: {
      id: user.id,
      username: user.username,
      displayName: user.display_name,
      avatarEmoji: user.avatar_emoji,
      avatarColor: user.avatar_color,
      avatarUrl: user.avatar_url || '',
      role: user.role,
      shareIntent: Boolean(user.share_intent),
      createdAt: user.created_at
    },
    deviceName: session.deviceName
  });
});

app.post('/api/auth/logout', requireAuth, (req, res) => {
  db.prepare('DELETE FROM sessions WHERE id = ?').run(req.auth.sessionId);
  clearSessionCookie(res);
  res.json({ ok: true });
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({
    user: req.auth.user,
    sessionId: req.auth.sessionId,
    deviceName: req.auth.deviceName,
    lanIps: getLanIps(),
    port: PORT
  });
});

app.patch('/api/account/profile', requireAuth, (req, res) => {
  const displayName = String(req.body?.displayName ?? req.auth.user.displayName).trim();
  const avatarEmoji = String(req.body?.avatarEmoji ?? req.auth.user.avatarEmoji).slice(0, 4);
  const avatarColor = String(req.body?.avatarColor ?? req.auth.user.avatarColor).slice(0, 16);
  const avatarUrl = req.body?.avatarUrl === undefined ? (req.auth.user.avatarUrl || '') : String(req.body.avatarUrl).slice(0, 120000);
  const shareIntent = req.body?.shareIntent === undefined ? req.auth.user.shareIntent : Boolean(req.body.shareIntent);

  if (!displayName || displayName.length > 24) {
    return res.status(400).json({ error: '昵称需在 1–24 字之间' });
  }

  const now = Date.now();
  db.prepare(`
    UPDATE users SET display_name = ?, avatar_emoji = ?, avatar_color = ?, avatar_url = ?, share_intent = ?, updated_at = ?
    WHERE id = ?
  `).run(displayName, avatarEmoji, avatarColor, avatarUrl, shareIntent ? 1 : 0, now, req.auth.user.id);

  // Update any carriages this user is in
  const rooms = db.prepare('SELECT carriage_id FROM carriage_members WHERE user_id = ?').all(req.auth.user.id);
  for (const r of rooms) broadcastCarriageRoster(r.carriage_id);

  res.json({
    user: {
      ...req.auth.user,
      displayName,
      avatarEmoji,
      avatarColor,
      avatarUrl,
      shareIntent
    }
  });
});

app.post('/api/account/password', requireAuth, (req, res) => {
  const currentPassword = String(req.body?.currentPassword || '');
  const newPassword = String(req.body?.newPassword || '');

  if (newPassword.length < 8) {
    return res.status(400).json({ error: '新密码至少需要 8 位字符' });
  }

  const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(req.auth.user.id);
  if (!row || !verifyPassword(currentPassword, row.password_hash)) {
    return res.status(400).json({ error: '当前密码不正确' });
  }

  const newHash = hashPassword(newPassword);
  db.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').run(newHash, Date.now(), req.auth.user.id);
  // Security best practice: revoke all other sessions when password changes
  db.prepare('DELETE FROM sessions WHERE user_id = ? AND id != ?').run(req.auth.user.id, req.auth.sessionId);

  res.json({ ok: true, message: '密码已更新，其他设备会话已安全下线' });
});

app.get('/api/account/sessions', requireAuth, (req, res) => {
  const rows = db.prepare(`
    SELECT id, device_name, ip, created_at, last_seen_at, expires_at
    FROM sessions
    WHERE user_id = ? AND expires_at > ?
    ORDER BY last_seen_at DESC
  `).all(req.auth.user.id, Date.now());

  res.json({
    sessions: rows.map((r) => ({
      id: r.id,
      deviceName: r.device_name,
      ip: r.ip,
      createdAt: r.created_at,
      lastSeenAt: r.last_seen_at,
      expiresAt: r.expires_at,
      isCurrent: r.id === req.auth.sessionId
    }))
  });
});

app.delete('/api/account/sessions/:sessionId', requireAuth, (req, res) => {
  const { sessionId } = req.params;
  db.prepare('DELETE FROM sessions WHERE id = ? AND user_id = ?').run(sessionId, req.auth.user.id);
  res.json({ ok: true });
});

// ========================
// Personal State Sync APIs (iPad <-> PC)
// ========================
app.get('/api/state', requireAuth, (req, res) => {
  const record = getOrCreateUserState(req.auth.user.id);
  res.json(record);
});

app.put('/api/state', requireAuth, (req, res) => {
  const incoming = req.body?.state;
  const clientId = String(req.body?.clientId || '');
  if (!incoming || typeof incoming !== 'object') {
    return res.status(400).json({ error: '无效的数据结构' });
  }

  const now = Date.now();
  const payload = {
    ...incoming,
    _sync: { modifiedAt: now, device: req.auth.deviceName }
  };

  const existing = db.prepare('SELECT version FROM user_states WHERE user_id = ?').get(req.auth.user.id);
  const nextVersion = (existing?.version || 0) + 1;

  if (existing) {
    db.prepare('UPDATE user_states SET payload_json = ?, version = ?, updated_at = ? WHERE user_id = ?').run(
      JSON.stringify(payload),
      nextVersion,
      now,
      req.auth.user.id
    );
  } else {
    db.prepare('INSERT INTO user_states (user_id, payload_json, version, updated_at) VALUES (?, ?, ?, ?)').run(
      req.auth.user.id,
      JSON.stringify(payload),
      nextVersion,
      now
    );
  }

  // Push real-time sync to all other devices of this user (iPad <-> PC!)
  broadcastToUser(req.auth.user.id, {
    type: 'state_updated',
    version: nextVersion,
    updatedAt: now,
    clientId,
    state: payload
  });

  res.json({ ok: true, version: nextVersion, updatedAt: now });
});

// ========================
// Multi-user Train Carriages APIs
// ========================
app.get('/api/carriages', requireAuth, (req, res) => {
  const rows = db.prepare(`
    SELECT c.*, u.display_name AS host_name, u.avatar_emoji AS host_emoji,
           (SELECT COUNT(*) FROM carriage_members cm WHERE cm.carriage_id = c.id) AS member_count,
           EXISTS(SELECT 1 FROM carriage_members cm WHERE cm.carriage_id = c.id AND cm.user_id = ?) AS is_member
    FROM carriages c
    JOIN users u ON u.id = c.host_user_id
    WHERE c.is_public = 1 OR EXISTS(SELECT 1 FROM carriage_members cm WHERE cm.carriage_id = c.id AND cm.user_id = ?)
    ORDER BY is_member DESC, c.created_at DESC
  `).all(req.auth.user.id, req.auth.user.id);

  const result = rows.map((c) => {
    const onlineMap = carriagePresence.get(c.id);
    return {
      id: c.id,
      code: c.code,
      name: c.name,
      description: c.description,
      theme: c.theme,
      hostUserId: c.host_user_id,
      hostName: c.host_name,
      hostEmoji: c.host_emoji,
      isPublic: Boolean(c.is_public),
      hasPasscode: Boolean(c.passcode && String(c.passcode).trim()),
      maxSeats: c.max_seats,
      memberCount: c.member_count,
      onlineCount: onlineMap ? onlineMap.size : 0,
      isMember: Boolean(c.is_member),
      createdAt: c.created_at
    };
  });

  res.json({ carriages: result });
});

app.post('/api/carriages', requireAuth, (req, res) => {
  const name = String(req.body?.name || '').trim();
  const description = String(req.body?.description || '').trim().slice(0, 120);
  const isPublic = req.body?.isPublic !== false;
  const passcode = isPublic ? '' : String(req.body?.passcode || '').trim().slice(0, 32);
  const maxSeats = Math.max(2, Math.min(48, Number(req.body?.maxSeats || 24)));

  if (!name || name.length > 30) {
    return res.status(400).json({ error: '车厢名称需在 1–30 字之间' });
  }
  if (!isPublic && !passcode) {
    return res.status(400).json({ error: '私密固定小组必须设置入组暗号/密码' });
  }

  const id = crypto.randomUUID();
  const code = generateInviteCode();
  const now = Date.now();

  db.prepare(`
    INSERT INTO carriages (id, code, name, description, theme, host_user_id, is_public, passcode, max_seats, created_at)
    VALUES (?, ?, ?, ?, 'sunlit', ?, ?, ?, ?, ?)
  `).run(id, code, name, description, req.auth.user.id, isPublic ? 1 : 0, passcode, maxSeats, now);

  db.prepare(`
    INSERT INTO carriage_members (carriage_id, user_id, seat_no, joined_at)
    VALUES (?, ?, 1, ?)
  `).run(id, req.auth.user.id, now);

  res.status(201).json({
    carriage: {
      id,
      code,
      name,
      description,
      theme: 'sunlit',
      hostUserId: req.auth.user.id,
      hostName: req.auth.user.displayName,
      hostEmoji: req.auth.user.avatarEmoji,
      isPublic,
      hasPasscode: Boolean(passcode),
      maxSeats,
      memberCount: 1,
      onlineCount: 0,
      isMember: true,
      createdAt: now
    }
  });
});

app.post('/api/carriages/join', requireAuth, (req, res) => {
  const code = String(req.body?.code || '').trim().toUpperCase();
  const carriageId = String(req.body?.carriageId || '').trim();
  const passcode = String(req.body?.passcode || '').trim();

  const carriage = carriageId
    ? db.prepare('SELECT * FROM carriages WHERE id = ?').get(carriageId)
    : db.prepare('SELECT * FROM carriages WHERE code = ?').get(code);

  if (!carriage) {
    return res.status(404).json({ error: '未找到该列车车厢/学习小组，请检查邀请码' });
  }

  const existing = db.prepare('SELECT seat_no FROM carriage_members WHERE carriage_id = ? AND user_id = ?').get(
    carriage.id,
    req.auth.user.id
  );

  if (!existing) {
    if (!carriage.is_public && carriage.passcode && passcode !== carriage.passcode) {
      return res.status(403).json({ error: '入组暗号/密码不正确！请向小组发起人核对暗号' });
    }
    const taken = db.prepare('SELECT seat_no FROM carriage_members WHERE carriage_id = ?').all(carriage.id).map((r) => r.seat_no);
    if (taken.length >= carriage.max_seats) {
      return res.status(409).json({ error: '该车厢已满座' });
    }
    const takenSet = new Set(taken);
    let seatNo = 1;
    while (takenSet.has(seatNo)) seatNo++;

    db.prepare('INSERT INTO carriage_members (carriage_id, user_id, seat_no, joined_at) VALUES (?, ?, ?, ?)').run(
      carriage.id,
      req.auth.user.id,
      seatNo,
      Date.now()
    );

    const msgId = crypto.randomUUID();
    const now = Date.now();
    db.prepare('INSERT INTO carriage_messages (id, carriage_id, user_id, type, content, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(
      msgId,
      carriage.id,
      req.auth.user.id,
      'system',
      `登上了 ${seatNo} 号座位`,
      now
    );

    broadcastCarriageRoster(carriage.id);
    broadcastCarriage(carriage.id, {
      type: 'carriage_message',
      carriageId: carriage.id,
      message: {
        id: msgId,
        userId: req.auth.user.id,
        displayName: req.auth.user.displayName,
        avatarEmoji: req.auth.user.avatarEmoji,
        avatarColor: req.auth.user.avatarColor,
        type: 'system',
        content: `登上了 ${seatNo} 号座位`,
        createdAt: now
      }
    });
  }

  res.json({ ok: true, carriageId: carriage.id, code: carriage.code });
});

app.post('/api/carriages/:id/leave', requireAuth, (req, res) => {
  const carriageId = req.params.id;
  db.prepare('DELETE FROM carriage_members WHERE carriage_id = ? AND user_id = ?').run(carriageId, req.auth.user.id);
  const map = carriagePresence.get(carriageId);
  if (map) map.delete(req.auth.user.id);
  broadcastCarriageRoster(carriageId);
  res.json({ ok: true });
});

app.get('/api/carriages/:id', requireAuth, (req, res) => {
  const carriageId = req.params.id;
  const carriage = db.prepare(`
    SELECT c.*, u.display_name AS host_name, u.avatar_emoji AS host_emoji
    FROM carriages c
    JOIN users u ON u.id = c.host_user_id
    WHERE c.id = ?
  `).get(carriageId);

  if (!carriage) return res.status(404).json({ error: '车厢不存在' });

  const isMember = db.prepare('SELECT seat_no FROM carriage_members WHERE carriage_id = ? AND user_id = ?').get(
    carriageId,
    req.auth.user.id
  );
  if (!carriage.is_public && !isMember) {
    return res.status(403).json({ error: '这是私密车厢，请使用邀请码加入' });
  }

  const messages = db.prepare(`
    SELECT m.id, m.user_id, m.type, m.content, m.created_at,
           u.display_name, u.avatar_emoji, u.avatar_color
    FROM carriage_messages m
    JOIN users u ON u.id = m.user_id
    WHERE m.carriage_id = ?
    ORDER BY m.created_at DESC
    LIMIT 40
  `).all(carriageId).reverse().map((m) => ({
    id: m.id,
    userId: m.user_id,
    displayName: m.display_name,
    avatarEmoji: m.avatar_emoji,
    avatarColor: m.avatar_color,
    type: m.type,
    content: m.content,
    createdAt: m.created_at
  }));

  res.json({
    carriage: {
      id: carriage.id,
      code: carriage.code,
      name: carriage.name,
      description: carriage.description,
      theme: carriage.theme,
      hostUserId: carriage.host_user_id,
      hostName: carriage.host_name,
      hostEmoji: carriage.host_emoji,
      isPublic: Boolean(carriage.is_public),
      maxSeats: carriage.max_seats,
      isMember: Boolean(isMember),
      mySeatNo: isMember?.seat_no || null,
      createdAt: carriage.created_at
    },
    roster: getCarriageRoster(carriageId),
    messages
  });
});

app.post('/api/carriages/:id/progress', requireAuth, (req, res) => {
  const carriageId = req.params.id;
  const todayDone = Math.max(0, Number(req.body?.todayDone || 0));
  const dailyGoal = Math.max(1, Number(req.body?.dailyGoal || 12));
  const streak = Math.max(0, Number(req.body?.streak || 0));
  const progressDate = String(req.body?.progressDate || '').slice(0, 10);

  db.prepare(`
    UPDATE carriage_members
    SET today_done = ?, daily_goal = ?, streak = ?, progress_date = ?
    WHERE carriage_id = ? AND user_id = ?
  `).run(todayDone, dailyGoal, streak, progressDate, carriageId, req.auth.user.id);

  broadcastCarriageRoster(carriageId);
  res.json({ ok: true });
});

app.post('/api/carriages/:id/messages', requireAuth, (req, res) => {
  const carriageId = req.params.id;
  const type = ['chat', 'cheer', 'pomo_event', 'nudge'].includes(req.body?.type) ? req.body.type : 'chat';
  const content = String(req.body?.content || '').trim().slice(0, 200);
  if (!content) return res.status(400).json({ error: '内容不能为空' });

  const isMember = db.prepare('SELECT 1 FROM carriage_members WHERE carriage_id = ? AND user_id = ?').get(
    carriageId,
    req.auth.user.id
  );
  if (!isMember) return res.status(403).json({ error: '请先登上该车厢' });

  const id = crypto.randomUUID();
  const now = Date.now();
  db.prepare('INSERT INTO carriage_messages (id, carriage_id, user_id, type, content, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(
    id,
    carriageId,
    req.auth.user.id,
    type,
    content,
    now
  );

  const message = {
    id,
    userId: req.auth.user.id,
    displayName: req.auth.user.displayName,
    avatarEmoji: req.auth.user.avatarEmoji,
    avatarColor: req.auth.user.avatarColor,
    type,
    content,
    createdAt: now
  };

  broadcastCarriage(carriageId, { type: 'carriage_message', carriageId, message });
  res.status(201).json({ message });
});

// Serve built frontend in production
if (fs.existsSync(CLIENT_DIST)) {
  app.use(express.static(CLIENT_DIST));
  app.get('/{*splat}', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/ws')) return next();
    res.sendFile(path.join(CLIENT_DIST, 'index.html'));
  });
}

// ========================
// HTTP + WebSocket Server
// ========================
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

wss.on('connection', (ws, req) => {
  const cookies = parseCookieHeader(req.headers.cookie || '');
  const auth = authenticateToken(cookies[SESSION_COOKIE]);
  if (!auth) {
    ws.close(4001, 'Unauthorized');
    return;
  }

  const meta = {
    userId: auth.user.id,
    sessionId: auth.sessionId,
    user: auth.user,
    carriageId: null
  };
  socketMeta.set(ws, meta);
  addUserSocket(auth.user.id, ws);

  sendJson(ws, { type: 'connected', userId: auth.user.id, deviceName: auth.deviceName });

  ws.on('message', (raw) => {
    let msg;
    try {
      msg = JSON.parse(String(raw));
    } catch {
      return;
    }

    if (msg.type === 'ping') {
      sendJson(ws, { type: 'pong', time: Date.now() });
      return;
    }

    if (msg.type === 'board_carriage') {
      const nextId = String(msg.carriageId || '');
      const prevId = meta.carriageId;
      if (prevId && prevId !== nextId) {
        const prevMap = carriagePresence.get(prevId);
        if (prevMap) {
          prevMap.delete(meta.userId);
          broadcastCarriageRoster(prevId);
        }
      }
      meta.carriageId = nextId || null;
      if (nextId) {
        if (!carriagePresence.has(nextId)) carriagePresence.set(nextId, new Map());
        carriagePresence.get(nextId).set(meta.userId, {
          status: msg.status || 'focus',
          mode: msg.mode || 'follow',
          intent: String(msg.intent || '').slice(0, 80),
          todayDone: Number(msg.todayDone || 0),
          energy: msg.energy ?? null,
          mood: msg.mood ?? null,
          updatedAt: Date.now()
        });
        broadcastCarriageRoster(nextId);
      }
      return;
    }

    if (msg.type === 'presence_update' && meta.carriageId) {
      const map = carriagePresence.get(meta.carriageId);
      if (map) {
        map.set(meta.userId, {
          status: msg.status || 'focus',
          mode: msg.mode || 'follow',
          intent: String(msg.intent || '').slice(0, 80),
          todayDone: Number(msg.todayDone || 0),
          energy: msg.energy ?? null,
          mood: msg.mood ?? null,
          updatedAt: Date.now()
        });
        broadcastCarriageRoster(meta.carriageId);
      }
    }
  });

  ws.on('close', () => {
    const m = socketMeta.get(ws);
    socketMeta.delete(ws);
    if (!m) return;
    removeUserSocket(m.userId, ws);

    if (m.carriageId) {
      // Check if user still has another device connected to this carriage
      let stillHere = false;
      for (const other of socketMeta.values()) {
        if (other.userId === m.userId && other.carriageId === m.carriageId) {
          stillHere = true;
          break;
        }
      }
      if (!stillHere) {
        const map = carriagePresence.get(m.carriageId);
        if (map) map.delete(m.userId);
        broadcastCarriageRoster(m.carriageId);
      }
    }
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`\n🚂 自习专列 · Study Express 服务已启动!`);
  console.log(`   本机访问: http://localhost:${PORT}`);
  for (const ip of getLanIps()) {
    console.log(`   iPad / 局域网访问: http://${ip}:${PORT}`);
  }
  console.log('');
});
