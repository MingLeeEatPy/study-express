import type { SoundPack, ThemeId } from '../types';

export type CueName = 'depart' | 'arrive' | 'longBreak' | 'checkpoint' | 'finishDay';

export const SOUND_PACKS: Array<{ id: SoundPack; name: string; desc: string }> = [
  { id: 'auto', name: '✨ 跟随当前画面主题', desc: '切换主题自动换对应专属音效（推荐）' },
  { id: 'hogwarts', name: '🧙 霍格沃茨魔法音景', desc: '雪鸮猫头鹰啼鸣 + 钢片琴魔法华彩 + 魔杖星尘' },
  { id: 'sunlit', name: '☀️ 晨光铁道站台', desc: '清晨林间鸟鸣 + 铁轨咔哒蒸汽笛 + 日系站台琴音' },
  { id: 'christmas', name: '🎄 圣诞雪橇八音盒', desc: '清脆雪橇银铃 + 极地特快铜管 + 圣诞八音盒' },
  { id: 'guofeng', name: '🏔️ 国风古筝编钟', desc: '物理拨弦古筝五声刮奏 + 远山古钟 + 润泽竹梆' },
  { id: 'kunkun', name: '🏀 练习室球场限定', desc: '裁判豌豆哨 + 篮球弹跳 + 清脆刷网入框声' }
];

// Custom user-uploaded MP3/WAV clips stored locally (up to ~400KB each)
const CUSTOM_SOUND_KEY = 'tt_custom_sounds_v1';

export function getCustomSounds(): Partial<Record<CueName, { name: string; dataUrl: string }>> {
  try {
    return JSON.parse(localStorage.getItem(CUSTOM_SOUND_KEY) || '{}');
  } catch {
    return {};
  }
}

export function setCustomSound(cue: CueName, name: string, dataUrl: string) {
  const map = getCustomSounds();
  map[cue] = { name, dataUrl };
  localStorage.setItem(CUSTOM_SOUND_KEY, JSON.stringify(map));
}

export function clearCustomSound(cue: CueName) {
  const map = getCustomSounds();
  delete map[cue];
  localStorage.setItem(CUSTOM_SOUND_KEY, JSON.stringify(map));
}

// ============================================================
// Cinematic Web Audio Engine with Stereo Hall Convolution Reverb
// ============================================================
let audioCtx: AudioContext | null = null;
let reverbNode: ConvolverNode | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) audioCtx = new Ctor();
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

// Generate a lush stereo concert-hall impulse response once
function getHallReverb(ctx: AudioContext): ConvolverNode {
  if (reverbNode) return reverbNode;
  const duration = 2.1;
  const decay = 2.8;
  const length = Math.floor(ctx.sampleRate * duration);
  const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      const env = Math.pow(1 - i / length, decay);
      data[i] = (Math.random() * 2 - 1) * env * 0.45;
    }
  }
  const conv = ctx.createConvolver();
  conv.buffer = impulse;
  reverbNode = conv;
  return conv;
}

function createCinemaBus(ctx: AudioContext, vol: number, wetAmount = 0.34) {
  const input = ctx.createGain();
  const dry = ctx.createGain();
  const wet = ctx.createGain();
  const master = ctx.createGain();

  dry.gain.value = 1 - wetAmount * 0.45;
  wet.gain.value = wetAmount;
  master.gain.value = Math.max(0.05, Math.min(1, vol));

  const reverb = getHallReverb(ctx);
  input.connect(dry).connect(master);
  input.connect(reverb).connect(wet).connect(master);
  master.connect(ctx.destination);
  return input;
}

