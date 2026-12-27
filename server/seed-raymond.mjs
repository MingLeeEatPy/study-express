import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { db, defaultUserState } from './db.mjs';
import { hashPassword } from './auth.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WORKSPACE_ROOT = path.resolve(__dirname, '../..');
const PREVIEW_JSON = path.join(WORKSPACE_ROOT, '工具雏形', '.workbuddy', 'html-preview-storage', 'efe35522797ef5e4.json');

function seed() {
  const now = Date.now();
  const username = 'raymond';
  const initialPassword = process.env.SEED_PASSWORD || 'Tomato2026!';

  let user = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
  let userId;
  if (!user) {
    userId = crypto.randomUUID();
    db.prepare(`
      INSERT INTO users (id, username, display_name, avatar_emoji, avatar_color, password_hash, role, share_intent, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, 'admin', 1, ?, ?)
    `).run(userId, username, 'Raymond', '🚂', '#E85D4A', hashPassword(initialPassword), now, now);
    console.log(`[seed] Created user "${username}" (initial password: ${initialPassword})`);
  } else {
    userId = user.id;
    console.log(`[seed] User "${username}" already exists (${userId})`);
  }

  // Load legacy preview storage JSON (contains 12/07-12/15 + Dec monthly plan + nourish list)
  const baseState = defaultUserState();
  let importedDays = 0;
  let importedPomos = 0;

  if (fs.existsSync(PREVIEW_JSON)) {
    const raw = JSON.parse(fs.readFileSync(PREVIEW_JSON, 'utf8'));
    const legacyStr = raw?.entries?.tomato_tool_v2;
    if (legacyStr) {
      const legacy = JSON.parse(legacyStr);
      if (legacy.settings) {
        baseState.settings = { ...baseState.settings, ...legacy.settings, toolName: '番茄列车' };
      }
      if (legacy.days && typeof legacy.days === 'object') {
        baseState.days = legacy.days;
        importedDays = Object.keys(legacy.days).length;
        for (const d of Object.values(legacy.days)) {
          importedPomos += Array.isArray(d.pomodoros) ? d.pomodoros.length : 0;
        }
      }
      if (legacy.weeks) baseState.weeks = legacy.weeks;
      if (legacy.months) baseState.months = legacy.months;
      if (legacy.streak) baseState.streak = legacy.streak;
      if (legacy.nourish?.list?.length) baseState.nourish = legacy.nourish;
    }
  } else {
    console.warn(`[seed] Legacy JSON not found at ${PREVIEW_JSON}`);
  }

  baseState._sync = { modifiedAt: now, device: '数据迁移导入' };

  const existingState = db.prepare('SELECT version FROM user_states WHERE user_id = ?').get(userId);
  if (!existingState) {
    db.prepare('INSERT INTO user_states (user_id, payload_json, version, updated_at) VALUES (?, ?, 1, ?)').run(
      userId,
      JSON.stringify(baseState),
      now
    );
    console.log(`[seed] Imported ${importedDays} days (${importedPomos} raw records) + monthly plans into "${username}"`);
  } else {
    console.log(`[seed] State already exists for "${username}", skipping overwrite to preserve data.`);
  }

  // Create default public carriage if none exists
  const existingCarriage = db.prepare('SELECT id, code FROM carriages WHERE code = ?').get('SUNLIT');
  if (!existingCarriage) {
    const carriageId = crypto.randomUUID();
    db.prepare(`
      INSERT INTO carriages (id, code, name, description, theme, host_user_id, is_public, max_seats, created_at)
      VALUES (?, 'SUNLIT', '晨光 1 号自习车厢', '按固定时刻表一起发车，安静专注，到站一起休息。', 'sunlit', ?, 1, 24, ?)
    `).run(carriageId, userId, now);

    db.prepare('INSERT OR IGNORE INTO carriage_members (carriage_id, user_id, seat_no, joined_at) VALUES (?, ?, 1, ?)').run(
      carriageId,
      userId,
      now
    );

    db.prepare('INSERT INTO carriage_messages (id, carriage_id, user_id, type, content, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(
      crypto.randomUUID(),
      carriageId,
      userId,
      'system',
      '创建了「晨光 1 号自习车厢」，欢迎各位乘客上车！邀请码：SUNLIT',
      now
    );
    console.log('[seed] Created default carriage "晨光 1 号自习车厢" (code: SUNLIT)');
  }
}

seed();
