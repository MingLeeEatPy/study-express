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
    accentBarRest: 'bg-[#34B37E]'
  },
  {
    id: 'hogwarts',
    name: '哈利波特 · 霍格沃茨特快',
    shortName: '霍格沃茨',
    emoji: '🧙',
    workTag: '9¾ 站台发车 · 驶过高架桥',
    restTag: '大礼堂浮空烛光 · 休息回魔',
    trainEmoji: '🚂',
    restEmoji: '🕯️',
    accentBarWork: 'from-[#C81D25] via-[#E9B44C] to-[#C81D25]',
    accentBarRest: 'bg-[#2D6A4F]'
  },
  {
    id: 'christmas',
    name: '圣诞限定 · 极地雪夜特快',
    shortName: '圣诞限定',
    emoji: '🎄',
    workTag: '极光雪夜 · 圣诞特快启程',
    restTag: '壁炉暖屋 · 热可可时间',
    trainEmoji: '🛷',
    restEmoji: '🎄',
    accentBarWork: 'from-[#D62828] via-[#F4A261] to-[#2A9D8F]',
    accentBarRest: 'bg-[#2A9D8F]'
  },
  {
    id: 'kunkun',
    name: '坤坤打篮球 · 练习室限定',
    shortName: '练习室🏀',
    emoji: '🏀',
    workTag: '全民制作人 · 专注练习中',
    restTag: '中场补水 · 篮球转起来',
    trainEmoji: '🏀',
    restEmoji: '🎤',
    accentBarWork: 'from-[#F97316] via-[#FACC15] to-[#A855F7]',
    accentBarRest: 'bg-[#06B6D4]'
  },
  {
    id: 'guofeng',
    name: '国风山水 · 千里青绿',
    shortName: '青绿山水',
    emoji: '🏔️',
    workTag: '青绿山河 · 乘风破雾行',
    restTag: '月下竹亭 · 烹茶听风',
    trainEmoji: '🏮',
    restEmoji: '🍵',
    accentBarWork: 'from-[#C85A32] via-[#D9A05B] to-[#2A7B76]',
    accentBarRest: 'bg-[#2A7B76]'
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
    let startTime = performance.now();

    // Deterministic particles pool
    const particles = Array.from({ length: 65 }, (_, i) => ({
      x: (i * 137.5) % 1000,
      y: (i * 73.1) % 500,
      r: 1.5 + (i % 4) * 1.1,
      speed: 0.35 + (i % 7) * 0.16,
      phase: i * 0.9,
      kind: i % 3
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

    const drawMountainLayer = (
      w: number,
      h: number,
      baseY: number,
      amp: number,
      freq: number,
      offset: number,
      fill: string | CanvasGradient
    ) => {
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w + 20; x += 20) {
        const y =
          baseY -
          Math.sin((x + offset) * freq) * amp -
          Math.sin((x + offset) * freq * 2.1 + 1.3) * (amp * 0.38);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    };

    const drawStylizedTrain = (
      x: number,
      y: number,
      moving: boolean,
      t: number,
      bodyColor: string,
      stripeColor: string,
      windowColor: string,
      sparkColor: string
    ) => {
      ctx.save();
      const bob = moving ? Math.sin(t * 10) * 1.6 : 0;
      ctx.translate(x, y + bob);

      // Trailing steam / sparks
      for (let i = 0; i < 6; i++) {
        const age = ((t * (moving ? 1.8 : 0.7) + i * 0.25) % 1.5) / 1.5;
        const sx = -20 - age * (moving ? 95 : 22);
        const sy = -34 - age * 42 + Math.sin(age * 6 + i) * 4;
        ctx.fillStyle = sparkColor.replace('ALPHA', String((1 - age) * 0.55));
        ctx.beginPath();
        ctx.arc(sx, sy, 5 + age * 14, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2 passenger coaches behind locomotive
      for (let c = 2; c >= 1; c--) {
        const cx = -c * 74 - 16;
        ctx.fillStyle = bodyColor;
        ctx.beginPath();
        ctx.roundRect(cx, -24, 66, 22, 4);
        ctx.fill();
        ctx.fillStyle = stripeColor;
        ctx.fillRect(cx, -8, 66, 3);
        ctx.fillStyle = windowColor;
        for (let win = 0; win < 4; win++) {
          ctx.fillRect(cx + 7 + win * 14, -20, 9, 8);
        }
        // Wheels
        ctx.fillStyle = '#1E2428';
        ctx.beginPath();
        ctx.arc(cx + 14, 0, 4.5, 0, Math.PI * 2);
        ctx.arc(cx + 52, 0, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Locomotive
      ctx.fillStyle = bodyColor;
      ctx.beginPath();
      ctx.roundRect(-10, -28, 52, 26, 5);
      ctx.fill();
      // Cab roof
      ctx.fillStyle = stripeColor;
      ctx.fillRect(-12, -32, 22, 5);
      // Chimney
      ctx.fillStyle = '#1F2937';
      ctx.fillRect(26, -38, 8, 12);
      // Headlight beam
      const beam = ctx.createLinearGradient(42, -14, 150, -14);
      beam.addColorStop(0, 'rgba(255, 240, 175, 0.55)');
      beam.addColorStop(1, 'rgba(255, 240, 175, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(42, -16);
      ctx.lineTo(150, -36);
      ctx.lineTo(150, 10);
      ctx.closePath();
      ctx.fill();

      // Cab window
      ctx.fillStyle = windowColor;
      ctx.fillRect(-5, -24, 11, 10);
      // Wheels
      ctx.fillStyle = '#1E2428';
      for (const wx of [0, 16, 32]) {
        ctx.beginPath();
        ctx.arc(wx, 0, 5.5, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    };

    const render = (now: number) => {
      const t = (now - startTime) / 1000;
      const { theme: th, isRest: rest, isWait: wait } = stateRef.current;
      const moving = !rest && !wait;
      const w = canvas.getBoundingClientRect().width;
      const h = canvas.getBoundingClientRect().height;

      ctx.clearRect(0, 0, w, h);

      // 1. SUNLIT VALLEY OVERLAY (enhances bg-work.png / bg-rest.png with real motion)
      if (th === 'sunlit') {
        // Soft sunbeams
        ctx.save();
        const beamGrad = ctx.createLinearGradient(w * 0.2, 0, w * 0.7, h * 0.8);
        beamGrad.addColorStop(0, rest ? 'rgba(255, 210, 130, 0.16)' : 'rgba(255, 248, 196, 0.22)');
        beamGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = beamGrad;
        for (let i = 0; i < 3; i++) {
          const shift = Math.sin(t * 0.35 + i * 2) * 28;
          ctx.beginPath();
          ctx.moveTo(w * (0.12 + i * 0.28) + shift, 0);
          ctx.lineTo(w * (0.24 + i * 0.28) + shift, 0);
          ctx.lineTo(w * (0.45 + i * 0.28) + shift, h);
          ctx.lineTo(w * (0.28 + i * 0.28) + shift, h);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();

        // Drifting clouds
        ctx.fillStyle = 'rgba(255, 255, 255, 0.26)';
        for (let i = 0; i < 4; i++) {
          const cx = ((t * (moving ? 22 : 6) * (0.7 + i * 0.15) + i * 240) % (w + 180)) - 90;
          const cy = 58 + (i % 3) * 26;
          ctx.beginPath();
          ctx.arc(cx, cy, 24, 0, Math.PI * 2);
          ctx.arc(cx + 22, cy - 8, 28, 0, Math.PI * 2);
          ctx.arc(cx + 46, cy, 22, 0, Math.PI * 2);
          ctx.fill();
        }

        // Floating sunlit sparkles / dandelion seeds
        for (const p of particles.slice(0, 28)) {
          const px = ((p.x + t * (moving ? 42 : 10) * p.speed) % w + w) % w;
          const py = ((p.y + Math.sin(t * 1.4 + p.phase) * 18) % h + h) % h;
          ctx.fillStyle = rest ? 'rgba(255, 226, 150, 0.55)' : 'rgba(255, 255, 230, 0.65)';
          ctx.beginPath();
          ctx.arc(px, py, p.r * 0.75, 0, Math.PI * 2);
          ctx.fill();
        }

        // Subtle moving ground speed streaks at bottom when working
        if (moving) {
          ctx.strokeStyle = 'rgba(255, 244, 194, 0.28)';
          ctx.lineWidth = 2;
          for (let i = 0; i < 7; i++) {
            const lx = w - (((t * 280 + i * 165) % (w + 120)) - 60);
            const ly = h - 18 - (i % 4) * 14;
            ctx.beginPath();
            ctx.moveTo(lx, ly);
            ctx.lineTo(lx + 42, ly);
            ctx.stroke();
          }
        }
      }

      // 2. HOGWARTS EXPRESS (Harry Potter)
      else if (th === 'hogwarts') {
        const sky = ctx.createLinearGradient(0, 0, 0, h);
        if (rest) {
          sky.addColorStop(0, '#1B1528');
          sky.addColorStop(0.55, '#34243D');
          sky.addColorStop(1, '#58312A');
        } else {
          sky.addColorStop(0, '#0D1326');
          sky.addColorStop(0.55, '#1D2B4E');
          sky.addColorStop(1, '#372B47');
        }
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, w, h);

        // Twinkling stars
        for (const p of particles.slice(0, 42)) {
          const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.8 + p.phase));
          ctx.fillStyle = `rgba(255, 244, 200, ${twinkle * 0.85})`;
          ctx.beginPath();
          ctx.arc((p.x / 1000) * w, (p.y / 500) * h * 0.62, p.r * 0.5, 0, Math.PI * 2);
          ctx.fill();
        }

        // Glowing full moon
        ctx.fillStyle = 'rgba(255, 243, 196, 0.9)';
        ctx.beginPath();
        ctx.arc(w * 0.82, h * 0.22, 24, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 243, 196, 0.16)';
        ctx.beginPath();
        ctx.arc(w * 0.82, h * 0.22, 46, 0, Math.PI * 2);
        ctx.fill();

        // === Magical Sky: Golden Snitch ===
        const snitchX = w * 0.28 + Math.sin(t * 1.1) * (w * 0.16) + Math.cos(t * 2.3) * 18;
        const snitchY = h * 0.26 + Math.cos(t * 1.7) * 26;
        const snitchWing = Math.sin(t * 28) * 6;
        ctx.save();
        ctx.translate(snitchX, snitchY);
        const sg = ctx.createRadialGradient(0, 0, 1, 0, 0, 14);
        sg.addColorStop(0, 'rgba(255, 224, 102, 0.95)');
        sg.addColorStop(1, 'rgba(255, 210, 60, 0)');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(0, 0, 14, 0, Math.PI * 2);
        ctx.fill();
        // Snitch wings
        ctx.strokeStyle = 'rgba(255, 248, 220, 0.9)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-2, -1);
        ctx.quadraticCurveTo(-10, -7 + snitchWing, -15, -2 + snitchWing);
        ctx.moveTo(2, -1);
        ctx.quadraticCurveTo(10, -7 - snitchWing, 15, -2 - snitchWing);
        ctx.stroke();
        // Snitch golden ball
        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.arc(0, 0, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // === Harry Potter riding flying broomstick + Snowy Owl (Hedwig) trailing behind ===
        const flySpeed = moving ? 52 : 24;
        const harryX = ((t * flySpeed + 120) % (w + 260)) - 130;
        const harryY = h * 0.23 + Math.sin(t * 1.35) * 14;
        const harryTilt = Math.cos(t * 1.35) * 0.08 - 0.04;

        // Golden magic dust trail behind broom
        for (let i = 0; i < 10; i++) {
          const age = i * 0.1;
          const dx = harryX - 24 - i * 9;
          const dy = harryY + 5 + Math.sin(t * 4 + i * 0.9) * 5;
          const alpha = (1 - age) * (0.45 + 0.35 * Math.sin(t * 7 + i));
          ctx.fillStyle = i % 2 === 0 ? `rgba(252, 211, 77, ${alpha})` : `rgba(255, 248, 220, ${alpha})`;
          ctx.beginPath();
          ctx.arc(dx, dy, Math.max(0.8, 2.8 - i * 0.22), 0, Math.PI * 2);
          ctx.fill();
        }

        // Draw Harry silhouette on Nimbus broom
        ctx.save();
        ctx.translate(harryX, harryY);
        ctx.rotate(harryTilt);

        // Broomstick handle
        ctx.strokeStyle = '#6B4226';
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-26, 5);
        ctx.lineTo(24, -1);
        ctx.stroke();

        // Broom twigs tail
        ctx.fillStyle = '#B07D42';
        ctx.beginPath();
        ctx.moveTo(-24, 5);
        ctx.lineTo(-40, 1);
        ctx.lineTo(-42, 7);
        ctx.lineTo(-39, 12);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-26, 3);
        ctx.lineTo(-26, 8);
        ctx.stroke();

        // Fluttering Gryffindor scarf (crimson & gold)
        const scarfWave = Math.sin(t * 9) * 4;
        ctx.strokeStyle = '#DC2626';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(4, -9);
        ctx.quadraticCurveTo(-8, -11 + scarfWave * 0.6, -21, -7 + scarfWave);
        ctx.stroke();
        ctx.strokeStyle = '#FACC15';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-6, -10 + scarfWave * 0.4);
        ctx.lineTo(-10, -9 + scarfWave * 0.55);
        ctx.moveTo(-15, -8.5 + scarfWave * 0.8);
        ctx.lineTo(-19, -7.5 + scarfWave);
        ctx.stroke();

        // Cloak & torso silhouette (leaning forward racing the train!)
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.moveTo(-12, 2); // back robe edge fluttering
        ctx.quadraticCurveTo(-6, -9, 5, -10);
        ctx.lineTo(13, -4); // reaching forward
        ctx.lineTo(8, 3);
        ctx.closePath();
        ctx.fill();

        // Flowing cape tip
        const capeWave = Math.sin(t * 7.5) * 3;
        ctx.beginPath();
        ctx.moveTo(-6, -4);
        ctx.lineTo(-24, -1 + capeWave);
        ctx.lineTo(-18, 4 + capeWave * 0.6);
        ctx.lineTo(-5, 2);
        ctx.closePath();
        ctx.fill();

        // Head
        ctx.beginPath();
        ctx.arc(8, -13, 5.2, 0, Math.PI * 2);
        ctx.fill();

        // Subtle glasses glint
        ctx.strokeStyle = 'rgba(255, 243, 176, 0.85)';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.arc(11.2, -13.2, 1.5, 0, Math.PI * 2);
        ctx.stroke();

        // Hands gripping broom
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.arc(14, -1, 2.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();

        // === Snowy Owl (Hedwig) flying behind Harry ===
        const owlX = harryX - 66;
        const owlY = harryY - 12 + Math.sin(t * 2.2 - 0.8) * 8;
        const wingFlap = Math.sin(t * 8.5) * 9;

        ctx.save();
        ctx.translate(owlX, owlY);

        // Soft moonlight halo around white owl
        const oh = ctx.createRadialGradient(0, 0, 2, 0, 0, 20);
        oh.addColorStop(0, 'rgba(255, 255, 255, 0.35)');
        oh.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = oh;
        ctx.beginPath();
        ctx.arc(0, 0, 20, 0, Math.PI * 2);
        ctx.fill();

        // Back wing
        ctx.fillStyle = '#E2E8F0';
        ctx.beginPath();
        ctx.moveTo(0, -1);
        ctx.quadraticCurveTo(-6, -12 + wingFlap, -16, -6 + wingFlap * 1.15);
        ctx.quadraticCurveTo(-8, -2 + wingFlap * 0.4, 0, 2);
        ctx.closePath();
        ctx.fill();

        // Owl plump white body
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.ellipse(0, 0, 8.5, 4.2, -0.08, 0, Math.PI * 2);
        ctx.fill();

        // Front wing (flapping clearly)
        ctx.fillStyle = '#F8FAFC';
        ctx.beginPath();
        ctx.moveTo(-2, -1);
        ctx.quadraticCurveTo(4, -15 + wingFlap, 10, -12 + wingFlap * 1.25);
        ctx.quadraticCurveTo(5, -4 + wingFlap * 0.4, 3, 2);
        ctx.closePath();
        ctx.fill();

        // Tail feathers
        ctx.fillStyle = '#F1F5F9';
        ctx.beginPath();
        ctx.moveTo(-7, 0);
        ctx.lineTo(-14, -2);
        ctx.lineTo(-13, 3);
        ctx.closePath();
        ctx.fill();

        // Owl head & tiny amber beak + dark eye
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(7.5, -1.5, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#F59E0B';
        ctx.beginPath();
        ctx.moveTo(10.8, -1.8);
        ctx.lineTo(13.5, -0.8);
        ctx.lineTo(10.8, -0.2);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#1E293B';
        ctx.beginPath();
        ctx.arc(8.6, -2.1, 0.9, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();

        // Occasional diagonal shooting star / spell streak
        const starCycle = t % 7;
        if (starCycle < 1.2) {
          const sp = starCycle / 1.2;
          const sx = w * 0.15 + sp * (w * 0.55);
          const sy = h * 0.08 + sp * (h * 0.24);
          const sg2 = ctx.createLinearGradient(sx, sy, sx - 52, sy - 22);
          sg2.addColorStop(0, `rgba(255, 244, 196, ${(1 - sp) * 0.9})`);
          sg2.addColorStop(1, 'rgba(255, 244, 196, 0)');
          ctx.strokeStyle = sg2;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx - 52, sy - 22);
          ctx.stroke();
        }

        // Scottish Highlands hills + castle silhouette
        const scroll = moving ? t * 48 : 0;
        drawMountainLayer(w, h, h * 0.72, 34, 0.008, scroll * 0.3, '#171E35');
        drawMountainLayer(w, h, h * 0.82, 26, 0.012, scroll * 0.6, '#12182B');

        // Hogwarts castle silhouette on far right hill
        ctx.fillStyle = '#0F1526';
        const cx = w * 0.78;
        const cy = h * 0.66;
        ctx.fillRect(cx - 28, cy - 36, 56, 48);
        ctx.fillRect(cx - 18, cy - 60, 14, 32);
        ctx.fillRect(cx + 8, cy - 52, 16, 26);
        ctx.beginPath();
        ctx.moveTo(cx - 20, cy - 60);
        ctx.lineTo(cx - 11, cy - 78);
        ctx.lineTo(cx - 2, cy - 60);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(cx + 6, cy - 52);
        ctx.lineTo(cx + 16, cy - 70);
        ctx.lineTo(cx + 26, cy - 52);
        ctx.fill();
        // Warm castle windows
        ctx.fillStyle = '#FCD34D';
        for (let i = 0; i < 6; i++) {
          ctx.fillRect(cx - 22 + i * 9, cy - 26 + (i % 2) * 10, 4, 6);
        }

        // Stone Viaduct Bridge
        const trackY = h * 0.84;
        ctx.fillStyle = '#262938';
        ctx.fillRect(0, trackY, w, h - trackY);
        const archW = 68;
        const archOffset = scroll % archW;
        ctx.fillStyle = '#111626';
        for (let ax = -archOffset - archW; ax < w + archW; ax += archW) {
          ctx.beginPath();
          ctx.arc(ax + archW * 0.5, trackY + 26, 21, Math.PI, 0);
          ctx.lineTo(ax + archW * 0.5 + 21, h);
          ctx.lineTo(ax + archW * 0.5 - 21, h);
          ctx.closePath();
          ctx.fill();
        }

        // Hogwarts Express (crimson & gold)
        const trainX = rest ? w * 0.55 : w * 0.45 + Math.sin(t * 0.6) * 20;
        drawStylizedTrain(
          trainX,
          trackY - 3,
          moving,
          t,
          '#9B1C26',
          '#EAB308',
          '#FEF08A',
          'rgba(255, 232, 165, ALPHA)'
        );

        // Floating Golden Candles (more prominent during Rest!)
        const candleCount = rest ? 16 : 7;
        for (let i = 0; i < candleCount; i++) {
          const px = ((i * 113 + 40) % (w - 40)) + 20;
          const py = 75 + ((i * 67) % (h * 0.48)) + Math.sin(t * 1.5 + i) * 7;
          ctx.fillStyle = 'rgba(255, 245, 220, 0.85)';
          ctx.fillRect(px - 2, py, 4, 14);
          // Candle flame glow
          const fg = ctx.createRadialGradient(px, py - 3, 1, px, py - 3, 12);
          fg.addColorStop(0, 'rgba(255, 230, 120, 0.95)');
          fg.addColorStop(1, 'rgba(255, 180, 60, 0)');
          ctx.fillStyle = fg;
          ctx.beginPath();
          ctx.arc(px, py - 3, 12, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 3. CHRISTMAS POLAR EXPRESS
      else if (th === 'christmas') {
        const sky = ctx.createLinearGradient(0, 0, 0, h);
        sky.addColorStop(0, rest ? '#1A2639' : '#0B1A2E');
        sky.addColorStop(0.55, rest ? '#2A3F54' : '#13314A');
        sky.addColorStop(1, rest ? '#3E2F2F' : '#1D4355');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, w, h);

        // Aurora Borealis ribbon
        ctx.save();
        for (let band = 0; band < 2; band++) {
          const ag = ctx.createLinearGradient(0, h * 0.08, w, h * 0.35);
          ag.addColorStop(0, 'rgba(52, 211, 153, 0)');
          ag.addColorStop(0.45, band === 0 ? 'rgba(52, 211, 153, 0.24)' : 'rgba(56, 189, 248, 0.18)');
          ag.addColorStop(1, 'rgba(167, 139, 250, 0)');
          ctx.fillStyle = ag;
          ctx.beginPath();
          ctx.moveTo(0, h * 0.32);
          for (let x = 0; x <= w; x += 24) {
            const y = h * (0.18 + band * 0.07) + Math.sin(x * 0.008 + t * 0.7 + band) * 22;
            ctx.lineTo(x, y);
          }
          ctx.lineTo(w, h * 0.42);
          ctx.lineTo(0, h * 0.42);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();

        // Snowy mountains & pines
        const scroll = moving ? t * 65 : 0;
        drawMountainLayer(w, h, h * 0.78, 32, 0.009, scroll * 0.35, '#1D3E52');
        drawMountainLayer(w, h, h * 0.88, 18, 0.015, scroll * 0.7, '#E2EEF4');

        // Scrolling pine trees along snowbank
        const treeGap = 86;
        const treeShift = scroll % treeGap;
        for (let tx = -treeShift; tx < w + treeGap; tx += treeGap) {
          const ty = h * 0.84;
          ctx.fillStyle = '#14453D';
          ctx.beginPath();
          ctx.moveTo(tx, ty - 34);
          ctx.lineTo(tx - 14, ty);
          ctx.lineTo(tx + 14, ty);
          ctx.closePath();
          ctx.fill();
          // Tiny ornament glow
          ctx.fillStyle = '#FCD34D';
          ctx.beginPath();
          ctx.arc(tx, ty - 34, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }

        // Polar Express Train
        drawStylizedTrain(
          rest ? w * 0.56 : w * 0.48 + Math.sin(t * 0.8) * 15,
          h * 0.86,
          moving,
          t,
          '#C1121F',
          '#F4A261',
          '#FFF3B0',
          'rgba(255, 255, 255, ALPHA)'
        );

        // Snowflakes falling with depth
        for (const p of particles) {
          const sx = ((p.x + t * (moving ? -45 : -12) * p.speed + Math.sin(t + p.phase) * 16) % w + w) % w;
          const sy = ((p.y + t * 38 * p.speed) % h + h) % h;
          ctx.fillStyle = `rgba(255, 255, 255, ${0.4 + (p.r / 6) * 0.55})`;
          ctx.beginPath();
          ctx.arc(sx, sy, p.r * 0.65, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 4. KUNKUN BASKETBALL PRACTICE STAGE
      else if (th === 'kunkun') {
        const bg = ctx.createLinearGradient(0, 0, 0, h);
        if (rest) {
          bg.addColorStop(0, '#1E1B4B');
          bg.addColorStop(0.6, '#312E81');
          bg.addColorStop(1, '#78350F');
        } else {
          bg.addColorStop(0, '#111827');
          bg.addColorStop(0.55, '#3B1D5E');
          bg.addColorStop(1, '#92400E');
        }
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        // Sweeping stage spotlights
        for (let i = 0; i < 3; i++) {
          const angle = Math.sin(t * (moving ? 1.4 : 0.45) + i * 2.1) * 0.35;
          const originX = w * (0.2 + i * 0.3);
          const grad = ctx.createLinearGradient(originX, 0, originX + Math.sin(angle) * 260, h);
          const colors = ['rgba(250, 204, 21, 0.22)', 'rgba(168, 85, 247, 0.22)', 'rgba(34, 211, 238, 0.20)'];
          grad.addColorStop(0, colors[i]);
          grad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(originX - 18, 0);
          ctx.lineTo(originX + 18, 0);
          ctx.lineTo(originX + Math.sin(angle) * 260 + 90, h);
          ctx.lineTo(originX + Math.sin(angle) * 260 - 90, h);
          ctx.closePath();
          ctx.fill();
        }

        // Hardwood basketball court floor at bottom
        const floorY = h * 0.78;
        const floorGrad = ctx.createLinearGradient(0, floorY, 0, h);
        floorGrad.addColorStop(0, '#C27832');
        floorGrad.addColorStop(1, '#854D1C');
        ctx.fillStyle = floorGrad;
        ctx.fillRect(0, floorY, w, h - floorY);

        // Perspective court lines
        ctx.strokeStyle = 'rgba(255, 243, 214, 0.45)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, floorY + 2);
        ctx.lineTo(w, floorY + 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(w * 0.5, floorY + 42, 110, 24, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Animated bouncing basketball!
        const bounceCycle = Math.abs(Math.sin(t * (moving ? 3.8 : 1.4)));
        const ballX = moving ? ((t * 115) % (w + 80)) - 40 : w * 0.76;
        const ballY = floorY + 10 - bounceCycle * (moving ? 92 : 34);
        const ballR = 20;

        // Shadow on court
        ctx.fillStyle = `rgba(0, 0, 0, ${0.38 - bounceCycle * 0.2})`;
        ctx.beginPath();
        ctx.ellipse(ballX, floorY + 26, ballR * (1.1 - bounceCycle * 0.4), 6, 0, 0, Math.PI * 2);
        ctx.fill();

        // Basketball sphere + seams
        ctx.save();
        ctx.translate(ballX, ballY);
        ctx.rotate(t * (moving ? 5.5 : 2));
        ctx.fillStyle = '#F97316';
        ctx.beginPath();
        ctx.arc(0, 0, ballR, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#1F2937';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-ballR, 0);
        ctx.lineTo(ballR, 0);
        ctx.moveTo(0, -ballR);
        ctx.lineTo(0, ballR);
        ctx.stroke();
        ctx.restore();

        // Floating rhythm notes / stars
        for (const p of particles.slice(0, 22)) {
          const px = ((p.x + t * 25 * p.speed) % w + w) % w;
          const py = ((p.y - t * 30 * p.speed) % (floorY - 20) + (floorY - 20)) % (floorY - 20);
          ctx.fillStyle = p.kind === 0 ? 'rgba(250, 204, 21, 0.55)' : 'rgba(192, 132, 252, 0.5)';
          ctx.beginPath();
          ctx.arc(px, py, p.r * 0.7, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 5. GUOFENG QINGLV SHANSHUI (国风青绿山水)
      else if (th === 'guofeng') {
        const sky = ctx.createLinearGradient(0, 0, 0, h);
        if (rest) {
          sky.addColorStop(0, '#162C33');
          sky.addColorStop(0.55, '#274C52');
          sky.addColorStop(1, '#3D645F');
        } else {
          sky.addColorStop(0, '#E8DFC8');
          sky.addColorStop(0.45, '#D7E0CE');
          sky.addColorStop(1, '#98BFB2');
        }
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, w, h);

        // Sun / Moon disc with subtle seal vibe
        ctx.fillStyle = rest ? 'rgba(255, 244, 205, 0.88)' : 'rgba(205, 82, 58, 0.78)';
        ctx.beginPath();
        ctx.arc(w * 0.82, h * 0.22, 26, 0, Math.PI * 2);
        ctx.fill();

        const scroll = moving ? t * 36 : 0;
        // Layered Qinglv (Mineral Blue-Green + Ochre) mountains
        const m1 = ctx.createLinearGradient(0, h * 0.35, 0, h * 0.85);
        m1.addColorStop(0, rest ? '#1F4B4F' : '#357A75');
        m1.addColorStop(1, rest ? '#142F36' : '#C6A972');
        drawMountainLayer(w, h, h * 0.66, 52, 0.006, scroll * 0.25, m1);

        // Drifting ink mist band
        ctx.fillStyle = rest ? 'rgba(220, 240, 235, 0.12)' : 'rgba(250, 246, 234, 0.42)';
        for (let i = 0; i < 4; i++) {
          const mx = ((t * (moving ? 18 : 6) + i * 260) % (w + 260)) - 130;
          ctx.beginPath();
          ctx.ellipse(mx, h * 0.68 + (i % 2) * 14, 130, 22, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        const m2 = ctx.createLinearGradient(0, h * 0.55, 0, h);
        m2.addColorStop(0, rest ? '#173A3E' : '#1E6460');
        m2.addColorStop(1, rest ? '#0E2428' : '#2C534E');
        drawMountainLayer(w, h, h * 0.82, 34, 0.01, scroll * 0.6, m2);

        // Misty water & wooden bridge
        ctx.fillStyle = rest ? 'rgba(15, 38, 42, 0.75)' : 'rgba(42, 102, 98, 0.62)';
        ctx.fillRect(0, h * 0.86, w, h * 0.14);

        // Lantern Train gliding across misty bridge
        drawStylizedTrain(
          rest ? w * 0.54 : w * 0.46 + Math.sin(t * 0.6) * 18,
          h * 0.85,
          moving,
          t,
          '#1F4D4A',
          '#D9A05B',
          '#FFE7A0',
          'rgba(240, 235, 220, ALPHA)'
        );

        // Drifting petals / fireflies
        for (const p of particles.slice(0, 30)) {
          const px = ((p.x + t * (moving ? -35 : -10) * p.speed) % w + w) % w;
          const py = ((p.y + t * (rest ? -12 : 16) * p.speed + Math.sin(t + p.phase) * 12) % h + h) % h;
          ctx.fillStyle = rest ? 'rgba(255, 234, 140, 0.75)' : 'rgba(244, 165, 165, 0.75)';
          ctx.beginPath();
          ctx.ellipse(px, py, p.r * 0.9, p.r * 0.5, t + p.phase, 0, Math.PI * 2);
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

  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      {/* Base hand-drawn illustration only for sunlit theme */}
      {theme === 'sunlit' && (
        <div
          className="absolute inset-0 bg-cover bg-center transition-all duration-700"
          style={{
            backgroundImage: `url(${import.meta.env.BASE_URL}assets/${isRest ? 'bg-rest.png' : 'bg-work.png'})`
          }}
        />
      )}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
      {/* Subtle scrim to ensure crisp timer readability across all themes */}
      <div
        className={`absolute inset-0 transition-colors duration-700 ${
          theme === 'guofeng' && !isRest
            ? 'bg-gradient-to-b from-[#173633]/40 via-[#173633]/18 to-[#122624]/55'
            : isRest
              ? 'bg-gradient-to-b from-black/30 via-black/15 to-black/55'
              : 'bg-gradient-to-b from-black/28 via-black/12 to-black/52'
        }`}
      />
    </div>
  );
};