// 1. Realistic Celesta / Music Box Bell (FM metallic overtones + warm body)
function celestaNote(ctx: AudioContext, dest: AudioNode, freq: number, delay: number, dur = 1.4, amp = 0.22) {
  const now = ctx.currentTime + delay;
  const carrier = ctx.createOscillator();
  const mod = ctx.createOscillator();
  const modGain = ctx.createGain();
  const shimmer = ctx.createOscillator();
  const shimmerGain = ctx.createGain();
  const env = ctx.createGain();

  carrier.type = 'sine';
  carrier.frequency.setValueAtTime(freq, now);

  // Bell-like inharmonic FM ratio (2.756) that decays quickly into pure glassy sustain
  mod.type = 'sine';
  mod.frequency.setValueAtTime(freq * 2.756, now);
  modGain.gain.setValueAtTime(freq * 0.65, now);
  modGain.gain.exponentialRampToValueAtTime(1, now + 0.14);

  shimmer.type = 'sine';
  shimmer.frequency.setValueAtTime(freq * 2, now);
  shimmerGain.gain.setValueAtTime(amp * 0.25, now);
  shimmerGain.gain.exponentialRampToValueAtTime(0.0001, now + dur * 0.55);

  env.gain.setValueAtTime(0.0001, now);
  env.gain.linearRampToValueAtTime(amp, now + 0.008);
  env.gain.exponentialRampToValueAtTime(amp * 0.32, now + 0.28);
  env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

  mod.connect(modGain).connect(carrier.frequency);
  carrier.connect(env).connect(dest);
  shimmer.connect(shimmerGain).connect(dest);

  carrier.start(now);
  mod.start(now);
  shimmer.start(now);
  carrier.stop(now + dur + 0.05);
  mod.stop(now + dur + 0.05);
  shimmer.stop(now + dur + 0.05);
}

// 2. Realistic Snowy Owl (Hedwig!) double hoot: soft breathy formant + pitch glide + subtle trill
function owlHoot(ctx: AudioContext, dest: AudioNode, delay: number, amp = 0.28) {
  const hootPart = (start: number, dur: number, fStart: number, fPeak: number, fEnd: number, volScale: number) => {
    const now = ctx.currentTime + start;
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    const env = ctx.createGain();

    osc.type = 'sine';
    osc2.type = 'triangle';
    osc.frequency.setValueAtTime(fStart, now);
    osc.frequency.exponentialRampToValueAtTime(fPeak, now + dur * 0.28);
    osc.frequency.exponentialRampToValueAtTime(fEnd, now + dur);

    osc2.frequency.setValueAtTime(fStart * 2, now);
    osc2.frequency.exponentialRampToValueAtTime(fEnd * 2, now + dur);

    // Natural throat flutter (24 Hz subtle owl trill)
    lfo.frequency.setValueAtTime(24, now);
    lfoGain.gain.setValueAtTime(7, now);
    lfo.connect(lfoGain).connect(osc.frequency);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(fPeak * 1.1, now);
    filter.Q.value = 3.2;

    const g2 = ctx.createGain();
    g2.gain.value = 0.12;

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(amp * volScale, now + dur * 0.18);
    env.gain.setValueAtTime(amp * volScale * 0.85, now + dur * 0.65);
    env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(filter);
    osc2.connect(g2).connect(filter);
    filter.connect(env).connect(dest);

    // Soft breath noise layered underneath
    const nLen = Math.floor(ctx.sampleRate * dur);
    const nBuf = ctx.createBuffer(1, nLen, ctx.sampleRate);
    const nData = nBuf.getChannelData(0);
    for (let i = 0; i < nLen; i++) nData[i] = (Math.random() * 2 - 1) * 0.25;
    const nSrc = ctx.createBufferSource();
    nSrc.buffer = nBuf;
    const nFilter = ctx.createBiquadFilter();
    nFilter.type = 'bandpass';
    nFilter.frequency.setValueAtTime(fPeak * 1.6, now);
    nFilter.Q.value = 4;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.0001, now);
    nGain.gain.linearRampToValueAtTime(amp * 0.15 * volScale, now + dur * 0.2);
    nGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    nSrc.connect(nFilter).connect(nGain).connect(dest);

    osc.start(now);
    osc2.start(now);
    lfo.start(now);
    nSrc.start(now);
    osc.stop(now + dur + 0.04);
    osc2.stop(now + dur + 0.04);
    lfo.stop(now + dur + 0.04);
  };

  // Classic "Hoo! ... Hoo-hooooo~"
  hootPart(delay, 0.22, 560, 660, 520, 0.85);
  hootPart(delay + 0.34, 0.58, 520, 620, 415, 1.0);
}

