import React, { useEffect, useRef } from 'react';
import type { ThemeId } from '../types';

export interface ThemeMeta {
  id: ThemeId;
  name: string;
  shortName: string;
  emoji: string;
  workTag: string;
  restTag: string;
  trainEmoji: string;
  restEmoji: string;
  accentBarWork: string;
  accentBarRest: string;
  workBg: string;
  restBg: string;
}

export const THEMES: ThemeMeta[] = [
  {
    id: 'sunlit',
    name: '晨光山谷',
    shortName: '晨光',
    emoji: '☀️',
    workTag: '穿过晴朗山谷 · 全速行进',
    restTag: '暖光小站台 · 下车吹风',
    trainEmoji: '🚂',
    restEmoji: '☕',
    accentBarWork: 'from-[#EE5B47] via-[#F5B82E] to-[#EE5B47]',
    accentBarRest: 'bg-[#34B37E]',
    workBg: 'bg-work.png',
    restBg: 'bg-rest.png'
  },
  {
    id: 'hogwarts',
    name: '哈利波特 · 霍格沃茨特快',
    shortName: '霍格沃茨',
    emoji: '🧙',
    workTag: '魔法高架桥 · 与雪鸮同行',
    restTag: '9¾ 站台 · 暖灯歇脚',
    trainEmoji: '🚂',
    restEmoji: '🦉',
    accentBarWork: 'from-[#C81D25] via-[#E9B44C] to-[#C81D25]',
    accentBarRest: 'bg-[#2D6A4F]',
    workBg: 'hogwarts-work.jpg',
    restBg: 'hogwarts-rest.jpg'
  },
  {
    id: 'christmas',
    name: '圣诞限定 · 极地雪夜特快',
    shortName: '圣诞限定',
    emoji: '🎄',
    workTag: '极光雪夜 · 圣诞特快启程',
    restTag: '雪屋站台 · 热可可时间',
    trainEmoji: '🛷',
    restEmoji: '🎄',
    accentBarWork: 'from-[#D62828] via-[#F4A261] to-[#2A9D8F]',
    accentBarRest: 'bg-[#2A9D8F]',
    workBg: 'christmas-work.jpg',
    restBg: 'christmas-rest.jpg'
  },
  {
    id: 'kunkun',
    name: '练习室 · 篮球时光',
    shortName: '练习室🏀',
    emoji: '🏀',
    workTag: '暖阳练习室 · 专注练习中',
    restTag: '日落长椅 · 中场补水',
    trainEmoji: '🏀',
    restEmoji: '🧴',
    accentBarWork: 'from-[#F97316] via-[#FACC15] to-[#EAB308]',
    accentBarRest: 'bg-[#3B82F6]',
    workBg: 'kunkun-work.jpg',
    restBg: 'kunkun-rest.jpg'
  },
  {
    id: 'guofeng',
    name: '国风山水 · 千里青绿',
    shortName: '青绿山水',
    emoji: '🏔️',
    workTag: '青绿山河 · 乘风过石桥',
    restTag: '月下竹亭 · 烹茶听风',
    trainEmoji: '🏮',
    restEmoji: '🍵',
    accentBarWork: 'from-[#C85A32] via-[#D9A05B] to-[#2A7B76]',
    accentBarRest: 'bg-[#2A7B76]',
    workBg: 'guofeng-work.jpg',
    restBg: 'guofeng-rest.jpg'
  }
];

export function getThemeMeta(id?: string): ThemeMeta {
  return THEMES.find((t) => t.id === id) || THEMES[0];
}

interface Props {
  theme: ThemeId;
  isRest: boolean;
  isWait: boolean;
  progress: number;
}

