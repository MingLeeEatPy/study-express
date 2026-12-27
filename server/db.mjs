import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = process.env.DATA_DIR || path.resolve(__dirname, '../data');
fs.mkdirSync(DATA_DIR, { recursive: true });

export const DB_PATH = path.join(DATA_DIR, 'tomato-train.db');
export const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    username TEXT NOT NULL UNIQUE COLLATE NOCASE,
    display_name TEXT NOT NULL,
    avatar_emoji TEXT NOT NULL DEFAULT '🍅',
    avatar_color TEXT NOT NULL DEFAULT '#E85D4A',
    avatar_url TEXT NOT NULL DEFAULT '',
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'user',
    share_intent INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    last_login_at INTEGER
  );

  CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    token_hash TEXT NOT NULL UNIQUE,
    device_name TEXT NOT NULL,
    user_agent TEXT NOT NULL DEFAULT '',
    ip TEXT NOT NULL DEFAULT '',
    expires_at INTEGER NOT NULL,
    created_at INTEGER NOT NULL,
    last_seen_at INTEGER NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
  CREATE INDEX IF NOT EXISTS idx_sessions_token ON sessions(token_hash);

  CREATE TABLE IF NOT EXISTS user_states (
    user_id TEXT PRIMARY KEY,
    payload_json TEXT NOT NULL,
    version INTEGER NOT NULL DEFAULT 1,
    updated_at INTEGER NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS carriages (
    id TEXT PRIMARY KEY,
    code TEXT NOT NULL UNIQUE COLLATE NOCASE,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    theme TEXT NOT NULL DEFAULT 'sunlit',
    host_user_id TEXT NOT NULL,
    is_public INTEGER NOT NULL DEFAULT 1,
    passcode TEXT NOT NULL DEFAULT '',
    max_seats INTEGER NOT NULL DEFAULT 24,
    created_at INTEGER NOT NULL,
    FOREIGN KEY (host_user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS carriage_members (
    carriage_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    seat_no INTEGER NOT NULL,
    today_done INTEGER NOT NULL DEFAULT 0,
    daily_goal INTEGER NOT NULL DEFAULT 12,
    streak INTEGER NOT NULL DEFAULT 0,
    progress_date TEXT NOT NULL DEFAULT '',
    joined_at INTEGER NOT NULL,
    PRIMARY KEY (carriage_id, user_id),
    FOREIGN KEY (carriage_id) REFERENCES carriages(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS carriage_messages (
    id TEXT PRIMARY KEY,
    carriage_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'chat',
    content TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    FOREIGN KEY (carriage_id) REFERENCES carriages(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_carriage_msgs_room ON carriage_messages(carriage_id, created_at DESC);
`);

// Safe incremental column migrations for existing local SQLite databases
const safeAlter = (sql) => {
  try { db.exec(sql); } catch { /* column already exists */ }
};
safeAlter("ALTER TABLE users ADD COLUMN avatar_url TEXT NOT NULL DEFAULT ''");
safeAlter("ALTER TABLE carriages ADD COLUMN passcode TEXT NOT NULL DEFAULT ''");
safeAlter('ALTER TABLE carriage_members ADD COLUMN today_done INTEGER NOT NULL DEFAULT 0');
safeAlter('ALTER TABLE carriage_members ADD COLUMN daily_goal INTEGER NOT NULL DEFAULT 12');
safeAlter('ALTER TABLE carriage_members ADD COLUMN streak INTEGER NOT NULL DEFAULT 0');
safeAlter("ALTER TABLE carriage_members ADD COLUMN progress_date TEXT NOT NULL DEFAULT ''");

export function defaultUserState() {
  return {
    settings: {
      toolName: '自习专列',
      workMin: 25,
      restMin: 5,
      soundOn: true,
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
        { id: 'r6', cat: 'rest', dur: '5', name: '洗把脸', desc: '用凉水，顺便把脑子里的任务冲掉', tip: '1 次' },
        { id: 'r7', cat: 'rest', dur: '5', name: '看一眼绿植', desc: '看看叶子、浇点水，把注意力交给别的生命', tip: '1 分钟' },
        { id: 'r8', cat: 'rest', dur: '5', name: '深呼吸 4-7-8', desc: '吸 4 秒、屏 7 秒、呼 8 秒', tip: '3 轮' },
        { id: 'm1', cat: 'move', dur: '5', name: '原地踏步', desc: '站起来走一走，让血液活动起来', tip: '30 步' },
        { id: 'm2', cat: 'move', dur: '5', name: '靠墙站直', desc: '后脑、肩、臀贴墙，把身子拉回来', tip: '1 分钟' },
        { id: 'm3', cat: 'move', dur: '5', name: '转转脚踝手腕', desc: '久坐之后先把关节松开', tip: '各 10 圈' },
        { id: 'm4', cat: 'move', dur: '5', name: '颈部绕环', desc: '慢慢转，别甩头', tip: '左右各 5 圈' },
        { id: 'm5', cat: 'move', dur: '5', name: '踮脚起落', desc: '轻轻踮起再落下，找点节奏', tip: '20 次' },
        { id: 'm6', cat: 'move', dur: '5', name: '深蹲几个', desc: '不用多，够把身体叫醒就行', tip: '5 个' },
        { id: 'm7', cat: 'move', dur: '5', name: '伸展手臂', desc: '双手举过头顶，往上够一够', tip: '3 次' },
        { id: 'l1', cat: 'rest', dur: 'long', name: '下楼走一圈', desc: '离开座位，见点阳光和风', tip: '10 分钟' },
        { id: 'l2', cat: 'rest', dur: 'long', name: '小睡一会儿', desc: '定好闹钟，安心躺下，别设太多', tip: '15 分钟' },
        { id: 'l3', cat: 'rest', dur: 'long', name: '泡杯茶慢慢喝', desc: '不配屏幕，就喝这一杯', tip: '10 分钟' },
        { id: 'l4', cat: 'move', dur: 'long', name: '拉伸全身', desc: '从肩到腿，一处一处松开', tip: '8 分钟' },
        { id: 'l5', cat: 'rest', dur: 'long', name: '整理桌面', desc: '只收拾眼前这一小块，别展开成大扫除', tip: '5 分钟' },
        { id: 'l6', cat: 'rest', dur: 'long', name: '看一页闲书', desc: '不为了学习，随便翻一页', tip: '10 分钟' }
      ]
    },
    _sync: { modifiedAt: Date.now(), device: 'server' }
  };
}

export function getOrCreateUserState(userId) {
  const row = db.prepare('SELECT payload_json, version, updated_at FROM user_states WHERE user_id = ?').get(userId);
  if (row) {
    return {
      state: JSON.parse(row.payload_json),
      version: row.version,
      updatedAt: row.updated_at
    };
  }
  const initial = defaultUserState();
  const now = Date.now();
  db.prepare('INSERT INTO user_states (user_id, payload_json, version, updated_at) VALUES (?, ?, 1, ?)').run(
    userId,
    JSON.stringify(initial),
    now
  );
  return { state: initial, version: 1, updatedAt: now };
}