// 3. Karplus-Strong Physical Plucked String (realistic Guzheng / Harp!)
function pluckedString(ctx: AudioContext, dest: AudioNode, freq: number, delay: number, dur = 1.8, amp = 0.26) {
  const now = ctx.currentTime + delay;
  const sampleRate = ctx.sampleRate;
  const totalSamples = Math.floor(sampleRate * dur);
  const period = Math.max(2, Math.round(sampleRate / freq));
  const buf = ctx.createBuffer(1, totalSamples, sampleRate);
  const out = buf.getChannelData(0);

  // Initialize burst with warm filtered noise
  const ring = new Float32Array(period);
  for (let i = 0; i < period; i++) {
    ring[i] = (Math.random() * 2 - 1) * 0.8;
  }

  let idx = 0;
  const damping = 0.9965;
  for (let i = 0; i < totalSamples; i++) {
    const nextIdx = (idx + 1) % period;
    const avg = (ring[idx] + ring[nextIdx]) * 0.5 * damping;
    ring[idx] = avg;
    out[i] = avg * amp;
    idx = nextIdx;
  }

  const src = ctx.createBufferSource();
  src.buffer = buf;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(Math.min(6000, freq * 8), now);
  lp.frequency.exponentialRampToValueAtTime(Math.max(400, freq * 1.8), now + dur);

  src.connect(lp).connect(dest);
  src.start(now);
}

// 4. Sleigh Bells Shake (Christmas)
function sleighBells(ctx: AudioContext, dest: AudioNode, delay: number, amp = 0.22) {
  const freqs = [3100, 3850, 4420, 5180, 6100, 7250];
  for (let hit = 0; hit < 4; hit++) {
    const t = delay + hit * 0.14;
    freqs.forEach((f, idx) => {
      const now = ctx.currentTime + t + (idx % 3) * 0.012;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f + Math.random() * 140, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime((amp / freqs.length) * (hit === 3 ? 1.3 : 0.9), now + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
      osc.connect(gain).connect(dest);
      osc.start(now);
      osc.stop(now + 0.2);
    });
  }
}

// 5. Morning Forest Bird Chirp (Sunlit Valley)
function birdChirp(ctx: AudioContext, dest: AudioNode, delay: number, amp = 0.16) {
  const chirp = (t: number, f1: number, f2: number, d: number) => {
    const now = ctx.currentTime + t;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f1, now);
    osc.frequency.exponentialRampToValueAtTime(f2, now + d * 0.55);
    osc.frequency.exponentialRampToValueAtTime(f1 * 1.15, now + d);
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(amp, now + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, now + d);
    osc.connect(env).connect(dest);
    osc.start(now);
    osc.stop(now + d + 0.02);
  };
  chirp(delay, 2200, 3600, 0.11);
  chirp(delay + 0.14, 2600, 4100, 0.13);
  chirp(delay + 0.30, 2900, 3800, 0.16);
}

// 6. Referee Pea Whistle + Basketball Bounce + Net Swish (Kunkun Practice Court)
function refereeWhistle(ctx: AudioContext, dest: AudioNode, delay: number, dur = 0.45, amp = 0.2) {
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const peaLfo = ctx.createOscillator();
  const peaGain = ctx.createGain();
  const env = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(2850, now);
  peaLfo.frequency.setValueAtTime(42, now); // rapid pea flutter!
  peaGain.gain.setValueAtTime(140, now);
  peaLfo.connect(peaGain).connect(osc.frequency);

  env.gain.setValueAtTime(0.0001, now);
  env.gain.linearRampToValueAtTime(amp, now + 0.02);
  env.gain.setValueAtTime(amp * 0.9, now + dur - 0.04);
  env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

  osc.connect(env).connect(dest);
  osc.start(now);
  peaLfo.start(now);
  osc.stop(now + dur + 0.02);
  peaLfo.stop(now + dur + 0.02);
}