export const DynamicScene: React.FC<Props> = ({ theme, isRest, isWait, progress }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef({ theme, isRest, isWait, progress });
  stateRef.current = { theme, isRest, isWait, progress };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const startTime = performance.now();

    const particles = Array.from({ length: 48 }, (_, i) => ({
      x: (i * 137.5) % 1000,
      y: (i * 73.1) % 500,
      r: 1.4 + (i % 4) * 0.9,
      speed: 0.35 + (i % 6) * 0.14,
      phase: i * 0.9
    }));

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(320, Math.floor(rect.width));
      const h = Math.max(240, Math.floor(rect.height));
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const render = (now: number) => {
      const t = (now - startTime) / 1000;
      const { theme: th, isRest: rest, isWait: wait } = stateRef.current;
      const moving = !rest && !wait;
      const w = canvas.getBoundingClientRect().width;
      const h = canvas.getBoundingClientRect().height;

      ctx.clearRect(0, 0, w, h);

      if (th === 'christmas') {
        // Gentle falling snow with soft depth
        for (const p of particles) {
          const sx = ((p.x + t * (moving ? -22 : -10) * p.speed + Math.sin(t * 0.9 + p.phase) * 14) % w + w) % w;
          const sy = ((p.y + t * (moving ? 28 : 18) * p.speed) % h + h) % h;
          ctx.fillStyle = `rgba(255, 255, 255, ${0.35 + (p.r / 5) * 0.5})`;
          ctx.beginPath();
          ctx.arc(sx, sy, p.r * 0.65, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (th === 'guofeng') {
        // Soft drifting mist band
        ctx.fillStyle = rest ? 'rgba(220, 240, 235, 0.08)' : 'rgba(250, 246, 234, 0.14)';
        for (let i = 0; i < 3; i++) {
          const mx = ((t * (moving ? 14 : 5) + i * 320) % (w + 320)) - 160;
          ctx.beginPath();
          ctx.ellipse(mx, h * (0.84 + (i % 2) * 0.06), 150, 22, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        // Peach blossom petals (work) or warm fireflies (rest)
        for (const p of particles.slice(0, 22)) {
          if (rest) {
            const px = ((p.x + Math.sin(t * 0.8 + p.phase) * 20) % w + w) % w;
            const py = ((p.y * 0.6 + h * 0.35 + Math.cos(t * 0.7 + p.phase) * 14) % h + h) % h;
            const tw = 0.25 + 0.6 * Math.abs(Math.sin(t * 1.5 + p.phase));
            const glow = ctx.createRadialGradient(px, py, 0.2, px, py, p.r * 3.5);
            glow.addColorStop(0, `rgba(255, 234, 140, ${tw * 0.85})`);
            glow.addColorStop(1, 'rgba(255, 234, 140, 0)');
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(px, py, p.r * 3.5, 0, Math.PI * 2);
            ctx.fill();
          } else {
            const px = ((p.x - t * 22 * p.speed) % w + w) % w;
            const py = ((p.y + t * 14 * p.speed + Math.sin(t + p.phase) * 12) % h + h) % h;
            ctx.fillStyle = 'rgba(248, 180, 180, 0.68)';
            ctx.beginPath();
            ctx.ellipse(px, py, p.r * 1.05, p.r * 0.55, t * 0.8 + p.phase, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      } else if (th === 'hogwarts') {
        // Gentle golden stardust motes + soft mist + occasional subtle shooting star
        for (const p of particles.slice(0, rest ? 28 : 22)) {
          const px = ((p.x + t * (moving ? 12 : 5) * p.speed + Math.sin(t * 0.6 + p.phase) * 14) % w + w) % w;
          const py = ((p.y - t * (rest ? 9 : 6) * p.speed + Math.cos(t * 0.5 + p.phase) * 10) % h + h) % h;
          const tw = 0.25 + 0.55 * Math.abs(Math.sin(t * 1.4 + p.phase));
          const r = rest ? p.r * 0.95 : p.r * 0.72;
          const glow = ctx.createRadialGradient(px, py, 0.2, px, py, r * 3.2);
          glow.addColorStop(0, rest ? `rgba(255, 224, 140, ${tw * 0.85})` : `rgba(255, 240, 195, ${tw * 0.75})`);
          glow.addColorStop(1, 'rgba(255, 224, 140, 0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(px, py, r * 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
        if (moving) {
          const starCycle = t % 11;
          if (starCycle < 1.1) {
            const sp = starCycle / 1.1;
            const sx = w * 0.35 + sp * (w * 0.38);
            const sy = h * 0.06 + sp * (h * 0.16);
            const sg = ctx.createLinearGradient(sx, sy, sx - 44, sy - 18);
            sg.addColorStop(0, `rgba(255, 244, 210, ${(1 - sp) * 0.75})`);
            sg.addColorStop(1, 'rgba(255, 244, 210, 0)');
            ctx.strokeStyle = sg;
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.lineTo(sx - 44, sy - 18);
            ctx.stroke();
          }
        }
      } else {
        // Sunlit Valley & Practice Court: calm drifting golden sun motes
        for (const p of particles.slice(0, 24)) {
          const px = ((p.x + t * (moving ? 16 : 6) * p.speed) % w + w) % w;
          const py = ((p.y + Math.sin(t * 0.9 + p.phase) * 14) % h + h) % h;
          const tw = 0.25 + 0.45 * Math.abs(Math.sin(t * 1.1 + p.phase));
          ctx.fillStyle = `rgba(255, 245, 200, ${tw * 0.75})`;
          ctx.beginPath();
          ctx.arc(px, py, p.r * 0.7, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  const meta = getThemeMeta(theme);
  const bgFile = isRest ? meta.restBg : meta.workBg;

  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      <div
        className="absolute inset-0 bg-cover bg-center transition-all duration-700"
        style={{
          backgroundImage: `url(${import.meta.env.BASE_URL}assets/${bgFile})`
        }}
      />
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
      {/* Balanced warm scrim so big white countdown stays crystal clear on bright watercolors */}
      <div
        className={`absolute inset-0 transition-colors duration-700 ${
          (theme === 'guofeng' || theme === 'kunkun') && !isRest
            ? 'bg-gradient-to-b from-black/38 via-black/22 to-black/52'
            : isRest
              ? 'bg-gradient-to-b from-black/32 via-black/18 to-black/54'
              : 'bg-gradient-to-b from-black/30 via-black/16 to-black/50'
        }`}
      />
    </div>
  );
};
