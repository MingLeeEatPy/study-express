import type { SoundPack } from '../types';

// Studio-grade Web Audio synthesizer with selectable sound packs & soft stereo/delay warmth
let audioCtx: AudioContext | null = null;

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

// Create a soft warm output bus with gentle slapback delay (reverb-like ambience)
function createWarmBus(ctx: AudioContext, vol: number) {
  const master = ctx.createGain();
  master.gain.value = Math.max(0.02, Math.min(1, vol));

  const dry = ctx.createGain();
  dry.gain.value = 0.85;

  const delay = ctx.createDelay(0.5);
  delay.delayTime.value = 0.14;
  const feedback = ctx.createGain();
  feedback.gain.value = 0.22;
  const wetFilter = ctx.createBiquadFilter();
  wetFilter.type = 'lowpass';
  wetFilter.frequency.value = 2200;
  const wet = ctx.createGain();
  wet.gain.value = 0.25;

  dry.connect(master);
  delay.connect(wetFilter).connect(wet).connect(master);
  wetFilter.connect(feedback).connect(delay);
  master.connect(ctx.destination);

  const input = ctx.createGain();
  input.connect(dry);
  input.connect(delay);
  return input;
}

// Warm Rhodes / bell note with harmonic overtone & smooth ADSR
function warmNote(
  ctx: AudioContext,
  dest: AudioNode,
  freq: number,
  startOffset: number,
  dur: number,
  amp = 0.22,
  overtoneRatio = 2,
  overtoneAmp = 0.08
) {
  const now = ctx.currentTime + startOffset;
  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const gain = ctx.createGain();
  const g2 = ctx.createGain();

  osc1.type = 'sine';
  osc2.type = 'triangle';
  osc1.frequency.setValueAtTime(freq, now);
  osc2.frequency.setValueAtTime(freq * overtoneRatio, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(amp, now + 0.018);
  gain.gain.exponentialRampToValueAtTime(amp * 0.45, now + dur * 0.35);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

  g2.gain.setValueAtTime(overtoneAmp, now);
  g2.gain.exponentialRampToValueAtTime(0.0001, now + dur * 0.55);

  osc1.connect(gain);
  osc2.connect(g2).connect(gain);
  gain.connect(dest);

  osc1.start(now);
  osc2.start(now);
  osc1.stop(now + dur + 0.05);
  osc2.stop(now + dur + 0.05);
}

// Soft woodblock / kalimba pluck for non-intrusive checkpoints
function softPluck(ctx: AudioContext, dest: AudioNode, freq: number, startOffset: number, amp = 0.22) {
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq * 1.03, now);
  osc.frequency.exponentialRampToValueAtTime(freq, now + 0.025);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(amp, now + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);

  osc.connect(gain).connect(dest);
  osc.start(now);
  osc.stop(now + 0.25);
}

// Layered steam chug
function steamPuff(ctx: AudioContext, dest: AudioNode, delay: number, amp = 0.16) {
  const now = ctx.currentTime + delay;
  const dur = 0.15;
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.sin((Math.PI * i) / data.length);
  }
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(850, now);
  filter.Q.value = 1.2;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(amp, now + 0.025);
  gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

  src.connect(filter).connect(gain).connect(dest);
  src.start(now);
}

// Rich 3-voice vintage locomotive chord whistle (F4 + A4 + C5)
function trainChordWhistle(ctx: AudioContext, dest: AudioNode, baseFreq: number, dur: number, delay: number, amp = 0.14) {
  const now = ctx.currentTime + delay;
  const ratios = [1, 1.25, 1.5]; // warm major triad
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  lfo.frequency.value = 4.8;
  lfoGain.gain.value = 2.6;

  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, now);
  master.gain.linearRampToValueAtTime(amp, now + 0.08);
  master.gain.setValueAtTime(amp * 0.9, now + dur - 0.12);
  master.gain.exponentialRampToValueAtTime(0.0001, now + dur);

  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(1600, now);
  master.connect(lp).connect(dest);

  lfo.connect(lfoGain);
  lfo.start(now);
  lfo.stop(now + dur + 0.05);

  for (const r of ratios) {
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(baseFreq * r, now);
    lfoGain.connect(osc.frequency);
    osc.connect(master);
    osc.start(now);
    osc.stop(now + dur + 0.05);
  }
}