function basketballBounce(ctx: AudioContext, dest: AudioNode, delay: number, amp = 0.45) {
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(175, now);
  osc.frequency.exponentialRampToValueAtTime(62, now + 0.12);
  env.gain.setValueAtTime(0.0001, now);
  env.gain.linearRampToValueAtTime(amp, now + 0.006);
  env.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
  osc.connect(env).connect(dest);
  osc.start(now);
  osc.stop(now + 0.18);
}

function netSwish(ctx: AudioContext, dest: AudioNode, delay: number, amp = 0.26) {
  const now = ctx.currentTime + delay;
  const dur = 0.24;
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(3400, now);
  bp.frequency.exponentialRampToValueAtTime(1400, now + dur);
  bp.Q.value = 1.8;
  const env = ctx.createGain();
  env.gain.setValueAtTime(0.001, now);
  env.gain.linearRampToValueAtTime(amp, now + 0.03);
  env.gain.exponentialRampToValueAtTime(0.001, now + dur);
  src.connect(bp).connect(env).connect(dest);
  src.start(now);
}

// 7. Rich Brass/Steam Train Horn
function steamTrainHorn(ctx: AudioContext, dest: AudioNode, baseFreq: number, delay: number, dur = 0.7, amp = 0.16) {
  const now = ctx.currentTime + delay;
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, now);
  master.gain.linearRampToValueAtTime(amp, now + 0.09);
  master.gain.setValueAtTime(amp * 0.9, now + dur - 0.14);
  master.gain.exponentialRampToValueAtTime(0.0001, now + dur);

  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(1250, now);
  master.connect(lp).connect(dest);

  // Authentic train chime triad (root, major 3rd, 5th)
  for (const ratio of [1, 1.25, 1.5]) {
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(baseFreq * ratio, now);
    osc.connect(master);
    osc.start(now);
    osc.stop(now + dur + 0.05);
  }
}

// 8. Temple Bell / Bronze Chime (Guofeng)
function templeBell(ctx: AudioContext, dest: AudioNode, freq: number, delay: number, amp = 0.24) {
  const now = ctx.currentTime + delay;
  const partials = [
    { r: 1, g: 1.0, d: 2.2 },
    { r: 2.0, g: 0.4, d: 1.4 },
    { r: 2.76, g: 0.25, d: 0.9 }
  ];
  for (const p of partials) {
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * p.r, now);
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(amp * p.g, now + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0001, now + p.d);
    osc.connect(env).connect(dest);
    osc.start(now);
    osc.stop(now + p.d + 0.05);
  }
}

function resolvePack(pack?: SoundPack, theme?: ThemeId): ThemeId {
  if (!pack || pack === 'auto') return theme || 'sunlit';
  return pack;
}

function tryPlayCustom(cue: CueName, vol: number): boolean {
  const custom = getCustomSounds()[cue];
  if (!custom?.dataUrl) return false;
  try {
    const audio = new Audio(custom.dataUrl);
    audio.volume = Math.max(0.05, Math.min(1, vol));
    audio.play().catch(() => {});
    return true;
  } catch {
    return false;
  }
}

