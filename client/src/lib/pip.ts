import { checkpointsOf, mmss, phaseAt, progressOf } from './schedule';

export interface PiPResult {
  ok: boolean;
  mode?: 'document' | 'video';
  reason?: string;
}

export function isIOSDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  if (/iPad|iPhone|iPod/i.test(ua)) return true;
  // iPadOS 13+ desktop mode reports Macintosh + touch points
  if (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1) return true;
  return false;
}

export function isStandalonePWA(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as unknown as { standalone?: boolean }).standalone
  );
}

let activeVideo: HTMLVideoElement | null = null;
let activeTimer: number | null = null;
let silentCtx: AudioContext | null = null;

function stopVideoPiP() {
  if (activeTimer) {
    clearInterval(activeTimer);
    activeTimer = null;
  }
  if (silentCtx) {
    silentCtx.close().catch(() => {});
    silentCtx = null;
  }
  if (activeVideo) {
    activeVideo.pause();
    activeVideo.remove();
    activeVideo = null;
  }
}

// Canvas -> captureStream -> hidden <video> -> Safari/Chrome Video PiP (works on iPadOS Safari!)
export async function enterVideoPiP(getExtra: () => { done: number; onlineCount: number; intent: string; shift?: 'day' | 'night' }): Promise<PiPResult> {
  if (isIOSDevice() && isStandalonePWA()) {
    return {
      ok: false,
      reason: 'iPad「添加到主屏幕」模式受系统限制无法开启画中画，请直接用 Safari 浏览器打开本网址使用。'
    };
  }

  stopVideoPiP();

  const canvas = document.createElement('canvas');
  canvas.width = 680;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { ok: false, reason: '当前浏览器不支持画布绘制' };

  const draw = () => {
    const extra = getExtra();
    const ph = phaseAt(new Date(), extra.shift || 'day');
    const prog = progressOf(ph);

    // Background gradient matching work/rest
    const grad = ctx.createLinearGradient(0, 0, 680, 384);
    if (ph.kind === 'work') {
      grad.addColorStop(0, '#1D3557');
      grad.addColorStop(1, '#2B4C7E');
    } else if (ph.kind === 'short' || ph.kind === 'long') {
      grad.addColorStop(0, '#1B4332');
      grad.addColorStop(1, '#2D6A4F');
    } else {
      grad.addColorStop(0, '#334155');
      grad.addColorStop(1, '#475569');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 680, 384);

    // Top time band & sign pill
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '600 24px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.fillText(`🚂 自习专列  ${ph.timeBand}`, 34, 52);

    // Sign badge
    const badgeColor = ph.color === 'alert' ? '#EE5B47' : ph.color === 'rest' ? '#34B37E' : ph.color === 'work' ? '#F5B82E' : '#8FA9B0';
    ctx.fillStyle = badgeColor;
    ctx.beginPath();
    ctx.roundRect(530, 22, 118, 42, 21);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 22px -apple-system, "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(ph.sign, 589, 50);
    ctx.textAlign = 'left';

    // Big countdown
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 124px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(mmss(ph.remaining), 340, 212);
    ctx.textAlign = 'left';

    // Progress bar with red head/tail & checkpoints
    const bx = 36, by = 254, bw = 608, bh = 18;
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 9);
    ctx.fill();

    ctx.fillStyle = ph.kind === 'work' ? '#F5B82E' : '#34B37E';
    ctx.beginPath();
    ctx.roundRect(bx, by, Math.max(12, bw * prog), bh, 9);
    ctx.fill();

    if (ph.kind === 'work') {
      const cks = checkpointsOf(ph);
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 3;
      for (const ck of cks) {
        const cx = bx + bw * ck.at;
        ctx.beginPath();
        ctx.moveTo(cx - 4, by + bh);
        ctx.lineTo(cx + 4, by);
        ctx.stroke();
      }
    }

    // Footer info
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = '500 22px -apple-system, "PingFang SC", sans-serif';
    const intentText = extra.intent ? `意图：${extra.intent.slice(0, 18)}` : ph.label;
    ctx.fillText(intentText, 36, 326);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#FFE082';
    ctx.fillText(`今日 ${extra.done} 颗 · 车厢 ${extra.onlineCount} 人`, 644, 326);
    ctx.textAlign = 'left';
  };

  draw();
  const stream = canvas.captureStream(10);
  const video = document.createElement('video');
  video.srcObject = stream;
  video.muted = true;
  video.playsInline = true;
  video.style.position = 'fixed';
  video.style.opacity = '0';
  video.style.pointerEvents = 'none';
  video.style.width = '2px';
  video.style.height = '2px';
  document.body.appendChild(video);
  activeVideo = video;

  // Keep drawing smoothly even in background
  activeTimer = window.setInterval(draw, 500);

  try {
    await video.play();
    const vAny = video as unknown as {
      webkitSupportsPresentationMode?: (mode: string) => boolean;
      webkitSetPresentationMode?: (mode: string) => void;
      requestPictureInPicture?: () => Promise<void>;
    };
    if (vAny.webkitSupportsPresentationMode?.('picture-in-picture')) {
      vAny.webkitSetPresentationMode?.('picture-in-picture');
      return { ok: true, mode: 'video' };
    }
    if (vAny.requestPictureInPicture) {
      await vAny.requestPictureInPicture();
      return { ok: true, mode: 'video' };
    }
    stopVideoPiP();
    return { ok: false, reason: '当前浏览器不支持系统画中画' };
  } catch (err) {
    stopVideoPiP();
    return { ok: false, reason: err instanceof Error ? err.message : '开启画中画失败，请再次点击重试' };
  }
}