export const SOUND_PACKS: Array<{ id: SoundPack; name: string; desc: string }> = [
  { id: 'train', name: '🚂 经典列车汽笛', desc: '温暖和弦汽笛发车 + 柔和风铃到站' },
  { id: 'piano', name: '🎹 治愈电钢和弦', desc: '温暖 Rhodes 电钢琶音，柔和不刺耳' },
  { id: 'zen', name: '🎋 极简木鱼清铃', desc: '清脆木质轻敲，极低打扰感' }
];

export const TrainSound = {
  depart(vol = 0.55, pack: SoundPack = 'train') {
    const ctx = getCtx();
    if (!ctx) return;
    const bus = createWarmBus(ctx, vol);

    if (pack === 'piano') {
      // Warm ascending Cmaj9 arpeggio
      [261.63, 329.63, 392.0, 493.88, 587.33].forEach((f, i) => warmNote(ctx, bus, f, i * 0.09, 0.75, 0.18));
      return;
    }
    if (pack === 'zen') {
      softPluck(ctx, bus, 523.25, 0, 0.24);
      softPluck(ctx, bus, 659.25, 0.14, 0.22);
      warmNote(ctx, bus, 783.99, 0.28, 0.9, 0.16, 2, 0.04);
      return;
    }
    // Classic warm steam train
    steamPuff(ctx, bus, 0, 0.14);
    steamPuff(ctx, bus, 0.17, 0.16);
    steamPuff(ctx, bus, 0.34, 0.18);
    trainChordWhistle(ctx, bus, 349.23, 0.45, 0.46, 0.13);
    trainChordWhistle(ctx, bus, 392.0, 0.62, 0.96, 0.15);
  },

  arrive(vol = 0.55, pack: SoundPack = 'train') {
    const ctx = getCtx();
    if (!ctx) return;
    const bus = createWarmBus(ctx, vol);

    if (pack === 'zen') {
      warmNote(ctx, bus, 659.25, 0, 0.8, 0.18, 2, 0.03);
      warmNote(ctx, bus, 523.25, 0.25, 1.1, 0.18, 2, 0.03);
      return;
    }
    // Gentle descending major chord chime (station arrival)
    warmNote(ctx, bus, 783.99, 0, 0.55, 0.18);
    warmNote(ctx, bus, 659.25, 0.16, 0.65, 0.18);
    warmNote(ctx, bus, 523.25, 0.34, 0.95, 0.20);
  },

  longBreak(vol = 0.55, pack: SoundPack = 'train') {
    const ctx = getCtx();
    if (!ctx) return;
    const bus = createWarmBus(ctx, vol);
    const notes = pack === 'zen' ? [392.0, 523.25, 659.25, 783.99] : [440.0, 523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => warmNote(ctx, bus, f, i * 0.16, 1.1, 0.16, 2, 0.05));
  },

  checkpoint(vol = 0.55, pack: SoundPack = 'train') {
    const ctx = getCtx();
    if (!ctx) return;
    const bus = createWarmBus(ctx, vol);
    if (pack === 'zen') {
      softPluck(ctx, bus, 880, 0, 0.18);
      return;
    }
    // Very gentle kalimba/bell double-tap that won't startle you
    softPluck(ctx, bus, 783.99, 0, 0.15);
    softPluck(ctx, bus, 1046.5, 0.1, 0.12);
  },

  finishDay(vol = 0.55, _pack: SoundPack = 'train') {
    const ctx = getCtx();
    if (!ctx) return;
    const bus = createWarmBus(ctx, vol);
    // Warm celebratory harp/bell arpeggio + final chord
    const arp = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.5];
    arp.forEach((f, i) => warmNote(ctx, bus, f, i * 0.1, 0.85, 0.18, 2, 0.07));
    warmNote(ctx, bus, 1567.98, 0.68, 1.2, 0.16, 2, 0.05);
  }
};