export const TrainSound = {
  depart(vol = 0.6, pack: SoundPack = 'auto', theme: ThemeId = 'sunlit') {
    if (tryPlayCustom('depart', vol)) return;
    const ctx = getCtx();
    if (!ctx) return;
    const p = resolvePack(pack, theme);
    const bus = createCinemaBus(ctx, vol, p === 'kunkun' ? 0.18 : 0.4);

    if (p === 'hogwarts') {
      // Snowy owl (Hedwig!) hoot + magical celesta mystery motif + deep Hogwarts Express horn
      owlHoot(ctx, bus, 0, 0.3);
      const motif = [493.88, 659.25, 783.99, 739.99, 659.25, 987.77, 880.0];
      motif.forEach((f, i) => celestaNote(ctx, bus, f, 0.85 + i * 0.16, 1.3, 0.2));
      return;
    }

    if (p === 'christmas') {
      sleighBells(ctx, bus, 0, 0.24);
      steamTrainHorn(ctx, bus, 261.63, 0.45, 0.75, 0.14);
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => celestaNote(ctx, bus, f, 0.8 + i * 0.12, 1.2, 0.2));
      return;
    }

    if (p === 'guofeng') {
      // Pentatonic Guzheng sweeping glissando + bronze temple bell
      const penta = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99];
      penta.forEach((f, i) => pluckedString(ctx, bus, f, i * 0.065, 1.7, 0.22));
      templeBell(ctx, bus, 261.63, 0.55, 0.22);
      return;
    }

    if (p === 'kunkun') {
      basketballBounce(ctx, bus, 0, 0.45);
      basketballBounce(ctx, bus, 0.24, 0.45);
      refereeWhistle(ctx, bus, 0.48, 0.42, 0.22);
      return;
    }

    // Sunlit Valley: morning birds + warm vintage train horn + bright station departure chord
    birdChirp(ctx, bus, 0, 0.18);
    steamTrainHorn(ctx, bus, 293.66, 0.38, 0.65, 0.14);
    [392.0, 493.88, 587.33, 783.99].forEach((f, i) => celestaNote(ctx, bus, f, 0.92 + i * 0.1, 1.1, 0.18));
  },

  arrive(vol = 0.6, pack: SoundPack = 'auto', theme: ThemeId = 'sunlit') {
    if (tryPlayCustom('arrive', vol)) return;
    const ctx = getCtx();
    if (!ctx) return;
    const p = resolvePack(pack, theme);
    const bus = createCinemaBus(ctx, vol, 0.42);

    if (p === 'hogwarts') {
      // Warm Great Hall harp cascade + gentle owl delivery chirp
      [659.25, 783.99, 987.77, 1318.5].forEach((f, i) => pluckedString(ctx, bus, f, i * 0.1, 1.6, 0.2));
      owlHoot(ctx, bus, 0.45, 0.22);
      return;
    }

    if (p === 'christmas') {
      // Cozy music box descending lullaby + soft sleigh shimmer
      [1046.5, 987.77, 880.0, 783.99, 659.25].forEach((f, i) => celestaNote(ctx, bus, f, i * 0.16, 1.4, 0.2));
      sleighBells(ctx, bus, 0.75, 0.14);
      return;
    }

    if (p === 'guofeng') {
      // Gentle descending Guzheng pentatonic melody
      [783.99, 659.25, 587.33, 523.25, 392.0].forEach((f, i) => pluckedString(ctx, bus, f, i * 0.15, 1.9, 0.22));
      return;
    }

    if (p === 'kunkun') {
      // Swish into the hoop + celebratory chord!
      basketballBounce(ctx, bus, 0, 0.35);
      netSwish(ctx, bus, 0.24, 0.32);
      [523.25, 659.25, 783.99].forEach((f, i) => celestaNote(ctx, bus, f, 0.45 + i * 0.08, 0.9, 0.18));
      return;
    }

    // Sunlit JR-station warm chime
    [659.25, 587.33, 523.25, 392.0, 523.25].forEach((f, i) => celestaNote(ctx, bus, f, i * 0.15, 1.3, 0.2));
  },

  longBreak(vol = 0.6, pack: SoundPack = 'auto', theme: ThemeId = 'sunlit') {
    if (tryPlayCustom('longBreak', vol)) return;
    const ctx = getCtx();
    if (!ctx) return;
    const p = resolvePack(pack, theme);
    const bus = createCinemaBus(ctx, vol, 0.48);

    if (p === 'hogwarts') {
      templeBell(ctx, bus, 329.63, 0, 0.22);
      [440.0, 523.25, 659.25, 783.99, 987.77].forEach((f, i) => celestaNote(ctx, bus, f, 0.25 + i * 0.16, 1.8, 0.18));
      return;
    }

    if (p === 'guofeng') {
      templeBell(ctx, bus, 220.0, 0, 0.26);
      [523.25, 440.0, 392.0, 329.63, 261.63].forEach((f, i) => pluckedString(ctx, bus, f, 0.35 + i * 0.18, 2.1, 0.2));
      return;
    }

    [392.0, 493.88, 587.33, 739.99, 783.99].forEach((f, i) => celestaNote(ctx, bus, f, i * 0.16, 1.6, 0.19));
  },

  checkpoint(vol = 0.6, pack: SoundPack = 'auto', theme: ThemeId = 'sunlit') {
    if (tryPlayCustom('checkpoint', vol)) return;
    const ctx = getCtx();
    if (!ctx) return;
    const p = resolvePack(pack, theme);
    const bus = createCinemaBus(ctx, vol, 0.35);

    if (p === 'hogwarts') {
      // Delicate magic wand sparkle glissando
      [1174.66, 1396.91, 1760.0].forEach((f, i) => celestaNote(ctx, bus, f, i * 0.06, 0.7, 0.14));
      return;
    }

    if (p === 'christmas') {
      celestaNote(ctx, bus, 1318.5, 0, 0.8, 0.16);
      celestaNote(ctx, bus, 1567.98, 0.1, 0.8, 0.14);
      return;
    }

    if (p === 'guofeng') {
      pluckedString(ctx, bus, 659.25, 0, 1.1, 0.2);
      return;
    }

    if (p === 'kunkun') {
      netSwish(ctx, bus, 0, 0.22);
      return;
    }

    celestaNote(ctx, bus, 880.0, 0, 0.75, 0.14);
    celestaNote(ctx, bus, 1174.66, 0.1, 0.75, 0.12);
  },

  finishDay(vol = 0.6, pack: SoundPack = 'auto', theme: ThemeId = 'sunlit') {
    if (tryPlayCustom('finishDay', vol)) return;
    const ctx = getCtx();
    if (!ctx) return;
    const p = resolvePack(pack, theme);
    const bus = createCinemaBus(ctx, vol, 0.5);

    if (p === 'hogwarts') {
      owlHoot(ctx, bus, 0, 0.24);
      [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.5, 1567.98].forEach((f, i) =>
        celestaNote(ctx, bus, f, 0.55 + i * 0.11, 1.8, 0.2)
      );
      return;
    }

    const fanfare = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
    fanfare.forEach((f, i) => celestaNote(ctx, bus, f, i * 0.11, 1.7, 0.2));
    pluckedString(ctx, bus, 523.25, 0.68, 2.2, 0.22);
  },

  // Warm human-like conductor voice announcement via built-in SpeechSynthesis (zero external API, works on PC & iPad Safari!)
  speak(text: string, vol = 0.85, delayMs = 650) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.setTimeout(() => {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = 'zh-CN';
        utter.rate = 0.94;
        utter.pitch = 1.04;
        utter.volume = Math.max(0.2, Math.min(1, vol));

        const voices = window.speechSynthesis.getVoices() || [];
        const preferred =
          voices.find((v) => /zh[-_]CN/i.test(v.lang) && /(Xiaoxiao|Xiaoyi|Tingting|Meijia|Huihui|Kangkang|Natural|Online)/i.test(v.name)) ||
          voices.find((v) => /zh[-_]CN/i.test(v.lang)) ||
          voices.find((v) => /^zh/i.test(v.lang));
        if (preferred) utter.voice = preferred;

        window.speechSynthesis.speak(utter);
      } catch {
        // ignore if speech synthesis is blocked
      }
    }, delayMs);
  }
};
